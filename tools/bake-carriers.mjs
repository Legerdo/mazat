// Bake both fittings of the carrier. All dimensions are in the shared
// bind-pose frame. Run node tools/bake-carriers.mjs to verify or pass
// --write to rebuild. Regenerate thumbnails from the rendered VRMs.
import fs from "node:fs";
import { medicPrint, packPrints, packShell, printPack } from "./pack-prints.mjs";
import { equipment, makeEquipment } from "./equipment.mjs";
import { loadouts, makeLoadout, loadoutPrints, finishes } from "./loadouts.mjs";
import { CatmullRomCurve3, Vector3, ShapeUtils, Vector2 } from "three";
import { encode } from "fast-png";
const dir = "public/library/pieces/";
const lib = JSON.parse(fs.readFileSync("public/library/index.json"));
const write = process.argv[2] === "--write";
function emit(path, bytes) {
  if (write) fs.writeFileSync(path, bytes);
  else if (!fs.readFileSync(path).equals(Buffer.from(bytes)))
    throw Error("Changed " + path);
}
const palette = ["#b49266", "#69533d", "#303238"];
// Wide palette cells withstand the nearest-filtered PS2 texture bake.
// Each of the three fabric channels has its own highlight and ink ramp.
const colors = [
  ...palette.flatMap((hex, i) =>
    [0.52, 0.71, 0.87, 1, 1.14, 1.32].map((v) => [
      ...hex
        .slice(1)
        .match(/../g)
        .map((n) => Math.min(255, Math.round(parseInt(n, 16) * v))),
      i + 1,
    ]),
  ),
  [241, 173, 72, 0],
  [252, 234, 191, 0],
  [112, 211, 181, 0],
  [39, 52, 47, 0],
];
// Install the optional baker with npm install --prefix exports/shirt-tools @resvg/resvg-js
import { createRequire } from "node:module";
const { Resvg } = createRequire(import.meta.url)(
  "../exports/shirt-tools/node_modules/@resvg/resvg-js",
);
const size = 2048;
const islands = {};
const mask = new Uint8Array(size * size);
let svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#a1825b"/>';
const box = (x, y, w, h, c, r = 0) =>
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
  c +
  '"/>';
function block(name, x, y, w, h, channel, c, detail = "") {
  islands[name] = [x, y, w, h];
  for (let i = (y - 4) * 2; i < (y + h + 4) * 2; i++)
    mask.fill(channel, i * size + (x - 4) * 2, i * size + (x + w + 4) * 2);
  svg +=
    '<g transform="translate(' +
    x +
    " " +
    y +
    ')">' +
    box(-4, -4, w + 8, h + 8, c) +
    detail +
    "</g>";
}
colors.push([211, 66, 48, 0]);
colors.forEach(([r, g, b, zone], i) =>
  block(i, 6 + 42 * i, 6, 30, 30, zone, "rgb(" + [r, g, b].join(",") + ")"),
);
// Electronics, medical equipment and the badge binding share the polymer
// palette but sample an undyed copy, isolated from the magazine and buckles.
colors.forEach(([r, g, b, zone], i) => {
  if (zone === 3)
    block(
      "fixed" + i,
      6 + 42 * i,
      946,
      30,
      30,
      0,
      "rgb(" + [r, g, b].join(",") + ")",
    );
});
const edge = (x, y, w, h, r, c, t, d = "") =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="none" rx="' +
  r +
  '" stroke="' +
  c +
  '" stroke-width="' +
  t +
  '" stroke-dasharray="' +
  (d || "none") +
  '"/>';
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const piping = (w, h, r = 8) =>
  edge(2, 2, w - 4, h - 4, r, "#64482f", 4) +
  edge(6, 6, w - 12, h - 12, r, "#cea778", 3) +
  edge(11, 11, w - 22, h - 22, r, "#846543", 1.5, "6 3");
