import { pathToFileURL } from "node:url";
import { types, readBlock, trim } from "./garment-block.mjs";
import { fasten } from "./fasten.mjs";
import {
  rainCape,
  shoulderPanels,
  rainPrint,
  mantleSpan,
} from "./field-gear.mjs";
// npm install --prefix exports/shirt-tools --no-save --package-lock=false @resvg/resvg-js@2.6.2
// node tools/bake-uniforms.mjs [--write] checks or regenerates the fitted pieces.
import fs from "node:fs";
import { createRequire } from "node:module";
import { encode } from "fast-png";
import { Vector3 } from "three";
import { loadRig } from "../src/rig.js";
import { stream } from "../src/fit.js";
import { uniforms, draft } from "./uniforms.mjs";
import { camouflage } from "./camouflage.mjs";
const { Resvg } = createRequire(
  new URL("../exports/shirt-tools/bake.cjs", import.meta.url),
)("@resvg/resvg-js");
const root = "public/library/",
  catalog = "pieces/index.json",
  load = (file) => fs.readFileSync(root + file),
  lib = JSON.parse(load("index.json")),
  rows = JSON.parse(load(catalog)),
  write = process.argv.includes("--write");
function output(file, bytes) {
  if (write) fs.writeFileSync(root + "pieces/" + file, bytes);
  else if (!load("pieces/" + file).equals(bytes))
    throw Error("Changed " + file);
}
function rng() {
  let state = 3017;
  return () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const clamp = (x) => Math.max(0, Math.min(1, x));
const block = (id, rig) => readBlock(rows, load, id, rig);
function tailored(cut, src, rig) {
  if (cut === "Ghillie") return ghillie(rig);
  if (cut === "Rain") return rainCape(rig, JSON.parse(load(lib.rigs[rig])));
  let a = block(src, rig);
  if (cut === "Aviator") a = trim(a, (i) => a[2][i * 2 + 1] > 0.665);
  const [pos, norm, uv] = a,
    unit = rig === "Astrid" ? 0.001 : 0.00117;
  const u = (i) => Math.round(1024 * Math.min(uv[i * 2], 1 - uv[i * 2])),
    v = (i) => Math.round(1024 * uv[i * 2 + 1]);
  if (cut === "Rolled" || cut === "Sleeveless") {
    const bare = cut === "Sleeveless";
    // Retain the armhole seam on the torso island. Reuse complete sleeve rings
    // for the roll, pulling its edge away from the bicep.
    for (let i = 0; i < uv.length / 2; i++) {
      if (bare || v(i) > 209 || u(i) >= 382) continue;
      const lift = { 244: 0, 256: 5, 271: 5, 290: 0 }[u(i)] || 0;
      for (let j = 3 * i; j < 3 * i + 3; j++) pos[j] += unit * lift * norm[j];
      if (u(i) === 244)
        pos[3 * i] =
          Math.sign(pos[3 * i]) *
          unit *
          (302 + 0.34 * (Math.abs(pos[3 * i]) / unit - 307));
    }
    a = trim(
      a,
      (i) =>
        v(i) < 210 && (bare ? Math.abs(pos[3 * i]) > unit * 84 : u(i) < 244),
    );
  }
  if (
    cut === "Shell" ||
    cut === "Fleece" ||
    cut === "Uniform" ||
    cut === "OCP"
  ) {
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1] / unit,
        x = Math.abs(pos[i]) / unit;
      const ease = clamp((1280 - y) / 122) * clamp((216 - x) / 68);
      const width = cut === "Shell" ? 0.125 : 0.089;
      pos[i] *= 1 + width * ease;
      pos[i + 2] *= 1 + width * ease;
      if (cut === "Shell") pos[i + 1] += unit * clamp((920 - y) / 55) * -28;
      if (v(i / 3) < 209 && u(i / 3) > 385 && x < 85)
        pos[i + 1] +=
          unit * (cut === "Fleece" ? 14 : 8) * clamp((206 - v(i / 3)) / 30);
    }
  }
  if (cut === "Uniform" || cut === "OCP") {
    shoulderPanels(a, unit);
    fasten(
      cut,
      unit * 1000,
      a,
      a[5],
      [300, 343, 386, 429, 472, 515, 558].map((y) => [512, y]),
    );
  }
  if (cut === "Patrol") {
    // Lay the pocket and flap out in chest space. The stock atlas packs
    // the fullest part of the chest into a few short, uneven UV rows.
    // Fade out before the side seam, collar and central button placket.
    for (let i = 0; i < uv.length / 2; i++) {
      const x = pos[3 * i] / unit, y = pos[3 * i + 1] / unit;
      if (pos[3 * i + 2] < 0 || u(i) < 365 || v(i) < 290 || v(i) > 500) continue;
      const k = clamp((u(i) - 365) / 46) * clamp((501 - u(i)) / 11) *
        clamp((v(i) - 290) / 31) * clamp((500 - v(i)) / 60);
      uv[2 * i] += k * ((512 + 0.91 * x) / 1024 - uv[2 * i]);
      uv[2 * i + 1] += k * ((370 + (1145 - y) * 0.96) / 1024 - uv[2 * i + 1]);
    }
    fasten(cut, unit * 795, a, a[5], [
      [512, 389],
      [512, 425],
      [512, 462],
      [512, 499],
      [512, 536],
      [455, 370],
      [569, 370],
    ]);
  }
  if (cut === "Aviator") {
    const b = block("Bottoms-Bloused", rig);
    const rampHeight = (y) => clamp((1220 - y) / 52);
    // Ease the coverall over the waistband. Use one material with two
    // atlas regions so a dye follows both halves of the suit.
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1] / unit;
      const t = clamp((1030 - y) / 94);
      // Straighten the zip and waistband on the final fitted front, keeping
      // the shoulder and armhole islands on their native block.
      const k = i / 3;
      if (v(k) > 215) {
        const side =
          clamp((145 - Math.abs(pos[i]) / unit) / 50) *
          clamp(pos[i + 2] / unit / 50);
        const facing = side * rampHeight(y);
        uv[2 * k] +=
          facing * ((512 + (pos[i] / unit) * 0.79) / 1024 - uv[2 * k]);
        const blend = Math.max(facing, rampHeight(y) * clamp((1060 - y) / 80));
        uv[2 * k + 1] +=
          blend * ((380 + (1128 - y) * 0.79) / 1024 - uv[2 * k + 1]);
      }
      pos[i] *= 1 + 0.065 * t;
      pos[i + 2] *= 1 + 0.054 * t;
      pos[i + 1] += unit * clamp((1000 - y) / 142) * 54;
    }
    const offset = pos.length / 3;
    for (let i = 1; i < uv.length; i += 2) uv[i] *= 0.59;
    for (let i = 1; i < b[2].length; i += 2) b[2][i] = 0.59 + b[2][i] * 0.41;
    b[5] = b[5].map((i) => i + offset);
    b.forEach((arr, i) => a[i].push(...arr));
  }
  return a;
}
function print(cut, map, mask, palette) {
  const size = cut === "Ghillie" ? 512 : 2048,
    flight = cut === "Aviator",
    rand = rng();
  const art = flight
    ? '<g transform="scale(1 .59)">' +
      draft(cut) +
      '</g><g transform="translate(0 604.16) scale(1 .41)">' +
      draft(cut, true) +
      "</g>"
    : cut === "Ghillie"
      ? ""
      : draft(cut);
  const data = new Resvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 1024 1024">' +
      art +
      "</svg>",
  ).render().pixels;
  const field = cut === "OCP" || cut === "Uniform",
    zones = new Uint8Array(size * size),
    camo = camouflage(cut !== "Rain");
  for (let i = 0; i < zones.length; i++) {
    const x = (((i % size) + 0.5) * 1024) / size,
      y = ((Math.floor(i / size) + 0.5) * 1024) / size,
      k = 4 * i;
    if (
      cut !== "Rain" &&
      cut !== "Ghillie" &&
      (flight
        ? (y > 577 * 0.59 && y < 604.16) || y > 604.16 + 971 * 0.41
        : y > 586 &&
          !(field && y > 621) &&
          !(cut === "Patrol" && y > 680 && y < 840))
    ) {
      data.fill(0, k, k + 4);
      continue;
    }
    let dye = Math.round(data[k + 1] / 80),
      tone = data[k] / 150;
    if (cut === "Ghillie") {
      dye = 1 + Math.floor((x * 3) / 1024);
      const s = ((x * 3) / 1024) % 1;
      tone =
        0.83 +
        (0.22 * y) / 1024 +
        (s > 0.48 && s < 0.52 ? 0.17 : s > 0.5 ? 0.1 : 0) +
        0.045 * rand();
      data[k + 3] = 255;
    } else if (!dye && (field || cut === "Rain")) {
      const scale = cut === "OCP" ? 1 : 0.83;
      let [d, t] =
        cut === "Rain" ? rainPrint(camo, x, y) : camo(x * scale, y * scale);
      dye = d;
      tone *= t;
    } else if (!dye) dye = 1;
    if (cut === "Fleece" && dye === 1) tone *= 1 + 0.085 * (rand() - 0.5);
    if (cut === "Rain" && dye === 1)
      tone *= 1 - 0.085 * Math.abs(Math.sin((x - 512) * 0.032 + y * 0.001));
    if (cut === "Rain" && y < 590)
      tone *= 0.96 + 0.105 * Math.cos((x - 512) * 0.088 + y * 0.002);
    if (field && y > 720 && (x < 322 || x > 702)) tone *= 0.93 + 0.14 * rand();
    zones[i] = dye;
    for (let c = 0; c < 3; c++)
      data[k + c] = Math.min(255, Math.round(palette[dye - 1][c] * tone));
  }
  output(map, encode({ width: size, height: size, channels: 4, data }));
  output(mask, encode({ width: size, height: size, channels: 1, data: zones }));
}
// Draft directly on the skin UV islands. A close-fitting base layer can
// then sit beneath even tight shirts without a second intersecting mesh.
async function undershirt(map, color) {
  const m = await loadRig(lib, load, "Astrid"),
    { doc } = m;
  const body = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const p = doc.meshes[body.mesh].primitives.find((p) =>
    doc.materials[p.material].name.includes("_Body_00_SKIN"),
  );
  const pos = stream(m, p.attributes.POSITION),
    uv = stream(m, p.attributes.TEXCOORD_0),
    tri = stream(m, p.indices);
  const size = 2048,
    data = new Uint8Array(size * size * 4);
  const point = (i) => new Vector3().fromArray(pos, 3 * i).multiplyScalar(1000);
  for (let k = 0; k < tri.length; k += 3) {
    let [a, b, c] = tri.slice(k, k + 3),
      A = point(a),
      B = point(b),
      C = point(c);
    if (Math.max(A.y, B.y, C.y) < 860) continue;
    let [x, y] = uv.slice(2 * a, 2 * a + 2).map((q) => q * size),
      dx = uv[2 * b] * size - x,
      dy = uv[2 * b + 1] * size - y,
      ex = uv[2 * c] * size - x,
      ey = uv[2 * c + 1] * size - y;
    const det = dx * ey - dy * ex;
    if (Math.abs(det) < 0.01) continue;
    for (
      let j = Math.max(0, Math.floor(y + Math.min(0, dy, ey)) - 1);
      j <= Math.min(size - 1, y + Math.max(0, dy, ey) + 1);
      j++
    )
      for (
        let i = Math.max(0, Math.floor(x + Math.min(0, dx, ex)) - 1);
        i <= Math.min(size - 1, x + Math.max(0, dx, ex) + 1);
        i++
      ) {
        let v = ((i + 0.5 - x) * ey - (j + 0.5 - y) * ex) / det,
          w = ((j + 0.5 - y) * dx - (i + 0.5 - x) * dy) / det;
        if (v < -0.04 || w < -0.04 || v + w > 1.04) continue;
        let P = A.clone()
          .multiplyScalar(1 - v - w)
          .addScaledVector(B, v)
          .addScaledVector(C, w);
        const rim = Math.min(
          277 - Math.abs(P.x),
          P.y - 877,
          Math.hypot(P.x, (P.z + 19) * 0.75, (P.y - 1317) * 0.95) - 64,
          1309 - P.y,
        );
        if (rim < 0) continue;
        let tone =
          rim < 2
            ? 0.68
            : rim < 10
              ? 0.85
              : rim < 12
                ? 0.6
                : rim < 14
                  ? 1.1
                  : 1;
        data.set(
          [...color.map((q) => Math.round(q * tone)), 255],
          4 * (j * size + i),
        );
      }
  }
  // Bleed the base fabric past UV seams to cover bilinear sampling.
  for (let pass = 0; pass < 3; pass++) {
    const src = data.slice();
    for (let k = size * 4; k < data.length - 4 * size; k += 4) {
      if (src[k + 3]) continue;
      for (const d of [-4, 4, -4 * size, 4 * size]) {
        if (!src[k + d + 3]) continue;
        data.set(src.subarray(k + d, k + d + 4), k);
        break;
      }
    }
  }
  output(map, encode({ width: size, height: size, channels: 4, data }));
}

