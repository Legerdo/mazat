// The pack and roll share the same lower rack in chest bind space.
// Millimetres, with positive depth facing out of the back of the pack.
import { bandProfile } from "../src/equipment.js";
import { CatmullRomCurve3, Vector3 } from "three";

export const equipment = [
  ["Assault", "AccessoryBack", "Assault backpack", "multicam"],
  ["Rucksack", "AccessoryBack", "Large rucksack", "canvas"],
  ["Medical", "AccessoryBack", "Medical backpack", "rescue"],
  ["Tags", "AccessoryNeck", "Dog tags", "alloy"],
  ["Band", "AccessoryBand", "Armband", "signal"],
  ["Mat", "AccessoryRoll", "Rolled sleeping mat", "sage"],
];

const { sin, cos, PI, abs, max, min } = Math;
const v = (...args) => new Vector3(...args);
const sides = [-1, 1];
const back = (x, y, d) => v(-x, y, -d);
const bias = (x, e) => Math.sign(x) * abs(x) ** e;
const sat = (t) => max(0, min(1, t));

// Parallel-transport a polygonal cord along a path. Used for seams,
// pull loops, the chain, and the cut edge of the foam roll.
function cord(face, points, r, c, n = 5) {
  let last, axis;
  for (let k = 0; k < points.length; k++) {
    const dir = points[min(k + 1, points.length - 1)]
      .clone()
      .sub(points[max(0, k - 1)])
      .normalize();
    axis ??= abs(dir.y) < 0.9 ? v(0, 1, 0) : v(0, 0, 1);
    const b = dir.clone().cross(axis).normalize();
    axis = b.clone().cross(dir);
    const ring = Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * PI) / n;
      return points[k]
        .clone()
        .addScaledVector(axis, r * cos(a))
        .addScaledVector(b, r * sin(a));
    });
    if (last)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        face([last[i], last[j], ring[j], ring[i]], c);
      }
    last = ring;
  }
}

function tags({ male, mount, face, pad, rect, rod }) {
  const bottom = male ? 128 : 165;
  for (const s of sides) {
    const chain = new CatmullRomCurve3(
      [
        [0, 1271, -91],
        [48, 1273, -58],
        [65, 1266, 7],
        [56, 1248, 56],
        [43, 1215, male ? 87 : 98],
        [19, 1170, bottom - 10],
        [0, 1141, bottom],
      ].map(([x, y, z]) => v(s * x, y, z)),
    );
    const points = chain.getSpacedPoints(52);
    cord(face, points, 1.05, 7);
    // Individual faceted beads interrupt the chain's highlight.
    for (const p of points.slice(1)) {
      const ring = [v(2, 0, 0), v(0, 0, 2), v(-2, 0, 0), v(0, 0, -2)].map((t) =>
        t.add(p),
      );
      for (let i = 0; i < 4; i++) {
        const a = ring[i],
          b = ring[(i + 1) % 4];
        face([a, p.clone().add(v(0, 2.3, 0)), b], 4);
        face([b, p.clone().add(v(0, -2.3, 0)), a], 2);
      }
    }
  }
  mount(2, () => {
    for (const s of [-1, 1]) {
      const a = s * 0.29,
        y0 = s < 0 ? 1138 : 1142;
      const frame = (x, y, d) =>
        v(
          x * cos(a) - y * sin(a),
          y0 + x * sin(a) + y,
          bottom + 4 + (s > 0 ? 5 : 0) + d - 0.14 * y,
        );
      pad(frame, 0, -21, -1, 30, 53, 3, 15, 8, 1, null, 2, 6);
      pad(frame, 0, -21, 2, 26, 49, 1.4, 4, 7, 0.6, null, 2, 5);
      pad(frame, 0, -21, 3.3, 23, 46, 0.6, 3, 5, 0.25, null, 2, 4);
      rect(frame, 0, -1, 3.9, 4, 4, 0.6, 13, 1.5);
      for (const [j, width] of [13, 17, 11, 15].entries()) {
        rect(frame, -9 + width / 2, -14 - j * 4, 3.9, width, 1, 0.4, 8);
        rect(frame, -9 + width / 2, -14.8 - j * 4, 3.9, width, 0.42, 0.4, 5);
      }
      for (const x of [-5, 0, 5]) rect(frame, x, -35, 4, 2, 5, 0.35, 9, 0.7);
      cord(
        face,
        [-1, 0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
          frame(0, 3 + 5 * cos((i * PI) / 4), 1 + 5 * sin((i * PI) / 4)),
        ),
        1,
        5,
      );
    }
  });
}