let seed = 13;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
function pile(w, h) {
  return repeat(((w * h) / 15) | 0, () =>
    box(
      rand() * (w - 4),
      rand() * (h - 3),
      1 + rand() * 2,
      1 + rand() * 1.3,
      rand() > 0.52 ? "#ffffff1e" : "#10090029",
    ),
  );
}
function web(w, h, rows, cols) {
  const dy = (h - 24) / rows,
    dx = (w - 40) / cols;
  return repeat(rows, (i) => {
    const y = 12 + dy * i,
      H = dy * 0.7;
    return (
      box(9, y + 3, w - 18, H + 2, "#826543", 4) +
      box(9, y, w - 18, H, "#b59469", 4) +
      box(10, y, w - 20, 2, "#d1ae7c") +
      edge(14, y + 4, w - 28, H - 8, 1, "#94734e", 1.5, "5 3") +
      repeat(
        cols + 1,
        (j) =>
          box(18 + j * dx, y + 1, 5, H - 2, "#98764f") +
          box(18 + j * dx, y + 2, 2, H - 4, "#785b3f") +
          box(22 + j * dx, y + 2, 2, H - 4, "#cfa876"),
      )
    );
  });
}
block(
  "shell",
  ...packShell,
  1,
  "#a18059",
  '<g transform="translate(0 123)">' +
    web(464, 377, 6, 8) +
    "</g>" +
    piping(464, 502, 16) +
    edge(19, 20, 426, 462, 12, "#846443", 2),
);
block(
  "belt",
  8,
  570,
  464,
  186,
  1,
  "#94734e",
  web(464, 186, 3, 9) + piping(464, 186),
);
block(
  "pad",
  8,
  772,
  464,
  132,
  2,
  "#735c43",
  pile(464, 132) + edge(5, 5, 454, 122, 6, "#453827", 3, "6 3"),
);
const mark = fs
  .readFileSync("src/marks/fawn.svg", "utf8")
  .split("</title>")[1]
  .split("</svg>")[0];
block(
  "logo",
  488,
  52,
  240,
  240,
  0,
  "#292728",
  edge(7, 7, 226, 226, 16, "#a18155", 5, "5 2") +
    '<g transform="translate(15 15) scale(1.75)" fill="#ffdd9f">' +
    mark +
    "</g>" +
    pile(240, 240),
);
block(
  "strap",
  746,
  52,
  102,
  684,
  1,
  "#9c7953",
  box(18, 0, 66, 684, "#b8976b") +
    repeat(
      2,
      (i) =>
        box(12 + i * 76, 0, 3, 684, "#604730") +
        edge(21 + i * 58, 0, 2, 684, 1, "#81613e", 1.5, "6 3"),
    ) +
    repeat(152, (i) => box(24, i * 4.5, 54, 1, "#efca8c55")),
);
block(
  "velcro",
  866,
  52,
  146,
  302,
  1,
  "#bc986a",
  piping(146, 302) +
    box(15, 220, 116, 64, "#93734f", 6) +
    '<g transform="translate(15 220)">' +
    pile(116, 64) +
    "</g>" +
    edge(18, 224, 110, 54, 4, "#644a33", 2, "4 2"),
);
block(
  "mag",
  488,
  310,
  114,
  190,
  3,
  "#353537",
  repeat(
    3,
    (k) =>
      box(9 + k * 34, 10, 28, 170, "#1d1e22", 6) +
      box(12 + k * 34, 14, 22, 158, "#292a2d", 4) +
      box(11 + k * 34, 14, 2, 155, "#464547"),
  ) +
    repeat(
      2,
      (k) =>
        box(2, 35 + k * 53, 110, 10, "#393a3d") +
        box(2, 35 + k * 53, 110, 2, "#5b5858"),
    ),
);
block(
  "pouch",
  620,
  310,
  110,
  216,
  1,
  "#af8d62",
  piping(110, 216, 10) +
    box(2, 1, 106, 21, "#856645") +
    box(2, 2, 106, 3, "#d4b081") +
    box(23, 30, 64, 92, "#826444", 5) +
    '<g transform="translate(23 30)">' +
    pile(64, 92) +
    "</g>" +
    edge(26, 32, 58, 88, 4, "#63492e", 1.5, "4 3") +
    edge(20, 133, 70, 61, 3, "#856746", 2, "6 3") +
    '<path d="M18 200l16-33-8 32 52-1 12-24-4 27Z" fill="#946e47"/>',
);
block(
  "med",
  488,
  544,
  240,
  286,
  1,
  "#a5845b",
  piping(240, 286, 34) +
    box(20, 58, 200, 168, "#826444", 14) +
    '<g transform="translate(20 58)">' +
    pile(200, 168) +
    "</g>" +
    edge(25, 63, 190, 158, 10, "#5e452e", 3, "6 3") +
    box(18, 40, 204, 6, "#cbab7d") +
    box(18, 242, 204, 6, "#725439"),
);
block(
  "radio",
  866,
  372,
  146,
  210,
  0,
  "#353537",
  edge(6, 6, 134, 198, 12, "#161615", 5) +
    repeat(
      7,
      (k) =>
        box(22, 20 + k * 13, 102, 8, "#16171b", 4) +
        box(23, 28 + k * 13, 100, 2, "#535153"),
    ) +
    box(19, 119, 108, 49, "#111214", 6) +
    box(24, 124, 98, 39, "#475451", 4) +
    repeat(6, (k) => box(30 + k * 8, 151 - k * 4, 5, 5 + k * 4, "#8ae6bd")) +
    box(86, 132, 28, 9, "#f1d18c"),
);
block(
  "radioWrap",
  866,
  600,
  146,
  208,
  1,
  "#9b7953",
  web(146, 208, 3, 2) + piping(146, 208),
);
const { pixels } = new Resvg(svg + "</svg>").render();
const rgb = new Uint8Array(size * size * 3);
for (let i = 0; i < mask.length; i++)
  for (let k = 0; k < 3; k++) rgb[i * 3 + k] = pixels[i * 4 + k];
