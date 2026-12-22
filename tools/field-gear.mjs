import { Triangle, Vector3 as V } from "three";
const clamp = (x) => Math.max(0, Math.min(1, x));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const { sin, cos, PI, abs } = Math;

// Attach both pocket faces to the sleeve rather than painting a flat rectangle
// across distorted triangles. Sample weights before assigning the pocket UVs.
export function shoulderPanels([pos, norm, uv, joints, weights, index], unit) {
  const patches = [];
  for (let k = 0; k < index.length; k += 3) {
    const ids = index.slice(k, k + 3);
    if (ids.every((i) => uv[i * 2 + 1] < 0.21))
      patches.push([
        ids,
        ids.map((i) => new V(1024 * uv[i * 2], 1024 * uv[i * 2 + 1], 0)),
      ]);
  }
  for (const left of [true, false]) {
    const ticks = [
      0, 0.035, 0.08, 0.2, 0.29, 0.4, 0.5, 0.6, 0.7, 0.8, 0.92, 0.965, 1,
    ];
    for (const [j, v] of ticks.entries())
      for (const [i, u] of ticks.entries()) {
        const longitudinal = 345 - 78 * v;
        const point = new V(
          left ? 1024 - longitudinal : longitudinal,
          108 + (left ? -1 : 1) * (u - 0.5) * 66,
          0,
        );
        const bary = new V();
        const hit = patches.find(
          ([, tri]) =>
            Triangle.getBarycoord(point, ...tri, bary) &&
            Math.min(...bary.toArray()) >= -1e-5,
        );
        if (!hit) throw Error("Sleeve edge " + point.toArray());
        const p = new V(),
          n = new V(),
          influences = new Map();
        for (const [k, id] of hit[0].entries()) {
          const w = Math.max(0, bary.getComponent(k));
          p.addScaledVector(new V().fromArray(pos, id * 3), w);
          n.addScaledVector(new V().fromArray(norm, id * 3), w);
          for (let q = id * 4; q < id * 4 + 4; q++)
            influences.set(
              joints[q],
              (influences.get(joints[q]) ?? 0) + weights[q] * w,
            );
        }
        const bones = [...influences].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const total = bones.reduce((s, [, w]) => s + w, 0);
        for (const [joint, w] of bones) {
          joints.push(joint);
          weights.push(w / total);
        }
        const h =
          Math.min(1, Math.min(u, v, 1 - u, 1 - v) * 17) * (v < 0.25 ? 9 : 7) -
          0.8;
        const k = pos.length / 3,
          w = ticks.length;
        pos.push(...p.addScaledVector(n.normalize(), -unit * h).toArray());
        norm.push(...n.toArray());
        uv.push(((left ? 702 : 12) + 310 * u) / 1024, (625 + 390 * v) / 1024);
        if (i && j) index.push(k - w - 1, k - w, k, k - w - 1, k, k - 1);
      }
  }
}

// Both mantles must clear a horizontal sleeve in the VRM bind pose.
// Form an arch over each arm and let the cloth taper into the fixed bib
// outside the depth of the sleeve. Keep the crown attached to the arm.
export function mantleSpan(angle, t) {
  const side = abs(sin(angle));
  const lift = ramp(side, 0.68, 0.945);
  const arm = ramp(side, 0.71, 0.935) * ramp(t, 0.025, 0.29);
  const roof =
    1316 -
    16 * ramp(t, 0, 0.26) -
    10 * t -
    6 * ramp(abs(cos(angle)), 0.09, 0.39);
  return { lift, arm, roof };
}