function armBand({ male, mount, pad, rect }) {
  // The arm is horizontal in bind pose. Roll the band about the humerus.
  const { pivot, radius, height, depth } = bandProfile(male);
  const frame = (u, t, d) => {
    const a = u / 57,
      r = radius + d - 0.055 * t;
    return v(pivot + t, height + r * cos(a), depth + r * sin(a));
  };
  mount(
    "L_UpperArm",
    () => {
      pad(frame, 0, 0, -1, 2 * PI * 57 + 0.1, 62, 2, 3, 0, 0.4, null, 48, 6);
      for (const t of [-26, 26])
        pad(frame, 0, t, 0.8, 2 * PI * 57 + 0.1, 3, 0.65, 15, 0, 0.2, null, 48, 1);
      pad(frame, 0, 0, 0.9, 76, 39, 0.95, 9, 4, 0.4, "binding", 12, 4);
      for (const x of [-18, 1, 20]) {
        const mark = (u, y, d) => frame(u + x + 0.46 * y, y, d);
        pad(mark, 0, 0, 1.8, 9, 22, 0.7, 15, 1, 0.2, null, 3, 4);
      }
      pad(frame, -104, 0, 0.8, 39, 60, 1.2, 3, 3, 0.4, "plain", 7, 5);
      rect(frame, -95, 0, 2, 4, 49, 0.8, 9, 0.2);
    },
    false,
  );
}

function mat({ mount, face, pad, rect }) {
  const center = 878,
    depth = 230;
  const roll = (x, angle, r) =>
    back(x, center + r * cos(angle), depth + r * sin(angle));
  mount(2, () => {
    const rings = [
      [-202, 51],
      [-200, 58],
      [-194, 60],
      [194, 60],
      [200, 58],
      [202, 51],
    ];
    for (let i = 0; i < 32; i++) {
      const a = (i * PI) / 16,
        b = a + PI / 16;
      for (let k = 1; k < rings.length; k++) {
        const [x, r] = rings[k - 1],
          [u, t] = rings[k];
        face(
          [roll(x, a, r), roll(x, b, r), roll(u, b, t), roll(u, a, t)],
          k === 3 ? 3 : k === 4 ? 4 : 2,
        );
      }
      for (const s of sides) {
        const cap = [
          roll(202 * s, a, 51),
          roll(202 * s, b, 51),
          roll(202 * s, 0, 0),
        ];
        face(s > 0 ? cap : cap.reverse(), 4);
      }
    }
    for (const s of sides) {
      const spiral = Array.from({ length: 95 }, (_, i) =>
        roll(s * 203, i * 0.29, 4 + 0.49 * i),
      );
      cord(face, spiral, 2.65, 1);
      const strap = (x, y, d) => roll(x, PI / 2 - y / 62, 60 + d);
      pad(
        strap,
        s * 119,
        0,
        -2,
        32,
        2 * PI * 62 + 0.2,
        6,
        9,
        1,
        1,
        "binding",
        2,
        32,
      );
      rect(strap, s * 119, 0, 4, 42, 32, 8, 14, 4, 2);
      rect(strap, s * 119, 0, 12, 29, 20, 1, 12, 2);
      rect(strap, s * 119, 3, 13, 25, 9, 2, 9, 1);
      pad(back, s * 119, 944, 216, 27, 85, 10, 9, 2, 1, "strap", 2, 4);
    }
    cord(
      face,
      [-198, 198].map((x) => roll(x, 2.27, 60)),
      1.6,
      2,
    );
  });
}

