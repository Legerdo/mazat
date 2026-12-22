import { clothArt } from "./cloth-art.mjs";
import { camouflage } from "./camouflage.mjs";
// Rebuild the field uniform from the reviewed shirt and trouser blocks.
// npm install --prefix exports/shirt-tools --no-save --package-lock=false @resvg/resvg-js@2.6.2
// node tools/bake-ocp.mjs         # verify generated files
// node tools/bake-ocp.mjs --write # update the shirt, leaving thumbnails for render review
// Add --trousers to verify or rebuild the four trouser cuts.
import { trousers, drawTrousers, tailorLeg, sewPanels } from "./trousers.mjs";
import fs from "node:fs";
import { createRequire } from "node:module";
import { encode } from "fast-png";
import { Vector3, Triangle } from "three";

const { Resvg } = createRequire(
  new URL("../exports/shirt-tools/bake.cjs", import.meta.url),
)("@resvg/resvg-js");
const root = "public/library/pieces/";
const read = () => JSON.parse(fs.readFileSync(root + "index.json"));
const write = process.argv.includes("--write");
function output(path, bytes) {
  if (write) fs.writeFileSync(root + path, bytes);
  else if (!fs.readFileSync(root + path).equals(bytes))
    throw Error("Changed " + path);
}

const colors = ["#baa575", "#74784c", "#694934"];
const palette = (colors) =>
  colors.map((c) =>
    c
      .slice(1)
      .match(/../g)
      .map((s) => parseInt(s, 16)),
  );