export function rainCape(rig, { doc, scalp }) {
  const skin =
    doc.skins[doc.nodes.find((n) => n.name === "Body" && n.mesh != null).skin];
  function bone(s) {
    let id = skin.joints.findIndex((k) => doc.nodes[k].name === "J_Bip_" + s);
    if (id < 0) throw Error(s);
    return id;
  }
  const chest = bone("C_UpperChest"),
    hips = bone("C_Hips"),
    head = bone("C_Head"),
    left = bone("L_UpperArm"),
    right = bone("R_UpperArm");
  const male = rig === "Rimor",
    scale = male ? 0.00117 : 0.001;
  const pos = [],
    norm = [],
    uv = [],
    joints = [],
    weights = [],
    index = [];
  function grid(cols, rows, fn, reverse = false) {
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [p, n, x, y, b = chest, w = 1, c = chest, q = 0] = fn(
          i / cols,
          j / rows,
        );
        const k = pos.length / 3,
          r = cols + 1;
        pos.push(...p.multiplyScalar(scale).toArray());
        norm.push(...n.normalize().toArray());
        uv.push(x / 1024, y / 1024);
        joints.push(b, c, chest, 0);
        weights.push(w, q, Math.max(0, 1 - w - q), 0);
        if (i && j) {
          const faces = [k - r - 1, k - 1, k, k - r - 1, k, k - r];
          index.push(...(reverse ? faces.reverse() : faces));
        }
      }
  }
  function drape(a, t) {
    const side = Math.sign(a) || 1,
      s = abs(sin(a)),
      f = cos(a);
    const { x, y, z, flare } = capeSurface(a, t, s, f);
    const { lift } = mantleSpan(a, t);
    const arm =
      (0.93 - 0.055 * ramp(t, 0.16, 0.7)) *
      ramp(s, 0.66 + 0.039 * ramp(t, 0.28, 0.92), 0.94) *
      ramp(t, 0.03, 0.205);
    const hip = (1 - arm) * ramp(t, 0.4, 0.94) * (1 - ramp(s, 0.58, 0.95));
    const P = new V(side * x, y, z);
    const slope =
      (0.38 * cos(14 * a + 0.6 * sin(6 * a + t * 4)) + 0.24 * cos(22 * a - t)) *
      flare;
    const nx = s * 0.62 - slope * f * side,
      ny = 0.1 + 0.9 * (1 - ramp(t, 0, 0.26));
    const N = new V(
      side * (nx * (1 - lift) - slope * lift * f),
      ny + lift * (1 - ny),
      f * (1 + lift) + slope * sin(a),
    );
    return [P, N, side > 0 ? left : right, arm, hip];
  }
  // Keep the columns parallel around the body. Using world Y here
  // would shear the print where the two arm openings rise to the elbow.
  grid(120, 36, (u, t) => {
    const a = PI * (2 * u - 1);
    const [p, n, b, w, q] = drape(a, t);
    return [p, n, 8 + 1008 * u, 60 + t * 520, b, w, hips, q];
  });
  // Shaped hood with a turned face binding, open at the cheeks.
  const crown = scalp.max[1] / scale,
    cz = (scalp.min[2] + scalp.max[2]) / (2 * scale);
  const radius = scalp.max[0] / scale;
  function hood(u, v) {
    const gap = 1.02 * ramp(v, 0.23, 0.36) * (1 - 0.79 * ramp(v, 0.72, 1));
    const a = gap + u * (2 * PI - 2 * gap),
      cap = (Math.min(1, v / 0.38) * PI) / 2;
    const f = cos(a),
      s = sin(a),
      gather = ramp(v, 0.7, 1);
    const edge = 1 - ramp(Math.min(u, 1 - u), 0.01, 0.032);
    const r =
      sin(cap) *
      (radius + 33 + 6 * sin(11 * a + v * 4) + edge * 4 - 22 * gather);
    const x = s * r;
    const y =
      crown +
      40 -
      113 * (1 - cos(cap)) -
      ((crown - 1203) * Math.max(0, v - 0.38)) / 0.62 +
      gather * (85 + 99 * s * s) +
      edge * 5 -
      18 * ramp(v, 0.22, 0.32) * (1 - ramp(v, 0.32, 0.39)) * Math.max(0, f);
    const z =
      cz +
      f * (r + 18 * sin(cap)) +
      Math.max(0, f) ** 3 * (17 + 18 * sin(v * PI)) * (1 - gather);
    return [
      new V(x, y, z),
      new V(s * sin(cap), cos(cap), f * sin(cap)),
      210 + 604 * u,
      603 + v * 255,
      head,
      1,
    ];
  }
  grid(64, 28, hood);
  // Soft collar bridges hood to cape. Put the eyelets and drawcord on the chest.
  grid(48, 6, (u, t) => {
    const a = PI * (2 * u - 1),
      r = 104 + 16 * t + 4 * sin(PI * t) + 2 * cos(7 * a);
    return [
      new V(sin(a) * r, 1330 - 54 * t - 16 * cos(a), r * cos(a) - 12),
      new V(sin(a), 0.23, cos(a)),
      u * 685,
      877 + t * 49,
    ];
  });
  function tube(points, r, swatch) {
    grid(
      9,
      points.length - 1,
      (u, t) => {
        let j = Math.round(t * (points.length - 1)),
          p = points[j],
          axis = points[Math.min(j + 1, points.length - 1)]
            .clone()
            .sub(points[Math.max(0, j - 1)])
            .normalize();
        let b = axis
            .clone()
            .cross(new V(1, 0, 0))
            .normalize(),
          c = axis.clone().cross(b);
        let n = b
          .multiplyScalar(cos(2 * PI * u))
          .addScaledVector(c, sin(2 * PI * u));
        return [
          p.clone().addScaledVector(n, typeof r === "function" ? r(t) : r),
          n,
          swatch,
          974,
        ];
      },
      true,
    );
  }
  for (let sign of [-1, 1]) {
    tube([new V(sign * 28, 1288, 102), new V(sign * 28, 1288, 111)], 6, 130);
    tube(
      [
        new V(sign * 28, 1288, 111),
        new V(sign * 22, 1283, 116),
        new V(sign * 6, 1268, 119),
        new V(sign * 3, 1248, 122),
        new V(sign * 8 - 6, 1220, 137),
        new V(sign * 5 - 9, 1190, 166),
        new V(-14, 1183, 168),
      ],
      2.25,
      130,
    );
  }
  tube(
    [
      new V(0, 1275, 117),
      new V(0, 1272, 119),
      new V(0, 1258, 122),
      new V(0, 1256, 122),
    ],
    (t) => (t === 0 || t === 1 ? 5 : 10),
    140,
  );
  tube([new V(-13, 1192, 166), new V(-15, 1181, 169)], 5, 145);
  return [pos, norm, uv, joints, weights, index];
}