for (let [file, data, channels] of [
  ["carrier.png", rgb, 3],
  ["zones/carrier.png", mask, 1],
])
  emit(
    dir + file,
    encode({ width: size, height: size, data, channels, depth: 8 }),
  );
const clamp = (t) => Math.max(0, Math.min(1, t));
function build(rig, loaded, item) {
  const male = rig === "Rimor",
    unit = male ? 0.00117 : 0.001;
  const { doc } = JSON.parse(
    fs.readFileSync("public/library/" + lib.rigs[rig]),
  );
  const joints =
    doc.skins[doc.nodes.find((n) => n.name === "Body" && n.mesh != null).skin]
      .joints;
  const bones = ["Hips", "Spine", "Chest", "UpperChest"].map((b) =>
    joints.findIndex((k) => doc.nodes[k].name === "J_Bip_C_" + b),
  );
  if (bones.includes(-1)) throw Error("Missing carrier bone");
  const pos = [],
    norm = [],
    uv = [],
    j = [],
    w = [],
    tri = [];
  // Hard goods share a single bone even when they span multiple vertebrae.
  // Keep the flexible harness on the torso and blend only across the seams.
  let rigid = null;
  let fixedTrim = false;
  const mounts = [];
  // Contiguous vertex spans are also used for fitting the hardware to
  // different body types, before normal VRM animation takes over.
  const startMount = () => mounts.push([pos.length / 3]);
  const endMount = () => mounts.at(-1).push(pos.length / 3);
  function face(points, c) {
    const base = pos.length / 3;
    const a = new Vector3().subVectors(points[1], points[0]),
      b = new Vector3().subVectors(points.at(-1), points[0]);
    const normal = a.cross(b).normalize();
    if (normal.lengthSq() < 0.9) return;
    for (const p of points) {
      pos.push(p.x * unit, p.y * unit, p.z * unit);
      if (rigid !== null) {
        j.push(rigid, 0, 0, 0);
        w.push(1, 0, 0, 0);
      } else {
        const upper = clamp((p.y - 1117) / 42);
        const low = 0.38 * clamp((1015 - p.y) / 84);
        j.push(bones[2], bones[3], bones[1], 0);
        w.push(1 - upper - low, upper, low, 0);
      }
      norm.push(...normal);
      const fixed = fixedTrim && colors[c][3] === 3;
      uv.push((21 + 42 * c) / 1024, (fixed ? 961 : 21) / 1024);
    }
    for (let i = 1; i < points.length - 1; i++)
      tri.push(base, base + i, base + i + 1);
  }
  // Project the woven cloth in bind space. Adjacent faces share UVs
  // on each panel. Change projection only at a turned edge.
  function cloth(points, c, axis) {
    const start = uv.length;
    face(points, c);
    if (start === uv.length) return;
    const [l, t, width, height] = islands.shell;
    for (let i = 0; i < points.length; i++) {
      const {x,y,z} = points[i];
      if (axis?.centerY != null) {
        uv[start + i*2] = (l + width/2 - x * medicPrint.scale) / 1024;
        uv[start + i*2+1] = (t + medicPrint.offset - (y - axis.centerY) * medicPrint.scale) / 1024;
        continue;
      }
      const u = axis === "side" ? -z - 230 : x;
      const v = axis === "top" ? -z - 230 : y - 1170;
      uv[start + i*2] = (l + width/2 + u * .97) / 1024;
      // Three canvas strips give folds, turnings and the main cloth
      // the same grain at different values.
      const vertical = item === "Rucksack"
        ? height * (c - 1.5) / 3 - v * .30
        : height/2 - v * .94;
      uv[start + i*2+1] = (t + vertical) / 1024;
    }
  }
  // local depth runs out from the cloth. The pads arc gently over the ribs.
  const frontHeight = (y) =>
    male ? 131 - 0.00044 * (y - 1100) ** 2 : 166 - 0.00079 * (y - 1118) ** 2;
  const front = (x, y, z) =>
    new Vector3(
      x,
      y,
      frontHeight(y) +
        z -
        0.0011 * x * x -
        (male ? 0.004 : 0.006) * Math.max(0, y - 1147) ** 2,
    );
  const back = (x, y, z) =>
    new Vector3(
      -x,
      y,
      -122 - z + 0.0012 * x * x + 8 * Math.sin((y - 1000) * 0.012),
    );
  function plate(frame, xy, d, h, c, b = 0) {
    const center = xy.reduce(
      ([x, y], p) => [x + p[0] / xy.length, y + p[1] / xy.length],
      [0, 0],
    );
    const path = xy.map(([x, y]) => new Vector2(x, y));
    const rim = (depth, shrink) =>
      xy.map(([x, y]) =>
        frame(
          x + (center[0] - x) * shrink,
          y + (center[1] - y) * shrink,
          depth,
        ),
      );
    const a = rim(d, 0),
      m = rim(d + h - b, 0),
      f = b ? rim(d + h, 0.1) : m;
    for (let i = 0; i < xy.length; i++) {
      const k = (i + 1) % xy.length;
      face([a[i], a[k], m[k], m[i]], c);
      if (b)
        face([m[i], m[k], f[k], f[i]], xy[k][0] < xy[i][0] ? c + 1 : c - 1);
    }
    for (let [i, k, l] of ShapeUtils.triangulateShape(path, [])) {
      face([f[i], f[k], f[l]], c);
      face([a[l], a[k], a[i]], c - 1);
    }
  }
  function rect(frame, x, y, z, width, height, depth, c, r = 0, b = 0) {
    const l = x - width / 2,
      h = x + width / 2,
      d = y - height / 2,
      t = y + height / 2;
    plate(
      frame,
      r
        ? [
            [l + r, d],
            [h - r, d],
            [h, d + r],
            [h, t - r],
            [h - r, t],
            [l + r, t],
            [l, t - r],
            [l, d + r],
          ]
        : [
            [l, d],
            [h, d],
            [h, t],
            [l, t],
          ],
      z,
      depth,
      c,
      b,
    );
  }
  // A soft-edged panel follows its garment frame. Shared parametric grid
  // keeps the embroidered face, curved rim and lining registered when posed.
  function pad(
    frame,
    x,
    y,
    z,
    width,
    height,
    depth,
    c,
    r,
    b,
    map,
    nx = 4,
    ny = 4,
    shape = () => 1,
  ) {
    const point = (u, v, d, inset) => {
      const t = (v - 0.5) * (height - inset * 2),
        rad = Math.max(0, r - inset);
      const k = Math.max(0, Math.abs(t) - height / 2 + inset + rad);
      const half =
        width / 2 - inset - rad + Math.sqrt(Math.max(0, rad * rad - k * k));
      return frame(x + (2 * u - 1) * half * shape(v), y + t, z + d);
    };
    const grid = (n, radius, extent) =>
      [
        0,
        ...Array.from({ length: n - 1 }, (_, k) => (k + 1) / n),
        1,
        ...(radius > 0
          ? [(radius / extent) * 0.45, 1 - (radius / extent) * 0.45]
          : []),
      ].sort((a, b) => a - b);
    const U = grid(nx, 0, width),
      V = grid(ny, r, height);
    function quad(q, inside) {
      const idx = pos.length;
      face(
        q.map(([u, v]) => point(u, v, inside ? 0 : depth, inside ? 0 : b)),
        inside ? c - 1 : c,
      );
      if (map && !inside && pos.length > idx) {
        const [l, t, w, h] = islands[map];
        uv.splice(
          -8,
          8,
          ...q.flatMap(([u, v]) => [
            (l + u * w) / 1024,
            (t + (1 - v) * h) / 1024,
          ]),
        );
      }
    }
    for (let i = 1; i < U.length; i++)
      for (let k = 1; k < V.length; k++) {
        const q = [
          [U[i - 1], V[k - 1]],
          [U[i], V[k - 1]],
          [U[i], V[k]],
          [U[i - 1], V[k]],
        ];
        quad(q, false);
        quad(q.reverse(), true);
      }
    function side(u, v, a, t) {
      const edge = (d, i) => [point(u, v, d, i), point(a, t, d, i)];
      const base = edge(0, 0),
        wall = edge(depth - b, 0),
        top = edge(depth, b);
      face([...base, ...wall.slice().reverse()], c - 1);
      if (b) face([...wall, ...top.reverse()], a < u ? c + 1 : c);
    }
    for (let i = 1; i < U.length; i++) {
      side(U[i - 1], 0, U[i], 0);
      side(U[i], 1, U[i - 1], 1);
    }
    for (let k = 1; k < V.length; k++) {
      side(1, V[k - 1], 1, V[k]);
      side(0, V[k], 0, V[k - 1]);
    }
  }
  function rod(frame, x, y, z, r, h, c) {
    const at = (i, u) =>
      frame(
        x + r * Math.sin((i * Math.PI) / 6),
        y + u * h,
        z + r * Math.cos((i * Math.PI) / 6),
      );
    for (let i = 0; i < 12; i++) {
      face([at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)], c);
      face([at(i, 1), at(i + 1, 1), frame(x, y + h, z)], c + 1);
    }
  }
  // Side-release fastener. Both strap ends pass through the slots,
  // with a contrasting spring tab exposed through each scalloped side.
  function buckle(mount) {
    startMount();
    rigid = bones[3];
    for (const side of [-1, 1]) {
      rect(mount, 0, side * 22, 0, 41, 15, 7, 13, 3, 1.6);
      rect(mount, 0, side * 22, 7, 32, 9, 1, 12, 1);
      pad(mount, 0, side * 24, 7, 27, 11, 2, 3, 1, 0.6, null, 2, 1);
      for (let y of [-2, 0, 2])
        rect(mount, 0, side * 24 + y, 9, 24, 0.65, 0.5, 2);
    }
    // Male tongue and open-sided receiver, joined at the transverse seam.
    rect(mount, 0, -13, 0, 39, 9, 9, 14, 2, 1.5);
    rect(mount, 0, -6, 0, 29, 16, 9, 13, 2, 1.5);
    for (const side of [-1, 1]) {
      rect(mount, side * 17, 1, 1, 9, 17, 7, 12, 2);
      rect(mount, side * 17, 1, 7, 6, 12, 2, 10, 2, 1);
      for (let y of [-2, 1, 4]) rect(mount, side * 17, y, 9, 4, 1, 0.5, 8);
    }
    plate(
      mount,
      [
        [-18, -10],
        [18, -10],
        [18, -7],
        [13, -5],
        [13, 6],
        [20, 9],
        [20, 15],
        [17, 18],
        [-17, 18],
        [-20, 15],
        [-20, 9],
        [-13, 6],
        [-13, -5],
        [-18, -7],
      ],
      1,
      10,
      15,
      2,
    );
    rect(mount, 0, 3, 11, 19, 14, 1, 14, 2);
    for (let x of [-6, 6]) rect(mount, x, 3, 12, 1, 10, 0.6, 16);
    rect(mount, 0, -10, 9, 34, 1.5, 1, 12);
    rigid = null;
    endMount();
  }
  let antenna;
  if (item) {
    const mount = (bone, fn, stiff = true) => {
      const prior = rigid;
      rigid =
        typeof bone === "number"
          ? bones[bone]
          : joints.findIndex((i) => doc.nodes[i].name === "J_Bip_" + bone);
      if (rigid < 0) throw Error("Missing joint " + bone);
      if (stiff) startMount();
      fn();
      if (stiff) endMount();
      rigid = prior;
    };
    const make = equipment.some(([id]) => id === item) ? makeEquipment : makeLoadout;
    make(item, {
      face,
      cloth,
      plate,
      male,
      front,
      back,
      frontHeight,
      pad,
      rect,
      rod,
      buckle,
      mount,
    });
  } else original();

  function original() {
    for (const s of [-1, 1]) {
      const curve = new CatmullRomCurve3(
        [
          [79, 1153, front(79, 1153, 3).z],
          [80, 1186, front(80, 1186, 5).z],
          [87, 1226, male ? 84 : 108],
          [94, male ? 1259 : 1251, 41],
          [91, male ? 1280 : 1273, -13],
          [88, 1268, -70],
          [86, 1231, -103],
          [83, 1131, -111],
        ].map(([x, y, z]) => new Vector3(s * x, y, z)),
      );
      const strap = (x, t, d) => {
        const f = clamp(t / 450),
          p = curve.getPointAt(f),
          normal = curve.getTangentAt(f);
        return p.add(new Vector3(x, -normal.z * d, normal.y * d));
      };
      pad(
        strap,
        0,
        225,
        -12,
        53,
        450,
        20,
        3,
        10,
        4,
        "strap",
        4,
        27,
        (v) =>
          0.55 +
          0.45 * clamp((v - 0.2) / 0.055) -
          0.24 * clamp((v - 0.77) / 0.23),
      );
      for (const t of [124, 188, 332]) {
        pad(strap, 0, t, 5, 53, 18, 6, 9, 4, 2, null, 2, 2);
        rect(strap, 0, t + 4, 11, 45, 1.5, 1, 10);
      }
      // A planar mount keeps the buckle halves aligned over the curved strap.
      const origin = strap(0, 61, 7),
        tangent = curve.getTangentAt(61 / 450);
      const normal = new Vector3(0, -tangent.z, tangent.y).normalize();
      const across = tangent.clone().cross(normal).normalize();
      buckle((x, y, z) =>
        origin
          .clone()
          .addScaledVector(across, x)
          .addScaledVector(tangent, y)
          .addScaledVector(normal, z),
      );
      const wrap = (u, y, d) => {
        const theta = (s === 1 ? u : 315 - u) / 100;
        return new Vector3(
          s * ((male ? 146 : 150) + d) * Math.sin(theta),
          y,
          (male ? 2 : 16) + (male ? 116 + d : 125 + d) * Math.cos(theta),
        );
      };
      pad(wrap, 157.5, 1017, -15, 210, 125, 24, 3, 10, 4, "belt", 18, 3);
    }
    for (const panel of [front, back]) {
      const lift = panel === front ? (male ? 29 : 31) : 14;
      pad(
        panel,
        0,
        1066 + lift / 2,
        -27,
        235,
        250 + lift,
        34,
        3,
        14,
        5,
        "shell",
        10,
        12,
        (v) => 1 - 0.24 * clamp((v - 0.67) / 0.33),
      );
      pad(panel, 0, 1148 + lift * 0.74, 6, 124, 66, 3, 9, 4, 1, "pad", 6, 2);
      if (panel === front) {
        fixedTrim = true;
        pad(panel, 0, 1149 + lift * 0.74, 9, 53, 53, 3, 15, 5, 1, "logo", 4, 4);
        fixedTrim = false;
      } else {
        pad(panel, 0, 1164, 9, 89, 16, 10, 3, 4, 2, null, 6, 1);
      }
    }
    if (loaded) {
      rigid = bones[2];
      startMount();
      for (let k of [-1, 0, 1]) {
        // Tilt each insert as a unit instead of curving it around the ribs.
        const pouch = (x, y, z) =>
          new Vector3(
            x + k * 58,
            y,
            frontHeight(1070) +
              z -
              0.0011 * (k * 58) ** 2 -
              0.124 * k * x +
              (male ? 0.054 : 0.117) * (y - 1050),
          );
        pad(pouch, 0, 1020, 3, 56, 127, 24, 9, 7, 4, null, 2, 5);
        pad(pouch, 0, 1061, 12, 46, 102, 24, 15, 5, 2, "mag", 4, 4);
        pad(pouch, 0, 1111, 9, 50, 9, 30, 14, 3, 2, null, 3, 1);
        pad(
          pouch,
          0,
          1013,
          14,
          57,
          110,
          33,
          3,
          9,
          4,
          "pouch",
          5,
          6,
          (v) => 0.94 + 0.06 * Math.sin(v * 2.5),
        );
        // The keeper is a narrow fabric ribbon, folded over the floorplate.
        const arc = new CatmullRomCurve3(
          [
            [1010, 48],
            [1057, 49],
            [1074, 42],
            [1109, 40],
            [1117, 36],
            [1117, 11],
            [1110, 9],
          ].map(([y, z]) => new Vector3(0, y, z)),
        );
        const keeper = (x, t, d) => {
          const f = t / 145,
            p = arc.getPointAt(f),
            n = arc.getTangentAt(f);
          return pouch(x, p.y - n.z * d, p.z + n.y * d);
        };
        pad(keeper, 0, 72.5, -1, 20, 145, 2.6, 3, 3, 0.7, "velcro", 2, 16);
        rect(pouch, 0, 1019, 50, 15, 2, 1, 8);
      }
      endMount();
      fixedTrim = true;
      // Cant the soft side bags around the rib cage, just clear of the arms.
      const flank = (s, x, y, z) =>
        new Vector3(
          s * (117 + 0.73 * x + 0.68 * z),
          y,
          (male ? 95 : 124) - 0.68 * x + 0.73 * z,
        );
      const radio = (x, y, z) => flank(-1, -x, y, z),
        kit = (x, y, z) => flank(1, x, y, z);
      startMount();
      pad(radio, -3, 1053, -8, 40, 127, 39, 15, 6, 3, null, 3, 4);
      pad(radio, -3, 1090, 30, 37, 51, 3, 15, 3, 1, "radio", 2, 3);
      rod(radio, -11, 1114, 13, 6, 13, 14);
      rod(radio, -11, 1123, 13, 6.5, 2, 18);
      rod(radio, 8, 1113, 13, 5, 35, 14);
      const tip = pos.length / 3;
      rod(radio, 8, 1147, 13, 2.4, 85, 14);
      rod(radio, 8, 1231, 13, 3, 7, 14);
      antenna = [tip, pos.length / 3];
      pad(radio, -3, 1019, -11, 49, 87, 50, 3, 8, 4, "radioWrap", 4, 3);
      pad(radio, -3, 1058, 37, 49, 10, 4, 9, 2, 1, null, 2, 1);
      pad(radio, -17, 1083, 33, 7, 49, 3, 9, 2, 1, null, 1, 2);
      endMount();
      startMount();
      pad(kit, 0, 1016, -10, 70, 102, 47, 9, 16, 7, null, 4, 5);
      pad(kit, 0, 1016, 30, 68, 99, 11, 14, 15, 4, null, 4, 4);
      const bag = (x, y, z) =>
        kit(x, y, z - 0.004 * x * x - 0.002 * (y - 1016) ** 2);
      pad(bag, 0, 1016, 37, 68, 98, 17, 3, 15, 6, "med", 6, 6);
      rect(bag, 0, 1016, 54, 28, 9, 1.5, 19);
      rect(bag, 0, 1016, 54, 9, 28, 1.5, 19);
      rect(bag, 27, 1041, 48, 6, 21, 5, 14, 2);
      rect(bag, 27, 1033, 53, 5, 8, 1, 18, 1);
      // Folded tourniquet with a pale time strip, red tab and slim windlass.
      pad(kit, 47, 1018, 1, 25, 101, 26, 14, 8, 4, null, 3, 4);
      pad(kit, 47, 1017, 25, 20, 89, 6, 15, 4, 2, null, 2, 3);
      rect(kit, 47, 1054, 31, 17, 12, 2, 22, 2);
      for (const y of [993, 1040])
        pad(kit, 47, y, 22, 27, 13, 13, 9, 3, 2, null, 2, 1);
      rod(kit, 47, 982, 37, 3.1, 65, 13);
      for (let y of [983, 1038]) rod(kit, 47, y, 37, 3.7, 8, 15);
      rect(kit, 47, 1025, 33, 24, 12, 9, 19, 2);
      endMount();
    }
  }
  const file =
    (item || (loaded ? "LoadedCarrier" : "PlateCarrier")) + "-" + rig + ".bin";
  if (pos.length / 3 > 65535) throw Error("Split carrier mesh");
  emit(
    dir + file,
    Buffer.concat(
      [pos, norm, uv, j, w, tri].map((a, k) =>
        Buffer.from(
          (k === 3 || k === 5 ? new Uint16Array(a) : new Float32Array(a))
            .buffer,
        ),
      ),
    ),
  );
  return { file, n: pos.length / 3, count: tri.length, antenna, mounts };
}
const additions = [];
const lining = (slot) => slot === "InnerTop" ? ["5c0fcddca72acd77.png"] : [];
for (const loaded of [false, true]) {
  const part = {
    map: "carrier.png",
    Astrid: build("Astrid", loaded),
    Rimor: build("Rimor", loaded),
  };
  for (const slot of ["Outerwear", "InnerTop"]) {
    const id = slot + (loaded ? "-LoadedCarrier" : "-PlateCarrier");
    const zone = { key: id + ".0", file: "zones/carrier.png" };
    additions.push({
      id,
      slot,
      label: loaded ? "Loaded plate carrier" : "Plate carrier",
      parts: [part],
      mask: [],
      layers: lining(slot),
      zone,
      dyes: palette.map((color, i) => ({
        color,
        key: zone.key + "." + ["primary", "secondary", "tertiary"][i],
      })),
    });
  }
}
// Keep the released atlas byte-identical. The additional stitched panels
// use the spare strip at its bottom on the loadout variants only.
loadoutPrints({ block, box, edge, piping, repeat });
// Keep the printed cross independent of fabric dye.
const [left, top, width, height] = islands.ifak;
for (let y = -30; y < 30; y++)
  for (let x = -30; x < 30; x++)
    if ((x >= -10 && x < 10) || (y >= -10 && y < 10))
      mask[((top * 2 + height) + y) * size + left * 2 + width + x] = 0;