const size = 2048;
// The artwork carries shade in red and an optional flat ink override in
// green. Zero green keeps the print visible through the cel folds.
function artwork(cut) {
  const { panel, seam, bar, snap, both, add, svg } = clothArt();
  drawTrousers(cut.id, { bar, panel, seam, snap, both });
  return new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${svg()}</svg>`,
  ).render().pixels;
}

function print(top, map, mask, cut) {
  const rgb = palette(cut?.colors ?? colors);
  const data = artwork(cut),
    ink = new Uint8Array(size * size);
  const sample = camouflage(top);
  for (let i = 0; i < ink.length; i++) {
    const x = (((i % size) + 0.5) * 1024) / size,
      y = ((Math.floor(i / size) + 0.5) * 1024) / size;
    const j = i * 4;
    if (y >= (top ? 586 : 971)) {
      data.fill(0, j, j + 4);
      continue;
    }
    let [d, tone] = cut && !cut.camo ? [1, 1] : sample(x, y);
    const flat = Math.round(data[j + 1] / 80);
    if (flat) {
      d = flat;
      tone = 1;
    }
    ink[i] = d;
    tone *= data[j] / 150;
    // Soft dye falloff along the leg leaves the actual folds to the rig.
    if (cut && !cut.camo) {
      tone *= 1 - 0.12 * Math.min(1, Math.abs(y - 460) / 440);
    }
    for (let c = 0; c < 3; c++)
      data[j + c] = Math.min(255, Math.round(rgb[d - 1][c] * tone));
  }
  output(map, encode({ width: size, height: size, channels: 4, data }));
  output(mask, encode({ width: size, height: size, channels: 1, data: ink }));
}

// Conform the 3D bellows to the parent panel and inherit its four strongest
// joint influences at each point. The shell and its sewn details share UVs.
function mesh(source, rig, id, cut) {
  const part = source.parts[0][rig];
  const bytes = fs.readFileSync(root + part.file);
  const streams = [
    [Float32Array, 3],
    [Float32Array, 3],
    [Float32Array, 2],
    [Uint16Array, 4],
    [Float32Array, 4],
    [Uint16Array, 0],
  ];
  let offset = bytes.byteOffset;
  const arrays = streams.map(([T, s]) => {
    const view = new T(bytes.buffer, offset, s * part.n || part.count);
    offset += view.byteLength;
    return Array.from(view);
  });
  const [pos, norm, uv, joints, weights, tri] = arrays;
  const unit = rig === "Rimor" ? 0.001 : 0.001 / 1.17;
  if (cut) tailorLeg(cut.id, rig, pos, uv, norm, unit);
  const at = (stream, i) => new Vector3().fromArray(stream, i * 3);
  const triangles = [];
  for (let j = 0; j < part.count; j += 3) {
    const ids = tri.slice(j, j + 3);
    const pts = ids.map(
      (i) => new Vector3(1024 * uv[2 * i], 1024 * uv[2 * i + 1], 0),
    );
    triangles.push({ ids, pts });
  }
  function vertex(x, y, depth) {
    const point = new Vector3(x, y, 0),
      bary = new Vector3();
    for (const { ids, pts } of triangles) {
      if (
        !Triangle.getBarycoord(point, ...pts, bary) ||
        Math.min(...bary.toArray()) < -0.0001
      )
        continue;
      const center = new Vector3(),
        axis = new Vector3(),
        influences = new Map();
      for (const [k, i] of ids.entries()) {
        const t = Math.max(0, bary.getComponent(k));
        center.addScaledVector(at(pos, i), t);
        axis.addScaledVector(at(norm, i), t);
        for (let m = i * 4; m < i * 4 + 4; m++) {
          const j = joints[m];
          influences.set(j, (influences.get(j) || 0) + t * weights[m]);
        }
      }
      // Both blocks are wound inside out. Retain the inherited normals.
      axis.normalize();
      pos.push(...center.addScaledVector(axis, -unit * depth).toArray());
      norm.push(...axis.toArray());
      uv.push(x / 1024, y / 1024);
      const bones = [...influences].sort((a, b) => b[1] - a[1]).slice(0, 4);
      while (bones.length < 4) bones.push([0, 0]);
      const sum = bones.reduce((s, b) => s + b[1], 0);
      for (const [j, w] of bones) {
        joints.push(j);
        weights.push(w / sum);
      }
      return;
    }
    throw Error("Pocket outside block at " + x + "," + y);
  }
  function face(i, j, k) {
    const a = at(pos, i);
    const cross = at(pos, j).sub(a).cross(at(pos, k).sub(a));
    if (cross.dot(at(norm, i)) < 0) tri.push(i, k, j);
    else tri.push(i, j, k);
  }
  sewPanels(cut.id, vertex, face, () => pos.length / 3);
  // Let the lip of a raised pocket catch the key light. Blend the panel's
  // area-weighted normal with the cloth so tiny bevels don't turn black.
  if (cut && cut.id !== "Duty") {
    const smooth = Array.from(
      { length: pos.length / 3 - part.n },
      () => new Vector3(),
    );
    for (let k = part.count; k < tri.length; k += 3) {
      const a = at(pos, tri[k]);
      const n = at(pos, tri[k + 1])
        .sub(a)
        .cross(at(pos, tri[k + 2]).sub(a));
      for (const i of tri.slice(k, k + 3)) smooth[i - part.n].add(n);
    }
    smooth.forEach((n, j) => {
      const i = part.n + j;
      at(norm, i)
        .lerp(n.normalize(), 0.55)
        .normalize()
        .toArray(norm, i * 3);
    });
  }
  const file = id + "-0" + rig + ".bin";
  output(
    file,
    Buffer.concat(
      arrays.map((a, i) => Buffer.from(new streams[i][0](a).buffer)),
    ),
  );
  return { file, n: pos.length / 3, count: tri.length };
}

function bake(slot, label, src, cut) {
  const top = slot === "Tops",
    id = slot + "-" + (cut?.id ?? "OCP");
  const source = read().find((p) => p.id === src);
  const part = { map: id + ".png" };
  const zone = { key: id + ".0", file: "zones/" + part.map };
  const dyes = (cut?.colors ?? colors).map((color, i) => ({
    color,
    key: zone.key + "." + ["primary", "secondary", "tertiary"][i],
  }));
  for (const rig of ["Rimor", "Astrid"]) part[rig] = mesh(source, rig, id, cut);
  print(top, part.map, zone.file, cut);
  return {
    id,
    slot,
    label,
    parts: [part],
    mask: source.mask,
    layers: [],
    dyes,
    zone,
  };
}
const extra = process.argv.includes("--trousers");
if (!extra) {
  const { bakeUniforms } = await import("./bake-uniforms.mjs");
  await bakeUniforms("OCP");
} else {
  const rows = trousers.map((cut) =>
    bake("Bottoms", cut.label, "Bottoms-120", cut),
  );
  const catalog = read();
  for (const row of rows) {
    const i = catalog.findIndex((p) => p.id === row.id);
    if (!write && JSON.stringify(catalog[i]) !== JSON.stringify(row))
      throw Error("Changed " + row.id);
    catalog[i < 0 ? catalog.length : i] = row;
  }
  const path = "public/library/index.json";
  const lib = JSON.parse(fs.readFileSync(path));
  for (const { parts } of rows) {
    const file = parts[0].map;
    if (!write && lib.solar[file] !== "pieces/" + file)
      throw Error("Missing map " + file);
    lib.solar[file] = "pieces/" + file;
  }
  if (write) fs.writeFileSync(path, JSON.stringify(lib));
  if (write) fs.writeFileSync(root + "index.json", JSON.stringify(catalog));
  console.log(write ? "Updated field uniform." : "Field uniform verified.");
}
