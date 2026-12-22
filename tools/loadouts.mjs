// Supplemental fitted cuts. Run via node tools/bake-carriers.mjs --write.
// All garment frames use the same bind pose as the original carriers.
import { Vector3, CatmullRomCurve3 } from "three";
import { equipment } from "./equipment.mjs";
export const loadouts = [
  ["Slick", "Outerwear", "Minimalist plate carrier", "sage"],
  ["ChestRig", "Outerwear", "Chest rig", "sand"],
  ["Police", "Outerwear", "Police tactical vest", "night"],
  ["SoftArmor", "InnerTop", "Concealable soft armor", "stone"],
  ["Battle", "AccessoryWaist", "Battle belt", "sage"],
  ["Duty", "AccessoryWaist", "Duty belt", "night"],
  ["Pauldrons", "AccessoryShoulder", "Shoulder armor", "sage"],
  ["Flank", "AccessorySide", "Side armor panels", "sage"],
  ["Gorget", "AccessoryNeck", "Armored neck protector", "sage"],
  ...equipment,
];
export const finishes = {
  sage: ["#73795b", "#424939", "#292d31"],
  sand: ["#b59265", "#65533e", "#383838"],
  night: ["#374256", "#1c2532", "#525c67"],
  stone: ["#a8a69c", "#626360", "#444444"],
  rescue: ["#b09063", "#766042", "#453a2b"],
  multicam: ["#baa575", "#74784c", "#694934"],
  canvas: ["#a48660", "#6b523a", "#403833"],
  signal: ["#cf4834", "#83212b", "#f4dfb6"],
  alloy: ["#c1c5ce", "#666f81", "#373b48"],
};

export function loadoutPrints({ block, box, edge, piping, repeat }) {
  // A custom condensed six-letter chest patch. Paths avoid host font dependencies.
  block(
    "police",
    8,
    920,
    294,
    90,
    0,
    "#141b25",
    edge(4, 4, 286, 82, 4, "#92917d", 2, "4 3") +
      '<path fill="#faf3d9" fill-rule="evenodd" d="M18 74V16H56V53H31V74Z M31 27V42H43V27Z M62 16H103V74H62Z M75 27V63H90V27Z M110 16H123V63H146V74H110Z M153 16H166V74H153Z M173 16H218V36H205V27H186V63H205V54H218V74H173Z M225 16H273V27H238V39H265V50H238V63H273V74H225Z"/>',
  );
  block(
    "laser",
    320,
    920,
    158,
    90,
    1,
    "#b18f62",
    piping(158, 90) +
      repeat(3, (j) =>
        repeat(
          4,
          (i) =>
            box(10 + i * 36, 14 + j * 26, 29, 7, "#61472f", 3) +
            box(10 + i * 36, 20 + j * 26, 29, 2, "#e5c394", 1),
        ),
      ),
  );
  block(
    "binding",
    486,
    850,
    238,
    74,
    2,
    "#65523e",
    piping(238, 74) + repeat(36, (i) => box(10 + i * 6, 8, 2, 58, "#816449")),
  );
  // Printed, undyed insignia on the rear medical pouch.
  block("ifak", 490, 936, 120, 78, 1, "#ad8a5c",
    piping(120,78) + edge(8,8,104,62,6,"#725439",1.3,"4 2") +
    box(45,34,30,10,"#fceabf") + box(55,24,10,30,"#fceabf"));
  block(
    "plain",
    745,
    834,
    266,
    176,
    1,
    "#ae8e64",
    piping(266, 176) + edge(12, 12, 242, 152, 6, "#88633e", 1.5, "5 3"),
  );
}

