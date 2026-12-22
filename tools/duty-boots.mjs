// Black duty boots. Draft the quarters in heel-to-toe millimetres,
// reserving the bottom of the atlas for tongue, zip tape and eyestays.
export function dutyArt({ group, end, fill, line, box, dot, seam }) {
  group("translate(111 248) scale(1 -.84)");
  box(-111, 0, 275, 295, 0, 1.04);
  const piping = (d, k = 0) => {
    line(d, k, 0.44, 2.4);
    line(d, k, 1.44, 0.68);
  };
  const quarter = "M-90 250L-77 110L-42 71L11 64L47 84L14 129L11 250Z";
  fill(quarter, 1, 0.88);
  // Padded flex panel, cleanly separated from the counter below.
  for (let y = 128; y <= 205; y += 19) {
    line("M-85 " + y + "l34 -6q14 -2 46 4", 1, 0.68, 3.8);
    line("M-85 " + (y + 2) + "l34 -6q14 -2 46 4", 1, 1.06, 1.3);
  }
  const stay =
    "M-17 251L-17 166Q-15 122 -5 110L16 88L-8 72L-56 37H33Q64 53 80 83L60 220L29 248Z";
  fill(stay, 0, 1.08);
  piping(stay);
  seam(
    "M-13 247V166Q-11 124 -2 113L23 87L-36 46M-9 246V165Q-8 128 2 115L28 86L-22 49",
    0,
    1.18,
    1.25,
  );
  const counter =
    "M-111 104L-86 107Q-67 107 -41 94Q-14 74 15 56L39 48L54 23H-111Z";
  fill(counter, 0, 0.93);
  piping(counter);
  seam(
    "M-110 100L-86 103Q-67 103 -42 90L12 53L35 45 M-110 96L-86 99Q-67 99 -44 86L10 49L33 41",
    0,
    1.24,
    1.25,
  );
  fill("M-110 49V76Q-62 83 -26 62L-60 72L-84 72L-99 69Z", 0, 1.28);
  // Swept ankle reinforcement and double bar tack.
  const rear = "M-110 95L-90 91L-78 116L-68 208L-16 224V259H-110Z";
  fill(rear, 0, 1.12);
  piping(rear);
  seam("M-104 98L-91 96L-82 117L-72 211L-18 228", 0, 1.13, 1.24);
  line("M-63 227L-32 236", 0, 0.47, 8);
  line("M-61 227L-34 235", 1, 1.15, 4);
  for (const z of [-57, -51, -45])
    line("M" + z + " " + (231 + (z + 51) * 0.29) + "l3 -5", 2, 0.75, 1.65);
  // Toe cap, welt and a narrow, broken reflection on the toe spring.
  const toe = "M76 29Q89 45 95 63L104 80H165V25Z";
  fill(toe, 0, 1.02);
  piping(toe);
  seam("M81 30Q93 45 99 63L108 80 M86 30Q96 44 103 63L112 80", 0, 1.18, 1.15);
  fill("M106 66Q128 63 145 54L154 47L154 51L140 59L125 64Z", 0, 1.59);
  line("M130 62L141 58M144 56L146 55", 0, 1.98, 1.4);
  line("M-110 33H162", 0, 0.56, 3);
  seam("M-110 36H162", 0, 1.15, 1.25);
  box(-111, 245, 160, 50, 0, 0.81);
  for (const y of [250, 266, 280]) {
    line("M-111 " + y + "H42", 0, 0.58, 3);
    line("M-111 " + (y + 2) + "H42", 0, 1.33, 1.6);
  }
  seam("M-110 255H38M-110 277H38", 0, 1.15, 1.2);
  end();
  box(0, 250, 275, 24, 1, 0.71);
  for (let u = 1; u < 273; u += 3) line("M" + u + " 250v24", 1, 0.86, 0.88);
  box(0, 274, 275, 25, 0, 1.12);
  seam("M1 277H274M1 296H274", 0, 1.11, 1.23);
  box(0, 250, 142, 24, 0, 0.58);
  for (let u = 1; u < 139; u += 3) {
    box(u, 258, 1.5, 5, 2, 0.71, 0.4);
    box(u + 1.5, 261, 1.5, 5, 2, 0.57, 0.4);
  }
  seam("M0 253H141 M0 270H141", 0, 1.12);
}

