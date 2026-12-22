// node tools/bake-field-kit.mjs compares the generated meshes, RGB maps,
// dye zones and catalog entries. --stage writes a review set to exports/.
// Catalog thumbnails are rendered separately in the VRM viewer.
import fs from "node:fs";
import { dutyUpper, dutyArt } from "./duty-boots.mjs";
import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { encode } from "fast-png";
import { stream } from "../src/fit.js";
import { loadRig } from "../src/rig.js";

// As with bake-shirts.mjs, install the optional renderer outside the app:
// npm install --prefix exports/shirt-tools --no-save --package-lock=false @resvg/resvg-js@2.6.2
import { createRequire } from "node:module";
const requireRenderer = createRequire(
  new URL("../exports/shirt-tools/bake.cjs", import.meta.url),
);
if (!fs.existsSync("exports/shirt-tools/node_modules/@resvg/resvg-js"))
  throw Error(
    "Install the optional renderer with npm install --prefix exports/shirt-tools --no-save --package-lock=false @resvg/resvg-js@2.6.2",
  );
const root = "public/library/",
  dir = root + "pieces/";
const stage =
  process.argv[2] === "--stage"
    ? fs.mkdtempSync("exports/field-kit-") + "/"
    : null;
if (stage) fs.mkdirSync(stage + "zones");
function emit(name, bytes) {
  if (stage) fs.writeFileSync(stage + name, bytes);
  else if (!fs.readFileSync(dir + name).equals(Buffer.from(bytes)))
    throw Error("Changed " + name);
}
const read = (file) => new Uint8Array(fs.readFileSync(root + file));
const lib = JSON.parse(fs.readFileSync(root + "index.json"));
const clamp = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const pow = (x, e) => Math.sign(x) * Math.abs(x) ** e;
const tau = 2 * Math.PI;
// Each of the three dye channels has eight tones, from the dark recesses
// through to edge highlights. The right half includes stitched tape.
const tones = [0.36, 0.56, 0.72, 0.86, 1, 1.15, 1.4, 1.9];
function atlas(map, zone, palette) {
  const width = 512,
    height = 768;
  const data = new Uint8Array(width * height * 3),
    ids = new Uint8Array(width * height);
  const colors = palette.map((c) =>
    c
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16)),
  );
  for (let y = 0; y < height; y++) {
    const shade = Math.floor(y / 32),
      k = Math.floor(shade / 8);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      ids[i] = k + 1;
      const d = Math.abs((y % 32) - 15.5);
      let light = tones[shade % 8];
      if (x > 256) {
        if (d > 10) light *= 0.61;
        else if (d > 8) light *= 1.25;
        else if (d > 6 && x % 8 < 5) light *= 0.63;
        else if (d > 5 && x % 8 < 5) light *= 1.28;
        else if (x % 4 === (y % 2) * 2) light *= 0.96;
      }
      for (let c = 0; c < 3; c++)
        data[i * 3 + c] = Math.min(255, Math.round(colors[k][c] * light));
    }
  }
  emit(map, encode({ width, height, channels: 3, data }));
  emit(zone.file, encode({ width, height, channels: 1, data: ids }));
}

function surface(map, zone, palette, paint) {
  const { Resvg } = requireRenderer("@resvg/resvg-js");
  const width = 2048,
    height = 2048;
  // Draw panels in physical millimetres. Each channel encodes a different
  // fabric, with its brightness carrying the illustrated folds and stitches.
  const color = (k, value) =>
    "rgb(" +
    [0, 1, 2]
      .map((c) => (c === k ? Math.min(255, Math.round(128 * value)) : 0))
      .join(",") +
    ")";
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 300 300" stroke-linecap="round" stroke-linejoin="round">';
  const group = (transform) => {
    svg += '<g transform="' + transform + '">';
  };
  const end = () => {
    svg += "</g>";
  };
  const fill = (d, k = 0, l = 1) => {
    svg += '<path d="' + d + '" fill="' + color(k, l) + '"/>';
  };
  const line = (d, k, l, w = 0.5, dash = "") => {
    svg +=
      '<path d="' +
      d +
      '" fill="none" stroke="' +
      color(k, l) +
      '" stroke-width="' +
      w +
      '" ' +
      (dash ? 'stroke-dasharray="' + dash + '"' : "") +
      "/>";
  };
  const box = (x, y, w, h, k, l, r = 0) => {
    svg +=
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      r +
      '" fill="' +
      color(k, l) +
      '"/>';
  };
  const dot = (x, y, r, k, l) => {
    svg +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      color(k, l) +
      '"/>';
  };
  const seam = (d, k = 0, l = 1, scale = 1) => {
    line(d, k, 0.47 * l, 0.88 * scale);
    line(d, k, 1.39 * l, 0.52 * scale, 1.34 * scale + " " + 0.86 * scale);
  };
  box(0, 0, 300, 300, 0, 1);
  paint({ group, end, fill, line, box, dot, seam });
  for (let i = 0; i < 24; i++)
    box(276, i * 12.5, 24, 12.5, Math.floor(i / 8), tones[i % 8]);
  const pixels = new Resvg(svg + "</svg>").render().pixels;
  const data = new Uint8Array(width * height * 3),
    ids = new Uint8Array(width * height);
  const colors = palette.map((c) =>
    c
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16)),
  );
  // Seeded grain and a faint directional weave on canvas. Preserve each
  // edge at full resolution before the viewer creates its mip chain.
  let seed = 73;
  const texture = Array.from({ length: 32 * 32 }, (_, i) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return [
      seed / 4294967296 - 0.5,
      0.024 *
        Math.cos(((i % 32) + Math.floor(i / 32)) * 1.4) *
        Math.sin(((i % 32) - Math.floor(i / 32)) * 0.88),
    ];
  });
  for (let i = 0; i < ids.length; i++) {
    const j = i * 4,
      x = i % width,
      y = Math.floor(i / width);
    let k = pixels[j] > pixels[j + 1] ? 0 : 1;
    if (pixels[j + 2] > pixels[j + k]) k = 2;
    ids[i] = k + 1;
    const [noise, thread] = texture[(x & 31) + (y & 31) * 32];
    const grain = noise * (k === 0 ? 0.078 : 0.105);
    const knit = k === 0 ? thread : 0;
    // Keep the polished leather and metal smooth on the duty pair.
    const finish = paint === dutyArt ? (k === 1 ? 0.4 : 0) : 1;
    const intensity =
      ((pixels[j] + pixels[j + 1] + pixels[j + 2]) / 128) *
      (1 + (x < 1884 ? finish * (grain + knit) : 0));
    for (let c = 0; c < 3; c++)
      data[3 * i + c] = Math.min(255, Math.round(colors[k][c] * intensity));
  }
  emit(map, encode({ width, height, channels: 3, data }));
  emit(zone.file, encode({ width, height, channels: 1, data: ids }));
}