const { PI, sin, cos, min, max } = Math;
const V = (...a) => new Vector3(...a);
const clamp = (x) => min(1, max(0, x));
const sides = [-1, 1];
// Flexible wraparound vests. Dimensions are in the same millimetre bind
// frame as the harnesses. The wrap and its fasteners sample one surface,
// so the elastic tabs follow the waist instead of floating above the ribs.
function softVest(male, police, pad) {
  const smooth = (a, b, x) => {
    const f = clamp((x - a) / (b - a));
    return f * f * (3 - 2 * f);
  };
  const hem = police ? 942 : 951;
  const thickness = police ? 10 : 7;
  const radius = 142;
  const quarter = (PI * radius) / 2;
  function wrap(u, y, d) {
    const a = u / radius,
      c = cos(a),
      s = sin(a);
    const low = smooth(1055, 930, y),
      bust = smooth(1010, 1115, y);
    const high = smooth(1140, 1245, y);
    const extra = police ? 7 : 0;
    const w =
      (male ? 130 : 121) +
      low * (male ? 10 : 17) +
      bust * (male ? 8 : 13) +
      extra;
    const front =
      (male
        ? 101 + low * 8 + bust * 6 - 28 * high
        : 111 + low * 9 + 41 * bust - 55 * high) +
      extra +
      (police ? 8 * low : 0);
    const rear = (male ? 103 + low * 9 : 91 + low * 15) + extra - 8 * high;
    // Slightly flatten the center of each face and roll it into the sides.
    const power = c > 0 && !male ? 0.48 : 0.72;
    const z = (c > 0 ? front : rear) + d;
    return V((w + d) * s, y, z * Math.sign(c) * Math.abs(c) ** power);
  }
  for (const front of [true, false]) {
    const top = front ? 1211 : 1218;
    const length = top - hem;
    const cut = (t) =>
      1 - 0.47 * smooth(0, 1, clamp((t - 0.46) / 0.395) ** 0.52);
    const frame = (x, y, d) => {
      const a = Math.abs(x);
      const neckline = front ? (police ? 22 : 32) : 7;
      const scoop = neckline * smooth(80, 0, a) * smooth(top - 55, top, y);
      const arc =
        (front ? 14 : 8) * smooth(0, quarter, a) * smooth(hem + 54, hem, y);
      return wrap((front ? 0 : 2 * quarter) + x, y - scoop + arc, d);
    };
    pad(
      frame,
      0,
      hem + length / 2,
      -thickness,
      2 * quarter + 1,
      length,
      thickness,
      3,
      10,
      2,
      "plain",
      22,
      18,
      cut,
    );
    if (police) {
      // Sewn identity patches sit nearly flush. No plate, hard fasteners or radio.
      const y = front ? 1137 : 1148;
      pad(
        frame,
        0,
        y,
        0,
        front ? 158 : 184,
        front ? 46 : 53,
        2.2,
        9,
        4,
        1,
        "police",
        16,
        5,
      );
    }
    // Shallow bonded lower seam and small lateral sizing marks.
    pad(frame, 0, hem + 23, 0.25, 243, 3, 1.2, 9, 1, 0.4, null, 18, 1);
    for (const s of sides) {
      pad(frame, s * 103, hem + 32, 0.25, 21, 5, 1.35, 15, 1, 0.35, null, 3, 1);
    }
  }
  for (const s of sides) {
    // Attach both edges of the elastic over the seam between the two halves.
    const center = s * (quarter - 27);
    pad(wrap, center, 1021, -1, 241, 112, 3.4, 9, 13, 1.1, "binding", 24, 7);
    for (const y of [998, 1045]) {
      pad(
        wrap,
        s * (quarter - 37),
        y,
        2,
        240,
        41,
        2.6,
        3,
        8,
        1,
        "plain",
        24,
        3,
      );
      pad(wrap, s * 91, y, 4.4, 34, 39, 1.8, 9, 6, 0.7, "binding", 5, 3);
      pad(wrap, s * 82, y, 6.1, 4, 21, 1.2, 15, 1, 0.5, null, 2, 2);
    }
    // Broad fabric straps curve over the shoulder, ending inside the shell.
    const x = male ? 81 : 76;
    const start = wrap(x, 1162, 0),
      end = wrap(2 * quarter - x, 1172, 0);
    const path = new CatmullRomCurve3([
      start.add(V(0, 0, -3)),
      wrap(x, 1190, 1),
      V(x, 1223, male ? 72 : 85),
      V(x, police ? 1265 : 1254, 37),
      V(x, police ? 1287 : 1271, -14),
      V(x, police ? 1273 : 1253, police ? -65 : -57),
      V(x, 1230, police ? -106 : -88),
      wrap(2 * quarter - x, 1200, 1),
      end.add(V(0, 0, 3)),
    ]);
    const strap = (u, t, d) => {
      const f = clamp(t / 400);
      const p = path.getPointAt(f),
        v = path.getTangentAt(f);
      const normal = V(1, 0, 0).cross(v).normalize();
      const lateral = u * s;
      return V(p.x * s + u, p.y, p.z).addScaledVector(
        normal,
        d - lateral * (0.05 + 0.21 * Math.abs(v.y)),
      );
    };
    const width = police ? 53 : 48;
    pad(strap, 0, 200, -7, width, 400, 10, 3, 6, 1.8, "plain", 6, 34);
    pad(strap, 0, 115, 2, width + 1, 99, 3, 9, 5, 1, "binding", 5, 12);
    pad(strap, 0, 133, 4, width - 1, 74, 3, 3, 5, 1, "plain", 5, 9);
    pad(strap, 0, 105, 6.8, width - 6, 6, 1.5, 15, 2, 0.65, null, 4, 2);
  }
}