function harness({ male, pad, rect }, s) {
  const curve = new CatmullRomCurve3(
    [
      [110, 974, -162],
      [153, 990, -84],
      [163, 1011, 0],
      [144, 1048, 78],
      [114, 1100, male ? 102 : 132],
      [98, 1163, male ? 108 : 126],
      [92, 1227, male ? 87 : 104],
      [90, male ? 1272 : 1260, 32],
      [91, male ? 1283 : 1270, -21],
      [90, male ? 1260 : 1249, -93],
      [86, 1214, -148],
      [84, 1180, -165],
    ].map(([x, y, z]) => v(s * x, y, z)),
  );
  const length = curve.getLength();
  const frame = (x, t, d) => {
    const u = sat(t / length);
    const p = curve.getPointAt(u),
      dir = curve.getTangentAt(u);
    const side = v(1, 0, 0).lerp(v(0, s, 0), sat((0.44 - u) * 7));
    const n = side.cross(dir).normalize(),
      right = dir.clone().cross(n);
    return p.addScaledVector(right, x * 0.75).addScaledVector(n, d * 0.64 - 2);
  };
  pad(frame, 0, length / 2, -5, 31, length, 8, 9, 3, 1, "strap", 3, 38);
  const thick = 0.58 * length;
  pad(
    frame,
    0,
    length * 0.67,
    -8,
    56,
    thick,
    19,
    3,
    12,
    4,
    "strap",
    3,
    28,
    (t) => 0.6 + 0.4 * sin(PI * t) ** 0.6,
  );
  const at = length * 0.44;
  pad(frame, 0, at + 90, 10, 27, 165, 4, 9, 4, 1, "strap", 2, 8);
  for (const d of [71, 132])
    pad(frame, 0, at + d, 13, 49, 17, 5, 9, 2, 1, "binding", 3, 1);
  for (const d of [-14, 14]) rect(frame, 0, at + d, 11, 41, 8, 10, 14, 2, 1);
  for (const x of [-17, 17]) rect(frame, x, at, 11, 7, 23, 10, 13, 2, 1);
  rect(frame, 0, at, 12, 31, 7, 9, 15, 1, 1);
  pad(frame, 0, at - 23, 16, 23, 40, 6, 9, 3, 1, "binding", 2, 3);
}

