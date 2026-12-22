// node tools/bake-patterns.mjs [--write]. Uses the same local resvg as bake-uniforms.
import fs from "node:fs";
import { dirname } from "node:path";
import { createRequire } from "node:module";
import { encode } from "fast-png";
import { noiseTable } from "./camouflage.mjs";
import { clothArt } from "./cloth-art.mjs";
import { drawTrousers } from "./trousers.mjs";
import { draft } from "./uniforms.mjs";
import { rainPrint } from "./field-gear.mjs";
import { packShell } from "./pack-prints.mjs";
import { prints, printCuts, printFile } from "../src/patterns.js";

const { Resvg } = createRequire(
  new URL("../exports/shirt-tools/bake.cjs", import.meta.url),
)("@resvg/resvg-js");
const write = process.argv.includes("--write");
function save(file, data, size, channels = 1) {
  const dest = "public/library/" + file;
  const png = encode({ width: size, height: size, data, channels, depth: 8 });
  if (write) {
    fs.mkdirSync(dirname(dest), { recursive: true });
    fs.writeFileSync(dest, png);
  } else if (!fs.readFileSync(dest).equals(png)) throw Error("Changed " + dest);
}

// Two bits for the dye channel, six for the light level. Zero retains
// the item's unprinted hardware, seams, hook-and-loop and patches.
const ink = (zone, tone = 1) =>
  (Math.min(63, Math.max(1, Math.round(tone * 40))) << 2) | zone;
function design(style, seed) {
  const n = noiseTable(seed);
  const digital = style.endsWith("Digital");
  const cell = style === "urbanDigital" ? 8 : style === "desertDigital" ? 6 : 5;
  return (x, y) => {
    if (digital) {
      const u = Math.floor(x / cell),
        v = Math.floor(y / cell);
      const torn = n(u, v),
        layer = n(u / 9, v / 6) + 0.58 * n(u / 3, v / 3) + 0.35 * torn;
      const accent = n(u / 6 + 74, v / 5) + 0.5 * n(u / 2, v / 2);
      if (accent > 0.63) return ink(3, accent > 0.93 ? 0.66 : 1);
      if (layer > 0.12) return ink(2, layer > 0.77 ? 0.82 : 1);
      if (layer < -0.64) return ink(1, 1.13);
      return accent < -0.57 ? ink(2, 1.19) : ink(1);
    }
    const u = x + 24 * n(x / 55, y / 33) + 6 * n(y / 12, x / 14);
    const v = y + 14 * n(x / 50, y / 33) + 3 * n(x / 11, y / 9);
    const broad = n(u / 88, v / 49),
      mid = n(u / 50, v / 30 + 82),
      small = n(u / 18, v / 13);
    if (style === "tiger") {
      const bend =
        y + 13 * n(x / 90, y / 40) + 5 * n(x / 28, y / 11) + 1.5 * small;
      const stripe = n(x / 90, bend / 9) + 0.5 * n(x / 36, bend / 6);
      if (stripe > 0.33) return ink(3, stripe > 0.84 ? 0.72 : 1);
      if (stripe > 0.16 || mid + 0.4 * small < -0.51) return ink(1);
      return ink(2, broad > 0.25 ? 1.16 : 0.93);
    }
    if (style === "fleck") {
      // Rounded flecks group into larger five-tone masses.
      const dot = n(x / 7, y / 7) + 0.32 * n(x / 4, y / 4);
      const m = mid + 0.6 * small + dot * 0.79;
      if (m > 0.85) return ink(2, 0.43);
      if (m > 0.36) return ink(3);
      if (broad + 0.6 * small - dot * 0.65 > 0.3) return ink(1);
      return ink(2, m < -0.53 ? 1.3 : 0.85);
    }
    if (style === "desert") {
      const ribbon = mid + 0.3 * small;
      if (ribbon > 0.63 && broad < 0.4) return ink(3);
      return broad + 0.3 * mid > 0.18 ? ink(2) : ink(1);
    }
    if (style === "arctic") {
      const frost = mid + 0.4 * small + 0.16 * n(x / 7, y / 6);
      if (frost > 0.83) return ink(3);
      if (broad + 0.3 * frost > 0.44) return ink(2);
      return ink(1, broad < -0.3 ? 1.05 : 1);
    }
    if (small * 0.37 + mid > 0.66) return ink(3, 0.47);
    if (broad - 0.55 * mid > 0.35) return ink(3);
    return mid + 0.28 * small > -0.21 ? ink(2) : ink(1, 1.1);
  };
}