export function makeLoadout(
  item,
  { male, front, back, frontHeight, pad, rect, buckle, mount, rod },
) {
  const slick = item === "Slick",
    police = item === "Police",
    rig = item === "ChestRig",
    soft = item === "SoftArmor";
  if (soft || police) return softVest(male, police, pad);
  // Seat both light harnesses on the shirt. Keep the hard inserts planar
  // while the webbing curves around the rib cage.
  if (slick || rig) {
    const bust = (y) => clamp((y - 1010) / 105);
    frontHeight = (y) =>
      (male ? 110 : 122) + (male ? 6 : 36) * bust(y) +
      8 * clamp((1030 - y) / 85) -
      (male ? 0.004 : 0.006) * Math.max(0, y - 1147) ** 2;
    front = (x, y, z) => V(x, y, frontHeight(y) + z - 0.00185 * x * x);
    back = (x, y, z) =>
      V(-x, y, (male ? -112 : -101) - z + 0.00185 * x * x -
        8 * clamp((1040 - y) / 100) + 6 * clamp((y - 1140) / 70));
  }
  const side =
    (s, rx = male ? 139 : 133, rz = male ? 113 : 116, mid = male ? 3 : 16) =>
    (x, y, d) => {
      const a = (s * PI) / 2 + x / 125;
      return V((rx + d) * sin(a), y, mid + (rz + d) * cos(a));
    };
  // Tapered webbing with an arc-length coordinate for the weave.
  function harness(s) {
    const low = rig ? 1089 : 1158;
    const x = rig ? 92 : 83;
    const curve = new CatmullRomCurve3(
      [
        [x, low, front(x, low, 2).z],
        [x, rig ? 1152 : 1196, front(x, rig ? 1152 : 1196, 5).z],
        [86, 1231, male ? 73 : 88],
        [88, 1257, 33],
        [87, 1270, -23],
        [85, 1257, -72],
        [81, 1228, male ? -98 : -88],
        [rig ? 42 : 84, rig ? 1136 : 1166, male ? -105 : -95],
        [rig ? -85 : 80, rig ? 1045 : 1142, male ? -101 : -91],
      ].map(([a, b, c]) => V(a * s, b, c)),
    );
    const path = (x, t, d) => {
      const f = clamp(t / 500),
        p = curve.getPointAt(f),
        tangent = curve.getTangentAt(f);
      const up = V(1, 0, 0).cross(tangent).normalize();
      const right = tangent.clone().cross(up);
      return p.addScaledVector(right, x).addScaledVector(up, d);
    };
    const width = rig ? 34 : 38;
    pad(
      path,
      0,
      250,
      -6,
      width,
      500,
      11,
      3,
      6,
      3,
      "strap",
      4,
      35,
      (t) => 0.83 + 0.17 * sin(t * PI),
    );
    pad(path, 0, 226, 4, width + 7, 154, 6, 9, 6, 3, "binding", 3, 14);
    for (const t of [166, 273])
      pad(path, 0, t, 9, width + 6, 17, 3, 3, 2, 1, "strap", 2, 2);
    const t = rig ? 68 : 56;
    const anchor = path(0, t, 4),
      b = curve.getTangentAt(t / 500),
      c = V(1, 0, 0).cross(b).normalize(),
      a = b.clone().cross(c);
    const f = rig ? 0.8 : 0.84;
    buckle((x, y, z) =>
      anchor
        .clone()
        .addScaledVector(a, x * f)
        .addScaledVector(b, y * f)
        .addScaledVector(c, z * f),
    );
  }
  if (slick || rig) {
    for (const s of sides) {
      harness(s);
      const band = side(s, undefined, undefined, male ? 0 : 9);
      for (const y of rig ? [987] : [984, 1028]) {
        pad(band, 0, y, -6, 262, rig ? 39 : 28, 11, 9, 6, 3, "binding", 18, 2);
        pad(band, 0, y, 4, 59, rig ? 41 : 31, 4, 3, 4, 1, "plain", 4, 2);
      }
    }
    if (rig) {
      pad(back, 0, 993, -17, 203, 48, 21, 9, 8, 3, "binding", 8, 2);
      for (const s of sides)
        pad(back, s * 84, 1024, -10, 43, 86, 17, 3, 6, 3, "strap", 3, 3);
      pad(back, 0, 1096, -9, 63, 61, 15, 3, 13, 4, "logo", 5, 5);
      pad(front, 0, 1032, -7, 266, 152, 16, 3, 16, 5, "belt", 12, 6);
      for (const s of sides)
        pad(front, s * 100, 1080, 7, 41, 54, 7, 9, 6, 2, "binding", 3, 2);
      for (let i = -1; i <= 1; i++) {
        const a = i * 60;
        const pocket = (x, y, z) =>
          V(
            a + x,
            y,
            frontHeight(1054) -
              0.0011 * a * a -
              0.002 * a * x +
              (male ? 0.06 : 0.27) * (y - 1054) +
              z,
          );
        mount(2, () => {
          pad(pocket, 0, 1066, 11, 52, 119, 25, 15, 6, 3, "mag", 4, 5);
          pad(pocket, 0, 1124, 9, 54, 10, 30, 15, 3, 2, null, 3, 1);
          pad(pocket, 0, 1016, 4, 59, 111, 49, 3, 9, 5, "pouch", 4, 5);
          pad(pocket, 0, 1057, 50, 58, 20, 5, 9, 3, 1, "binding", 4, 1);
          for (const s of sides) rect(pocket, s * 12, 1094, 36, 4, 66, 3, 9, 1);
          rect(pocket, 0, 1129, 8, 32, 4, 35, 9, 1);
          pad(pocket, 0, 1080, 38, 26, 22, 8, 9, 4, 2, null, 3, 2);
        });
      }
      for (const s of sides) {
        const pouch = (x, y, z) =>
          V(
            s * (115 + 0.61 * z) + 0.79 * x,
            y,
            (male ? 88 : 105) - 0.61 * s * x + 0.79 * z,
          );
        mount(2, () => {
          pad(pouch, 0, 1017, -12, 70, 115, 50, 3, 10, 4, "radioWrap", 4, 4);
          pad(pouch, 0, 1050, 36, 70, 53, 7, 9, 7, 2, "plain", 3, 3);
          rect(pouch, 0, 1024, 43, 19, 14, 3, 15, 3);
        });
      }
      return;
    }
    for (const panel of [front, back]) {
      const face = panel === front;
      const width = 218;
      const rise = face ? 1217 : 1203,
        h = rise - 945;
      const cut = (t) => 1 - 0.29 * clamp((t - 0.63) / 0.37);
      pad(
        panel,
        0,
        rise - h / 2,
        -7,
        width,
        h,
        16,
        3,
        16,
        5,
        "plain",
        14,
        14,
        cut,
      );

      pad(panel, 0, 1160, 8, 124, 51, 5, 9, 6, 2, "pad", 6, 3);
      if (face) pad(panel, 0, 1160, 13, 44, 44, 3, 15, 4, 1, "logo", 4, 4);
      pad(panel, 0, 1017, 8, 195, 113, 4, 3, 6, 1, "laser", 8, 4);
      for (const s of sides)
        pad(panel, s * 91, 1092, 8, 12, 74, 5, 9, 3, 1, "strap", 2, 3);
    }
    return;
  }
  if (item === "Battle" || item === "Duty") {
    const duty = item === "Duty",
      rx = male ? 156 : 175,
      rz = male ? 125 : 139;
    const loop = (x, y, d) =>
      V(
        (rx + d) * sin(x / 150),
        y + 5 * cos(x / 75),
        (rz + d) * cos(x / 150) + 11,
      );
    const height = duty ? 46 : 65;
    mount(
      0,
      () => {
        for (const s of sides) {
          const center = s * PI * 75;
          pad(
            loop,
            center,
            883,
            -21,
            PI * 150 + 0.6,
            height,
            20,
            9,
            4,
            3,
            "binding",
            40,
            3,
          );
          pad(
            loop,
            center,
            883,
            -2,
            PI * 150 + 0.6,
            height - 7,
            7,
            3,
            3,
            1,
            duty ? "plain" : "belt",
            40,
            2,
          );
        }
        for (const x of [-430, -279, -162, -57, 57, 162, 279, 430]) {
          pad(loop, x, 883, 4, 19, height, 6, 9, 3, 2, "strap", 2, 2);
        }
      },
      false,
    );
    function attachment(u, fn) {
      const a = u / 150,
        center = loop(u, 883, 4);
      const frame = (x, y, z) =>
        center
          .clone()
          .add(V(cos(a) * x + sin(a) * z, y, cos(a) * z - sin(a) * x));
      mount(0, () => fn(frame));
    }
    attachment(0, (f) => {
      rect(f, 0, 0, -4, 76, 42, 12, duty ? 14 : 2, 6, 2);
      rect(f, 0, 0, 8, 47, 32, 5, duty ? 15 : 3, 4, 1);
      for (const s of sides) {
        rect(f, 30 * s, 0, 8, 9, 24, 3, duty ? 12 : 1, 2);
        rect(f, 19 * s, 0, 13, 3, 24, 1, duty ? 13 : 2);
        for (const h of [-13, 13])
          rect(f, 24 * s, h, 11, 9, 4, 3, duty ? 16 : 4, 1);
      }
      if (duty) rect(f, 0, 0, 13, 24, 18, 2, 12, 3);
      else for (let x = -1; x <= 1; x++) rect(f, x * 7, 0, 13, 3, 16, 1, 2);
    });
    const pouch = (u, width, h, depth, map) => {
      attachment(u, (f) => {
        pad(f, 0, -13, -9, width, h, depth + 9, 3, 9, 4, map, 4, 5);
        pad(
          f,
          0,
          h * 0.29 - 13,
          depth - 2,
          width,
          h * 0.4,
          7,
          9,
          6,
          2,
          "binding",
          4,
          3,
        );
        pad(f, 0, -9, depth + 4, 19, 25, 4, 9, 4, 1, null, 2, 2);
        rect(f, 0, -12, depth + 8, 11, 9, 3, 16, 3, 1);
      });
    };
    if (duty) {
      for (const u of [-93, -136]) pouch(u, 38, 78, 24, "plain");
      pouch(123, 77, 89, 35, "med");
      attachment(320, (f) => {
        pad(f, 0, 8, 0, 62, 119, 31, 15, 6, 2, "radio", 4, 4);
        pad(f, 0, -13, -7, 66, 64, 45, 3, 6, 3, "binding", 4, 3);
        rod(f, 17, 67, 15, 4, 27, 14);
      });
      attachment(-312, (f) => {
        rod(f, 0, -47, 15, 17, 104, 14);
        rod(f, 0, 57, 15, 20, 21, 16);
        rod(f, 0, 71, 15, 21, 3, 13);
        for (const h of [-29, 14])
          pad(f, 0, h, -4, 41, 24, 39, 9, 5, 2, "binding", 3, 2);
      });
      pouch(-403, 86, 65, 29, "plain");
    } else {
      pouch(118, 91, 90, 44, "med");
      for (const u of [-100, -162]) pouch(u, 57, 101, 37, "pouch");
      pouch(325, 78, 94, 43, "radioWrap");
      attachment(-407, (f) => {
        pad(f, 0, -5, -9, 154, 105, 58, 3, 16, 6, "ifak", 6, 5);
      });
    }
    return;
  }
  if (item === "Pauldrons") {
    for (const s of sides) {
      const pivot = male ? 151 : 106;
      // In the rest pose the outside of each arm points up. The shoulder
      // shells swing into place as the upper arms lower from the T-pose.
      const arm = (u, v, d) => {
        const a = u / 79,
          crown = clamp((42 - v) / 72),
          r = (male ? 70 : 68) + d - 0.095 * v - 30 * crown * crown;
        return V(s * (pivot + v - 5), 1224 + r * cos(a), -17 + s * r * sin(a));
      };
      mount((s > 0 ? "L" : "R") + "_UpperArm", () => {
        for (const t of [60, 105])
          pad(
            arm,
            0,
            t,
            -12,
            2 * PI * 79 + 0.5,
            24,
            13,
            9,
            3,
            2,
            "binding",
            36,
            2,
          );
        pad(arm, 0, 32, -30, 159, 100, 25, 9, 16, 4, "binding", 12, 8);
        pad(
          arm,
          0,
          60,
          -9,
          214,
          151,
          20,
          9,
          19,
          4,
          "plain",
          15,
          8,
          (v) => 0.83 + 0.17 * sin(PI * v),
        );
        for (let k = 2; k >= 0; k--) {
          const y = 6 + k * 45;
          pad(
            arm,
            0,
            y,
            10,
            198 - 13 * k,
            64,
            19 - k * 4,
            3,
            12,
            5,
            k === 0 ? "plain" : "binding",
            16,
            5,
            (v) => 1 - 0.09 * v,
          );
          for (const x of [-72, 72])
            rect(arm, x, y, 28 - 4 * k, 10, 10, 4, 15, 3);
        }
        pad(arm, 0, 6, 29, 39, 39, 2, 15, 4, 1, "logo", 5, 3);
      });
    }
    return;
  }
  if (item === "Flank") {
    for (const s of sides) {
      const f = side(s, male ? 159 : 166, male ? 130 : 144);
      pad(f, 0, 1028, -27, 197, 155, 28, 9, 18, 6, "plain", 16, 7);
      pad(f, 0, 1030, -3, 172, 139, 13, 3, 12, 4, "laser", 12, 5);
    }
    return;
  }
  if (item === "Gorget") {
    const collar = (x, y, d) => {
      const a = x / 96,
        t = clamp((y - 1184) / 116);
      const r = (male ? 85 : 80) + d + (1 - t) ** 2 * 59;
      const forward = max(0, cos(a));
      return V(
        r * sin(a),
        y - 11 * forward ** 6,
        -23 + (r + 12 * forward) * cos(a) + (1 - t) * forward * 24,
      );
    };
    mount(3, () => {
      for (const s of sides) {
        pad(
          collar,
          PI * 48 * s,
          1259,
          -23,
          PI * 96 + 0.5,
          94,
          29,
          9,
          6,
          4,
          "binding",
          28,
          8,
        );
        pad(
          collar,
          PI * 48 * s,
          1250,
          3,
          PI * 96 - 5,
          90,
          14,
          3,
          7,
          4,
          "plain",
          28,
          8,
        );
        pad(collar, s * 56, 1230, 15, 86, 34, 7, 9, 5, 2, "binding", 8, 3);
        for (const x of [26, 91]) rect(collar, s * x, 1230, 22, 8, 8, 4, 16, 2);
      }
      pad(collar, 0, 1254, 16, 57, 82, 14, 3, 9, 3, "plain", 6, 7);
      pad(collar, 0, 1258, 29, 39, 30, 4, 15, 4, 1, "pad", 4, 3);
      rect(collar, 0, 1258, 33, 23, 9, 3, 15, 2);
    });
  }
}
