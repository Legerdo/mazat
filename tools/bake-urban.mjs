// See bake-shirts.mjs for the optional resvg setup. Run with --write to bake,
// without arguments to compare the shipped buffers, PNGs and catalog rows.
import fs from "node:fs";
import { createRequire } from "node:module";
import { encode } from "fast-png";
import { types, readBlock, trim } from "./garment-block.mjs";
import { openingFit } from "./fit-openings.mjs";
import { loadRig } from "../src/rig.js";
import { fasten } from "./fasten.mjs";
import { tops } from "./urban-tops.mjs";
import { artwork } from "./urban-art.mjs";

const { Resvg } = createRequire(
  new URL("../exports/shirt-tools/bake.cjs", import.meta.url),
)("@resvg/resvg-js");
const dir = "public/library/",
  load = (f) => fs.readFileSync(dir + f);
const lib = JSON.parse(load("index.json")),
  rows = JSON.parse(load("pieces/index.json"));
const write = process.argv.includes("--write");
function emit(name, bytes) {
  if (write) fs.writeFileSync(dir + "pieces/" + name, bytes);
  else if (!load("pieces/" + name).equals(bytes))
    throw Error("Changed " + name);
}
const clamp = (t) => Math.max(0, Math.min(1, t));

// Cut holes through the actual triangles. Interpolate the four largest
// joint influences across each new edge so the binding follows the cloth.
function bindEdge(mesh, distance, width) {
  const [p, n, uv, j, w, tri] = mesh;
  const D = Array.from({ length: p.length / 3 }, (_, i) => distance(i));
  const cache = new Map();
  function split(a, b, level) {
    if (a > b) return split(b, a, level);
    const key = [a, b, level].join("/");
    if (cache.has(key)) return cache.get(key);
    const t = (level - D[a]) / (D[b] - D[a]);
    if (t < 1e-6) return a;
    if (t > 1 - 1e-6) return b;
    const i = p.length / 3;
    for (let [arr, stride] of [
      [p, 3],
      [n, 3],
      [uv, 2],
    ])
      for (let k = 0; k < stride; k++)
        arr.push(arr[stride * a + k] * (1 - t) + arr[stride * b + k] * t);
    const len = Math.hypot(...n.slice(-3)) || 1;
    for (let k = 3 * i; k < 3 * i + 3; k++) n[k] /= len;
    const bones = new Map();
    for (let [v, amount] of [
      [a, 1 - t],
      [b, t],
    ])
      for (let k = 4 * v; k < 4 * v + 4; k++)
        bones.set(j[k], (bones.get(j[k]) || 0) + amount * w[k]);
    const ranked = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4),
      sum = ranked.reduce((s, e) => s + e[1], 0);
    for (let k = 0; k < 4; k++) {
      j.push(ranked[k]?.[0] ?? 0);
      w.push((ranked[k]?.[1] ?? 0) / sum);
    }
    cache.set(key, i);
    D[i] = level;
    return i;
  }
  function clip(ids, level, sign) {
    let out = [];
    for (let k = 0; k < ids.length; k++) {
      let a = ids[k],
        b = ids[(k + 1) % ids.length];
      if (sign * (D[a] - level) >= 0) out.push(a);
      if ((D[a] - level) * (D[b] - level) < 0) out.push(split(a, b, level));
    }
    return out;
  }
  const indices = [],
    tape = new Map();
  function edge(i) {
    if (!tape.has(i)) {
      tape.set(i, p.length / 3);
      for (let [arr, stride] of [
        [p, 3],
        [n, 3],
        [j, 4],
        [w, 4],
      ])
        arr.push(...arr.slice(i * stride, (i + 1) * stride));
      uv.push(14 / 1024, Math.round(700 + (100 * D[i]) / width) / 1024);
    }
    return tape.get(i);
  }
  function fan(ids) {
    for (let i = 2; i < ids.length; i++)
      indices.push(ids[0], ids[i - 1], ids[i]);
  }
  for (let i = 0; i < tri.length; i += 3) {
    const ids = tri.slice(i, i + 3);
    fan(clip(ids, width, 1));
    if (ids.some((i) => D[i] < width))
      fan(clip(clip(ids, width, -1), 0, 1).map(edge));
  }
  mesh[5] = indices;
  return trim(mesh, () => false);
}