function capeSurface(a, t, s, f) {
  const wing = ramp(s, 0.55, 0.84),
    neck = ramp(t, 0, 0.2);
  const flare = Math.pow(t, 0.68);
  const folds =
    (sin(a * 14 + 0.6 * sin(6 * a + t * 4)) * 11 +
      sin(22 * a - t) * 5 +
      sin(8 * a + t) * 7) *
    flare;
  // A dipped corner either side of the front and back panel, then a
  // lifted hem through each arm opening. Keep the central fall vertical.
  const x = (97 + 89 * neck + 143 * flare + 127 * t * wing + folds) * s;
  const y =
    1318 -
    663 * t +
    (wing * 245 + 105 * s ** 8) * t ** 1.29 +
    7 * flare * sin(10 * a + 0.8) +
    13 * cos(a * 6) * flare -
    39 * ramp(s, 0.32, 0.52) * (1 - ramp(s, 0.52, 0.7)) * t ** 3;
  // Let the cloth fall back in below the chest. Keep the pitched roof over
  // the arms, drawing the free panels inward between the folds.
  const fall = ramp(t, 0.29, 0.52) * (1 - ramp(t, 0.57, 0.91));
  const free = 1 - ramp(s, 0.58, 0.88);
  const z = (85 + 73 * ramp(t, 0, 0.32) + 22 * t - 18 * fall * free +
    (1.36 + 0.38 * free) * folds) * f - 6;

  const { lift, roof } = mantleSpan(a, t);
  const gather = 74 * ramp(s, 0.56, 0.81) * (1 - ramp(lift, 0.35, 0.93));
  return {
    x: x - (1 - lift) * s * (53 + 38 * fall) * flare - gather * t ** 1.6 +
      (12 + 44 * lift - 34 * ramp(s, 0.89, 1)) * t * ramp(s, 0.38, 0.78),
    y: y + lift * (roof - y + 3 * flare * sin(10 * a + 2 * t)),
    z:
      z +
      31 *
        ramp(f, 0.46, 0.78) *
        ramp(t, 0.12, 0.3) *
        (1 - ramp(t, 0.56, 0.94)) +
      87 * f * ramp(s, 0.58, 0.9) * ramp(t, 0, 0.18),
    flare,
  };
}
// Evaluate the print in centimetre-proportional coordinates on the
// T-pose cloth, before skinning. Indexing the print directly with grid
// UVs stretches small islands into stripes around the lifted hem.
export function rainPrint(camo, u, v) {
  if (v >= 590) return camo(u * 1.34, v * 1.43);
  const a = ((u - 512) * PI) / 504,
    t = clamp((v - 60) / 520),
    s = abs(sin(a)),
    f = cos(a);
  const { x, y, z } = capeSurface(a, t, s, f);
  const d = Math.atan2(s, abs(f)),
    across = x + 114 * (d - s);
  return camo(
    Math.sign(a) * across * 1.16,
    1.15 * (1330 - y + (0.28 + 0.63 * ramp(s, 0.6, 0.95)) * abs(z)),
  );
}