// Open hood and shoulder mantle. Each strip has a raised spine and a
// taper, with its root weighted to the same joint as the underlying row.
function ghillie(rig) {
  const { doc, scalp } = JSON.parse(load(lib.rigs[rig]));
  const skin =
    doc.skins[doc.nodes.find((n) => n.name === "Body" && n.mesh != null).skin];
  function joint(name, side = "C") {
    const j = skin.joints.findIndex(
      (i) => doc.nodes[i].name === "J_Bip_" + side + "_" + name,
    );
    if (j < 0) throw Error(name);
    return j;
  }
  const skull = joint("Head"),
    chest = joint("UpperChest"),
    left = joint("UpperArm", "L"),
    rightArm = joint("UpperArm", "R"),
    scale = rig === "Rimor" ? 0.00117 : 0.001;
  const radius = scalp.max[0] / scale,
    top = scalp.max[1] / scale,
    center = (scalp.max[2] + scalp.min[2]) / (2 * scale);
  const a = [[], [], [], [], [], []],
    rand = rng(),
    { sin, cos, PI } = Math;
  function patch(cols, lines, bone, dye, fn) {
    const base = a[0].length / 3;
    for (let j = 0; j <= lines; j++)
      for (let i = 0; i <= cols; i++) {
        const u = i / cols,
          v = j / lines,
          [P, N, , arm = 0] = fn(u, v);
        a[0].push(...P.multiplyScalar(scale).toArray());
        a[1].push(...N.normalize().toArray());
        a[2].push((dye + 0.04 + 0.92 * u) / 3, 0.96 - 0.92 * v);
        a[3].push(bone, arm ? (P.x > 0 ? left : rightArm) : 0, 0, 0);
        a[4].push(1 - arm, arm, 0, 0);
        if (!i || !j) continue;
        const k = base + j * (cols + 1) + i;
        a[5].push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1);
      }
  }
  for (const hood of [true, false]) {
    const bone = hood ? skull : chest;
    function cloth(u, t) {
      const spread = hood ? 0.95 * clamp((t - 0.21) / 0.12) : 0,
        angle = spread + u * 2 * (PI - spread);
      const cap = (Math.min(1, t / 0.39) * PI) / 2;
      const y = hood
        ? top + 28 - 103 * (1 - cos(cap)) - Math.max(0, t - 0.39) * 287
        : 1326 - 305 * t;
      const x = hood
        ? (radius + 30 + 12 * t) * sin(cap)
        : 111 + 146 * Math.sin(Math.min(1, t * 1.32) * 1.53);
      const z = hood ? (radius + 52 + 9 * t) * sin(cap) : 119 + 49 * t;
      const fold = 4 * sin(angle * 11 + t * 2);
      const P = new Vector3(
        sin(angle) * (x + fold),
        y + fold,
        cos(angle) * (z + fold) + (hood ? center : -9),
      );
      const N = new Vector3(
        sin(angle) * (hood ? sin(cap) : 0.7),
        hood ? cos(cap) : 1.6 - 1.48 * Math.min(1, t * 1.4),
        cos(angle) * (hood ? sin(cap) : 1),
      ).normalize();
      if (hood) {
        // Gather the bottom edge above the shoulder seam on either side.
        P.y += Math.max(0, 1320 - P.y) * Math.abs(sin(angle)) ** 3;
        return [P, N, angle, 0];
      }
      const { lift, arm, roof } = mantleSpan(angle, t);
      P.x += sin(angle) * lift * (111 + 238 * t - x);
      // Ease over the raised shoulder pocket, then taper toward the elbow.
      P.y += lift * (roof - y + 10 * Math.exp(-(((t - 0.38) / 0.19) ** 2)));
      P.z += cos(angle) * lift * 115 * Math.min(1, t * 5);
      P.z += 33 * clamp((cos(angle) - 0.45) / 0.28) * clamp((t - 0.14) / 0.25);
      N.lerp(new Vector3(0, 1, 2.6 * cos(angle)).normalize(), lift).normalize();
      return [P, N, angle, arm];
    }
    patch(44, 16, bone, 1, cloth);
    const layers = 10;
    for (let j = 0; j < layers; j++) {
      const t = (j + 0.35) / layers,
        count = hood
          ? Math.round(26 * Math.min(1, t * 3))
          : Math.round(24 + t * 19);
      for (let i = 0; i < count; i++) {
        const u = (i + 0.12 + 0.72 * rand()) / count;
        const [P, N, theta, arm] = cloth(u, t + 0.045 * (rand() - 0.5));
        const right = new Vector3(cos(theta), 0, -sin(theta));
        const down = right.clone().cross(N).normalize();
        const width = 9 + rand() * 15,
          length = (35 + rand() * 43) * (hood && cos(theta) > 0.45 ? 0.52 : 1);
        const sway = (rand() - 0.5) * 35,
          dye = rand() < 0.39 ? 0 : rand() < 0.55 ? 1 : 2;
        patch(2, 3, bone, dye, (s, v) => {
          const side = s * 2 - 1,
            amount = side * width * [0.53, 1, 0.76, 0.03][Math.round(v * 3)];
          const step = length * v;
          const point = P.clone()
            .addScaledVector(right, amount + sway * v * v)
            .addScaledVector(down, step)
            .addScaledVector(
              N,
              (5 + 13 * v + 5 * sin(v * PI) - 4 * Math.abs(side)) *
                (1 - 0.5 * arm),
            );
          if (!hood) {
            // Lay the neck fringe flat against the mantle instead of
            // projecting the tips sideways past the shoulder seam.
            point.y -= v * v * (18 - 10 * arm + 20 * clamp(1 - t * 5));
            // Long tips from the neckline can otherwise sink below
            // the shoulder panel even when their roots clear the pocket.
            if (Math.abs(point.x) > 145 && Math.abs(point.z) < 72)
              point.y = Math.max(point.y, 1305 - 13 * t);
          } else if (point.y < 1315) {
            // The last row falls over the collar, clear of the upper arms.
            const side = clamp((Math.abs(point.x) - 66) / 45);
            point.y += side * (1315 - point.y) * 0.88;
          }
          return [
            point,
            N.clone()
              .addScaledVector(right, 0.4 * side)
              .addScaledVector(down, -0.17),
            theta,
            arm,
          ];
        });
      }
    }
  }
  return a;
}

