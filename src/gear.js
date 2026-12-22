// Cosmetic devices in the helmet's millimetre frame. Each accessory is
// bound to the head joint, including the bridge and stowed optics.
import { Vector3 } from "three";
import { traits, enabled, hasMount } from "./traits.js";
const { cos, sin, PI, abs, exp } = Math;
const V = (x, y, z) => new Vector3(x, y, z);
const tau = 2 * PI;
const palette = [
  0x191b23, 0x282c34, 0x414751, 0x656b71, 0x4b473b, 0x82785a, 0xb6a17b,
  0xe8d9ae, 0x071623, 0x123958, 0x127382, 0x49dac7, 0xf4ffff, 0xfca540,
  0xa2b3b5, 0x5b6260,
].map((x) => [x >> 16, (x >> 8) & 255, x & 255]);

export function makeGear({ p, patch, bead, cord, plate, material, flush }) {
  const solid = (label) =>
    material(
      "Mazat · " + label,
      0.00032,
      [0.65, 0.63, 0.72],
      (u, v) => palette[Math.floor(u * 4) + 4 * Math.floor(v * 4)],
      32,
    );
  const n = p.build === "PS2" ? 16 : 24;
  const eye = p.build === "Chibi" ? -96 : -86;
  const up = !!p.opticsRaised;
  // Turn a stepped profile about local Z. Separate strips give the
  // metal shoulders hard edges, with smooth shading around each ring.
  function turn(map, rows, count = n) {
    for (let i = 1; i < rows.length; i++)
      patch(
        count,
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
  function nightVision() {
    const quad = p.optics === "quad",
      mono = p.optics === "mono";
    const a = up ? 1.24 : 0,
      cy = up ? 81 : eye,
      cz = up ? 155 : 156;
    const rig = (x, y, z) =>
      V(x, cy + y * cos(a) + z * sin(a), cz + z * cos(a) - y * sin(a));
    // Dovetail, split yoke and a transverse hinge with captive pin.
    plate(V, 0, 20, 30, 44, 130, 24, 5, 2, 3, 1);
    for (const s of [-1, 1]) {
      turn(
        (x, y, z) => V(s * z, y + 20, 151 - s * x),
        [
          [5, 11],
          [18, 11, 1],
          [20, 9, 3],
          [22, 7, 2],
          [22, 0, 2],
          [23, 0, 1],
          [23, 4, 1],
          [22, 4, 1],
        ],
        12,
      );
      plate(V, s * 10, up ? 45 : -16, 8, up ? 52 : 76, 149, 15, 3, 2, 3, 1);
    }
    plate(V, 0, up ? 49 : -12, 11, up ? 40 : 56, 148, 12, 2, 1, 2, 0);
    plate(V, 0, up ? 70 : eye + 33, 31, 21, 135, 37, 4, 2, 3, 1);
    plate(rig, mono ? -14 : 0, 30, mono ? 57 : 87, 13, -15, 28, 4, 2, 3, 0);
    plate(rig, 0, 30, 15, 10, 13, 3, 2, 1, 3, 0);
    plate(rig, 0, 30, 8, 3, 16, 1, 1, 13, 13, 1);
    for (const s of mono ? [-1] : [-1, 1]) {
      const offset = mono ? -8 : 0;
      plate(rig, offset + s * 27, 24, 15, 19, -11, 22, 3, 4, 6, 1);
      bead(rig(offset + s * 27, 29, 12), 4, 4, 2, 3);
      if (quad) plate(rig, s * 57, 12, 48, 19, -20, 38, 6, 4, 6, 1);
      for (let j = 0; j <= (quad ? 1 : 0); j++) {
        const angle = s * (j ? 0.31 : 0),
          cx = s * (j ? 81 : 34);
        const module = (x, y, z) =>
          rig(
            cx + x * cos(angle) + z * sin(angle),
            y - j * 3,
            z * cos(angle) - x * sin(angle) - (j ? 8 : 0),
          );
        turn(module, [
          [-58, 0],
          [-58, 20, 0],
          [-54, 24, 1],
          [-45, 24, 0],
          [-35, 18, 1],
          [-31, 18, 2],
          [-30, 22, 3],
          [-21, 22, 1],
          [-19, 24, 4],
          [6, 24, 5],
          [9, 23, 6],
          [10, 21, 4],
          [14, 21, 1],
          [15, 23, 3],
          [26, 23, 2],
          [27, 22, 3],
          [31, 22, 0],
          [32, 23, 3],
          [36, 23, 1],
          [38, 21, 2],
          [38, 18, 0],
          [33, 17, 1],
          [33, 15, 8],
          [34, 13, 9],
          [35, 10, 10],
          [36, 0, 8],
        ]);
        for (let k = 0; k < 16; k++) {
          const b = (tau * k) / 16;
          patch(1, 1, 1, (u, v) =>
            module(
              23.15 * cos(b + 0.14 * u),
              23.15 * sin(b + 0.14 * u),
              16 + 9 * v,
            ),
          );
        }
        // Coating reflection and double catchlight.
        patch(9, 1, 11, (u, v) => {
          const b = 3.52 + 1.98 * u,
            r = 14 - (1 + 2 * sin(PI * u)) * v;
          return module(r * cos(b), r * sin(b), 36.2);
        });
        bead(module(-7, 8, 36), 3.5, 2, 1, 12, 0.53, 8);
        bead(module(-11, 3, 36), 1.4, 1.4, 1, 11, 0, 6);
        if (!j) {
          const knob = (x, y, z) => module(s * z, y, -s * x - 6);
          turn(
            knob,
            [
              [20, 9],
              [25, 9, 1],
              [26, 8, 3],
              [29, 8, 2],
              [29, 5, 3],
              [30, 5, 0],
              [30, 0, 1],
            ],
            12,
          );
          plate(knob, 0, 0, 2, 7, 29, 2, 0.8, 6, 6, 4);
        }
      }
    }
  }
  function goggles(mat) {
    // One curved lens, with a nose cutout. The strap follows the temples
    // to the side rails. A separate translucent surface keeps eyes visible.
    const mid = up ? 35 : eye,
      rx = up ? 136 : 112,
      rz = up ? 165 : 132;
    const pane = (u, v, r = 0) => {
      const k = 2 * u - 1,
        b = k * 1.18;
      const round = 13 * Math.max(0, (abs(k) - 0.81) / 0.19) ** 2;
      const lower = -36 + 23 * exp(-28 * k * k) + round + 7 * k * k;
      const upper = 33 - 7 * k * k - round;
      const h = lower + (upper - lower) * v;
      return V(
        (rx + r) * sin(b),
        mid + h,
        (rz + r) * cos(b) - h * (up ? 0.34 : 0.04),
      );
    };
    for (const side of [0, 1]) {
      const s = side ? 1 : -1;
      for (const [width, c, d] of [
        [16, 0, 0],
        [12, 5, 3],
        [8, 1, 4],
      ]) {
        patch(
          10,
          1,
          c,
          (u, v) => {
            const b = 1.1 + u * 0.63;
            return V(
              s * ((rx + (124 - rx) * u + d) * sin(b)),
              mid + (up ? -34 : 89) * u + width * (v * 2 - 1),
              (rz + d) * cos(b),
            );
          },
          !side,
        );
      }
      const buckle = (x, y, z) => pane(side + (s * x) / 360, 0.5 + y / 64, z);
      plate(buckle, 0, 0, 17, 40, 0, 9, 4, 4, 6, 1);
      plate(buckle, 0, 0, 8, 28, 8, 2, 2, 1, 3, 0);
    }
    for (const [r, c, w] of [
      [-8, 0, 8],
      [0, 1, 7],
      [5, 5, 5],
      [8, 2, 2],
    ]) {
      for (const edge of [0, 1]) {
        const s = edge ? 1 : -1;
        patch(
          40,
          1,
          c,
          (u, v) => pane(u, edge + (s * w * (v - 0.5)) / 35, r),
          !edge,
        );
        patch(
          1,
          8,
          c,
          (u, v) => pane(edge + (s * w * (u - 0.5)) / 120, v, r),
          !!edge,
        );
        if (r === 5) {
          for (let i = 0; i < 12; i++) {
            patch(
              2,
              1,
              0,
              (u, v) =>
                pane(
                  0.1 + i * 0.069 + 0.036 * u,
                  edge + s * (0.014 + 0.032 * v),
                  6,
                ),
              !edge,
            );
          }
        }
      }
    }
    for (const edge of [0, 1]) {
      const s = edge ? 1 : -1;
      patch(
        40,
        1,
        1,
        (u, v) => pane(u, edge + s * 0.085, -19 + 24 * v),
        !!edge,
      );
      patch(40, 1, 0, (u, v) => pane(u, edge - s * 0.06, -14 + 20 * v), !edge);
      patch(
        1,
        8,
        1,
        (u, v) => pane(edge, -0.05 + 1.1 * v, -14 + 19 * u),
        !edge,
      );
    }
    flush(mat, true);
    const lens = material(
      "Mazat · Goggle lens",
      0,
      [0.96, 0.94, 0.97],
      (u, v) => {
        const glint = abs(u - 0.19 - 0.075 * v);
        return glint < 0.029 || abs(glint - 0.05) < 0.006
          ? [255, 245, 200]
          : [222 + 29 * v, 116 + 76 * v, 38 + 53 * v];
      },
      256,
      0.54,
    );
    patch(
      40,
      8,
      (u, v) => [u, v],
      (u, v) => pane(u, v, 1),
    );
    flush(lens, true);
  }
  if (enabled(p.optics)) {
    const mat = solid(traits.optics[p.optics]);
    if (p.optics === "goggles") goggles(mat);
    else {
      nightVision();
      flush(mat, true);
    }
  }
  // Helmet-mounted ear cups are part of the existing rail assembly.
  if (p.comms === "headset" && !hasMount(p.hat)) {
    const mat = solid(traits.comms.headset);
    const arch = (u, v, r) => {
      const a = PI * (u - 0.5);
      return V((112 + r) * sin(a), -28 + (108 + r) * cos(a), -9 + v);
    };
    for (const s of [-1, 1]) {
      patch(
        20,
        4,
        1,
        (u, v) =>
          arch(0.22 + 0.56 * u, s * (11 + 5 * v), -9 * sin(PI * u) * (1 - v)),
        s > 0,
      );
    }
    patch(20, 1, 0, (u, v) =>
      arch(0.22 + 0.56 * u, 22 * v - 11, -9 * sin(PI * u)),
    );
    for (const [r, c] of [
      [0, 0],
      [10, 4],
      [12, 5],
    ])
      patch(36, 1, c, (u, v) => arch(u, 32 * v - 16, r), true);
    for (const s of [-1, 1]) {
      patch(36, 1, 1, (u, v) => arch(u, 16 * s, 12 * v), s < 0);
      for (const d of [12, 15])
        cord((t) => arch(t, d * s, 12), 1, d === 12 ? 6 : 1, 32);
      const ear = (x, y, z) =>
        V(s * (z + 0.12 * Math.min(0, y)), y - 84, -s * x - 4 + 0.14 * y);
      turn(
        (x, y, z) => ear(x * 0.86, y, z),
        [
          [83, 0],
          [83, 33, 0],
          [90, 42, 1],
          [97, 45, 0],
          [104, 44, 1],
          [110, 40, 2],
          [111, 41, 4],
          [119, 41, 5],
          [123, 38, 6],
          [129, 31, 4],
          [130, 28, 1],
          [133, 25, 2],
          [133, 0, 1],
        ],
      );
      plate(ear, 0, 57, 24, 33, 105, 16, 5, 2, 3, 1);
      plate(ear, 0, 58, 15, 16, 120, 3, 4, 1, 4, 0);
      for (const arm of [-1, 1]) {
        cord(
          (t) =>
            ear(
              arm * (6 + 18 * sin((t * PI) / 2)),
              50 - 53 * t,
              118 + 9 * sin(t * PI) + 6 * t,
            ),
          2.2,
          3,
          12,
        );
        bead(ear(arm * 24, -3, 124), 7, 7, 7, 1);
        bead(ear(arm * 24, -3, 130), 2, 4, 4, 5);
      }
      for (let i = -2; i <= 2; i++)
        plate(ear, 0, 5 * i, 25 - 4 * abs(i), 3, 132, 2, 1, 2, 3, 0);
      plate(ear, 0, -18, 10, 3, 132, 2, 1, 13, 13, 0);
    }
    if (p.covering !== "gas") {
      const boom = (t) =>
        V(
          116 - 79 * t * t,
          -106 - 42 * sin((PI * t) / 2),
          14 +
            (["half", "skull"].includes(p.covering) ? 131 : 109) *
              sin((PI * t) / 2),
        );
      bead(boom(0), 11, 10, 10, 2);
      cord(boom, 3, 1);
      bead(boom(0.9), 4, 6, 6, 5);
      bead(boom(1), 15, 9, 9, 0);
    }
    flush(mat, true);
  }
  if (p.comms === "earpiece") {
    const mat = solid(traits.comms.earpiece);
    const outer = (x, y, z) => V(z, -96 + y, 6 - x);
    turn(
      outer,
      [
        [83, 6],
        [94, 9, 0],
        [102, 10, 2],
        [106, 8, 3],
        [106, 6, 1],
        [107, 4, 2],
        [107, 0, 1],
      ],
      16,
    );
    plate(outer, 0, 0, 5, 2, 107, 1, 0.8, 11, 11, 0);
    cord(
      (t) => {
        const b = PI * t;
        return V(100 - 7 * t, -95 + 26 * sin(b), -10 + 18 * cos(b));
      },
      2.5,
      14,
      20,
    );
    cord(
      (t) =>
        V(
          93 + 4 * cos(tau * 9 * t) - 9 * t * t,
          -95 - 47 * t,
          -32 + 4 * sin(tau * 9 * t) - 7 * t,
        ),
      1.45,
      14,
      96,
    );
    bead(V(88, -143, -39), 4, 7, 4, 1);
    cord((t) => V(88 - 76 * t, -145 - 38 * t, -39 - 8 * sin(PI * t)), 2, 1, 12);
    flush(mat, true);
  }
}