function gloveArt({ group, end, fill, line, box, dot, seam }) {
  // UV projection along ±Y, with a separate suede face on the palm.
  for (const palm of [false, true]) {
    group("translate(46 " + (palm ? 197 : 48) + ")");
    box(-45, -47, 219, 146, 1, 0.85);
    if (!palm) {
      // Soft, low-profile dorsal panel, double-stitched binding and mesh gussets.
      fill("M-10 -43 H77 L90 -36 L89 25 Q61 29 60 47 L38 65 L-10 24Z", 0, 0.86);
      const yoke =
        "M-5 -29 C20 -35 40 -39 65 -37 Q78 -14 70 21 Q56 26 51 37 L-6 24Z";
      fill(yoke, 0, 1.08);
      line(yoke, 1, 0.65, 1);
      seam("M-4 -27 C20 -33 40 -37 62 -35 M-4 22 L49 34 Q54 23 65 21");
      for (let x = 12; x <= 58; x += 2.25)
        for (let y = -30; y <= 24; y += 2.25) {
          const z = y + Math.sin(x * 2) * 0.53;
          if (z < 19 && z > -28 && x > 10 + Math.abs(z) * 0.26)
            dot(x, z, 0.31, 0, 0.65);
        }
      fill("M-4 -37 L12 -32 Q18 -9 11 27 L-4 32Z", 1, 1);
      line("M13 -32 Q19 -9 12 27", 0, 0.53, 1);
      seam("M10 -32 Q16 -9 9 26", 1);
      for (const [x, y, d] of [
        [20, -24, 6],
        [29, -29, 4],
        [24, 22, -6],
        [19, 19, -3],
        [39, 21, -3],
        [50, -28, 4],
      ]) {
        fill(
          "M" + x + " " + y + "q6 " + d + " 13 0q-7 " + d * 0.58 + " -13 0",
          0,
          0.69,
        );
      }
      group("translate(37 -4) rotate(-83)");
      const patch = "M-18 -8H10L18 0V8H-10L-18 0Z";
      fill(patch, 0, 0.7);
      line(patch, 1, 0.91, 0.85);
      seam("M-16 -6H9L16 1V6H-9L-16 -1Z", 0, 0.96, 0.65);
      for (let j = -1; j <= 1; j++)
        fill(
          "M" + (j * 6 - 4) + " -3h4l4 6h-4Z",
          j === 0 ? 2 : 0,
          j === 0 ? 0.97 : 1.43,
        );
      end();
    } else {
      box(-10, -44, 100, 89, 1, 1.19);
      const pad = "M-4 -30 Q19 -41 48 -38 L58 -33 Q47 -19 46 -3 L24 7 L-4 2Z";
      fill(pad, 1, 0.96);
      line(pad, 1, 0.52, 1);
      seam("M0 -29 Q20 -39 47 -36 L55 -32 Q45 -19 44 -4 L23 5 L0 0", 1);
      const grip = "M66 -43 Q52 -18 49 6 L54 18 L72 20 L92 8 V-45Z";
      fill(grip, 1, 0.96);
      line(grip, 1, 0.55, 1.1);
      seam("M67 -40 Q54 -18 51 6 L55 16 L72 18", 1);
      for (let x = 56; x < 77; x += 3)
        for (let y = -34; y <= 13; y += 3)
          if (x + y * 0.32 > 55) dot(x, y, 0.51, 1, 0.65);
      for (let j = 0; j < 4; j++) {
        line("M" + (13 + 5 * j) + " -35q6 14 -4 31", 1, 0.72, 0.48);
        line("M" + (13.5 + 5 * j) + " -35q6 14 -4 31", 1, 1.29, 0.45);
      }
      fill("M-10 10Q12 2 39 -1L55 22L49 35L-6 35Z", 1, 1.06);
      seam("M-5 12Q13 4 38 1L54 22", 1);
    }
    // Thumb saddle and reinforced tip.
    group("translate(40 44) rotate(41)");
    fill("M-39 -5Q-22 -23 10 -16L81 -10V15L-22 20Z", 1, 1.02);
    seam("M-34 -4Q-20 -20 7 -14L49 -9 M-20 16L38 10", 1);
    if (!palm) {
      fill("M-15 -13L22 -11L32 -5L30 7L-12 12Z", 0, 1);
      seam("M-14 -11 L21 -9L30 -4L28 5L-10 10");
    }
    line("M36 -11Q30 0 36 13", 1, 0.54, 1);
    seam("M38 -11Q32 0 38 13", 1);
    end();
    for (const [y, w, root, joint, tip] of [
      [-32, 8, 66, 103, 142],
      [-15.5, 8.7, 70, 111, 156],
      [2.3, 9, 72, 114, 166],
      [21, 9, 70, 109, 157],
    ]) {
      group("translate(0 " + y + ") scale(1 " + w / 9 + ")");
      box(root + 6, -9, tip - root + 2, 18, 1, 0.88, 3.6);
      if (!palm) {
        // Each finger piece has a rounded saddle seated over the yoke.
        // The inset stitch follows that same curve across the knuckle.
        const saddle = (inset) => {
          const x = root + 2,
            w = 7.2 - inset,
            r = 8 - inset;
          return `M${joint - 8} ${-w}H${x}C${x - r * 1.32} ${-w} ${x - r * 1.32} ${w} ${x} ${w}H${joint - 8}`;
        };
        const panel =
          saddle(0) +
          ` L${joint + 4} 6L${tip - 20} 6L${tip - 16} 4L${tip - 22} -6L${joint + 4} -6Z`;
        fill(panel, 0, 1.01);
        line(panel, 0, 0.48, 0.78);
        line(saddle(0.74), 0, 1.27, 0.58);
        seam(saddle(1.92), 0, 1, 0.94);
        for (let j = 0; j < 4; j++) {
          let x = joint - 6 + 3 * j;
          line("M" + x + " -6q2 6 0 12", 0, 0.59, 1.5);
          line("M" + (x + 1) + " -5q2 5 0 10", 0, 1.28, 0.56);
        }
        for (let j = 0; j < 4; j++)
          line("M" + (root + 6 + j * 4) + " -2v4", 0, 0.69, 0.69);
        seam("M" + (tip - 19) + " -6l6 9 -5 4", 1);
      } else {
        const grip = `M${tip - 9} -6 H${root + 13} a6 6 0 0 0 0 12 H${tip - 9}`;
        box(root + 5.5, -7.5, tip - root - 6.5, 15, 1, 1.13, 6);
        seam(grip, 1, 1, 0.87);
        for (const x of [joint, joint + 20]) {
          line("M" + (x - 1) + " -7q3 6 0 14", 1, 0.61, 1.22);
          line("M" + (x + 1) + " -7q3 6 0 14", 1, 1.39, 0.57);
        }
        for (let x = tip - 14; x < tip - 3; x += 2.5)
          for (let z = -3; z <= 3; z += 3) dot(x, z, 0.53, 1, 0.72);
      }
      end();
    }
    end();
  }
  // Dedicated cuff strip, woven elastic and a contrasting closure tab.
  box(224, 0, 50, 299, 1, 0.8);
  box(229, 0, 33, 191, 0, 0.91);
  for (let y = 0; y <= 190; y += 1.4) line("M230 " + y + "h31", 0, 0.71, 0.43);
  seam("M231 0V191M259 0V191");
  box(228, 207, 39, 71, 1, 0.89, 5);
  seam("M231 210H264V275H231Z", 1);
  for (let j = 0; j < 2; j++) box(237, 219 + j * 44, 17, 3, 0, 1.1, 1);
}