const sheet = new Resvg(svg + "</svg>").render().pixels;
emit(
  dir + "zones/loadout.png",
  encode({ width: size, height: size, data: mask, channels: 1, depth: 8 }),
);
const asRGB = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
const mids = palette.map((hex) => Math.max(...asRGB(hex)));
const packZones = new Set(["multicam", "rescue"]);
for (const [name, dyes] of Object.entries(finishes)) {
  const colors = dyes.map(asRGB);
  const file = "loadout-" + name + ".png";
  for (let i = 0; i < mask.length; i++) {
    const ch = mask[i] - 1;
    const val = Math.max(sheet[i * 4], sheet[i * 4 + 1], sheet[i * 4 + 2]);
    for (let k = 0; k < 3; k++)
      rgb[3 * i + k] =
        ch < 0
          ? sheet[4 * i + k]
          : Math.min(255, Math.round((colors[ch][k] * val) / mids[ch]));
  }
  if (packPrints.has(name)) {
    const zones = mask.slice();
    printPack(name, rgb, zones, islands, size, colors, Resvg);
    if (packZones.has(name))
      emit(dir + "zones/" + name + ".png", encode({width:size,height:size,data:zones,channels:1,depth:8}));
  }
  emit(
    dir + file,
    encode({ width: size, height: size, data: rgb, channels: 3, depth: 8 }),
  );
  lib.solar[file] = "pieces/" + file;
}
for (const [item, slot, label, finish] of loadouts) {
  const id = slot + "-" + item;
  const zone = { key: id + ".0", file: "zones/" + (packZones.has(finish) ? finish : "loadout") + ".png" };
  const part = {
    map: "loadout-" + finish + ".png",
    Astrid: build("Astrid", false, item),
    Rimor: build("Rimor", false, item),
  };
  additions.push({
    id,
    slot,
    label,
    parts: [part],
    mask: [],
    layers: lining(slot),
    zone,
    dyes: finishes[finish].map((color, i) => ({
      color,
      key: zone.key + "." + ["primary", "secondary", "tertiary"][i],
    })),
  });
}
const rows = JSON.parse(fs.readFileSync(dir + "index.json"));
for (const row of additions) {
  const i = rows.findIndex((r) => r.id === row.id);
  if (!write && JSON.stringify(rows[i]) !== JSON.stringify(row))
    throw Error("Changed " + row.id);
  rows[i < 0 ? rows.length : i] = row;
}
if (write) fs.writeFileSync(dir + "index.json", JSON.stringify(rows));
lib.solar["carrier.png"] = "pieces/carrier.png";
emit("public/library/index.json", JSON.stringify(lib));
console.log(write ? "Updated carriers." : "Carrier assets verified.");
