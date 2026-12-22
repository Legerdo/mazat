// Sculpted in the same tilted, head-local millimetre frame as the original hats.
import { Vector3 } from "three";
const { PI, sin, cos, abs, min, max, hypot } = Math;
const tau = 2 * PI;
const V = (x, y, z) => new Vector3(x, y, z);
const dome = (a, h, r, d = r * 1.12) => V(sin(a) * r, h, cos(a) * d);
const cloth = 0,
  shadow = 1,
  lit = 2,
  inside = 3;
const band = 4,
  dark = 5,
  light = 6,
  black = 7,
  trim = 8,
  bright = 10;

// Use periodic contours, so the cloth never has a color discontinuity at the back.
export function fieldPrint(hat, u, v, colors, tone) {
  const x = u * tau,
    y = ((v - 0.28) / 0.69) * tau;
  if (hat === "shemagh") {
    const twill = sin(x * 96) * sin(y * 66) * 0.048;
    const cross = min(cos(x * 12 + y * 6), cos(x * 12 - y * 6));
    const border = cos(x) > 0.93;
    const print = border
      ? cos(x * 72) > 0.12
      : cross < -0.78 || cos(y * 12) + cos(x * 24) > 1.42;
    return tone(print ? colors.secondary : colors.primary, 0.98 + twill);
  }
  const X = x * 3 + 0.37 * sin(5 * y + 3 * x) + 0.15 * cos(14 * x - 8 * y);
  const Y = y * 2 + 0.44 * sin(6 * x - 4 * y) + 0.15 * cos(15 * y + 8 * x);
  const a = sin(X + Y) + cos(3 * Y - X) + 0.44 * sin(3 * X + 4 * Y);
  const b = cos(2 * X - Y) + 0.7 * cos(X + 3 * Y) + 0.36 * cos(5 * X + 7 * Y);
  const c =
    b > 1.25 ? colors.tertiary : a > 0.36 ? colors.secondary : colors.primary;
  return tone(
    c,
    (b < -0.95 ? 1.12 : 0.99) * (hat === "covered" && y > 4.5 ? 0.82 : 1),
  );
}