function tailor(cut, src, rig) {
  const unit = rig === "Rimor" ? 0.00117 : 0.001;
  let a = readBlock(rows, load, "Tops-" + src, rig);
  const [p, , uv] = a;
  const U = (i) => 1024 * Math.min(uv[2 * i], 1 - uv[2 * i]),
    V = (i) => 1024 * uv[2 * i + 1];
  if (src === "Oxford" || src === "Field") return a;
  if (src === "009") {
    // Keep the hood and cords. Remove the sleeves and tucked liner.
    const faces = [];
    for (let k = 0; k < a[5].length; k += 3) {
      const tri = a[5].slice(k, k + 3);
      if (!tri.some((i) => V(i) > 993)) faces.push(...tri);
    }
    a[5] = faces;
    for (let i = 0; i < p.length; i += 3) {
      if (V(i / 3) < 500) continue;
      const x = Math.abs(p[i]) / unit,
        y = p[i + 1] / unit;
      const shoulder = clamp((y - 1020) / 92);
      p[i] -= Math.sign(p[i]) * unit * shoulder * Math.max(0, x - 126) * 0.79;
      // Give the chest room without moving the armhole or the hem.
      const bust = clamp(1 - Math.abs(y - 1115) / 98) * clamp((129 - x) / 50);
      p[i + 2] += unit * 12 * bust * clamp(p[i + 2] / (unit * 60));
      p[i + 2] *= 1 - 0.11 * shoulder * clamp((x - 110) / 53);
    }
    // The upper sleeve shares atlas space with the hood. Trace complete
    // disconnected islands from their cuffs to avoid stray shoulder faces.
    const neighbors = Array.from({ length: uv.length / 2 }, () => []);
    for (let k = 0; k < faces.length; k++) {
      neighbors[faces[k]].push(faces[k % 3 === 2 ? k - 2 : k + 1]);
    }
    const sleeves = new Set();
    neighbors.forEach((_, i) => {
      if (V(i) < 500 && U(i) < 40) sleeves.add(i);
    });
    for (const i of sleeves) for (const j of neighbors[i]) sleeves.add(j);
    a = trim(a, (i) => sleeves.has(i));
    return a;
  }
  if (src === "001") {
    const baby = cut === "Baby",
      sport = cut === "Football";
    for (let i = 0; i < p.length; i += 3) {
      const x = Math.abs(p[i]) / unit,
        y = p[i + 1] / unit;
      const arm = clamp((x - 173) / 80) * clamp((y - 1020) / 90);
      const waist = clamp((1140 - y) / 130);
      if (baby) {
        p[i] *= 1 - 0.11 * arm - 0.095 * waist;
        // Keep enough room below and behind the bicep as the sleeve
        // rotates down. The broader rig needs the full cuff depth.
        const broad = rig === "Rimor";
        const taper = broad && y < 1228 ? -0.05 : 0.21;
        p[i + 1] += unit * arm * (1228 - y) * taper;
        p[i + 2] *= 1 - 0.065 * waist + (broad ? 0.12 : -0.04) * arm;
      } else {
        p[i] *= 1 + (sport ? -0.054 : 0.057) * arm;
        p[i + 1] += unit * (Math.max(0, 1060 - y) * (sport ? 0.45 : 0.26));
        p[i + 2] *= 1 + (sport ? -0.035 : 0.045) * waist;
        if (sport && y < 950 && p[i + 2] > 0) {
          // The front center dips through the last two rows of the piping.
          // Ease those rows into the neighboring panel without lifting the sides.
          const center = Math.max(0, 1 - x / 70);
          p[i + 1] += unit * center * clamp((950 - y) / 80) * 4;
        }
      }
    }
    if (sport) {
      // Shortening the original tee moved heavily thigh-weighted rings up
      // above the belt. Rebind there before the shared hip blend is applied.
      const [, , , joints, weights] = a;
      const { hips, spine, leftUpperLeg, rightUpperLeg } = torso[rig];
      for (let i = 0; i < p.length / 3; i++) {
        const y = p[3 * i + 1] / unit;
        if (y >= 990) continue;
        const t = clamp((y - 908) / 100);
        const blend = 0.66 * t * t * (3 - 2 * t);
        // Retain an even lift across the front when seated. Blend across
        // both legs at the center instead of picking a leg on the seam.
        const front = clamp((p[3 * i + 2] / unit - 40) / 60);
        const lift = 0.35 * front * clamp((940 - y) / 54);
        const left = 0.5 + 0.5 * Math.tanh(p[3 * i] / (unit * 100));
        joints.splice(4 * i, 4, hips, spine, leftUpperLeg, rightUpperLeg);
        weights.splice(4 * i, 4, 1 - blend - lift, blend, lift * left, lift * (1 - left));
      }
    }
    return baby ? bindEdge(a, (i) => p[i * 3 + 1] / unit - 990, 10) : a;
  }
  const sleeveless = cut === "Mesh";
  const sweater = cut === "Bardot",
    vneck = cut === "Diamond",
    loose = vneck || cut === "Mesh" || sweater;
  const sleeve = cut === "Raglan" ? 164 : vneck ? 257 : 0;
  for (let i = 0; i < p.length; i += 3) {
    const y = p[i + 1] / unit,
      x = Math.abs(p[i]) / unit;
    const low = clamp((1150 - y) / 200),
      arm = clamp((x - 150) / 100) * clamp((y - 1030) / 110);
    const ease = loose ? 0.09 : cut === "Longline" ? 0.045 : 0;
    p[i] *= 1 + ease * low;
    p[i + 2] *= 1 + ease * low + (sweater ? 0.12 : sleeve ? 0.045 : 0) * arm;
    p[i + 1] += unit * (y - 1220) * (sweater ? 0.14 : sleeve ? 0.04 : 0) * arm;
    if (!sleeveless && !sweater) {
      // Blend out the raised sleeve head and the groove either side of
      // the shoulder seam. Use bind coordinates so split UVs stay welded.
      const cap =
        clamp((x - 78) / 42) * clamp((300 - x) / 93) * clamp((y - 1228) / 38);
      const z = p[i + 2] / unit + 23;
      const crown =
        (rig === "Rimor" ? 1269 : 1283) -
        (x - 110) * 0.056 -
        0.008 * z * z -
        (cut === "Raglan" ? 0.002 * Math.max(0, x - 148) ** 2 : 0);
      p[i + 1] +=
        (cut === "Raglan" ? 0.42 : 0.79) * cap * (crown * unit - p[i + 1]);
    }
    if (cut === "Longline") p[i + 1] -= unit * 76 * low;

    if (cut === "Mock" && V(i / 3) < 210 && U(i / 3) > 383 && x < 85)
      p[i + 1] += unit * 9 * clamp((207 - V(i / 3)) / 31);
  }
  a = trim(
    a,
    (i) =>
      V(i) < 210 &&
      ((U(i) > 383 && Math.abs(p[i * 3]) < unit * 85 && cut !== "Mock") ||
        sleeveless ||
        U(i) < sleeve),
  );
  if (sweater || sleeveless || vneck || cut === "Raglan") {
    const p = a[0];
    a = bindEdge(
      a,
      (i) => {
        const x = Math.abs(p[3 * i]) / unit,
          y = p[3 * i + 1] / unit,
          z = p[3 * i + 2] / unit;
        if (sweater)
          return (
            1227 - y + clamp(x / 165) * 17 + clamp((x - 145) / 110) ** 2 * 113
          );
        const back = z < 0;
        if (vneck) {
          const front = clamp((z + 30) / 32);
          return (
            (1 - front) * (1280 + x * 0.34) + front * (1162 + x * 1.55) - y
          );
        }
        if (sleeveless) {
          const side = 122 - x + Math.max(0, 1280 - y) * 0.19;
          const arm = Math.max(side, 1104 - y);
          // One continuous scoop across the shoulder. Switching between two
          // parabolas at z=0 left a notch and pinched the binding on each side.
          const dz = z + 28;
          const front = clamp((dz + 22) / 32);
          const radius = Math.hypot(
            x, Math.max(0, dz) * 0.39, (y - 1295) * (1.45 - 1.05 * front),
          );
          // Match the apparent width of the tape through the shallow front arc.
          const neck = (radius - 55) /
            (1 + (0.25 - 0.7 * front) * (1 - clamp(x / 55)));
          return Math.min(neck, arm);
        }
        return (back ? 1280 + x * 0.34 : 1253 + (x * x) / 65) - y;
      },
      sweater ? 48 : cut === "Mesh" ? 13 : 9,
    );
  }
  if (vneck) fit[rig](cut, a);
  if (vneck)
    fasten(
      cut,
      unit * 850,
      a,
      a[5],
      [373, 413, 453, 493, 533, 573].map((y) => [512, y]),
    );
  return a;
}