export function dutyUpper({
  s,
  cx,
  world,
  bind,
  shell,
  loft,
  plate,
  cord,
  pow,
}) {
  const quarter = ([, y, z]) => [111 + z / s, 248 - (0.84 * y) / s];
  // Cap and vamp taper into a close-fitting ankle. Keep a complete
  // return at the collar to support bare calves as well as tucked pants.
  const shaft = [
    [26, -102, 150, 54.4, 0.6],
    [37, -101, 149, 54.4, 0.61],
    [46, -99, 147, 53, 0.64],
    [56, -98, 140, 52, 0.68],
    [63, -97, 125, 51, 0.71],
    [68, -97, 100, 51, 0.73],
    [78, -96, 78, 50, 0.74],
    [92, -95, 59, 49, 0.76],
    [110, -94, 40, 48, 0.78],
    [128, -92, 27, 47, 0.8],
    [143, -92, 20, 47, 0.81],
    [161, -92, 18, 47, 0.83],
    [182, -93, 19, 49, 0.84],
    [205, -95, 20, 51, 0.85],
    [225, -98, 22, 53, 0.85],
    [249, -101, 24, 56, 0.85],
    [260, -103, 26, 57, 0.83],
    [277, -103, 26, 57, 0.83],
    [280, -99, 22, 53, 0.81],
    [277, -96, 19, 51, 0.81],
    [227, -92, 16, 48, 0.81],
  ];
  shell(shaft.map((r) => [quarter, ...r]));
  shell([
    [quarter, 244, -99, 22, 55],
    [quarter, 248, -104, 27, 58],
    [quarter, 252, -106, 29, 60],
    [quarter, 258, -106, 29, 60],
    [quarter, 263, -104, 27, 59],
    [quarter, 268, -106, 29, 61],
    [quarter, 277, -106, 29, 61],
    [quarter, 282, -103, 26, 58],
    [quarter, 284, -99, 22, 54],
    [quarter, 281, -96, 19, 51],
    [quarter, 270, -96, 19, 51],
  ]);
  // Closed tongue with a piped top. Work in the same bind space as
  // the last so the lace stays meet the vamp when the foot flexes.
  const rows = [
    [69, 105, 21],
    [76, 85, 23],
    [88, 65, 24],
    [104, 47, 24],
    [123, 33, 23],
    [144, 24, 22],
    [166, 23, 21],
    [188, 24, 21],
    [210, 26, 21],
    [232, 28, 21],
    [254, 34, 22],
    [274, 35, 22],
    [283, 34, 22],
  ];
  const tongue = ([x], a, i) => [145 + 10 * i, 262 + (9 * (x - cx)) / s / 29];
  const tape = (p, a, i) => [6 + i * 21, 286 + 10 * pow(Math.sin(a), 0.45)];
  loft(
    12,
    rows.map((r) => [tongue, ...r]),
    ([, y, z, w], a) =>
      world([
        (w + 6) * pow(Math.sin(a), 0.45),
        y,
        z - 6 + 8 * pow(Math.cos(a), 0.65),
      ]),
    bind,
    false,
    true,
  );
  for (const side of [-1, 1]) {
    loft(
      10,
      rows.map((r) => [tape, ...r]),
      ([, y, z, w], a) =>
        world([
          side * (w + 5) + 11 * pow(Math.sin(a), 0.54),
          y,
          z - 8 + 10 * pow(Math.cos(a), 0.64),
        ]),
      bind,
      false,
      true,
    );
    const eye = (i, sign, h) => {
      const [y, z, x] = rows[i];
      const a = rows[Math.max(0, i - 1)],
        b = rows[i + 1];
      const tilt = Math.atan2(a[1] - b[1], b[0] - a[0]);
      return world([sign * x, y + h * Math.sin(tilt), z + h * Math.cos(tilt)]);
    };
    for (let i = 0; i < rows.length - 1; i++) {
      const [y, z, x] = rows[i];
      // Recess the middle of each metal eyelet, tilting its face
      // with the slope of the instep.
      const a = rows[Math.max(0, i - 1)],
        b = rows[i + 1];
      const tilt = Math.atan2(a[1] - b[1], b[0] - a[0]);
      loft(
        8,
        [
          [0, 5.8, -3],
          [18, 5.8, 2.9],
          [21, 4.4, 3.8],
          [17, 3.2, 3.6],
          [0, 2.9, 1],
        ],
        ([, r, h], angle) => {
          const v = r * Math.sin(angle);
          return world([
            side * x + r * Math.cos(angle),
            y + v * Math.cos(tilt) + h * Math.sin(tilt),
            z - v * Math.sin(tilt) + h * Math.cos(tilt),
          ]);
        },
        bind,
        false,
        true,
      );
      if (i === 0) {
        if (side === 1)
          cord([eye(0, -1, 4), eye(0, 1, 4)], 2.3 * s, 12, bind, 8);
        continue;
      }
      const from = eye(i - 1, side, 3),
        to = eye(i, -side, 3);
      const path = [0, 0.15, 0.45, 0.75, 1].map((t) =>
        from.map(
          (p, k) =>
            p +
            (to[k] - p) * t +
            (k === 2 ? s * (side > 0 ? 8 : 3.5) * Math.sin(Math.PI * t) : 0),
        ),
      );
      cord(path, 2.25 * s, side > 0 ? 13 : 11, bind, 6);
    }
  }

  // Medial zipper follows the actual ankle taper. The two sides share
  // the quarter art but only the inward-facing side has teeth and a pull.
  const zip = shaft.slice(8, 16);
  const zipUV = (p, a, i) => [
    3 + (134 * i) / (zip.length - 1),
    262 + 10 * pow(Math.cos(a), 0.42),
  ];
  loft(
    12,
    zip.map((r) => [zipUV, ...r]),
    ([, y, rear, front, w], a) =>
      world([
        -w + 3.1 * pow(Math.sin(a), 0.38),
        y,
        (front + rear) / 2 + 10 * pow(Math.cos(a), 0.42),
      ]),
    bind,
    false,
    true,
  );
  cord(
    [
      [-53, 244, -41],
      [-60, 244, -41],
      [-58, 237, -41],
      [-58, 232, -41],
    ].map(world),
    2 * s,
    20,
    bind,
  );
  loft(
    10,
    [
      [17, 207, 4],
      [19, 209, 6],
      [20, 229, 5],
      [21, 232, 4],
    ],
    ([, y, w], a) =>
      world([
        -54 - (y - 207) * 0.16 + 1.5 * pow(Math.sin(a), 0.45),
        y,
        -41 + w * pow(Math.cos(a), 0.45),
      ]),
    bind,
    false,
    true,
  );
  // Heel pull held with a narrow stitched anchor.
  loft(
    12,
    [
      [9, 216, -95],
      [10, 239, -103],
      [11, 266, -110],
      [12, 287, -110],
      [13, 293, -106],
      [12, 294, -101],
      [11, 290, -96],
      [9, 272, -96],
    ],
    ([, y, z], a) =>
      world([9 * pow(Math.sin(a), 0.42), y, z + 2 * pow(Math.cos(a), 0.47)]),
    bind,
  );
}