function bootArt({ group, end, fill, line, box, dot, seam }) {
  // Both sides share one quarter, labelled here in heel-to-toe coordinates.
  group("translate(110 244) scale(1 -1)");
  box(-110, 0, 275, 244, 0, 0.92);
  const edge = (d, k = 0) => {
    line(d, k, 0.53, 1.6);
    line(d, k, 1.19, 0.65);
  };
  const nylon = "M-90 205L-79 101L-48 74L15 60L48 81L6 200Z";
  fill(nylon, 1, 0.91);
  line(nylon, 1, 0.64, 2);
  // Ballistic nylon vents framed by the suede panels.
  for (let y = 77; y < 211; y += 2.15)
    for (
      let z = -84;
      z < (y < 145 ? 48 - (y - 77) * 0.32 : 24 - (y - 145) * 0.26);
      z += 2.5
    ) {
      const x = z + (Math.floor(y / 2.15) % 2) * 1.23;
      line("M" + x + " " + y + "l.73 .65", 1, 1.13, 0.68);
    }
  const heel = "M-111 40V210H-86L-78 175Q-72 146 -59 123L-31 85L-5 62L22 30Z";
  fill(heel, 0, 1);
  edge(heel);
  seam("M-89 203L-81 170Q-75 142 -61 121L-33 83L-9 61");
  seam("M-94 203L-85 170Q-79 141 -64 119L-36 81L-13 60");
  const eyestay =
    "M-20 207L-13 164L-19 148L-16 136L-9 128L0 101L-6 83L-25 69L-61 49L38 45L132 69L156 158L20 210Z";
  fill(eyestay, 0, 1.04);
  edge(eyestay);
  seam("M-17 204L-10 164L-16 148L-13 137L-6 129L3 101L-3 82L-22 67L-47 54");
  seam("M-13 204L-6 164L-12 148L-9 138L-2 131L7 101L1 80L-19 65L-43 51");
  // Locking bands around the heel, stitched through the eyestay.
  const band =
    "M-74 203L-52 160L-30 108L-11 83L2 72L18 80L-12 120L-37 176L-44 208Z";
  fill(band, 0, 0.89);
  edge(band);
  seam("M-69 201L-49 160L-27 107L-8 84L4 75 M-47 202L-40 176L-15 119L12 80");
  line("M-58 203L-44 167L-21 112L4 78", 0, 1.07, 9);
  const strip =
    "M-110 39L-110 95L-86 101Q-58 101 -38 84L-9 59L28 47Q57 46 88 64L108 67L116 55L160 49V20Z";
  fill(strip, 0, 0.9);
  edge(strip);
  seam("M-109 92L-85 98Q-58 98 -40 82L-11 57L26 44Q57 43 89 61L108 64");
  seam("M-109 88L-86 94Q-60 94 -42 79L-14 54L24 41Q57 39 90 57L108 60");
  // Angular flex notches, heel reinforcement and forefoot stitching.
  for (let y = 0; y < 3; y++) {
    group("translate(-3 " + y * 14 + ")");
    fill("M10 101L22 113L17 109L3 104Z", 0, 0.68);
    line("M6 102L18 109", 0, 1.29, 0.9);
    end();
  }
  fill("M-110 43V75L-84 80L-61 72L-28 49L-20 33Z", 1, 0.89);
  edge("M-110 75L-84 80L-61 72L-28 49", 1);
  seam("M-110 72L-84 77L-62 69L-30 47", 1);
  for (let i = 0; i < 4; i++)
    line("M" + (-83 + i * 9) + " 42l-7 15", 1, 1.16, 2.2);
  // Inset pull-loop anchor and embossed chevrons.
  fill("M-109 82H-85L-79 146L-84 210H-109Z", 0, 0.89);
  seam("M-88 88L-82 145L-87 208");
  for (let j = 0; j < 2; j++)
    line("M" + (-75 + j * 9) + " 123l8 -8 -4 -8", 0, 0.57, 3);
  line("M44 58L57 80L73 77L66 64", 0, 0.61, 1.6);
  seam("M48 59L59 78L69 76L62 63");
  fill("M65 59L80 78L114 83L125 51L99 53Z", 0, 0.89);
  seam("M68 59L82 75 M73 61L84 73");
  // Separate binding for the padded collar.
  box(-110, 201, 149, 39, 1, 1);
  line("M-111 203H29", 1, 0.59, 2);
  seam("M-106 207H30 M-106 224H30", 1, 1, 1.29);
  line("M-111 219H29", 1, 1.08, 6.8);
  line("M-111 228H29", 0, 0.93, 4);
  // Suede rand and curved toe overlay.
  const toe = "M77 41Q93 51 98 68L104 77H161V31Z";
  fill(toe, 0, 1.01);
  edge(toe);
  seam("M82 40Q96 51 101 67L107 77 M88 40Q99 51 105 67L111 77");
  seam("M-111 35H160", 0, 0.94, 1.16);
  end();
  // Lay out the sidewall tones in construction order to avoid a bright
  // stripe between the rubber and foam dyes.
  for (const [i, [channel, shade]] of [
    [2, 0.62],
    [2, 0.87],
    [2, 0.97],
    [2, 1],
    [2, 0.72],
    [1, 0.69],
    [1, 0.88],
    [1, 0.97],
    [1, 1.1],
    [1, 0.65],
  ].entries())
    box(267, 100 + i * 6, 8, 6, channel, shade);
  // Tongue and lace tape strips, indexed separately across their width.
  box(0, 249, 274, 49, 1, 0.93);
  for (let i = 0; i < 274; i += 1.48) line("M" + i + " 250v47", 1, 1.09, 0.5);
  line("M0 252H274 M0 294H274", 1, 0.51, 1.3);
  seam("M0 255H274 M0 291H274", 1);
}

