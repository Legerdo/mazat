import { Vector3 } from "three";
import { traits, enabled, neckWrap, faceGearColors } from "./traits.js";

const { cos, sin, PI, abs, exp, min, max, hypot } = Math;
const tau = 2 * PI;
const V = (x, y, z) => new Vector3(x, y, z);
const bell = (x, w) => exp(-((x / w) ** 2));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const tint = (a, t) => a.map((v) => min(255, max(0, v * t)));
const rgb = (s) =>
  s
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
function colors(p, key) {
  const overrides = p[key + "Colors"];
  return ["primary", "secondary", "tertiary"].map((c, i) =>
    rgb(overrides?.[c] ?? faceGearColors[p[key]][i]),
  );
}

// Paint the motif on the curved fabric. u spans the whole circumference,
// v runs from chin to nose. Break the jaw into offset, tapered teeth.
function skullMark(x, y) {
  const arch = 0.53 - 0.18 * x;
  if (
    x < 0.64 &&
    y < 0.88 &&
    y > arch + 0.06 &&
    x > 0.035 + (0.88 - y) * 0.16 &&
    x < 0.065 + 0.44 * (0.89 - y) &&
    y < 0.9 - 0.52 * x
  )
    return false;
  if (y > arch + 0.024)
    return (
      y < 0.92 - 0.29 * x + 0.075 * cos(9 * x) &&
      x < 0.87 - 0.16 * sin(y * 9) &&
      (x < 0.37 || y < 0.56 + 0.28 * x || y > 0.79 - 0.13 * x)
    );
  const q = x / (0.107 + 0.027 * y);
  return (
    x < 0.66 &&
    y > 0.125 + 0.14 * x + 0.02 * sin(31 * x) &&
    abs(q - Math.floor(q) - 0.5) <
      0.41 - 0.17 * (arch - y) - 0.19 * bell(y - arch, 0.037)
  );
}
function textile([base, seam, trim], style, u, v) {
  const a = abs(u - 0.5) * tau;
  const grain = sin(u * 894) * sin(v * 585);
  let c = base;
  if (style === "scarf") {
    const x = u * 34 + v * 4,
      y = v * 10;
    const lattice = abs(sin(PI * (x + y)) * sin(PI * (x - y)));
    if (lattice < 0.17 || (lattice > 0.69 && cos(PI * 2 * x) > 0))
      c = mix(base, seam, 0.79);
    if (v < 0.17 || v > 0.89) c = sin(v * 112) > 0 ? trim : seam;
    if (abs(v - 0.19) < 0.012 || abs(v - 0.87) < 0.009) c = seam;
  } else if (style === "gaiter") {
    if (abs(v - 0.13) < 0.018 || abs(v - 0.91) < 0.018) c = seam;
    if (abs(v - 0.17) < 0.006 && sin(u * 450) > 0) c = trim;
  } else {
    const line = 0.63 + 0.34 * v + 0.042 * sin(v * 5);
    if (a > line) c = seam;
    if (abs(a - line) < 0.016 || v > 0.944 || v < 0.06) c = tint(seam, 0.7);
    if (abs(a - line - 0.04) < 0.008 && cos(v * 143) > 0)
      c = mix(trim, seam, 0.55);
    if (style === "skull" && skullMark(a, v)) c = trim;
  }
  return tint(c, 1 + 0.044 * grain);
}