function print(cut, colors, map, zone) {
  const size = 2048;
  const src =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 1024 1024">' +
    artwork(cut) +
    "</svg>";
  const data = new Resvg(src).render().pixels,
    zones = new Uint8Array(size * size);
  const rgb = colors.map((s) => s.match(/../g).map((v) => parseInt(v, 16)));
  for (let k = 0; k < zones.length; k++) {
    let i = k * 4,
      x = (k % size) / 2,
      y = ((k / size) | 0) / 2;
    const ink = Math.max(1, Math.round(data[i + 1] / 80));
    let light = data[i] / 150;
    if (
      cut === "Mesh" &&
      ink === 1 &&
      y < 620 &&
      Math.hypot(((x + 2 * Math.floor(y / 4)) % 4) - 2, (y % 4) - 2) < 0.85
    )
      light *= 0.73;
    if (["Mock", "Bardot", "Longline"].includes(cut)) {
      const u = y < 210 && Math.abs(x - 512) > 130 ? y : x;
      if (y < 620 && ink === 1)
        light *=
          1 +
          0.044 *
            Math.cos(u * 1.26) *
            (cut === "Longline" ? Math.cos(y * 1.25) : 1);
      if (cut === "Bardot" && ink === 2 && y > 700)
        light *= 1 + 0.073 * Math.cos(y * 0.91);
    }
    zones[k] = ink;
    for (let c = 0; c < 3; c++)
      data[i + c] = Math.min(255, Math.round(rgb[ink - 1][c] * light));
  }
  emit(map, encode({ width: size, height: size, channels: 4, data }));
  emit(zone, encode({ width: size, height: size, channels: 1, data: zones }));
}
const fit = {}, torso = {};
for (const rig of ["Astrid", "Rimor"]) {
  const model = await loadRig(lib, load, rig);
  fit[rig] = openingFit(model, rig === "Rimor" ? 0.00117 : 0.001);
  const { doc } = model;
  const skin = doc.skins[doc.nodes.find(n => n.name === "Body" && n.mesh != null).skin];
  const joint = name => skin.joints.indexOf(doc.extensions.VRMC_vrm.humanoid.humanBones[name].node);
  torso[rig] = Object.fromEntries(
    ["hips", "spine", "leftUpperLeg", "rightUpperLeg"].map(name => [name, joint(name)]),
  );
  if (Math.min(...Object.values(torso[rig])) < 0) throw Error("Missing torso joint");
}
for (const [cut, label, src, palette] of tops) {
  const id = "Tops-" + cut,
    map = id + ".png",
    part = { map },
    colors = palette.split(" ");
  if (
    process.argv.length > 2 &&
    process.argv.slice(2).some((a) => !a.startsWith("--")) &&
    !process.argv.includes(cut)
  )
    continue;
  const maskFrom = cut === "Raglan" ? "150" : cut === "Diamond" ? "Field" : src;
  const mask = ["Baby", "Cutoff", "Bardot", "Mesh"].includes(cut)
    ? []
    : rows.find((r) => r.id === "Tops-" + maskFrom).mask;
  const row = {
    id,
    slot: "Tops",
    label,
    sleeveEase: ["Mesh", "Cutoff"].includes(cut)
      ? 0
      : cut === "Diamond"
        ? 0.42
        : cut === "Baby" || cut === "Aloha"
          ? 0.48
          : 0.7,
    skipOutline:
      src === "Henley" || cut === "Cutoff" || cut === "Baby" || cut === "Aloha",
    parts: [part],
    mask,
    layers: [],
    zone: { key: id + ".0", file: "zones/" + map },
    dyes: colors.map((color, i) => ({
      color: "#" + color,
      key: id + ".0." + ["primary", "secondary", "tertiary"][i],
    })),
  };
  for (const rig of ["Astrid", "Rimor"]) {
    const a = tailor(cut, src, rig),
      file = id + "-0" + rig + ".bin";
    if (["Mesh", "Cutoff", "Bardot"].includes(cut))
      fit[rig](cut, a);
    if (cut === "Mesh") {
      // Project the chest print after fitting. The source UVs bunch up
      // along the centerline, pinching the central star and both numerals.
      const [pos, , uv] = a;
      const unit = rig === "Rimor" ? 0.00117 : 0.001;
      for (let i = 0; i < pos.length / 3; i++) {
        // Flatten the last bit of the Henley's raised collar above the shoulder.
        const y = pos[3 * i + 1] / unit;
        const shoulder = rig === "Rimor" ? 1274 : 1280;
        if (y > shoulder && Math.abs(pos[3 * i]) < 90 * unit)
          pos[3 * i + 1] = unit * (shoulder + 5 * Math.tanh((y - shoulder) / 5));
        const u = uv[2 * i] * 1024, v = uv[2 * i + 1] * 1024;
        const blend = clamp((622 - v) / 130) * clamp((v - 312) / 32) *
          clamp((122 - Math.abs(u - 512)) / 52);
        if (blend > 0) {
          uv[2 * i] += blend * (512 + pos[3 * i] * 0.88 / unit - u) / 1024;
          const chest = clamp((390 - v) / 18) * clamp((v - 330) / 22);
          const projected = 364 + (1154 - pos[3 * i + 1] / unit) * 0.82;
          uv[2 * i + 1] += blend * chest * (projected - v) / 1024;
        }
      }
    }
    if (!a.every((stream) => stream.every(Number.isFinite)))
      throw Error("Invalid mesh " + file);
    emit(
      file,
      Buffer.concat(a.map((arr, i) => Buffer.from(new types[i](arr).buffer))),
    );
    part[rig] = { file, n: a[0].length / 3, count: a[5].length };
  }
  print(cut, colors, map, row.zone.file);
  const ix = rows.findIndex((r) => r.id === id);
  if (
    !write &&
    (JSON.stringify(rows[ix]) !== JSON.stringify(row) ||
      lib.solar[map] !== "pieces/" + map)
  )
    throw Error(id);
  rows[ix < 0 ? rows.length : ix] = row;
  lib.solar[map] = "pieces/" + map;
  console.log(id);
}
if (write) {
  fs.writeFileSync(dir + "pieces/index.json", JSON.stringify(rows));
  fs.writeFileSync(dir + "index.json", JSON.stringify(lib));
}