async function body(rig) {
  const model = await loadRig(lib, read, rig),
    { doc } = model;
  const node = doc.nodes.find((n) => n.name === "Body");
  const bones = doc.skins[node.skin].joints.map((k) => doc.nodes[k].name);
  const skin = doc.meshes[node.mesh].primitives.find((p) =>
    /_Body_\d+_SKIN/.test(doc.materials[p.material].name),
  );
  const attr = (k) => stream(model, skin.attributes[k]);
  return {
    male: rig === "Rimor",
    bones,
    skin: {
      p: attr("POSITION"),
      uv: attr("TEXCOORD_0"),
      n: attr("NORMAL"),
      j: attr("JOINTS_0"),
      w: attr("WEIGHTS_0"),
      f: stream(model, skin.indices),
    },
  };
}
function mesh({ male, bones, skin }, design, file) {
  const positions = [],
    uv = [],
    joints = [],
    weights = [],
    faces = [],
    skinNormals = [];
  for (const sign of [1, -1]) {
    const joint = (name) => {
      const k = bones.indexOf("J_Bip_" + (sign > 0 ? "L" : "R") + "_" + name);
      if (k < 0) throw Error(name);
      return k;
    };
    const tri = (a, b, c) => faces.push(a, ...(sign > 0 ? [b, c] : [c, b]));
    function vertex(point, tone, binding, u = 0.25, v = 0.5) {
      const id = positions.length / 3;
      const [x, y, z] = point;
      positions.push((sign * x) / 1000, y / 1000, z / 1000);
      if (Array.isArray(tone)) uv.push(tone[0] / 300, tone[1] / 300);
      else uv.push(design === kneePads ? u : 0.96, (tone + v) / 24);
      const [a, b = 0, f = 0] = binding;
      joints.push(a, b, 0, 0);
      weights.push(1 - f, f, 0, 0);
      return id;
    }
    // A sequence of closed cross sections. The loop direction follows the
    // right hand rule around the extrusion axis. Share normals across UV seams.
    function loft(
      count,
      sections,
      position,
      bind,
      stitched = false,
      cap = false,
    ) {
      let prev;
      for (let r = 0; r < sections.length; r++) {
        const row = sections[r],
          tone = row[0];
        const ids = [];
        for (let i = 0; i < count; i++) {
          const a = (tau * i) / count;
          const p = position(row, a, i);
          const u = stitched
            ? 0.52 + 0.46 * (1 - Math.abs((2 * i) / count - 1))
            : 0.04 + (0.42 * i) / count;
          ids.push(
            vertex(
              p,
              typeof tone === "function" ? tone(p, a, r, i) : tone,
              bind(...p),
              u,
              stitched ? 0.11 + (0.78 * r) / (sections.length - 1) : 0.5,
            ),
          );
        }
        if (prev)
          for (let i = 0; i < count; i++) {
            const j = (i + 1) % count;
            tri(prev[i], prev[j], ids[i]);
            tri(ids[i], prev[j], ids[j]);
          }
        prev = ids;
        if (cap && r === sections.length - 1)
          for (let i = 1; i < count - 1; i++) tri(ids[0], ids[i], ids[i + 1]);
      }
    }
    // Flexible circular welts, routed cord and lace runs.
    function cord(path, radius, tone, bind, sides = 6) {
      const points = path.map((p) => new Vector3(...p));
      let side;
      const frames = points.map((p, i) => {
        const tangent = points[Math.min(points.length - 1, i + 1)]
          .clone()
          .sub(points[Math.max(0, i - 1)])
          .normalize();
        if (!side)
          side =
            Math.abs(tangent.y) < 0.9
              ? new Vector3(0, 1, 0)
              : new Vector3(1, 0, 0);
        const up = tangent.clone().cross(side).normalize();
        side = up.clone().cross(tangent);
        return [tone, p, side, up];
      });
      loft(
        sides,
        frames,
        ([, p, x, y], a) =>
          p
            .clone()
            .addScaledVector(x, radius * Math.cos(a))
            .addScaledVector(y, radius * Math.sin(a))
            .toArray(),
        bind,
      );
    }
    function plate(
      center,
      rx,
      ry,
      sections,
      bind,
      {
        direction = "front",
        curve = () => 0,
        exponent = 0.55,
        count = 20,
      } = {},
    ) {
      loft(
        count,
        sections,
        ([, r, h], a) => {
          const x = rx * r * pow(Math.cos(a), exponent),
            y = ry * r * pow(Math.sin(a), exponent);
          const z = h + curve(x, y);
          const p =
            direction === "front"
              ? [x, y, z]
              : direction === "top"
                ? [x, z, -y]
                : direction === "side"
                  ? [z, y, -x]
                  : [x, -z, y];
          return p.map((v, i) => v + center[i]);
        },
        bind,
        false,
        true,
      );
    }
    design({
      sign,
      male,
      skin,
      joint,
      loft,
      cord,
      plate,
      vertex,
      tri,
      joints,
      weights,
      skinNormals,
    });
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const normal = geo.attributes.normal.array;
  for (const [i, n] of skinNormals) normal.set(n, 3 * i);
  const n = positions.length / 3;
  if (
    n >= 65536 ||
    [...positions, ...normal, ...weights].some((x) => !Number.isFinite(x))
  )
    throw Error(file);
  const streams = [
    new Float32Array(positions),
    normal,
    new Float32Array(uv),
    new Uint16Array(joints),
    new Float32Array(weights),
    new Uint16Array(faces),
  ];
  emit(file, Buffer.concat(streams.map((s) => Buffer.from(s.buffer))));
  return { file, n, count: faces.length };
}

function kneePads({ male, joint, loft, plate }) {
  const s = male ? 1 : 0.86,
    cx = male ? 91 : 79,
    cy = male ? 597 : 503;
  const upper = joint("UpperLeg"),
    lower = joint("LowerLeg");
  // Match the blend across the joint on the trouser block.
  const bind = (_, y) => [lower, upper, ease(0.5 + (y - cy) / (s * 179))];
  for (const side of [-1, 1]) {
    const center = cy + side * 53 * s;
    const rx = side > 0 ? 71 : 70,
      rz = side > 0 ? 91 : 87,
      cz = side > 0 ? -13 : -31;
    loft(
      36,
      [
        [11, -16, -7],
        [11, -16, -1],
        [11, -14, 1],
        [12, -11, 1],
        [12, 11, 1],
        [11, 14, 1],
        [11, 16, -1],
        [11, 16, -7],
      ],
      ([tone, h, e], a) => [
        cx + s * (rx + e) * Math.sin(a),
        center + s * h,
        s * (cz + (rz + e) * Math.cos(a)),
      ],
      bind,
      true,
    );
    const p = [cx + s * (rx - 6), center, cz * s];
    plate(
      p,
      24 * s,
      22 * s,
      [
        [0, 1, -4 * s],
        [1, 1, 10 * s],
        [4, 0.88, 14 * s],
        [3, 0.4, 14 * s],
        [1, 0.35, 14 * s],
        [1, 0.02, 13 * s],
      ],
      bind,
      { direction: "side", exponent: 0.27, count: 16 },
    );
    plate(
      [p[0] + s * 14, p[1], p[2]],
      13 * s,
      14 * s,
      [
        [9, 1, -2 * s],
        [11, 1, s],
        [12, 0.86, 2 * s],
        [12, 0.015, 2 * s],
      ],
      bind,
      { direction: "side", exponent: 0.25, count: 12 },
    );
  }
  // Rounded textile backer, stepped rubber lip and injection-molded shield.
  const capBind = (_, y) => [lower, upper, ease(0.5 + (y - cy) / (s * 235))];
  const bend = (x, y) =>
    -s * (36 * (x / s / 70) ** 2 + 12 * (y / s / 94) ** 2) + y * 0.111;
  const face = (rx, ry, rows, e) =>
    plate(
      [cx, cy, 0],
      rx * s,
      ry * s,
      rows.map(([tone, r, z]) => [tone, r, z * s]),
      capBind,
      { curve: bend, exponent: e, count: 36 },
    );
  face(
    69,
    94,
    [
      [9, 0.93, 46],
      [10, 1, 76],
      [12, 0.97, 83],
      [13, 0.9, 85],
      [9, 0.88, 85],
      [9, 0.001, 85],
    ],
    0.59,
  );
  face(
    61,
    81,
    [
      [0, 0.99, 78],
      [0, 1, 88],
      [3, 0.977, 92],
      [5, 0.925, 94],
      [4, 0.89, 94],
      [1, 0.87, 93],
      [2, 0.84, 93],
      [4, 0.81, 96],
      [4, 0.59, 101],
      [5, 0.22, 103],
      [5, 0.001, 103],
    ],
    0.74,
  );
  for (const side of [1, -1])
    for (const [x, y, z] of [
      [32, 55, 95],
      [47, 21, 96],
      [44, -32, 96],
    ]) {
      const p = [cx + side * s * x, cy + y * s, z * s + bend(s * x, s * y)];
      plate(
        p,
        6 * s,
        6 * s,
        [
          [0, 1, -6],
          [0, 1, 1],
          [18, 0.87, 2],
          [21, 0.71, 2.6],
          [17, 0.47, 2.6],
          [0, 0.39, 1],
          [0, 0.01, 1],
        ],
        capBind,
        {
          curve: (u, v) =>
            bend(u + side * s * x, v + s * y) - bend(side * s * x, s * y),
          exponent: 1,
          count: 10,
        },
      );
    }
}

function boots(context) {
  bootLast(context, false);
}
function dutyBoots(context) {
  bootLast(context, true);
}
// Both cuts share the foot skeleton and footprint, including the toe bend.
function bootLast({ male, joint, loft, plate, cord }, duty) {
  const s = male ? 1 : 0.85,
    cx = male ? 85 : 76;
  const leg = joint("LowerLeg"),
    foot = joint("Foot"),
    toe = joint("ToeBase");
  // Keep the reinforcements and the laces on the same blend as the last.
  // Above the instep the whole duty shaft, including protruding laces,
  // follows the shin. Depth-based blending there pulls the eyelets apart.
  const bind = (_, y, z) =>
    duty && y > 90 * s
      ? [foot, leg, ease((y / s - 90) / 72)]
      : z > 46 * s
        ? [foot, toe, ease((z / s - 52) / 78) * 0.64]
        : [foot, leg, ease((y / s - 90) / 90) * ease((55 - z / s) / 34)];
  const world = ([x, y, z]) => [cx + s * x, y * s, z * s];
  const suede = ([, y, z]) => [110 + z / s, 244 - y / s];
  // Oval heel, tapered instep, rounded toe and a lifted toe spring.
  const lift = (z) => 8 * ease((z - 96) / 63);
  const halfWidth = (z, w) =>
    w *
    (1 + 0.059 * Math.tanh(z / 56) - 0.056 * Math.exp(-((z + 6) ** 2) / 980));
  const arch = duty
    ? (z) => 12 * ease((z + 35) / 14) * ease((46 - z) / 59)
    : (z) => 5.5 * Math.exp(-((z + 10) ** 2) / 960);
  const floor = (z) => lift(z) + arch(z);
  function shell(rings, sole = false) {
    loft(
      duty ? 32 : 52,
      rings,
      ([, y, rear, front, w, e = 0.83], a) => {
        const z = rear + (front - rear) * (0.5 + 0.5 * pow(Math.cos(a), e));
        const width = halfWidth(z, w);
        const rise = sole ? arch(z) * ease((30 - y) / 24) : 0;
        return world([width * pow(Math.sin(a), e), y + lift(z) + rise, z]);
      },
      bind,
    );
  }
  // A continuous bevel rounds the edge of the rubber. The thin foam
  // strip rolls back inward to meet the suede without a projecting lip.
  const wall = duty
    ? (_, a, i) => [0, 1, 2, 2, 1, 0, 2, 3, 4, 1][i]
    : (_, a, i) => [271, 103 + 6 * i];
  shell(
    [
      [wall, 4, -101, 149, 53, 0.6],
      [wall, 5, -102.5, 150.5, 54.5, 0.6],
      [wall, 7, -104, 152, 56, 0.6],
      [wall, 12, -104.5, 152.5, 56.7, 0.6],
      [wall, 13.3, -104, 152, 56.2, 0.6],
      [wall, 14, -103.4, 151.4, 55.6, 0.6],
      [wall, 15.4, -104, 152, 56.2, 0.6],
      [wall, 24, -104, 152, 56.2, 0.6],
      [wall, 27.8, -103.4, 151.4, 55.6, 0.6],
      [wall, 29, -102.7, 150.7, 55, 0.6],
    ],
    true,
  );
  // Match the footprint and arch exactly on the underside. Cut shallow
  // chevrons inside this perimeter so the grooves never break its outline.
  loft(
    duty ? 32 : 52,
    [
      [17, 1],
      [18, 0.94],
      [17, 0.71],
      [18, 0.45],
      [18, 0.21],
      [17, 0.01],
    ].map(([k, r]) => [duty ? k - 16 : k, r]),
    ([, r], a) => {
      const z = 24 + r * 125 * pow(Math.cos(a), 0.6);
      return world([
        -r * halfWidth(z, 53) * pow(Math.sin(a), 0.6),
        4 + floor(z),
        z,
      ]);
    },
    bind,
    false,
    true,
  );
  const treadWidth = (z) => {
    const t = Math.abs((z - 24) / 125);
    return halfWidth(z, 53) * Math.max(0, 1 - t ** (2 / 0.6)) ** 0.3;
  };
  for (const z of [-88, -69, -50, -31, -12, 7, 26, 45, 64, 83, 102, 121, 137]) {
    const direction = z < 0 ? -1 : 1;
    for (const side of [-1, 1]) {
      loft(
        duty ? 8 : 16,
        duty
          ? [
              [3, 1, 7],
              [3, 0.98, 1.3],
              [2, 0.9, 0],
            ]
          : [
              [19, 1, 6],
              [19, 0.98, 1.3],
              [18, 0.91, 0],
              [18, 0.03, 0],
            ],
        ([, r, h], a) => {
          const u = 0.5 + 0.5 * r * pow(Math.cos(a), 0.44);
          const depth =
            z +
            side * 6.8 * r * pow(Math.sin(a), 0.44) +
            direction * 7 * (0.5 - u);
          const inset = 3.6 + (treadWidth(depth) - 7.8) * u;
          return world([side * inset, floor(depth) + h, depth]);
        },
        bind,
        false,
        true,
      );
    }
  }
  if (duty)
    return dutyUpper({ s, cx, world, bind, shell, loft, plate, cord, pow });
  // The shaft and the heel counter share a continuous side panel.
  shell([
    [suede, 26, -101.5, 149.5, 54.4, 0.6],
    [suede, 41, -101, 148, 55, 0.62],
    [suede, 51, -100, 145, 54, 0.66],
    [suede, 60, -99, 138, 53, 0.71],
    [suede, 66, -98, 123, 53, 0.75],
    [suede, 70, -98, 105, 52, 0.76],
    [suede, 78, -98, 85, 51, 0.76],
    [suede, 90, -97, 65, 50, 0.76],
    [suede, 109, -96, 43, 49, 0.76],
    [suede, 126, -94, 31, 48, 0.77],
    [suede, 145, -94, 24, 48, 0.77],
    [suede, 160, -94, 22, 49, 0.79],
    [suede, 187, -97, 22, 53, 0.79],
    [suede, 201, -100, 23, 56, 0.76],
    [suede, 220, -101, 24, 57, 0.75],
    [suede, 224, -102, 25, 57, 0.75],
    [suede, 225, -96, 18, 51, 0.75],
    [suede, 204, -94, 16, 51, 0.75],
  ]);
  shell([
    [suede, 198, -99, 22, 55, 0.76],
    [suede, 202, -103, 26, 59, 0.76],
    [suede, 205, -105, 28, 60, 0.76],
    [suede, 212, -106, 29, 61, 0.76],
    [suede, 222, -106, 29, 61, 0.76],
    [suede, 228, -104, 27, 59, 0.76],
    [suede, 230, -101, 24, 56, 0.76],
    [suede, 230, -95, 18, 51, 0.76],
    [suede, 217, -95, 18, 51, 0.76],
  ]);
  // Elastic tongue and reinforcement rails.
  const lace = [
    [70, 112, 24],
    [77, 89, 25],
    [88, 70, 25],
    [103, 53, 24],
    [122, 39, 23],
    [143, 31, 22],
    [164, 29, 21],
    [185, 29, 21],
    [206, 34, 22],
    [220, 35, 21],
  ];
  const tongue = ([x], a, i) => [
    5 + i * 28,
    273 + 21 * clamp((x - cx) / s / 25) - 21 * clamp((cx - x) / s / 25),
  ];
  loft(
    20,
    lace.map(([y, z, x]) => [tongue, y, z, x]),
    ([, y, z, x], a) =>
      world([
        (x + 6) * pow(Math.sin(a), 0.48),
        y,
        z - 7 + 9 * pow(Math.cos(a), 0.75),
      ]),
    bind,
  );
  for (const side of [-1, 1]) {
    const rail = (p, a, i) => [5 + i * 28, 273 + 20 * pow(Math.sin(a), 0.5)];
    loft(
      16,
      lace.map(([y, z, x]) => [rail, y, z, x]),
      ([, y, z, x], a) =>
        world([
          side * (x + 6) + 11.3 * pow(Math.sin(a), 0.54),
          y,
          z - 6 + 8 * pow(Math.cos(a), 0.6),
        ]),
      bind,
    );
    // Webbing bridges, capped hook eyelets and crossing rope laces.
    const eye = (i, side, h = 0) => {
      const [y, z, x] = lace[i],
        a = lace[Math.max(0, i - 1)],
        b = lace[Math.min(lace.length - 1, i + 1)];
      const d = Math.atan2(a[1] - b[1], b[0] - a[0]);
      return world([side * x, y + h * Math.sin(d), z + h * Math.cos(d)]);
    };
    for (let i = 0; i < lace.length - 1; i++) {
      const [y, z, x] = lace[i];
      const upper = i >= 5;
      const p = eye(i, side, 4);
      const path = [
        world([side * (x + 14), y, z - 12]),
        world([side * (x + 11), y, z - 1]),
        p,
      ];
      cord(path, 4.35 * s, upper ? 11 : 3, bind, 8);
      if (upper) {
        const hoop = [
          [9, 5, 0],
          [0, 5, 4],
          [-3, 3, 5],
          [-3, -3, 5],
          [0, -5, 4],
          [9, -5, 0],
        ].map(([u, v, d]) => world([side * (x + u), y + v, z + 3 + d]));
        cord(hoop, 1.75 * s, 21, bind);
        plate(
          world([side * (x + 8), y, z + 3]),
          3.2 * s,
          3.2 * s,
          [
            [17, 1, -3],
            [19, 1, 2],
            [22, 0.73, 2.6],
            [21, 0.01, 2.6],
          ],
          bind,
          { exponent: 1, count: 8 },
        );
      } else {
        plate(
          p,
          5.2 * s,
          5.2 * s,
          [
            [17, 1, -7],
            [19, 1, 2],
            [21, 0.8, 3],
            [21, 0.64, 3],
            [17, 0.36, 3],
            [16, 0.01, 3],
          ],
          bind,
          { exponent: 1, count: 10 },
        );
      }
      if (i === 0) continue;
      const a = eye(i - 1, side, 6),
        b = eye(i, -side, 6);
      const pathLace = [0, 0.2, 0.48, 0.8, 1].map((t) =>
        a.map(
          (v, k) =>
            v * (1 - t) +
            b[k] * t +
            (k === 2 ? s * (side > 0 ? 6 : 1.6) * Math.sin(Math.PI * t) : 0),
        ),
      );
      cord(pathLace, 2.4 * s, side > 0 ? 14 : 13, bind, 8);
    }
    if (side > 0) cord([eye(0, -1, 6), eye(0, 1, 6)], 2.4 * s, 13, bind);
  }
  // Integrated heel pull loop aligned with the collar.
  loft(
    12,
    [
      [11, 147, -93],
      [12, 168, -99],
      [12, 192, -104],
      [11, 212, -110],
      [12, 231, -111],
      [13, 238, -109],
      [12, 240, -105],
      [11, 238, -100],
      [10, 226, -98],
    ],
    ([, y, z], a) =>
      world([10 * pow(Math.sin(a), 0.43), y, z + 2.6 * pow(Math.cos(a), 0.5)]),
    bind,
  );
}

function gloves({
  male,
  sign,
  skin,
  joint,
  loft,
  plate,
  vertex,
  tri,
  joints,
  weights,
  skinNormals,
}) {
  const wrist = joint("Hand"),
    arm = joint("LowerArm");
  const s = male ? 1 : 0.825,
    cx = male ? 647 : 514,
    cy = male ? 1428 : 1232,
    cz = male ? -28 : -25;
  const ids = new Map(),
    points = new Map(),
    edges = new Map();
  // One Hermite midpoint per edge softens the flat fingertip facets. Average
  // the original influences before reduction to the four strongest joints.
  function midpoint(a, b) {
    const key = Math.min(a, b) * 65536 + Math.max(a, b);
    if (edges.has(key)) return edges.get(key);
    const A = points.get(a),
      B = points.get(b),
      n = new Vector3().addVectors(A.n, B.n).normalize();
    const d = B.p.clone().sub(A.p);
    const rise = Math.min(
      0.76,
      Math.max(-0.5, (d.dot(B.n) - d.dot(A.n)) * 0.118),
    );
    const p = A.p.clone().lerp(B.p, 0.5).addScaledVector(n, rise);
    const mix = new Map();
    for (const i of [a, b])
      for (let c = 4 * i; c < 4 * i + 4; c++)
        mix.set(joints[c], (mix.get(joints[c]) || 0) + weights[c]);
    const bones = [...mix].sort((a, b) => b[1] - a[1]).slice(0, 4),
      sum = bones.reduce((acc, [k, v]) => acc + v, 0);
    const id = vertex(
      p.toArray(),
      A.uv.map((v, k) => (v + B.uv[k]) * 0.5),
      [wrist],
    );
    for (const [i, [bone, w]] of bones.entries()) {
      joints[id * 4 + i] = bone;
      weights[id * 4 + i] = w / sum;
    }
    n.x *= sign;
    skinNormals.push([id, n.toArray()]);
    edges.set(key, id);
    return id;
  }
  const local = (i) => (sign * skin.p[i * 3] * 1000 - cx) / s;
  // Project leather and canvas onto separate islands divided along the
  // hand silhouette. Keep joint weights and normals shared at the seam.
  for (let i = 0; i < skin.f.length; i += 3) {
    const f = skin.f.subarray(i, i + 3);
    if (!f.every((k) => local(k) > -34)) continue;
    const palm = f.reduce((n, k) => n + skin.n[3 * k + 1], 0) < -0.25;
    const face = f.map((k) => {
      const hash = 2 * k + Number(palm);
      if (ids.has(hash)) return ids.get(hash);
      const normal = Array.from(skin.n.subarray(k * 3, k * 3 + 3));
      const z = (skin.p[3 * k + 2] * 1000 - cz) / s;
      const x = local(k);
      const easeAtFinger = x > 77 ? 1.04 : 1.48;
      const p = Array.from(
        skin.p.subarray(k * 3, k * 3 + 3),
        (v, d) => 1000 * v + s * normal[d] * easeAtFinger,
      );
      p[0] *= sign;
      const uv = [46 + x, (palm ? 197 : 48) + z];
      const id = vertex(p, uv, [wrist]);
      points.set(id, {
        p: new Vector3(...p),
        n: new Vector3(sign * normal[0], normal[1], normal[2]),
        uv,
      });
      joints.splice(4 * id, 4, ...skin.j.subarray(4 * k, 4 * k + 4));
      weights.splice(4 * id, 4, ...skin.w.subarray(4 * k, 4 * k + 4));
      skinNormals.push([id, normal]);
      ids.set(hash, id);
      return id;
    });
    const [a, b, c] = sign === 1 ? face : face.reverse();
    const ab = midpoint(a, b),
      bc = midpoint(b, c),
      ca = midpoint(c, a);
    tri(a, ab, ca);
    tri(ab, b, bc);
    tri(ca, bc, c);
    tri(ab, bc, ca);
  }
  const point = (x, y, z) => [cx + x * s, cy + y * s, cz + z * s];
  const bind = (x) => [arm, wrist, ease((x - cx + 14 * s) / (32 * s))];
  // An oval backed wrist opening follows the taper of the forearm. The
  // hook and loop strap crosses the outside of the wrist above its binding.
  const cuff = ([, x, h, w], a) => {
    // Ease the elastic around the thumb muscle as it widens into the palm.
    const saddle =
      Math.exp(-((a - 2.35) ** 2) / 0.31) * ease((x + 23) / 26) * 10;
    return point(
      x,
      (h + saddle) * Math.cos(a) - ease((x + 14) / 21) * 4,
      (w + saddle) * Math.sin(a) + 2 * ease((x + 11) / 22),
    );
  };
  loft(
    44,
    [
      [8, -33, 13, 22],
      [10, -33, 20, 31],
      [11, -31, 21, 32],
      [12, -21, 21, 32],
      [11, -6, 22, 33],
      [11, 3, 24, 35],
      [10, 8, 25, 36],
      [8, 10, 18, 27],
    ],
    cuff,
    bind,
  );
  const weave = (x) => (_, a) => [
    245.5 + x,
    4 + 180 * (1 - Math.abs(a / Math.PI - 1)),
  ];
  loft(
    44,
    [
      [weave(-16), -31, 20.5, 31.5],
      [weave(-14), -29, 22.5, 33.5],
      [weave(-12), -27, 22.7, 33.7],
      [weave(9), -7, 23, 34.5],
      [weave(14), -4, 23.5, 35],
      [weave(16), -2, 22, 33],
    ],
    cuff,
    bind,
  );
  const curve = (x, y) => -s * 11 * (y / (s * 28)) ** 2 - x * 0.072;
  const tab = ([x, y, z]) => [
    248 + ((x - cx) / s + 17) * 1.22,
    243 + ((z - cz) / s) * 1.22,
  ];
  plate(
    point(-17, 20.5, 0),
    14 * s,
    25 * s,
    [
      [tab, 1, -6],
      [tab, 1, 2.6 * s],
      [tab, 0.93, 4 * s],
      [tab, 0.84, 4.5 * s],
      [tab, 0.55, 4.5 * s],
      [tab, 0.01, 4.5 * s],
    ],
    bind,
    { direction: "top", curve, exponent: 0.36, count: 24 },
  );
  for (let j = -1; j <= 1; j++)
    plate(
      point(-17, 25.55 - (j ? 0.52 : 0), j * 5.9),
      6.7 * s,
      1.26 * s,
      [
        [10, 1, -1],
        [j === 0 ? 20 : 5, 0.94, 0.47 * s],
        [j === 0 ? 20 : 5, 0.02, 0.54 * s],
      ],
      bind,
      {
        direction: "top",
        exponent: 0.43,
        curve: (x, y) => -x * 0.072,
        count: 10,
      },
    );
}

const rigs = {};
for (const id of ["Rimor", "Astrid"]) rigs[id] = await body(id);
// Compact meshes can show the skin between fingers or under the sole.
// Trace the shared UV islands, leaving the wrists and ankle rims intact.
function coverageMask(id, design, { skin: { p, uv, f } }) {
  const size = 1024,
    data = new Uint8Array(size * size).fill(255);
  for (let i = 0; i < f.length; i += 3) {
    const ids = f.subarray(i, i + 3);
    if (
      !ids.every((k) =>
        design === boots || design === dutyBoots
          ? p[3 * k + 1] < 0.13
          : Math.abs(p[3 * k]) > 0.626,
      )
    )
      continue;
    const [a, b, c] = Array.from(ids, (k) => [
      uv[k * 2] * size,
      uv[k * 2 + 1] * size,
    ]);
    const n = Math.ceil(
      Math.max(
        1,
        ...[a, b, c].map((v, j) =>
          Math.hypot(v[0] - [b, c, a][j][0], v[1] - [b, c, a][j][1]),
        ),
      ) * 2,
    );
    for (let j = 0; j <= n; j++)
      for (let k = 0; k + j <= n; k++) {
        const at = (d) =>
          Math.floor(a[d] + ((b[d] - a[d]) * j + (c[d] - a[d]) * k) / n);
        const x = at(0),
          y = at(1);
        for (let yy = Math.max(0, y - 1); yy <= Math.min(size - 1, y + 1); yy++)
          data.fill(
            0,
            yy * size + Math.max(0, x - 1),
            yy * size + Math.min(size, x + 2),
          );
      }
  }
  const file = id + "-mask.png";
  emit(file, encode({ width: size, height: size, channels: 1, data }));
  return [file];
}
const rows = [];
for (const [id, label, palette, design] of [
  [
    "AccessoryArm-Combat",
    "Combat gloves",
    ["#686c4d", "#49433b", "#c5b690"],
    gloves,
  ],
  [
    "AccessoryLeg-Knee",
    "Tactical knee pads",
    ["#414343", "#595c44", "#988c70"],
    kneePads,
  ],
  ["Shoes-ACU", "ACU combat boots", ["#b48b58", "#80613e", "#49382a"], boots],
  [
    "Shoes-Duty",
    "Black duty boots",
    ["#272831", "#414550", "#949ba3"],
    dutyBoots,
  ],
]) {
  const part = { map: id + ".png" },
    zone = { key: id + ".0", file: "zones/" + part.map };
  if (design === gloves) surface(part.map, zone, palette, gloveArt);
  else if (design === boots) surface(part.map, zone, palette, bootArt);
  else if (design === dutyBoots) surface(part.map, zone, palette, dutyArt);
  else atlas(part.map, zone, palette);
  for (const [rig, model] of Object.entries(rigs))
    part[rig] = mesh(model, design, id + "-0" + rig + ".bin");
  const dyes = palette.map((color, k) => ({
    key: zone.key + "." + ["primary", "secondary", "tertiary"][k],
    color,
  }));
  rows.push({
    id,
    slot: id.split("-")[0],
    label,
    layers: [],
    mask: design === kneePads ? [] : coverageMask(id, design, rigs.Rimor),
    parts: [part],
    dyes,
    zone,
  });
}
if (stage) {
  fs.writeFileSync(stage + "field-kit.json", JSON.stringify(rows, null, 2));
  console.log(stage);
} else {
  const catalog = JSON.parse(fs.readFileSync(dir + "index.json"));
  for (const row of rows)
    if (
      JSON.stringify(catalog.find((r) => r.id === row.id)) !==
      JSON.stringify(row)
    )
      throw Error("Catalog differs: " + row.id);
  console.log("Field kit assets and catalog match.");
}