export function makeFaceGear({
  p,
  patch,
  plate,
  cord,
  bead,
  material,
  flush,
  tilt,
  offset,
}) {
  const chibi = p.build === "Chibi",
    eye = chibi ? -96 : -86;
  const steps = p.build === "PS2" ? 36 : 64;
  // The brim varies with the hat. Face gear stays in a constant frame.
  function pt(x, y, z) {
    return V(x, y + offset + (0.06 - tilt) * z, z);
  }
  const shade = [0.63, 0.64, 0.72];
  const style = p.covering;
  function cloth() {
    const scarf = style === "scarf",
      wrap = neckWrap(p);
    const dye = colors(p, "covering");
    const mat = material(
      "Mazat · " + traits.covering[style],
      0.00048,
      shade,
      (u, v) => textile(dye, style, u, v),
      style === "skull" ? 1024 : 512,
    );
    function body(u, v, extra = 0) {
      const a = tau * (u - 0.5),
        f = max(0, cos(a)),
        back = max(0, -cos(a)),
        side = sin(a);
      if (wrap) {
        const fold = v + 0.062 * sin(2 * a + v * 4) + 0.085 * side;
        const wave = sin(fold * PI * 6) + 0.34 * sin(fold * PI * 12);
        const h =
          -250 +
          73 * v +
          7 * side +
          4 * wave * (v - 0.5) -
          (scarf ? 47 : 10) * f ** 4 * (1 - v) +
          12 * back;
        const radius =
          (scarf ? 119 : 105) +
          (scarf ? 6 : 4) * wave +
          8 * sin(PI * v) -
          18 * v +
          extra;
        return pt(radius * side, h, (radius + 14 + f ** 3 * 13) * cos(a) + 7);
      }
      const top =
        -111 -
        14 * bell(a, 0.62) +
        21 * bell(a, 0.21) -
        12 * side ** 2 +
        8 * back -
        (chibi ? 10 : 0);
      const bottom = -211 + 49 * side ** 2 + 50 * back;
      const h = bottom + (top - bottom) * v;
      const nose = bell(v - 0.8, 0.24),
        taper = 1 - v;
      const fold =
        sin(v * 19 + side * 4 + 4 * f) * 2.1 * sin(PI * v) * abs(side);
      const radius =
        94 -
        31 * taper ** 2 -
        12 * taper * f +
        fold +
        extra +
        (chibi ? 5 : 0) -
        7 * side ** 4;
      const depth =
        116 +
        10 * f ** 7 * nose -
        46 * taper ** 3 +
        extra +
        fold +
        4 * bell(a, 0.19) -
        17 * back -
        (chibi ? 5 : 13) * bell(1 - v, 0.11) * bell(a, 0.25);
      return pt(radius * side, h, cos(a) * depth + 5 * f - 3 * back);
    }
    patch(
      steps,
      32,
      (u, v) => [u, v],
      (u, v) => body(u, v),
    );
    for (const rim of [0, 1]) {
      patch(
        steps,
        3,
        (u, v) => [u, rim ? 0.978 : 0.02],
        (u, v) => {
          const q = body(u, rim, -(wrap ? 30 : 14) * v);
          q.y += (rim ? 1 : -1) * (wrap ? 6 : 2) * sin(PI * v);
          return q;
        },
        !!rim,
      );
    }
    flush(mat, true, wrap ? "neck" : "head");
  }
  function equipment(gas) {
    const ballistic = !gas && p.eyewear === "ballistic",
      sport = !gas && !ballistic;
    const [frame, lens, trim] = colors(p, gas ? "covering" : "eyewear");
    const label = gas ? traits.covering.gas : traits.eyewear[p.eyewear];
    const pal = [
      frame,
      tint(frame, 0.62),
      tint(frame, 1.35),
      [20, 22, 27],
      trim,
      tint(trim, 0.62),
      tint(trim, 1.26),
      [10, 13, 18],
      [70, 78, 83],
      [126, 136, 139],
      [197, 203, 191],
      [239, 228, 189],
      [34, 36, 42],
      [51, 53, 59],
      [84, 86, 91],
      [244, 177, 65],
    ];
    const mat = material(
      "Mazat · " + label,
      0.00031,
      shade,
      (u, v) => pal[Math.floor(u * 4) + 4 * Math.floor(v * 4)],
      32,
    );
    const c = chibi ? 1.08 : 1;
    const rim = (a, x, y, z, r) => pt((x + r) * sin(a), y, (z + r) * cos(a));
    const glass = [];
    function dial(map, rows, n = 24) {
      for (let i = 1; i < rows.length; i++)
        patch(
          n,
          1,
          rows[i][2],
          (u, v) => {
            const [z, r] = rows[i - 1 + v];
            return map(r * cos(tau * u), r * sin(tau * u), z);
          },
          false,
          true,
        );
    }
    if (sport) {
      // One continuous lens outline, from the nose around the lower
      // wire to the hinge and back along the acetate brow.
      const arcs = [
        [
          [10, 7],
          [10, -12],
          [20, -26],
          [40, -26],
        ],
        [
          [40, -26],
          [60, -26],
          [74, -20],
          [77, 4],
        ],
        [
          [77, 4],
          [78, 14],
          [78, 18],
          [68, 19.5],
        ],
        [
          [68, 19.5],
          [54, 22],
          [33, 21],
          [19, 17],
        ],
        [
          [19, 17],
          [12, 15],
          [10, 12],
          [10, 7],
        ],
      ];
      const contour = (u) => {
        const t = u * arcs.length,
          i = Math.floor(t),
          k = t - i;
        const [a, b, d, e] = arcs[i % arcs.length];
        const p = mix(a, b, k),
          q = mix(b, d, k),
          r = mix(d, e, k);
        return mix(mix(p, q, k), mix(q, r, k), k);
      };
      const mount = (s, x, y, z = 0) =>
        pt(c * s * x, eye + y, 127 - 0.00485 * x * x + z);
      const n = 60;
      for (const s of [-1, 1]) {
        const offsetAt = (u, w, z) => {
          const [x, y] = contour(u),
            a = contour((u + 0.999) % 1),
            b = contour((u + 0.001) % 1);
          const dx = b[0] - a[0],
            dy = b[1] - a[1],
            len = hypot(dx, dy);
          return mount(s, x + (w * dy) / len, y - (w * dx) / len, z);
        };
        // Rolled metal edging. Keep the inside lip just over the glass.
        for (const [w0, z0, w1, z1, col] of [
          [1.8, -1.6, 1.8, 1.3, 5],
          [1.8, 1.3, 1.2, 2, 6],
          [1.2, 2, -0.3, 2, 4],
          [-0.3, 2, -0.3, -1.6, 5],
          [-0.3, -1.6, 1.8, -1.6, 4],
        ])
          patch(
            n,
            1,
            col,
            (u, v) => offsetAt(u, v ? w1 : w0, v ? z1 : z0),
            s < 0,
            true,
          );

        // A single bevelled shell ending in narrow tips near the bridge.
        const profile = [
          [-1, -2],
          [0, -4],
          [1, -4],
          [1, 3],
          [0.88, 4.1],
          [0, 4.1],
          [-1, 3],
          [-1, -2],
        ];
        for (let j = 1; j < profile.length; j++) {
          patch(
            36,
            1,
            [0, 1, 0, 0, 2, 0, 1, 1][j],
            (u, v) => {
              const [scale, z] = profile[j - 1 + v];
              const fade = Math.min(1, u * 5, (1 - u) * 6);
              const width = fade * (5.6 + 3.1 * bell(u - 0.24, 0.2) - 1.8 * u);
              return offsetAt(
                0.4 + 0.6 * u,
                scale < 0 ? -1.3 : scale * width + 1,
                z,
              );
            },
            s < 0,
          );
        }
        // Slim temple arms, gently curved behind the ears, with an
        // integral flared hinge. The axis bends away from the cheeks.
        patch(
          12,
          28,
          0,
          (u, t) => {
            const a = tau * u,
              hinge = bell(t, 0.18);
            const x = 80 + 18 * (1 - exp(-6 * t)) - 15 * t ** 3;
            return pt(
              s * c * (x + (2.7 + 1.5 * hinge) * cos(a)),
              eye +
                14 +
                13 * sin(PI * t * 0.83) -
                34 * t ** 8 +
                (3.5 + 2.3 * hinge) * sin(a),
              97 - 146 * t,
            );
          },
          s > 0,
          true,
        );
        bead(pt(s * c * 83, eye - 13.4, -49), 2.6, 3.6, 3, 0);
        const hinge = (x, y, z) => mount(s, 79 + x, 14 + y, z);
        plate(hinge, 0, 0, 13, 11, -6, 10, 3.2, 0, 0, 1);
        bead(hinge(0, 0, 4.5), 3.2, 1.05, 0.85, 6);
        bead(mount(s, 10, -1, -6), 2.3, 6, 3.5, 6, s * 0.28);
        cord((t) => mount(s, 10 + 2 * t, 5 - 6 * t, -7 * t), 1, 4, 8);
      }
      cord(
        (t) =>
          mount(1, 24 * t - 12, 7 + 4 * sin(PI * t), 2 + 1.7 * sin(PI * t)),
        1.65,
        4,
      );
      flush(mat, true);
      const smoked = material(
        "Mazat · " + label + " lenses",
        0,
        [0.91, 0.93, 0.96],
        (u, v) =>
          mix(tint(lens, 1.18 - 0.75 * v), [192, 214, 208], 0.11 * v ** 6),
        128,
        0.91,
      );
      for (const s of [-1, 1]) {
        const point = (u, v) => mix(contour(u), [43, -2], v);
        patch(
          n,
          5,
          (u, v) => [0.5, 0.5 + point(u, v)[1] / 56],
          (u, v) => {
            const [x, y] = point(u, v);
            return mount(s, x, y);
          },
          s < 0,
          true,
        );
      }
      flush(smoked, true);
      return;
    }
    for (const s of [-1, 1]) {
      const strap = (u, v, r) => {
        // Seat the elastic on the outer wall of the goggle, beyond
        // the clear aperture, including on the wider Chibi head.
        // Lift the elastic onto the temple before it reaches the pinna.
        const t = min(1, u / 0.24);
        const lift =
          7 + 44 * t * t * (3 - 2 * t) - 15 * max(0, (u - 0.48) / 0.52);
        if (ballistic) {
          const a = 1.08 + (PI - 1.08) * u;
          return pt(
            s * (99 * c + r + 14 * bell(u, 0.105)) * sin(a),
            eye + lift + v,
            (124 + r) * cos(a),
          );
        }
        return rim(
          s * (1 + u * (PI - 1)),
          99 + (chibi ? 6 : 0),
          eye + lift + v,
          120,
          r,
        );
      };
      for (const [h, d, col] of [
        [14, 0, 3],
        [12, 2, 0],
        [7, 3, 1],
        [2, 4, 4],
      ])
        patch(32, 1, col, (u, v) => strap(u, h * (2 * v - 1), d), s < 0);
      const clasp = (x, y, z) =>
        strap(0.26 + (s * x) / 224, y, z);
      plate(clasp, 0, 0, 17, 31, -3, 9, 3, 0, 2, 1);
      plate(clasp, 0, 0, 12, 20, 6, 2, 1, 4, 5, 1);
    }
    if (gas) {
      // Contoured rubber lower seal and the central exhalation grille.
      patch(36, 15, 0, (u, v) => {
        const a = (u - 0.5) * (2.54 - 0.32 * v ** 4),
          r = 60 + 40 * v + 10 * sin(PI * v) - 11 * (2 * u - 1) ** 16,
          flank = sin(a) ** 2;
        const top = eye - 25 + 20 * bell(a, 0.22) + 20 * flank;
        const base = -211 + 51 * flank;
        return pt(
          c * (r + 6 * flank) * sin(a),
          base + (top - base) * v,
          (78 + 54 * sin(2.45 * v) + 12 * bell(a, 0.35) - 20 * v ** 5) *
            cos(a) +
            13 -
            10 * flank,
        );
      });
      for (const side of [-1, 1]) {
        // The cheek guard overlaps the lens wall and the curved seal.
        // Turn its lower edge inward under the jaw.
        patch(
          18,
          12,
          1,
          (u, v) => {
            const a = 0.55 + u * (0.75 - 0.17 * v ** 4);
            const top = eye - 8 - 13 * cos(a);
            const base = -191 + 33 * u;
            const radius = 77 + 23 * v + 10 * sin(PI * v) - 12 * u ** 10;
            return pt(
              side * c * radius * sin(a),
              base + (top - base) * v,
              (92 + 32 * sin(PI * v)) * cos(a) + 12 - 10 * u,
            );
          },
          side < 0,
        );
        const lug = (x, y, z) =>
          pt(
            side * (58 + 0.78 * x + 0.63 * z),
            y - 157,
            98 - 0.63 * x + 0.78 * z,
          );
        dial(lug, [
          [-19, 0],
          [-19, 27, 1],
          [2, 28, 0],
          [6, 30, 2],
          [12, 30, 3],
          [14, 35, 4],
          [20, 35, 5],
          [21, 36, 8],
          [36, 36, 12],
          [40, 34, 14],
          [40, 31, 3],
          [42, 29, 8],
          [42, 0, 3],
        ]);
        for (let i = 0; i < 24; i++) {
          const a = (tau * i) / 24;
          patch(1, 1, 8, (u, v) =>
            lug(
              36.2 * cos(a + 0.086 * u),
              36.2 * sin(a + 0.086 * u),
              23 + 12 * v,
            ),
          );
        }
        for (let i = -4; i <= 4; i++)
          plate(
            lug,
            0,
            i * 6,
            2 * Math.sqrt(755 - i * i * 36),
            3,
            41,
            3,
            1.4,
            13,
            8,
            3,
          );
        const wing = (x, y, z) =>
          pt(
            side * (74 + x * 0.48 + z * 0.89),
            eye + y,
            65 - x * 0.89 + z * 0.48,
          );
        plate(wing, 0, 0, 50, 74, -9, 15, 11, 0, 2, 1);
        for (const h of [-25, 25]) bead(wing(10, h, 7), 4, 4, 4, 4);
      }
      const hub = (x, y, z) => pt(x, y - 157, z + 156);
      dial(hub, [
        [-18, 0],
        [-18, 26, 1],
        [5, 26, 0],
        [8, 24, 2],
        [8, 21, 3],
        [11, 21, 4],
        [11, 18, 5],
        [12, 18, 3],
        [12, 0, 7],
      ]);
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        patch(1, 1, 8, (u, v) =>
          hub(
            (3 + 15 * v) * cos(a + 0.22 * u),
            (3 + 15 * v) * sin(a + 0.22 * u),
            13,
          ),
        );
      }
      bead(hub(0, 0, 13), 7, 7, 3, 13);
      plate(hub, 0, 0, 7, 2, 16, 1, 0.8, 4, 4, 4);
      plate(pt, 0, eye - 2, 23, 69, 104, 29, 7, 0, 2, 1);
      plate(pt, 0, eye - 25, 17, 39, 121, 17, 6, 1, 2, 3);
      for (const s of [-1, 1]) {
        cord(
          (t) => pt(s * (12 + 12 * t), eye - 15 - 44 * t, 129 + 23 * t),
          3,
          8,
        );
        cord((t) => pt(s * (21 + 43 * t), -181 + 21 * t, 141 - 34 * t), 3, 1);
        const band = (x, y, z) => pt(s * c * (z + 9), y - 119, 53 - s * x);
        plate(band, 0, 0, 47, 22, 82, 12, 5, 1, 2, 3);
        plate(band, 0, 0, 32, 12, 94, 4, 3, 3, 8, 1);
      }
    }
    // Sealed mask ports or a continuous ballistic lens.
    for (const s of ballistic ? [0] : [-1, 1]) {
      const map = (u, v, r = 0) => {
        const k = 2 * u - 1;
        const x = ballistic ? 94 * k : s * 42 + k * 33;
        const edge = abs(k),
          cut = (gas ? 15 : 17) * edge ** (ballistic ? 9 : 5);
        const h = (gas ? 33 : 31) * (chibi ? 1.08 : 1);
        const bottom = -h + cut + (ballistic ? 17 * bell(x, 15) : 0);
        const top = h - cut;
        const y = eye + bottom + (top - bottom) * v;
        const z = (gas ? 130 : 136) - x * x * (ballistic ? 0.0067 : 0.0062);
        return pt(c * x, y, z + r);
      };
      const border = (u, v, d, r) => {
        return map(
          0.5 + (u - 0.5) * (1 + d / (ballistic ? 94 : 35)),
          0.5 + (v - 0.5) * (1 + d / 32),
          r,
        );
      };
      for (let j = 0; j < 4; j++) {
        const edge = (t, d, r) =>
          border(
            j === 0 ? t : j === 1 ? 1 : j === 2 ? 1 - t : 0,
            j === 0 ? 0 : j === 1 ? t : j === 2 ? 1 : 1 - t,
            d,
            r,
          );
        const w = gas ? 7 : 8;
        for (const [inset, out, z0, z1, col] of [
          [w, w, -24, 0, 1],
          [w, w * 0.78, 0, 3, 2],
          [w * 0.78, 0, 3, 3, 0],
          [0, -1, 3, 0, 3],
          [w * 0.7, w * 0.7, -22, -18, 3],
        ]) {
          patch(
            j % 2 ? 3 : 32,
            1,
            col,
            (u, v) => edge(u, v ? out : inset, v ? z1 : z0),
            false,
          );
        }
        if (!(j % 2)) {
          for (let k = 0; k < 6; k++)
            patch(2, 1, 3, (u, v) =>
              edge(0.14 + 0.13 * k + 0.065 * u, 2 + v * 2, 3.4),
            );
        }
      }
      glass.push(map);
    }
    flush(mat, true);
    const glassMat = material(
      "Mazat · " + label + " lenses",
      0,
      [0.91, 0.93, 0.96],
      (u, v) => {
        const strip = u - 0.29 * v;
        const light =
          strip > 0.075 && strip < 0.19
            ? 0.28
            : strip > 0.215 && strip < 0.24
              ? 0.35
              : strip > 0.57 && strip < 0.78
                ? 0.08
                : 0;
        return mix(
          tint(lens, 0.54 + v * 0.82),
          [206, 241, 255],
          light + 0.12 * v ** 7,
        );
      },
      256,
      gas ? 0.49 : 0.32,
    );
    for (const map of glass)
      patch(
        32,
        6,
        (u, v) => [u, v],
        (u, v) => map(u, v, 1),
      );
    flush(glassMat, true);
  }
  if (style === "gas") equipment(true);
  else if (enabled(style)) cloth();
  if (enabled(p.eyewear)) equipment(false);
}