// The expedition bag is built from horizontal cloth sections. The retaining
// straps, pocket rims and bindings use the same curves as the fabric.
function rucksack({ cloth, face, pad, rect }, clasp) {
  const path = (fn, a, b, n = 24) =>
    Array.from({ length: n + 1 }, (_, i) => fn(a + ((b - a) * i) / n));
  function sweep(profile, point, count = 32) {
    const rings = profile.map((row) =>
      Array.from({ length: count }, (_, i) => point((i * 2 * PI) / count, row)),
    );
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const axis =
        abs(sin(((i + 0.5) * 2 * PI) / count)) > 0.71 ? "side" : "front";
      for (let k = 1; k < rings.length; k++) {
        const a = rings[k - 1],
          b = rings[k];
        cloth([a[i], a[j], b[j], b[i]], profile[k][4] ?? 3, axis);
      }
      for (const k of [0, rings.length - 1]) {
        const ring = rings[k],
          center = ring[0].clone().lerp(ring[count / 2], 0.5);
        cloth([ring[k ? i : j], ring[k ? j : i], center], k ? 3 : 2, "top");
      }
    }
  }
  // Depth recedes near the shoulder blades. The sack is broadest just
  // above its reinforced base, and gathers in beneath the floating lid.
  const barrel = (a, [y, w, d, z]) => {
    const x = bias(sin(a), 0.78),
      t = bias(cos(a), 0.78);
    const gather = sat((y - 1180) / 122);
    const pucker =
      gather * (0.034 * sin(9 * a + 2 * gather) + 0.018 * sin(15 * a)) +
      0.013 * sin(5 * a + y * 0.032);
    return back(
      w * x * (1 + pucker),
      y + 3 * sin(3 * a + y * 0.02),
      z + t * d * (1 + pucker),
    );
  };
  const main = [
    [933, 87, 64, 216],
    [938, 112, 87, 216, 2],
    [955, 140, 104, 219, 2],
    [979, 151, 112, 222],
    [1007, 154, 115, 223],
    [1065, 151, 116, 222],
    [1122, 143, 110, 222],
    [1175, 144, 108, 220],
    [1216, 138, 101, 218],
    [1232, 129, 97, 217, 2],
    [1243, 134, 101, 217, 4],
    [1267, 133, 98, 215],
    [1295, 116, 84, 215, 2],
    [1312, 95, 66, 214, 2],
  ];
  sweep(main, barrel);
  cord(
    face,
    path((a) => barrel(a, main[3]), 0, 2 * PI, 36),
    2.4,
    8,
  );
  // Overhanging rain flap. Its hem dips at the two corners, while the
  // crown slopes away from the head and rises toward the grab handle.
  const hood = (a, [y, w, d, z]) => {
    const x = bias(sin(a), 0.79),
      t = bias(cos(a), 0.79);
    const dip = sat((1365 - y) / 88);
    return back(
      w * x * (1 - 0.07 * t),
      y - 14 * t - 17 * dip * x * x + 2.4 * sin(a * 4 + 0.6),
      z + d * t + 2.2 * sin(a * 5) * dip,
    );
  };
  const hoodRows = [
    [1283, 125, 101, 231],
    [1276, 144, 119, 232, 2],
    [1280, 150, 122, 231, 2],
    [1296, 154, 124, 229],
    [1324, 151, 120, 226],
    [1351, 139, 108, 219],
    [1371, 114, 90, 214],
    [1389, 78, 62, 209, 4],
    [1397, 42, 35, 205],
  ];
  sweep(hoodRows, hood, 40);
  cord(
    face,
    path((a) => hood(a, hoodRows[2]), 0, 2 * PI, 44),
    2.5,
    8,
  );
  cord(
    face,
    path((a) => hood(a, hoodRows[5]), 0, 2 * PI, 40),
    2.3,
    9,
  );
  const patch = (u, y, d) =>
    back(u, 1302 + y, 353 + d - 0.00225 * u * u - 0.225 * y - 0.004 * y * y);
  pad(patch, 0, 0, -5, 125, 47, 10, 9, 7, 2, "pad", 8, 5);
  pad(patch, 0, 0, 4, 47, 47, 4, 14, 5, 1, "logo", 5, 5);

  // The shove-it pocket swells below a dipped, bound opening.
  const pocket = (a, [y, w, d, z]) => {
    const x = bias(sin(a), 0.82),
      t = bias(cos(a), 0.82);
    return back(
      w * x,
      y + sat((y - 1090) / 90) * (19 * x * x - 9 * t),
      z + d * t,
    );
  };
  const belly = [
    [961, 72, 19, 291],
    [974, 99, 37, 300, 2],
    [1001, 117, 51, 310],
    [1054, 123, 56, 317],
    [1110, 119, 53, 317],
    [1157, 114, 47, 310],
    [1176, 110, 45, 307, 2],
    [1184, 114, 46, 308, 4],
    [1191, 111, 43, 310],
  ];
  sweep(belly, pocket);
  cord(
    face,
    path((a) => pocket(a, belly[7]), -2, 2, 32),
    3.4,
    9,
  );

  for (const s of sides) {
    // Side bellows follow the lower taper and fold under a cinched rim.
    const pouch = (a, [y, w, d, z]) => {
      const x = bias(sin(a), 0.87),
        t = bias(cos(a), 0.87);
      const bend = (y - 1075) / 106;
      return back(
        s * (143 - 12 * bend * bend) + w * x,
        y + 7 * t + 2 * sin(a * 3),
        z + d * t,
      );
    };
    const rows = [
      [977, 21, 38, 218],
      [986, 38, 61, 220, 2],
      [1012, 46, 75, 221],
      [1052, 43, 78, 223],
      [1064, 42, 76, 223, 2],
      [1080, 47, 78, 223, 4],
      [1128, 45, 74, 220],
      [1159, 40, 70, 219],
      [1169, 36, 65, 218, 2],
      [1176, 45, 74, 218],
      [1190, 43, 70, 217],
      [1200, 35, 65, 217],
      [1206, 26, 50, 217],
    ];
    sweep(rows, pouch, 24);
    cord(
      face,
      path((a) => pouch(a, rows[9]), 0, 2 * PI, 28),
      2.4,
      8,
    );
    const side = (u, y, d) =>
      back(
        s * (184 - 0.00362 * u * u - 0.001 * (y - 1070) ** 2 + d),
        y - 0.082 * s * u,
        222 - s * u,
      );
    pad(side, 0, 1060, -3, 157, 12, 6, 9, 2, 0.7, "binding", 14, 1);
    rect(side, 0, 1060, 3, 18, 16, 4, 14, 2, 0.75);
    rect(side, 0, 1060, 7, 10, 7, 0.7, 9, 1);
    pad(side, 0, 1167, -5, 18, 48, 11, 9, 3, 1, "strap", 2, 4);
    pad(side, 0, 1158, 6, 22, 9, 3, 9, 2, 1, "binding", 2, 1);

    const knots = [
      [955, 80, 285],
      [1000, 85, 351],
      [1050, 87, 364],
      [1110, 86, 361],
      [1165, 84, 350],
      [1204, 81, 341],
      [1250, 78, 345],
      [1290, 77, 344],
      [1335, 73, 331],
    ].map(([y, x, d]) => v(x, y, d));
    const line = new CatmullRomCurve3(knots);
    const web = (u, y, d) => {
      const p = line.getPoint(sat(y / 8));
      return back(s * p.x + u, p.y, p.z + d - u * s * 0.31);
    };
    pad(web, 0, 4, -2, 13, 8, 4, 9, 0.07, 0, "strap", 3, 40);
    pad(web, 0, 7.79, -1, 17, 0.28, 4, 9, 0.07, 0, "binding", 3, 3);
    clasp(s * 81, 1204, 342);
    for (const k of [1, 4, 7])
      pad(web, 0, k, 2, 16, 0.16, 2.5, 9, 0, 0, "binding", 2, 1);
    const lacing = [];
    for (const [i, [y, x, z]] of [
      [1005, 44, 359],
      [1052, 53, 371],
      [1101, 53, 369],
      [1144, 47, 361],
    ].entries()) {
      const u = s * (i % 2 ? x : -x);
      pad(back, u, y, z - 5, 15, 19, 8, 9, 3, 1, "binding", 2, 2);
      if (i) {
        const prev = lacing.at(-1);
        lacing.push(
          prev
            .clone()
            .lerp(back(u, y, z + 5), 0.5)
            .add(v(0, 0, -5)),
        );
      }
      lacing.push(back(u, y, z + 5));
    }
    cord(face, lacing, 2.1, 13, 6);
  }
}