export function fieldHats({
  hat,
  chibi,
  steps,
  patch,
  ring,
  profile,
  bead,
  cord,
  visor,
  star,
  plate,
  material,
  flush,
  mat,
}) {
  function badge(point, width, height) {
    const rect = (w, h, z, color) =>
      patch(16, 8, color, (u, v) => point((u - 0.5) * w, (v - 0.5) * h, z));
    rect(width, height, 1.6, inside);
    rect(width - 2.6, height - 2.6, 2.4, band);
    rect(width - 5, height - 5, 3.1, (u, v) => [
      0.5 + ((u - 0.5) * 0.22 * (width - 5)) / (height - 5),
      0.375 + (0.5 - v) * 0.22,
    ]);
  }
  if (hat === "fieldcap") {
    badge(
      (x, y, z) =>
        V(
          x,
          y + 43,
          z + 129 * Math.sqrt(1 - (x / 114) ** 2 - ((y + 43) / 101) ** 2),
        ),
      71,
      43,
    );
    for (let i = 0; i < 2; i++)
      patch(14, 2, i ? shadow : band, (u, v) =>
        dome(PI + (u - 0.5) * 0.7, 9 + i * 15 + v * 12, 115, 129),
      );
  }
  if (hat === "patrol") {
    visor(68);
    const cut = (a, v) => {
      v.y +=
        min(1, max(0, v.y / 60)) * cos(a) * min(1, hypot(v.x, v.z) / 82) * 7;
      return v;
    };
    // Share the uniform's three dye channels across the crown and bill.
    const crown = [
      [-6, 115],
      [-1, 116],
      [3, 115],
      [20, 115],
      [26, 115],
      [72, 108],
      [76, 110],
      [79, 110],
      [84, 105],
    ];
    const top = [crown.at(-1), [90, 74], [92, 0]];
    const sample = (a, h, r) => cut(a, dome(a, h, r));
    patch(
      steps,
      crown.length - 1,
      (u, v, i, j) => [u, 0.96 - (crown[j][0] + 6) * 0.0043],
      (u, v, i, j) => sample((u - 0.5) * tau, ...crown[j]),
    );
    profile(
      [
        [-6, 109],
        [-6, 115, dark],
        [-2, 116, band],
      ],
      cut,
    );
    for (const [h, r] of [
      [22, 115.7],
      [25, 115.7],
      [76, 110.6],
    ])
      ring(shadow, (a, v) => sample(a, h + v * 1.1, r));
    // Project the lid as a disk inside the camo half of the atlas.
    // Using the wall's angular UVs here produces spokes at the pole.
    patch(
      steps,
      top.length - 1,
      (u, v, i, j) => {
        const a = (u - 0.5) * tau,
          r = top[j][1] * 0.002;
        return [0.5 + r * sin(a), 0.75 + r * cos(a)];
      },
      (u, v, i, j) => sample((u - 0.5) * tau, ...top[j]),
      false,
      true,
    );
    badge(
      (x, y, z) => dome(x / 126, 55 + y, 114 - y * 0.14, 127 - y * 0.16 + z),
      58,
      39,
    );
  }
  if (hat === "service") {
    // Low, asymmetric wool crown, falling over the right temple.
    const lean = (a, v) => {
      const t = min(1, max(0, (v.y - 5) / 32)),
        r = min(1, hypot(v.x, v.z) / 90);
      v.y += t * (v.x * 0.258 + cos(a) * r * 4 + sin(3 * a) * r * 3);
      v.x -= t * 15;
      return v;
    };
    profile([
      [-7, 108],
      [-5, 115, inside],
      [4, 116, band],
      [7, 117, light],
      [10, 115, band],
    ]);
    profile(
      [
        [7, 114],
        [14, 125, shadow],
        [31, 135, cloth],
        [45, 135, cloth],
        [59, 126, cloth],
        [77, 101, cloth],
        [90, 68, cloth],
        [98, 36, cloth],
        [98, 0, cloth],
      ],
      lean,
    );
    // Offset cap badge with a gilded rim and raised compass.
    const pt = (x, y, z) =>
      dome(0.48 + x / 145, 46 + y, 135 + z, 151 + z).add(V(-15, 0, 0));
    for (const [radius, z, c] of [
      [21, 1, band],
      [17, 2, trim],
      [14, 3, dark],
    ])
      patch(
        24,
        4,
        c,
        (u, v) =>
          pt(
            sin(u * tau) * radius * v,
            cos(u * tau) * radius * v,
            z + 1.2 * (1 - v),
          ),
        false,
        true,
      );
    star(V(0, 0, 0), 12, bright, (v) => pt(v.x, v.y, v.z + 5));
    for (const side of [-1, 1])
      cord(
        (t) => V(side * (8 + 18 * t), -39 * t, -128 - 7 * sin(t * PI)),
        2,
        band,
        8,
      );
  }
  if (hat === "watch") {
    const rows = [
      [-12, 109],
      [-14, 115],
      [-10, 118],
      [6, 118],
      [21, 117],
      [39, 111],
      [57, 101],
      [73, 86],
      [84, 66],
      [91, 44],
      [94, 18],
      [93, 0],
    ];
    for (let i = 0; i < 8; i++) {
      patch(
        18,
        rows.length - 1,
        (u, v) => [0.02 + 0.96 * u, 0.56 + 0.42 * (1 - v)],
        (u, v, ii, j) => {
          const [h, r] = rows[j],
            a = ((i + u) * PI) / 4;
          return dome(
            a,
            h - 5 * max(0, v - 0.4) * cos(a * 6) * min(1, r / 40),
            r * (1 + 0.014 * sin(6 * a) * v),
          );
        },
      );
    }
    profile([
      [-14, 115],
      [-12, 119, shadow],
      [-9, 119, cloth],
      [-8, 117, lit],
    ]);
  }
  if (hat === "boonie") {
    const warp = (a, t) =>
      t *
      t *
      (-24 + 9 * sin(3 * a + 0.5) + 6 * cos(5 * a) - 7 * cos(a) + 10 * sin(a));
    const brim = (a, t, h) =>
      dome(a, h + warp(a, t), 110 + 76 * t, 123 + 72 * t);
    patch(steps, 6, shadow, (u, v) => brim(tau * u, v, -4), false, true);
    patch(
      steps,
      7,
      (u, v) => [
        0.5 + 0.48 * sin(tau * u) * (1 - 0.44 * v),
        0.625 + 0.33 * cos(tau * u) * (1 - 0.44 * v),
      ],
      (u, v) => brim(tau * u, 1 - v, 0),
    );
    ring(band, (a, v) => brim(a, 1, -4 + v * 5));
    for (const t of [0.99, 0.92, 0.84, 0.76, 0.68])
      ring(t === 0.99 ? band : shadow, (a, v) => brim(a, t - 0.015 * v, 1.1));
    const levels = [
      [0, 117],
      [20, 115],
      [48, 113],
      [70, 108],
      [76, 109],
      [80, 104],
      [85, 69],
      [87, 0],
    ];
    patch(
      steps,
      7,
      (u, v) => [u, 0.955 - v * 0.65],
      (u, v, i, j) => {
        const [h, r] = levels[j];
        return dome(u * tau, h + sin(u * tau * 5) * v * r * 0.04, r);
      },
    );
    profile([
      [3, 116],
      [4, 119, dark],
      [25, 118, band],
      [27, 116, light],
    ]);
    for (let i = 0; i < 18; i++) {
      const a = (i * tau) / 18;
      patch(6, 1, cloth, (u, v) =>
        dome(a + u * 0.28, 5 + 20 * v, 119 + 3 * sin(u * PI)),
      );
    }
    for (const side of [-1, 1]) {
      for (const i of [-1, 1]) {
        const a = side * 1.35 + 0.16 * i;
        for (const [rad, depth, col] of [
          [5.4, 0.75, dark],
          [3.5, 0.94, inside],
        ])
          patch(
            16,
            1,
            col,
            (u, v) => {
              const theta = a + (rad * sin(tau * u) * v) / 118;
              const h = 50 + rad * cos(tau * u) * v;
              return dome(
                theta,
                h,
                113 + depth - 0.22 * (h - 48 - 1.3 * sin(5 * theta)),
              );
            },
            false,
            true,
          );
      }
      cord(
        (t) => V(side * (120 - 112 * t ** 3), -4 - 207 * t, 9 + 81 * t * t),
        2.35,
        band,
        24,
      );
    }
    bead(V(0, -211, 90), 14, 8, 7, dark);
  }
  if (hat === "shemagh") {
    // Drape behind the ears, then overlap bias-cut folds around the head.
    const fall = (u, v) => {
      const a = (u - 0.5) * (3.85 + v * 0.32) + PI;
      const r = 115 + v * 16 + v * 6 * cos(a * 11);
      return dome(
        a,
        32 - 235 * v + v ** 4 * (12 * cos(5 * a) + 20 * sin(a)),
        r,
        r * 1.12,
      );
    };
    patch(64, 16, (u, v) => [u, 0.3 + 0.63 * v], fall, true);
    // A folded, bound hem follows the bottom edge of the drape.
    patch(
      64,
      2,
      band,
      (u, v) => fall(u, 1 - v * 0.021).add(V(0, 0, -0.32)),
      true,
    );
    profile([
      [-25, 114],
      [22, 120, cloth],
      [59, 112, cloth],
      [87, 84, cloth],
      [97, 51, cloth],
      [99, 0, cloth],
    ]);
    for (let i = 0; i < 5; i++) {
      const fold = (a, t) => {
        const h =
          -23 +
          i * 20 +
          29 * t +
          (i % 2 ? 17 : -14) * sin(a + 0.3 * i) +
          10 * cos(a * 2 + i);
        return dome(
          a,
          h,
          123 +
            4 * sin(t * PI) +
            3 * sin(a * 3 + i) -
            max(0, h - 45) ** 2 * 0.0105,
        );
      };
      const weave = (u, v) => [u, 0.32 + v * 0.084];
      patch(96, 8, i % 2 === 0 ? weave : cloth, (u, v) => fold(tau * u, v));
      for (const [t, c] of [
        [0.01, shadow],
        [0.1, i % 2 ? trim : band],
        [0.91, shadow],
      ])
        ring(c, (a, v) => fold(a, t + 0.047 * v).add(dome(a, 0, 1)));
    }
  }
  if (hat === "flight" || hat === "riot") {
    const pilot = hat === "flight";
    const sideMap = (s) => (x, y, z) => V(s * z, y, -s * x);
    for (const s of [-1, 1]) {
      const side = sideMap(s);
      plate(side, 0, -62, 87, 124, 84, 34, 21, cloth, lit, shadow);
      plate(side, 0, -74, 78, 96, 115, 8, 20, band, light);
      plate(side, 0, -74, 69, 87, 121, 6, 18, cloth, shadow);
      bead(side(0, -76, 126), 7, 29, 29, shadow);
      bead(side(0, -76, 131), 5, 23, 23, band);
      for (let j = -1; j < 2; j++)
        plate(side, 0, -76 + 7 * j, 22 - abs(j) * 6, 2, 135, 3, 1, light, band);
      bead(side(-39 * s, -19, 123), 14, 15, 15, band);
      bead(side(-39 * s, -19, 137), 5, 9, 9, trim);
    }
    const glass = (u, v, r = 0) => {
      const t = u * 2 - 1,
        a = t * 1.32,
        c = cos(a);
      const rim = abs(t) ** 6;
      const top = pilot ? 10 + 15 * c - 24 * rim : -17 - 6 * c;
      const bottom = pilot
        ? -47 - (chibi ? 89 : 70) * c + 21 * max(0, 1 - abs(t) * 5) + 34 * rim
        : -165 - 10 * c + 28 * max(0, abs(t) * 7 - 6);
      const y = bottom + (top - bottom) * v;
      const curve = pilot ? 10 * (1 - ((v - 0.46) * 2) ** 2) : 0;
      return dome(
        a,
        y,
        (pilot ? 126 : 135) + r + curve,
        (pilot ? 142 : 164) + r + curve,
      );
    };
    for (const edge of [0, 1]) {
      cord((t) => glass(t, edge), pilot ? 5 : 3, band, 38);
      cord((t) => glass(edge, t), 3, band, 12);
    }
    if (pilot) {
      patch(40, 4, cloth, (u, v) => glass(u, 0.78 + 0.22 * v, 1.4));
      patch(40, 3, cloth, (u, v) => glass(u, 1, 2 - 27 * v), true);
      for (const edge of [0, 1])
        patch(4, 8, band, (u, v) => glass(edge, v, -16 + 16 * u), !!edge);
      patch(40, 1, trim, (u, v) => glass(u, 0.758 + 0.023 * v, 2));
      cord(
        (t) =>
          V(
            125 - 93 * t * t,
            -94 - 57 * sin((PI * t) / 2),
            13 + 116 * sin((PI * t) / 2),
          ),
        4,
        band,
      );
      bead(V(32, -151, 129), 19, 11, 10, dark);
    } else {
      patch(40, 1, band, (u, v) => glass(u, 0.91 + 0.09 * v, 1));
    }
    flush(mat, true);

    if (pilot) {
      const smoke = material(
        "Mazat · Flight visor",
        0,
        [0.82, 0.88, 0.95],
        () => [19, 31, 41],
        8,
        0.74,
      );
      patch(40, 10, cloth, (u, v) => glass(u, 0.78 * v));
      flush(smoke, true);
    } else {
      const clear = material(
        "Mazat · Riot visor",
        0,
        [0.9, 0.93, 1],
        () => [178, 208, 225],
        8,
        0.25,
      );
      patch(40, 6, cloth, (u, v) => glass(u, v));
      flush(clear, true);
    }
  }
}