export async function bakeUniforms(only) {
  for (const [cut, slot, label, src, colors] of uniforms) {
    if (only && cut !== only) continue;
    const id = slot + "-" + cut,
      map = id + ".png",
      row = { id, slot, label, parts: [], mask: [], layers: [] };
    const palette = colors
      .split(" ")
      .map((c) => c.match(/../g).map((v) => parseInt(v, 16)));
    if (cut === "Service") {
      await undershirt(map, palette[0]);
      row.layers = [map];
      row.dyes = [{ key: id + ".layer", color: "#" + colors }];
    } else {
      const part = { map };
      for (const rig of ["Rimor", "Astrid"]) {
        const arrays = tailored(cut, src, rig);
        const file = id + "-0" + rig + ".bin";
        output(
          file,
          Buffer.concat(
            arrays.map((s, i) => Buffer.from(new types[i](s).buffer)),
          ),
        );
        part[rig] = { file, n: arrays[0].length / 3, count: arrays[5].length };
      }
      row.parts.push(part);
      if (src && cut !== "Sleeveless")
        row.mask = rows.find(
          (r) => r.id === (cut === "Rolled" ? "Tops-Polo" : src),
        ).mask;
      row.zone = { key: id + ".0", file: "zones/" + map };
      row.dyes = colors.split(" ").map((color, i) => ({
        color: "#" + color,
        key: id + ".0." + ["primary", "secondary", "tertiary"][i],
      }));
      print(cut, map, row.zone.file, palette);
    }
    const index = rows.findIndex((p) => p.id === id);
    if (
      !write &&
      (JSON.stringify(rows[index]) !== JSON.stringify(row) ||
        lib.solar[map] !== "pieces/" + map)
    )
      throw Error(id);
    rows[index < 0 ? rows.length : index] = row;
    lib.solar[map] = "pieces/" + map;
    console.log(id);
  }
  if (write) {
    fs.writeFileSync(root + catalog, JSON.stringify(rows));
    fs.writeFileSync(root + "index.json", JSON.stringify(lib));
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await bakeUniforms();