// Soft compartments have a rounded shoulder, eased corners and a
// gently crowned front. Each zip follows the actual contour of its seam.
function pack(item, kit) {
  const { pad, rect, face, cloth, mount } = kit;
  const large = item === "Rucksack",
    medic = item === "Medical";
  const w = medic ? 273 : 259,
    h = large ? 466 : medic ? 351 : 328;
  const low = 934,
    top = low + h,
    mid = (low + top) / 2;
  const front = medic ? 284 : 269;
  for (const s of sides) harness(kit, s);
  mount(2, () => {
    function casework(x, y, z, width, height, depth, r, c, print = null) {
      // Sweep rounded sections from the spine to the outer face.
      const center = z + depth / 2;
      const edge = (a, shrink = 0, d = center) => {
        const pocket = width < 100;
        const round = pocket ? 0.57 : height > 280 ? 0.66 : 0.58;
        const u = bias(cos(a), round),
          t = bias(sin(a), round);
        const cap = max(t, 0),
          bottom = max(-t, 0);
        const taper =
          1 - (pocket ? 0.085 : 0.165) * cap ** 2 - 0.055 * bottom ** 3;
        const crown = 4 * (1 - u * u) * cap;
        return back(
          x + (width / 2 - shrink) * u * taper,
          y + (height / 2 - shrink) * t + crown,
          d,
        );
      };
      const sections = [
        [z, r],
        [z + 5, r * 0.4],
        [z + r, 0],
        [z + depth - r, 0],
        [z + depth - r * 0.35, r * 0.23],
        [z + depth - 2, r * 0.61],
        [z + depth, r],
        [z + depth + 4, r + 13],
      ];
      const count = 48;
      for (let i = 0; i < count; i++) {
        const a = (i * 2 * PI) / count,
          b = a + (2 * PI) / count;
        for (let k = 1; k < sections.length; k++) {
          const [d, j] = sections[k - 1],
            [f, l] = sections[k];
          cloth(
            [edge(a, j, d), edge(b, j, d), edge(b, l, f), edge(a, l, f)],
            c,
            k >= 5
              ? (print ?? "front")
              : Math.abs(cos(a + PI / count)) > 0.66
                ? "side"
                : "top",
          );
        }
        cloth([edge(b, r, z), edge(a, r, z), back(x, y, z)], c - 1);
        cloth(
          [
            edge(a, r + 13, z + depth + 4),
            edge(b, r + 13, z + depth + 4),
            back(x, y, z + depth + 7),
          ],
          c,
          print,
        );
      }
      return (d, radius, color, start = -0.49, stop = PI + 0.49) => {
        const path = Array.from({ length: 32 }, (_, i) =>
          edge(start + ((stop - start) * i) / 31, 0, d),
        );
        cord(face, path, radius, color, 6);
      };
    }
    function pull(x, y, z, lean) {
      const f = (u, t, d) => back(x + u + t * lean, y + t, z + d);
      rect(f, 0, 0, 0, 11, 16, 7, 15, 2, 1);
      rect(f, 0, 1, 7, 6, 8, 2, 17, 1);
      cord(
        face,
        [
          [-3, -5, 6],
          [-4, -26, 9],
          [0, -32, 10],
          [4, -26, 9],
          [3, -5, 6],
        ].map((p) => f(...p)),
        1.8,
        13,
      );
      rect(f, 0, -30, 7, 11, 14, 6, 9, 2, 1);
      rect(f, 0, -31, 13, 6, 2, 1, 4);
    }
    function clasp(x, y, d) {
      const inset = (a, b, c) =>
        back(x + (a - x) * 0.51, y + (b - y) * 0.54, d + (c - d) * 0.34);
      rect(inset, x, y, d, 39, 42, 9, 13, 5, 2);
      rect(inset, x, y + 1, d + 9, 32, 22, 4, 15, 4, 1);
      for (const a of [-1, 1]) {
        rect(inset, x + a * 16, y, d + 11, 7, 11, 2, 12, 1);
        rect(inset, x, y + a * 16, d + 9, 25, 5, 2, 9, 1);
      }
      rect(inset, x, y + 5, d + 13, 21, 1.8, 1, 17);
    }
    // Shoulder yoke, grab loop and spacer cushions.
    for (const s of sides)
      pad(back, 80 * s, 1082, 95, 85, 266, 49, 9, 26, 8, "binding", 3, 5);
    const handle = new CatmullRomCurve3(
      [
        [-64, -22],
        [-59, 18],
        [-30, 27],
        [30, 27],
        [59, 18],
        [64, -22],
      ].map(([x, y]) => back(x, top + (large ? y * 0.74 : y), 187)),
    );
    const grip = (x, t, d) => {
      const p = handle.getPointAt(sat(t / 180)),
        dir = handle.getTangentAt(sat(t / 180));
      return p.add(v(dir.y * d, -dir.x * d, -x));
    };
    if (large) pad(grip, 0, 90, -1.5, 14, 180, 3, 9, 2, 0.65, "strap", 2, 24);
    else pad(grip, 0, 90, -3, 22, 180, 6, 9, 3, 2, "strap", 2, 16);
    if (large) return rucksack(kit, clasp);
    const zip = casework(0, mid, 120, w, h, front - 120, 30, 3);
    zip(front - 53, 5, 7, -0.85, PI + 0.85);
    zip(front - 53, 2.6, 14, -0.85, PI + 0.85);
    zip(front - 34, 2.3, 4);
    for (const s of sides) {
      // Reinforced box pockets and compression tape along the flanks.
      const x = s * (w / 2 - 6),
        pocketH = medic ? 152 : 137;
      const pocketW = 67;
      casework(
        x,
        low + 29 + pocketH / 2,
        157,
        pocketW,
        pocketH,
        front - 158,
        18,
        2,
      );
      pad(
        back,
        x,
        low + 7 + pocketH,
        front - 2,
        pocketW - 8,
        48,
        11,
        3,
        9,
        3,
        "plain",
        3,
        3,
      );
      pad(
        back,
        x,
        low + 15 + pocketH,
        front + 8,
        26,
        12,
        3,
        9,
        2,
        1,
        null,
        1,
        1,
      );
      const side = (u, y, d) =>
        v(-s * (w / 2 + d), y, -(front + 120) / 2 + s * u);
      for (const band of [low + 76, top - 86]) {
        const lower = band < mid;
        const reach = lower ? pocketW / 2 - 4 : -10;
        const tape = (u, y, d) =>
          side(
            u,
            y,
            d -
              (lower ? 11 : 9) *
                ((2 * (u + (lower ? 18 * s : 0))) / (front - 145)) ** 4,
          );
        pad(
          tape,
          lower ? -18 * s : 0,
          band,
          reach - 5,
          lower ? front - 162 : front - 145,
          17,
          7,
          9,
          5,
          2,
          "binding",
          4,
          2,
        );
        rect(tape, lower ? -18 * s : 12, band, reach + 2, 23, 23, 5, 14, 4, 1);
        rect(tape, lower ? -18 * s : 12, band, reach + 7, 11, 14, 1, 9, 1);
      }
    }

    if (medic) {
      const zip = casework(0, mid, front - 16, 243, 298, 68, 25, 3);
      zip(front + 21, 3.6, 13, -1, PI + 1);
      pad(back, 0, mid + 57, front + 56, 110, 110, 6, 9, 10, 2, "logo", 5, 5);
      for (const s of sides) pull(s * 69, mid + 124, front + 59, s * 0.21);
      const pocket = casework(0, mid - 68, front + 34, 210, 113, 54, 15, 3, {
        centerY: mid - 68,
      });
      pocket(front + 65, 2.3, 7);
      for (const s of sides)
        pad(
          back,
          s * 62,
          mid - 68,
          front + 91,
          19,
          66,
          5,
          9,
          3,
          1,
          "strap",
          2,
          4,
        );
    } else {
      const pouch = casework(0, 1036, front - 34, 223, 174, 80, 29, 3);
      pouch(front + 17, 3.2, 7, -0.73, PI + 0.73);
      for (const s of sides) pull(s * 48, 1105, front + 51, s * 0.29);
      // Recessed horizontal webbing, leaving the shell print visible between strips.
      for (let i = 0; i < 3; i++) {
        const span = i === 2 ? 146 : 169,
          y = 993 + i * 33;
        pad(back, 0, y, front + 50, span, 19, 5, 9, 3, 1, "binding", 6, 2);
        for (const x of [-2, -1, 0, 1, 2])
          rect(back, (x * span) / 5, y, front + 55, 2.3, 18, 1, 7);
      }
      pad(back, 0, 1179, front + 2, 142, 52, 7, 9, 6, 2, "pad", 4, 3);
      pad(back, -32, 1179, front + 9, 48, 48, 4, 14, 5, 2, "logo", 3, 3);
      for (let i = 0; i < 3; i++) {
        const slash = (x, y, d) => back(x + 0.47 * y, 1179 + y, d);
        rect(slash, 9 + 16 * i, 0, front + 9, 9, 25, 2, 4, 1);
      }
    }
  });
}
export function makeEquipment(item, kit) {
  if (item === "Mat") return mat(kit);
  if (item === "Tags") return tags(kit);
  if (item === "Band") return armBand(kit);
  return pack(item, kit);
}