const size = 2048;
const side = 2048;
const plates = Object.keys(prints).map((style, i) => {
  const sample = design(style, 5927 + i * 141);
  const plate = new Uint8Array(side * side);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) plate[y * side + x] = sample(x, y);
  return [style, plate];
});
function swatch(style, sample, colors) {
  const preview = new Uint8Array(192 * 192 * 3);
  const rgb = colors.map((c) => c.match(/\w\w/g).map((x) => parseInt(x, 16)));
  for (let i = 0; i < 192 * 192; i++) {
    const code = sample((i % 192) * 2, Math.floor(i / 192) * 2);
    for (let k = 0; k < 3; k++)
      preview[3 * i + k] = Math.min(
        255,
        Math.round((rgb[(code & 3) - 1][k] * (code >> 2)) / 40),
      );
  }
  save("patterns/" + style + ".png", preview, 192, 3);
}
for (const [name, plate] of plates)
  swatch(name, (x, y) => plate[y * side + x], prints[name].slice(1));

const [left, top, width, height] = packShell.map((n) => n * 2);
function artwork(cut) {
  if (cut === "Assault") return null;
  const art = clothArt();
  if (cut === "Bloused") drawTrousers(cut, art);
  const paths = cut === "Bloused" ? art.svg() : draft(cut);
  return new Resvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 1024 1024">' +
      paths +
      "</svg>",
  ).render().pixels;
}

// Map to a shared print space. Account for the turned sleeves, the
// poncho's curved hem and the pack's separate shell atlas.
const at = (u, v) =>
  (Math.floor(v + 256) & 2047) * side + (Math.floor(u + 768) & 2047);
// Join the last few columns with the opposite edge along an uneven
// seam. Use discrete inks here so the digital prints stay crisp.
for (const [name, plate] of plates) {
  const map = new Uint8Array(512 * 512);
  const edge = noiseTable(401);
  for (let y = 128; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      const u = x > 484 + 19 * edge(2, y / 14) ? x - 512 : x;
      map[y * 512 + x] = plate[at(u * 1.75, y * 1.25)];
    }
  save(printFile("hat", name), map, 512);
}
for (const id of printCuts) {
  const cut = id.split("-")[1],
    art = artwork(cut);
  const coords = new Int32Array(size * size).fill(-1),
    tone = new Uint8Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const px = i % size,
      py = Math.floor(i / size),
      x = (px + 0.5) / 2,
      y = (py + 0.5) / 2;
    if (art && (art[i * 4 + 1] >= 40 || !art[i * 4 + 3])) continue;
    let light = art ? art[4 * i] / 150 : 1;
    if (cut === "Assault") {
      if (
        px < left - 6 ||
        px >= left + width + 6 ||
        py < top - 6 ||
        py >= top + height + 6
      )
        continue;
      coords[i] = at((px - left) * 0.59, (py - top) * 0.59);
      light *= 1 + 0.02 * Math.sin(px * 0.038) + 0.024 * Math.cos(py * 0.021);
    } else if (cut === "Rain") {
      coords[i] = rainPrint(at, x, y);
      if (y < 590)
        light *= 0.96 + 0.105 * Math.cos((x - 512) * 0.088 + y * 0.002);
    } else if (cut === "Bloused") {
      if (y >= 971) continue;
      coords[i] = at(x, y);
    } else {
      if (y > 586 && y <= 621) continue;
      coords[i] = y < 210 ? at(y * 1.5, x * 1.48) : at(x * 1.5, y * 1.48);
    }
    tone[i] = Math.min(255, Math.round(light * 100));
  }
  for (const [style, plate] of plates) {
    const map = new Uint8Array(coords.length);
    for (let i = 0; i < map.length; i++) {
      if (coords[i] < 0) continue;
      const code = plate[coords[i]];
      map[i] =
        tone[i] === 100 ? code : ink(code & 3, ((code >> 2) * tone[i]) / 4000);
    }
    save(printFile(id, style), map, size);
  }
  console.log(id);
}
