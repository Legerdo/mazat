// Cut, sew and verify the open field shirt using the reviewed camp-shirt block.
// npm install --prefix exports/shirt-tools --no-save --package-lock=false @resvg/resvg-js@2.6.2
// node tools/bake-field-shirt.mjs [--write]
// Review thumbnails from the composed VRMs separately.
import fs from "node:fs";
import { createRequire } from "node:module";
import { CatmullRomCurve3, Triangle, Vector3 } from "three";
import { encode, decode } from "fast-png";
const { Resvg } = createRequire(
  new URL("../exports/shirt-tools/bake.cjs", import.meta.url),
)("@resvg/resvg-js");
const dir = "public/library/pieces/";
const write = process.argv[2] === "--write";
const read = () => JSON.parse(fs.readFileSync(dir + "index.json"));
const source = read().find((r) => r.id === "Tops-024");
const id = "Tops-Field",
  field = id + ".png";
const palette = ["#ebe1c7", "#bfab8c", "#43413a"];
function emit(name, data) {
  if (write) fs.writeFileSync(dir + name, data);
  else if (!fs.readFileSync(dir + name).equals(Buffer.from(data)))
    throw Error("Changed " + name);
}

const size = 2048;
function fabric(regions) {
  let drawing = "";
  const fill = (ink, value) =>
    regions
      ? ["#303030", "#909090", "#f0f0f0"][ink]
      : "rgb(" +
        palette[ink]
          .slice(1)
          .match(/../g)
          .map((s) => Math.min(255, Math.round(value * parseInt(s, 16))))
          .join(",") +
        ")";
  function path(d, i = 0, v = 1) {
    drawing += `<path d="${d}" fill="${fill(i, v)}"/>`;
  }
  function seam(d, w = 1, i = 1, v = 0.68, dash = "none") {
    drawing += `<path d="${d}" fill="none" stroke="${fill(i, v)}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function block(x, y, w, h, i, v = 1) {
    drawing += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill(i, v)}"/>`;
  }
  // The silhouettes are cut in geometry. Leave a generous gutter around
  // each island so the reduced PS2 textures keep a clean fabric edge.
  block(0, 0, 1024, 601, 0);
  for (const transform of ["", "translate(1024 0) scale(-1 1)"]) {
    drawing += `<g transform="${transform}">`;
    // Turned sleeve cuff. No unit stripe on the outside of the arm.
    block(205, 0, 92, 210, 1);
    block(270, 0, 6, 210, 1, 0.69);
    block(277, 0, 2, 210, 1, 1.21);
    block(294, 0, 3, 210, 1, 0.68);
    block(296, 0, 1, 210, 1, 1.18);
    seam("M291 1V207", 0.86, 1, 0.69, "1.7 2");
    seam("M298 184H357", 1, 1, 0.87);
    path("M321 148L337 119L342 98L345 115L339 125Z", 0, 0.88);
    path("M299 179L327 163L316 174Z", 0, 0.91);
    path("M314 74Q329 84 343 83L322 88Z", 0, 1.06);
    // Back yoke, side darts, fold highlights under the arm and at the hip.
    seam("M193 310Q265 313 333 319", 1.42, 1, 0.78);
    seam("M193 314Q265 317 331 323", 0.78, 1, 0.92, "2 2");
    seam("M354 387V585", 1.35, 1, 0.81);
    path(
      "M349 377L366 386L392 416L377 404L370 437L362 466L364 428L356 449Z",
      0,
      0.84,
    );
    path("M386 400L406 424L392 416Z", 0, 0.89);
    path("M363 511L409 500L390 508L396 509L365 520Z", 0, 0.89);
    path("M379 566L423 547L433 536L404 546Z", 0, 0.91);
    path("M385 520L419 507L396 518Z", 0, 1.06);
    path("M338 521L269 493L310 507Z", 0, 0.88);
    path("M262 432L307 424L288 430Z", 0, 1.06);
    path("M239 563L285 548L267 556L275 556Z", 0, 0.9);
    seam("M195 576H426L456 575", 1.1, 1, 0.82);
    seam("M195 583H456", 2, 1, 0.78);
    // Folded placket. The free edge splays out toward the hem.
    path("M456 210V440L438 593H518V210Z", 1);
    seam("M456 210V440L438 593", 2, 1, 0.59);
    seam("M458 210V440L440 593", 1.45, 1, 1.26);
    seam("M460 210V440L442 593", 0.78, 1, 0.76, "1.8 2");
    seam("M468 210V440L450 593", 2.8, 1, 0.62);
    drawing += "</g>";
  }
  for (const y of [364, 410, 458, 506, 554]) {
    const x = 462 - Math.max(0, y - 440) * 0.117;
    seam(`M${x} ${y - 4}v8`, 1.4, 1, 0.51);
    seam(`M${x + 1} ${y - 4}v8`, 0.8, 1, 1.24);
  }
  // Collar stand, roll and leaf. The lower edge is bound with a twin
  // stitch. The underside stays darker across all three rendering modes.
  block(0, 620, 570, 280, 1, 0.76);
  block(0, 649, 570, 39, 1, 0.84);
  block(0, 688, 570, 17, 1, 1.18);
  block(0, 705, 570, 136, 1, 1.08);
  path(
    "M0 705H521L491 726L387 714L284 737L228 713L147 726L113 713H0Z",
    1,
    1.13,
  );
  seam("M0 826H518V706", 2.4, 1, 0.77);
  seam("M0 830H523V706", 1.7, 1, 1.27);
  seam("M0 819H512V706", 1.35, 1, 0.81, "3 3");
  seam("M0 837H530V696", 5, 1, 0.48);
  // Enlarged pocket UV island with a separate shade along the pleat.
  block(583, 620, 234, 288, 1, 0.58);
  block(600, 640, 200, 240, 0, 0.98);
  block(690, 692, 22, 187, 0, 0.92);
  seam("M690 710V874M712 710V874", 1.8, 1, 0.85);
  seam("M694 711V874M716 711V874", 2.8, 0, 1.07);
  seam("M613 698V864H787V698", 2.7, 1, 0.83, "3 4");
  seam("M605 650V874H795V650", 6, 1, 0.64);
  path("M600 683H800V724L703 751L600 728Z", 1, 0.86);
  path("M600 640H800V710L702 736L600 710Z", 1, 0.62);
  path("M600 640H800V703L702 729L600 703Z", 1, 1.08);
  seam("M602 704L702 729L798 704", 2.6, 1, 1.25);
  seam("M606 693L702 717L794 693", 2, 1, 0.69, "4 4");
  seam("M602 647H798", 2, 1, 1.29);
  seam("M602 650H798", 2, 1, 0.75);
  // Snaps share a circular island regardless of the parent panel's stretch.
  block(827, 621, 190, 195, 2, 0.49);
  for (const [r, v] of [
    [78, 0.76],
    [71, 1.52],
    [63, 0.61],
    [59, 1.05],
    [49, 1.23],
    [46, 0.96],
  ]) {
    drawing += `<circle cx="922" cy="720" r="${r}" fill="${fill(2, v)}"/>`;
  }
  seam("M882 693Q920 654 962 693", 6, 2, 1.81);
  seam("M899 737L946 700M899 700L946 737", 7, 2, 0.47);
  seam("M904 736L946 704M904 699L946 732", 3, 2, 1.84);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${drawing}</svg>`;
  const result = new Resvg(svg).render();
  if (!regions) return result.asPng();
  const tex = result.pixels;
  const data = Uint8Array.from({ length: size * size }, (_, i) =>
    tex[i * 4 + 3] === 0 ? 0 : 1 + Math.floor(tex[i * 4] / 96),
  );
  return encode({ width: size, height: size, channels: 1, data });
}

const streams = [
  [Float32Array, 3],
  [Float32Array, 3],
  [Float32Array, 2],
  [Uint16Array, 4],
  [Float32Array, 4],
  [Uint16Array, 0],
];
function shape(rig) {
  const male = rig === "Rimor";
  const mm = male ? 0.001 : 0.001 / 1.17;
  const { file, n, count } = source.parts[0][rig];
  const bytes = fs.readFileSync(dir + file);
  let offset = bytes.byteOffset;
  const [pos, norm, uv, joints, weights, index] = streams.map(([T, s]) => {
    const view = new T(bytes.buffer, offset, s * n || count);
    offset += view.byteLength;
    return view;
  });
  const vertices = Array.from({ length: n }, (_, i) => ({
    p: new Vector3().fromArray(pos, i * 3),
    n: new Vector3().fromArray(norm, i * 3),
    u: uv[i * 2] * 1024,
    v: uv[i * 2 + 1] * 1024,
    skin: Array.from({ length: 4 }, (_, k) => [
      joints[4 * i + k],
      weights[4 * i + k],
    ]),
  }));
  function blend(verts, amounts) {
    const p = new Vector3(),
      n = new Vector3(),
      bones = new Map();
    let u = 0,
      v = 0;
    for (const [i, vert] of verts.entries()) {
      const t = Math.max(0, amounts[i]);
      p.addScaledVector(vert.p, t);
      n.addScaledVector(vert.n, t);
      u += vert.u * t;
      v += vert.v * t;
      for (const [key, w] of vert.skin)
        bones.set(key, (bones.get(key) || 0) + w * t);
    }
    const skin = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4);
    while (skin.length < 4) skin.push([0, 0]);
    const sum = skin.reduce((s, x) => s + x[1], 0);
    for (const pair of skin) pair[1] /= sum;
    return { p, n: n.normalize(), u, v, skin };
  }
  for (const a of vertices) {
    // Ease the back of the sleeve seam away from the loaded pack.
    if (a.p.z < 0) {
      const x = Math.abs(a.p.x / mm),
        y = a.p.y / mm;
      const shoulder = Math.exp(
        -(((x - 213) / 70) ** 2) - ((y - 1355) / 83) ** 2,
      );
      a.p.z -=
        mm * (male ? -10 : 38) * shoulder * Math.min(1, -a.p.z / mm / 36);
    }
    if (!male && a.p.z > 0) {
      const x = Math.abs(a.p.x / mm),
        y = a.p.y / mm;
      a.p.z +=
        mm *
        6 *
        Math.exp(-(((x - 165) / 24) ** 2) - ((y - 1358) / 58) ** 2) *
        Math.min(1, a.p.z / mm / 30);
    }
    if (a.v < 211 || a.v > 540) continue;
    const u = Math.abs(a.u - 512);
    if (u > 99) continue;
    const t = Math.min(
      1,
      Math.max(0, (a.v - 280) / 76),
      Math.max(0, (510 - a.v) / 83),
      Math.max(0, (99 - u) / 30),
    );
    const side = Math.sign(a.p.x);
    a.p.x += (side * u * mm * 1.32 - a.p.x) * t * 0.68;
  }
  const output = [],
    tri = [],
    reuse = new Map();
  function add(vertex) {
    if (!reuse.has(vertex)) {
      reuse.set(vertex, output.length);
      output.push(vertex);
    }
    return reuse.get(vertex);
  }
  function face(a, b, c) {
    const [va, vb, vc] = [a, b, c].map((i) => output[i]);
    const cross = vb.p.clone().sub(va.p).cross(vc.p.clone().sub(va.p));
    if (cross.lengthSq() < 1e-20) return;
    if (cross.dot(va.n) < 0) tri.push(a, c, b);
    else tri.push(a, b, c);
  }
  function clip(poly, distance) {
    const out = [];
    for (const [i, a] of poly.entries()) {
      const b = poly[(i + 1) % poly.length],
        da = distance(a),
        db = distance(b);
      if (da >= 0) out.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
        const t = da / (da - db);
        out.push(blend([a, b], [1 - t, t]));
      }
    }
    return out;
  }
  const panels = [];
  // Cut the short sleeves and the entire open front in geometry. Even when
  // viewed edge-on, at low texture resolution, the silhouette stays smooth.
  for (let i = 0; i < count; i += 3) {
    const f = Array.from(index.slice(i, i + 3), (j) => vertices[j]);
    let poly = f;
    if (f.every((v) => v.v < 211)) {
      if (f.every((v) => Math.abs(v.p.x) < 0.115)) continue;
      poly = clip(poly, (v) => Math.min(v.u, 1024 - v.u) - 273);
    } else {
      const edge = (y) =>
        Math.min(44, 33 + (y - 216) * 0.15) + Math.max(0, y - 440) * 0.117;
      panels.push([f, f.map((v) => new Vector3(v.u, v.v, 0))]);
      poly = clip(poly, (v) => 585 - v.v);
      poly = clip(poly, (v) => Math.abs(v.u - 512) - edge(v.v));
    }
    if (poly.length >= 3) {
      const ids = poly.map(add);
      for (let j = 2; j < ids.length; j++) tri.push(ids[0], ids[j - 1], ids[j]);
    }
  }
  function surface(u, v) {
    const point = new Vector3(u, v, 0),
      bary = new Vector3();
    for (const [f, pts] of panels) {
      if (
        Triangle.getBarycoord(point, ...pts, bary) &&
        Math.min(...bary.toArray()) > -0.00001
      )
        return blend(f, bary.toArray());
    }
    throw Error("Missing front at " + u + "," + v);
  }
  function grid(steps, rows, vertex) {
    let prev;
    for (const [j, row] of rows.entries()) {
      const ring = [];
      for (const [k, step] of steps.entries()) {
        const v = add(vertex(step, row, k, j));
        ring.push(v);
        if (j && k) {
          face(prev[k - 1], prev[k], v);
          face(prev[k - 1], v, ring[k - 1]);
        }
      }
      prev = ring;
    }
  }
  function button(anchor, radius, lift) {
    const axis = anchor.n.clone().negate();
    const right = new Vector3(0, 1, 0).cross(axis).normalize();
    const up = axis.clone().cross(right).normalize();
    const angles = Array.from({ length: 17 }, (_, k) => (k * Math.PI) / 8);
    grid(
      angles,
      [
        [0, 2.7],
        [0.75, 2.55],
        [1, 1.65],
        [1, -1],
      ],
      (t, [r, h]) => {
        const d = right
          .clone()
          .multiplyScalar(Math.cos(t))
          .addScaledVector(up, Math.sin(t));
        const p = anchor.p
          .clone()
          .addScaledVector(axis, (lift + h) * mm)
          .addScaledVector(d, r * radius * mm);
        const n = anchor.n
          .clone()
          .addScaledVector(d, r === 1 ? -1.6 : -0.07)
          .normalize();
        return {
          p,
          n,
          skin: anchor.skin,
          u: 922 + 80 * r * Math.cos(t),
          v: 720 - 80 * r * Math.sin(t),
        };
      },
    );
  }
  for (const y of [364, 410, 458, 506, 554])
    button(surface(562 + Math.max(0, y - 440) * 0.117, y), 5.6, 0);

  // Box-pleated pockets. A separate UV island maintains the size and the
  // stitch spacing of the flap even where the bodice UVs narrow sharply.
  for (const side of [-1, 1]) {
    const chest = surface(512 + side * 79, 370);
    const pocket = (s, t) => {
      const l = surface(512 + side * 60, 355 + 48 * t);
      const r = surface(512 + side * (101 + 9 * t), 355 + 48 * t);
      const a = blend([l, r], [1 - s, s]);
      const depthAtCenter = surface(512 + side * (81 + 4 * t), 355 + 48 * t).p
        .z;
      a.p.z += 4 * s * (1 - s) * (depthAtCenter - (l.p.z + r.p.z) / 2);
      a.p.x = side * mm * ((male ? 80 : 85) + (male ? 59 : 53) * s);
      a.skin = chest.skin;
      a.p.y = mm * ((male ? 1370 : 1378) - 88 * t - 1.5 * s);
      const edge = Math.min(s, 1 - s, t, 1 - t);
      const depth =
        edge <= 0
          ? -12
          : (t < 0.35 ? 13 : 10) + (s > 0.45 && s < 0.56 ? -1 : 0);
      a.p.z += depth * mm;
      if (!male) a.p.z += mm * (edge <= 0 ? -13 : 5 + 15 * s * s);
      return { ...a, u: 600 + s * 200, v: 640 + t * 240 };
    };
    grid(
      [0, 0.025, 0.09, 0.25, 0.46, 0.5, 0.54, 0.75, 0.91, 0.975, 1],
      [0, 0.03, 0.12, 0.21, 0.29, 0.34, 0.39, 0.49, 0.62, 0.77, 0.89, 0.97, 1],
      pocket,
    );
    button(pocket(0.49, 0.175), 5.4, 0);
  }

  // Each station follows the neckline, the turned edge at the top of the
  // stand, and the outside edge of the leaf, from back seam to collar point.
  const stations = [
    [
      [0, 1509, -89],
      [0, 1540, -92],
      [0, 1489, -108],
    ],
    [
      [23, 1512, -85],
      [25, 1541, -86],
      [35, 1490, -105],
    ],
    [
      [42, 1516, -73],
      [44, 1541, -73],
      [64, 1492, -96],
    ],
    [
      [54, 1518, -57],
      [56, 1539, -55],
      [83, 1493, -80],
    ],
    [
      [58, 1518, -34],
      [61, 1534, -34],
      [96, 1496, -55],
    ],
    [
      [62, 1500, -6],
      [62, 1525, -12],
      [103, 1494, -26],
    ],
    [
      [62, 1484, 17],
      [60, 1510, 10],
      [108, 1485, 6],
    ],
    [
      [61, 1466, 34],
      [58, 1493, 30],
      [108, 1472, 34],
    ],
    [
      [61, 1445, 51],
      [56, 1476, 48],
      [106, 1454, 60],
    ],
    [
      [61, 1423, 67],
      [55, 1459, 65],
      [104, 1433, 80],
    ],
    [
      [66, 1426, 71],
      [58, 1442, 81],
      [100, 1414, 95],
    ],
  ];
  const sections = [
    0, 0.45, 0.86, 0.97, 1, 1.06, 1.23, 1.56, 1.9, 1.98, 2, 2.05,
  ];
  const vs = [638, 661, 678, 686, 691, 703, 731, 771, 821, 833, 839, 851];
  for (const side of [-1, 1]) {
    const anchors = stations.map((coords, i) => {
      const [base, roll, tip] = coords.map(([x, y, z]) => {
        const front = Math.max(0, (i - 5) / 5);
        return new Vector3(
          x * side * (male ? 1 : 0.946),
          y + (male ? 0 : 1 - 6 * front),
          z + (male ? 0 : 8 * front + 42 * front ** 3),
        ).multiplyScalar(mm);
      });
      // Use the adjacent torso weights along the whole cross-section. The
      // points therefore turn with the shoulder without being pulled by a sleeve.
      const adjacent = vertices
        .filter((a) => a.v > 211)
        .sort(
          (a, b) => a.p.distanceToSquared(base) - b.p.distanceToSquared(base),
        )
        .slice(0, 6);
      const nearest = blend(
        adjacent,
        adjacent.map((a) => 1 / (a.p.distanceToSquared(base) + 0.02 ** 2)),
      );
      return sections.map((t) => {
        const p =
          t < 1
            ? base.clone().lerp(roll, t)
            : roll.clone().lerp(tip, Math.min(1, t - 1));
        const out = new Vector3(roll.x, 0, roll.z + mm * 32).normalize();
        p.addScaledVector(
          out,
          mm *
            (t > 2
              ? -3
              : t >= 1
                ? 4 * Math.sin(Math.PI * (t - 1))
                : -2 * (1 - t)),
        );
        return { ...nearest, p };
      });
    });
    // Keep the roll and bound edge smooth in profile. Interpolate the
    // adjacent bone weights along each rail as the collar turns forward.
    const rails = sections.map(
      (_, j) => new CatmullRomCurve3(anchors.map((line) => line[j].p)),
    );
    const steps = 3 * (anchors.length - 1);
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const k = Math.min(anchors.length - 2, Math.floor(i / 3)),
        t = i / 3 - k;
      const skin = blend([anchors[k][0], anchors[k + 1][0]], [1 - t, t]).skin;
      return rails.map((rail) => ({ p: rail.getPoint(i / steps), skin }));
    });
    grid(points, sections, (line, t, i, j) => {
      const a = points[Math.min(points.length - 1, i + 1)][j].p
        .clone()
        .sub(points[Math.max(i - 1, 0)][j].p);
      const b = line[Math.min(line.length - 1, j + 1)].p
        .clone()
        .sub(line[Math.max(0, j - 1)].p);
      const n = a.cross(b).multiplyScalar(side).normalize();
      return { ...line[j], n, u: 5 + (527 * i) / steps, v: vs[j] };
    });
  }
  const fileName = id + "-0" + rig + ".bin";
  const attrs = [
    output.flatMap((a) => a.p.toArray()),
    output.flatMap((a) => a.n.toArray()),
    output.flatMap((a) => [a.u / 1024, a.v / 1024]),
    output.flatMap((a) => a.skin.map((x) => x[0])),
    output.flatMap((a) => a.skin.map((x) => x[1])),
    tri,
  ];
  emit(
    fileName,
    Buffer.concat(
      attrs.map((values, i) => Buffer.from(new streams[i][0](values).buffer)),
    ),
  );
  return { file: fileName, n: output.length, count: tri.length };
}

const part = { map: field };
for (const rig of ["Astrid", "Rimor"]) part[rig] = shape(rig);
emit(field, fabric(false));
emit("zones/" + field, fabric(true));

// Retain the body under the open front while masking the covered upper arms.
const cover = decode(fs.readFileSync(dir + source.mask[0]));
const cut = new Uint8Array(512 * 512).fill(255);
for (let i = 0; i < cut.length; i++) {
  const u = (i % 512) / 512,
    v = Math.floor(i / 512) / 512;
  if (Math.abs(u - 0.5) > 0.115 && v < 0.35)
    cut[i] =
      cover.data[
        (Math.floor(v * cover.height) * cover.width +
          Math.floor(u * cover.width)) *
          cover.channels
      ];
}
emit(
  id + "-mask.png",
  encode({ width: 512, height: 512, depth: 8, channels: 1, data: cut }),
);
const row = {
  id,
  slot: "Tops",
  label: "Open field shirt",
  parts: [part],
  mask: [id + "-mask.png"],
  layers: [],
  zone: { file: "zones/" + field, key: id + ".0" },
  dyes: palette.map((color, i) => ({
    color,
    key: id + ".0." + ["primary", "secondary", "tertiary"][i],
  })),
};
const rows = read();
const i = rows.findIndex((r) => r.id === id);
if (!write && JSON.stringify(rows[i]) !== JSON.stringify(row))
  throw Error("Changed " + id);
rows[i < 0 ? rows.length : i] = row;
if (write) fs.writeFileSync(dir + "index.json", JSON.stringify(rows));
console.log(write ? "Updated open field shirt." : "Open field shirt verified.");
