// Dimensions in millimetres on a 96 mm half-width head. All the hardware
// uses the same skinned draw call and MToon palette as the crown.
// The transparent riot shield has its own draw call.
import { hatPalette } from "./patterns.js";
import { fieldHats, fieldPrint } from "./field-hats.js";
import { Vector3 } from "three";
import { bounds, stream, syncBounds } from "./fit.js";
import { makeFaceGear } from "./face-gear.js";
import { makeGear } from "./gear.js";
import { enabled, commsFor, hatDefaults, traits } from "./traits.js";

const { sin, cos, PI, abs, max, min, hypot } = Math;
const tau = 2 * PI;
const V = (x, y, z) => new Vector3(x, y, z);
const dome = (a, y, r, d = r * 1.12) => V(r * sin(a), y, d * cos(a));
// The helmet sweeps down past the temples but clears the headset.
const shells = new Set([
  "ach",
  "highcut",
  "maritime",
  "covered",
  "flight",
  "riot",
]);
function helmetEdge(a, hat) {
  if (hat === "highcut" || hat === "maritime") {
    const height = hat === "highcut" ? 46 : 61;
    return -30 - 23 * (1 - cos(a)) + height * sin(a) ** 6;
  }
  if (hat === "flight" || hat === "riot") {
    return -27 - 70 * min(1, max(0, (0.88 - cos(a)) / 0.76));
  }
  const c = cos(a);
  const t = min(1, max(0, (0.72 - c) / 0.39));
  return -32 - (1 - c) * 10 - t * t * (3 - 2 * t) * 23 - max(0, -c) * 10;
}
function frame(scalp, hat) {
  const unit = scalp.max[0] / 96.1;
  const y = scalp.max[1] - unit * (hat === "beanie" ? 82 : 72);
  const z = (scalp.max[2] + scalp.min[2]) / 2;
  const tilt = hat === "ranger" ? 0.105 : hat === "witch" ? 0.09 : 0.06;
  return { unit, y, z, tilt };
}

// Press hair into the lining only near the crown. Below the band, let
// bangs and tails ease back out to the authored silhouette. Work after
// the hair sliders and before the Chibi transform, in the hat's frame.
export function tuckHair(model, hat, comms, optics, raised) {
  const { doc } = model;
  const { unit, y, z, tilt } = frame(bounds(model, /_HairBack_/), hat);
  const hair = doc.nodes.find((n) => n.name === "Hair" && n.mesh != null);
  if (!hair) return; // A bald character may have no Hair node beneath a hood.
  const earPads =
    comms === "headset" ||
    ["highcut", "covered", "flight", "riot"].includes(hat);
  const seen = new Set();
  for (const q of doc.meshes[hair.mesh].primitives) {
    const id = q.attributes.POSITION;
    if (doc.materials[q.material].extras?.ornament || seen.has(id)) continue;
    seen.add(id);
    const pos = stream(model, id);
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i] / unit,
        d = (pos[i + 2] - z) / unit;
      let h = (pos[i + 1] - y) / unit - tilt * d;
      let bottom = shells.has(hat)
        ? helmetEdge(Math.atan2(x, d), hat) - 75
        : -70;
      // Tuck locks beneath the ear seals, easing out behind the cup.
      const side = min(1, max(0, (abs(Math.atan2(x, d)) - 0.62) / 0.48));
      if (earPads) bottom = min(bottom, -85 - 101 * side);
      if (hat === "shemagh") bottom = -136 - 120 * side;
      if (optics === "goggles" && !raised) bottom = min(bottom, -150);
      if (h < bottom) continue;
      if (h > 45) h = 45 + 39 * Math.tanh((h - 45) / 39);
      // Leave the fringe free and compress just the strip under the headband.
      if (!enabled(hat) && comms === "headset") {
        const weight = min(1, max(0, (40 - abs(d + 9)) / 26));
        const ceiling = 77 - 0.0048 * x * x;
        h -= weight * max(0, h - ceiling);
      }
      const t = max(0, min(1, (h - bottom) / 64));
      const edge = Math.sqrt(1 - (max(h - 6, 0) / 95) ** 2);
      const seal = earPads
        ? min(1, max(0, (0.91 - abs(Math.atan2(d, abs(x)))) / 0.43))
        : 0;
      const norm = hypot(
        x / (109 - 16 * seal),
        d / (optics === "goggles" && !raised ? 108 : 122),
      );
      const k = norm <= edge ? 1 : 1 - t * t * (3 - 2 * t) * (1 - edge / norm);
      pos[i] = x * k * unit;
      pos[i + 1] = y + (h + tilt * d * k) * unit;
      pos[i + 2] = z + d * k * unit;
    }
    syncBounds(doc.accessors[id], pos);
  }
}

// Tile a small rib-knit swatch around the turned cuff. Each pair of
// columns is a raised rib, with V-shaped stitches catching the light.
function knit(x, y) {
  const rib = 8 * x;
  const needle = 2 * rib;
  const t = abs(needle - Math.floor(needle) - 0.5) * 2;
  const stitch = 12 * y - 0.48 * t;
  const grain = cos(tau * stitch);
  const gap = max(0, cos(tau * rib)) ** 5;
  const ridge = 1 - 0.22 * gap + 0.042 * cos(tau * (rib - 0.35));
  return (
    ridge *
    (1 -
      0.09 * t * t * t +
      0.057 * grain +
      0.049 * sin(tau * needle) +
      0.039 * max(0, grain) ** 4)
  );
}

// The crown is mirrored. Give the cloth between the brow and the side
// rail half the map width, with extra rows for the painted reflections.
function helmetCover(u, v) {
  const y = (v - 0.28) / 0.69;
  if (y > 0.796) return 0.87;
  if (y > 0.777) return 0.54;
  if (y > 0.706) return 0.73;
  if (y > 0.69) return 0.88;
  if (y > 0.675) return 0.58;
  const seam = min(abs(u - 0.209), abs(u - 0.882));
  if (seam < 0.004) return 0.72;
  if (seam < 0.01) return 1.07;
  if (u < 0.25 || u > 0.75 || y < 0.16 || y > 0.5) return 1;
  const x = u - 0.434;
  const gleam = y - 0.331 + x * 0.26 - 0.45 * x * x;
  const edge = min(
    hypot(x * 0.33, gleam * (1 + 1.65 * x)) - 0.049,
    hypot((x - 0.19) * 0.86, gleam) - 0.023,
  );
  return 1 + 0.24 * min(1, max(0, 0.5 - edge * 460));
}

export function makeHat(p, scalp, surface, material, flush, hatPrint, capMark) {
  const hat = p.hat;
  const { unit, y, z, tilt } = frame(scalp, hat);
  const colors = { ...hatPalette(p, hatDefaults[hat]), ...p.hatColors };
  function tone(hex, k) {
    return hex
      .match(/\w\w/g)
      .map((c) => min(255, parseInt(c, 16) * k + max(0, k - 1) * 23));
  }
  const palette = Object.values(colors).flatMap((c) =>
    [1, 0.67, 1.22, 0.4].map((k) => tone(c, k)),
  );
  palette.push([255, 244, 206], [51, 33, 42], [255, 255, 246], [112, 65, 50]);
  const inks = [null, colors.primary, colors.secondary, colors.tertiary];
  const printed = ["covered", "boonie", "shemagh"].includes(hat);
  const textured =
    printed || capMark || hat === "beanie" || hat === "watch" || shells.has(hat);
  let rows = 4;
  // Palette rows: cloth, contrasting band, trim, neutral details.
  const main = 0,
    shade = 1,
    glint = 2,
    lining = 3,
    band = 4,
    deep = 5,
    light = 6,
    gold = 8,
    bronze = 9,
    shine = 10,
    cream = 12,
    ink = 13;
  function patch(n, m, col, fn, flip = false, wrap = false) {
    surface(
      n,
      m,
      (u, v, i, j) => {
        const point = fn(u, v, i, j);
        point.y += tilt * point.z;
        point.multiplyScalar(unit);
        point.y += y;
        point.z += z;
        if (typeof col === "function") return [point, ...col(u, v, i, j)];
        return [
          point,
          ((col % 4) + 0.5) / 4,
          (Math.floor(col / 4) + 0.5) / rows,
        ];
      },
      flip,
      wrap,
    );
  }
  const steps = p.build === "PS2" ? 32 : 48;
  const ring = (col, fn, n = steps) =>
    patch(n, 1, col, (u, v) => fn(tau * u, v), false, true);
  // Each row is height, radius, color of the strip leading to it.
  function profile(rows, warp = (_, pt) => pt, n = steps) {
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      ring(
        row[2],
        (a, v) => {
          const [h, r, , d] = rows[i - 1 + v];
          return warp(a, dome(a, h, r, d));
        },
        n,
      );
    }
  }
  function bead(center, rx, ry, rz, col, rot = 0, n = 10) {
    patch(
      n,
      6,
      col,
      (u, v) => {
        const a = tau * u,
          b = (v - 0.5) * PI,
          dx = rx * sin(a) * cos(b),
          dy = ry * sin(b);
        return V(
          dx * cos(rot) - dy * sin(rot),
          dx * sin(rot) + dy * cos(rot),
          rz * cos(a) * cos(b),
        ).add(center);
      },
      false,
      true,
    );
  }
  function cord(fn, r, col, n = 18) {
    const curve = Array.from({ length: n + 1 }, (_, i) => fn(i / n));
    const axes = curve.map((pt, j) => {
      const tangent = curve[min(j + 1, n)]
        .clone()
        .sub(curve[max(j - 1, 0)])
        .normalize();
      const side = tangent
        .clone()
        .cross(V(0, 0, 1))
        .normalize();
      return [side, tangent.clone().cross(side)];
    });
    patch(
      6,
      n,
      col,
      (u, v, i, j) => {
        const [a, b] = axes[j];
        return curve[j]
          .clone()
          .addScaledVector(a, cos(tau * u) * r)
          .addScaledVector(b, -sin(tau * u) * r);
      },
      true,
      true,
    );
  }
  function star(center, sz, col, bend = (pt) => pt) {
    patch(
      8,
      1,
      col,
      (u, v, i) => {
        const r = sz * (i % 2 ? 0.37 : 1) * v;
        return bend(
          V(sin(tau * u) * r, cos(tau * u) * r, (1 - v) * 4).add(center),
        );
      },
      false,
      true,
    );
  }
  function jewel(center, sz) {
    bead(center, sz, sz, sz * 0.36, bronze);
    bead(center.clone().add(V(0, 0, 1.4)), sz * 0.9, sz * 0.9, sz * 0.36, gold);
    bead(
      center.clone().add(V(0, 0, 2.7)),
      sz * 0.72,
      sz * 0.72,
      sz * 0.38,
      deep,
    );
    star(center.clone().add(V(0, 0, sz * 0.63)), sz * 0.72, shine);
  }
  function feather(root, tip, width, col, shadow) {
    const axis = tip.clone().sub(root);
    const side = V(-axis.y, axis.x, 0).normalize();
    const shaft = (t) =>
      root
        .clone()
        .addScaledVector(axis, t)
        .addScaledVector(side, -sin(PI * t) * width * 0.47)
        .add(V(0, 0, 8 * sin(t * PI)));
    for (const s of [-1, 1]) {
      patch(
        2,
        24,
        s > 0 ? col : shadow,
        (u, t, i, j) => {
          const cut = [6, 13, 18].includes(j + (s < 0 ? 2 : 0)) ? 0.36 : 1;
          const w = width * sin(PI * t) ** 0.77 * (1.15 - 0.38 * t) * cut;
          return shaft(t)
            .addScaledVector(side, s * w * u)
            .addScaledVector(axis, (w * u * 0.7) / axis.length())
            .add(V(0, 0, -3 * u * u));
        },
        s > 0,
      );
    }
    cord((t) => shaft(0.88 * t).add(V(0, 0, 0.6)), 0.9, gold);
  }
  function flower(center, size, col, shadow) {
    for (let i = 0; i < 5; i++) {
      const a = (tau * i) / 5,
        c = center
          .clone()
          .add(V(-sin(a) * size * 0.54, cos(a) * size * 0.54, 0));
      bead(c, size * 0.4, size * 0.56, size * 0.19, i % 2 ? col : shadow, a, 8);
    }
    bead(center.clone().add(V(0, 0, 3)), size * 0.32, size * 0.32, 3, shine);
  }
  // Curved, bound brims with a contrasting underside.
  function brim(radius, warp) {
    const point = (a, r, h) =>
      dome(a, h + warp(a) * (r / radius) ** 3, r, r * 1.055);
    patch(
      steps,
      7,
      lining,
      (u, v) => point(tau * u, 104 + (radius - 104) * v, -4),
      false,
      true,
    );
    ring(band, (a, v) => point(a, radius, -4 + v * 5));
    ring(gold, (a, v) => point(a, radius - v * 3, 1));
    patch(
      steps,
      7,
      main,
      (u, v) => point(tau * u, radius - 3 - (radius - 108) * v, 1),
      false,
      true,
    );
    return point;
  }
  function visor(length) {
    const pt = (u, v, dy) => {
      const a = (u - 0.5) * 2.78,
        k = cos((u - 0.5) * PI);
      return V(
        sin(a) * (113 + v * k * 21),
        dy + 2 - 4 * sin(a) ** 2 - 14 * v * k,
        cos(a) * 123 + length * k * v,
      );
    };
    patch(32, 4, deep, (u, v) => pt(u, v, -4));
    patch(32, 1, gold, (u, v) => pt(u, 1, -4 + v * 4));
    patch(32, 4, hat === "patrol" ? (u,v) => [0.22+0.55*u,0.60+0.29*v] : band, (u, v) => pt(u, v, 0), true);
    patch(32, 1, light, (u, v) => pt(u, 0.87 + 0.024 * v, 0.45), true);
  }
  function banded(r = 119) {
    profile([
      [-3, r],
      [1, r + 1, deep],
      [3, r + 1, gold],
      [22, r, band],
      [24, r, gold],
      [25, r - 1, deep],
    ]);
  }
  // Each mounting plate follows its own local surface. Separate walls,
  // chamfers and face keep the stamped edges sharp under toon lighting.
  function plate(map, x, y, w, h, z, depth, cut, col, edge, wall = 9) {
    const b = min(1.6, depth / 3, cut / 2);
    const pt = (i, inset, d) => {
      const sx = i < 2 || i > 5 ? 1 : -1,
        sy = i < 4 ? 1 : -1;
      const side = i % 4 === 0 || i % 4 === 3;
      const dx = w / 2 - inset - (side ? 0 : cut - inset * 0.5);
      const dy = h / 2 - inset - (side ? cut - inset * 0.5 : 0);
      return map(x + sx * dx, y + sy * dy, z + d);
    };
    patch(8, 1, wall, (_, v, i) => pt(i, 0, (depth - b) * v), false, true);
    patch(
      8,
      1,
      edge,
      (_, v, i) => pt(i, b * v, depth - b * (1 - v)),
      false,
      true,
    );
    patch(3, 1, col, (_, v, i) => pt(v ? 3 - i : i + 4, b, depth));
    patch(3, 1, wall, (_, v, i) => pt(v ? 3 - i : i + 4, 0, 0), true);
  }
  if (enabled(p.covering) || enabled(p.eyewear))
    makeFaceGear({p,patch,bead,cord,plate,material,flush,tilt,offset:hat==="beanie"?10:0});
  if (enabled(p.optics) || enabled(p.comms))
    makeGear({ p, patch, bead, cord, plate, material, flush });
  if (!enabled(hat)) return;
  rows = textured ? 16 : 4;
  const mat = material(
    "Mazat · " + traits.hat[hat],
    0.00048,
    [0.62, 0.56, 0.68],
    (u, v) => {
      if (!textured || v < 0.25)
        return palette[Math.floor(u * 4) + 4 * Math.floor(v * rows)];
      // Pack the square patch into the strip above the patrol print.
      if (capMark && v < 0.5) {
        const x = Math.floor(u * 512) - 192;
        const y = Math.floor(v * 512) - 128;
        const mark = x >= 0 && x < 128 ? capMark[128*y + x] / 255 : 0;
        const pile = (Math.sin(x*34 + y*y*3) + Math.cos(y*17 - x*x)) * 0.047;
        return palette[7].map((c,i) => c*(1+pile)*(1-mark) + (palette[2][i]*.65+82)*mark);
      }
      if (hatPrint) {
        const code = hatPrint[Math.floor(v * 512) * 512 + Math.floor(u * 512)];
        const channel = inks[code & 3];
        return tone(channel, (code >> 2) / 40 * (hat === "covered" && v > 0.774 ? 0.82 : 1));
      }
      if (printed) return fieldPrint(hat, u, v, colors, tone);
      if (shells.has(hat)) return tone(colors.primary, helmetCover(u, v));
      return v < 0.53
        ? tone(
            colors.primary,
            1 + 0.25 * (knit((u - 0.02) / 0.96, (v - 0.27) / 0.24) - 1),
          )
        : tone(colors.secondary, knit((u - 0.02) / 0.96, (v - 0.56) / 0.42));
    },
    hat === "shemagh" ? 1024 : shells.has(hat) || printed || capMark ? 512 : textured ? 256 : 64,
  );
  if (shells.has(hat)) {
    const steel = 8,
      recess = 9,
      bevel = 10,
      black = 11;
    const n = steps + 16;
    const shell = (a, h, offset = 0) => {
      const radius = Math.sqrt(max(0, 1 - (max(0, h) / 101) ** 2));
      const r = 119 * radius + offset;
      return dome(a, h, r, r + 13 * radius);
    };
    // Flared skirt with a short brow lip and a rolled, rubber-lined binding.
    const skirt = (a, h, offset = 0) => {
      const t = min(1, max(0, h / helmetEdge(a, hat)));
      const point = shell(a, h, offset + 3 * t * t);
      point.z += t ** 3 * max(0, cos(a)) ** 5 * 10;
      return point;
    };
    // The middle three crown strips hold the two highlights. Only the
    // skirt needs the band offset.
    const heights = [
      1, 0.93, 0.86, 0.79, 0.72, 0.65, 0.61, 0.57, 0.54, 0.51, 0.4, 0.29, 0.18,
      0.144, 0.108, 0.072, 0.036, 0,
    ];
    patch(
      n,
      17,
      (u, v, i, j) => {
        const h = heights[j];
        const x = abs(u - 0.5) * 2;
        const bias = max(0, min(1, (9 - j) / 4, j));
        const horizontal =
          x < 0.25 ? x : x < 0.5 ? 2 * x - 0.25 : 0.5 + 0.5 * x;
        return [horizontal, 0.28 + 0.69 * (h - bias * 0.068 * cos(PI * x))];
      },
      (u, v, i, j) => {
        const a = tau * (u - 0.5);
        return j < 5
          ? skirt(a, helmetEdge(a, hat) * (1 - j / 5))
          : shell(a, 101 * sin(((j - 5) * PI) / 24));
      },
    );
    const lip = [
      [0, -16],
      [-3, -2, recess],
      [-2, 3, deep],
      [1, 5, band],
      [6, 5, shade],
      [8, 4, glint],
      [9, -1, main],
    ];
    for (let i = 1; i < lip.length; i++)
      ring(
        lip[i][2],
        (a, v) => {
          const [h, r] = lip[i - 1 + v];
          return skirt(a, helmetEdge(a, hat) + h, r);
        },
        n,
      );
    if (hat === "flight" || hat === "riot") {
      fieldHats({
        hat,
        chibi: p.build === "Chibi",
        steps,
        patch,
        bead,
        cord,
        plate,
        material,
        flush,
        mat,
      });
      return;
    }
    const high = hat === "highcut" || hat === "maritime";
    if (high || hat === "covered") {
      // Hook-and-loop panels on both sides of the shell.
      for (const side of [-1, 1]) {
        const panel = (u, v, offset) => {
          const a =
            (side * PI) / 2 + (u - 0.5) * (hat === "maritime" ? 1.35 : 1.12);
          const h = (high ? 35 : 20) + v * 32 - 6 * abs(u - 0.5);
          return shell(a, h, offset);
        };
        patch(20, 5, deep, (u, v) => panel(u, v, 1.8));
        patch(20, 5, band, (u, v) =>
          panel(0.022 + 0.956 * u, 0.085 + 0.83 * v, 2.7),
        );
        for (let i = 0; i < 3; i++)
          patch(2, 5, shade, (u, v) =>
            panel(0.29 + i * 0.2 + 0.014 * u, 0.1 + 0.8 * v, 3.3),
          );
      }
    }
    // Three-point brow shroud and folding hinge.
    const bridge = (x, y, z) => V(x, y, 135 - 0.36 * y + z);
    const shroud = (x, y, z) => bridge(x * (1.2 - y * 0.0105), y, z);
    plate(shroud, 0, 28, 62, 76, -18, 21, 10, steel, bevel);
    plate(bridge, 0, 25, 40, 51, 2, 8, 6, black, bevel);
    plate(bridge, 0, 22, 24, 33, 9, 5, 3, bevel, steel);
    plate(bridge, 0, 23, 16, 21, 13, 2, 2, black, recess);
    plate(bridge, 0, 50, 48, 16, 0, 20, 3, steel, bevel);
    plate(bridge, 0, 50, 18, 4, 19, 2, 1, light, shade);
    const rear = (x, y, z) => V(-x, y, -z);
    plate(rear, 0, -4, 94, 52, 115, 25, 8, band, light, deep);
    plate(rear, 0, 4, 92, 26, 139, 5, 5, shade, main, band);
    for (const s of [-1, 1]) {
      plate(rear, s * 26, -4, 15, 54, 136, 11, 3, steel, bevel);
      plate(rear, s * 26, -11, 19, 16, 146, 5, 2, light, shade);
      plate(bridge, s * 15, 48, 8, 19, 18, 4, 2, bevel, steel);
      plate(bridge, s * 27, 0, 7, 7, 2, 4, 2, light, shade);
      const side = (x, y, z) => {
        const a = (s * PI) / 2 + x / 120;
        return skirt(a, y, z);
      };
      // Rail with vent slots and two captive fasteners.
      const rail = (x, y, z) =>
        side(
          x,
          y +
            (high
              ? (hat === "maritime" ? 28 : 16) - 36 * (x / 74) ** 2
              : -18 * (x / 74) ** 4),
          z,
        );
      // Sample the entire rail along the skirt. A single flat plate would
      // cut through the helmet between the bolts.
      const track = (u, v, z) => {
        const x = (u - 0.5) * 148;
        const width = 14.5 - max(0, abs(x) - 65);
        return rail(x, -4 + (2 * v - 1) * width, z);
      };
      patch(16, 2, steel, (u, v) => track(u, v, 10));
      for (const end of [0, 1]) {
        patch(
          16,
          1,
          end ? bevel : recess,
          (u, v) => track(u, end, -2 + v * 12),
          !!end,
        );
        patch(2, 1, bevel, (u, v) => track(end, u, -2 + v * 12), !end);
      }
      for (let j = -2; j <= 2; j++)
        plate(rail, j * 18, -4, 12, 10, 9, 3, 2, black, light);
      for (const x of [-58, 58])
        plate(rail, x, -4, 11, 11, 9, 6, 3, shade, main);
      if (hat === "maritime") {
        // Leave the high arch open and retain the shroud with shock cord.
        cord(
          (t) =>
            shell(s * (0.22 + t * 0.81), 13 + 12 * sin(t * PI) - 20 * t, 7),
          2.3,
          black,
        );
        bead(shell(s * 0.94, -1, 9), 5, 5, 5, steel);
      }
      if (commsFor(p) !== "headset") continue;
      // The cups lean in below the ear. Keep a soft radius on the padded
      // seal and a narrower, raised edge around the hard outer shell.
      const ear = (x, y, z) =>
        V(
          s * (z + 0.17 * min(0, y)),
          y - (high ? 71 : 88),
          -s * x - 9 + y * 0.14,
        );
      const cup = (col, rows) =>
        patch(
          p.build === "PS2" ? 16 : 32,
          rows.length - 1,
          col,
          (u, v, i, j) => {
            const [depth, radius, height] = rows[j];
            const a = tau * u;
            const y = height * sin(a);
            return ear(radius * cos(a) * (1 - 0.004 * y), y, depth);
          },
          false,
          true,
        );
      cup(black, [
        [86, 0, 0],
        [86, 24, 32],
        [91, 32, 41],
        [99, 36, 45],
      ]);
      cup(recess, [
        [99, 36, 45],
        [108, 36, 45],
        [114, 33, 42],
        [116, 29, 38],
      ]);
      cup(steel, [
        [116, 29, 38],
        [118, 34, 43],
        [123, 33, 42],
      ]);
      cup(band, [
        [123, 33, 42],
        [127, 31, 40],
        [131, 26, 34],
      ]);
      cup(light, [
        [131, 26, 34],
        [132, 24, 32],
      ]);
      cup(steel, [
        [132, 24, 32],
        [136, 19, 25],
        [138, 12, 17],
        [139, 0, 0],
      ]);
      // Rail pivot, spring arms and swivels.
      plate(
        ear,
        0,
        high ? 69 : 61,
        21,
        high ? 38 : 30,
        119,
        14,
        6,
        steel,
        bevel,
      );
      bead(ear(0, 58, 132), 5, 8, 8, recess);
      bead(ear(0, 58, 136), 2, 4, 4, shade);
      for (const arm of [-1, 1]) {
        cord(
          (t) =>
            ear(
              arm * (6 + 17 * sin((t * PI) / 2)),
              52 - 48 * t,
              130 + 8 * sin(t * PI) + 4 * t,
            ),
          2.3,
          bevel,
          12,
        );
        bead(ear(arm * 23, 4, 132), 5, 7, 7, recess);
        bead(ear(arm * 23, 4, 136), 2, 4, 4, light);
      }
      for (const y of [4, -3, -10])
        plate(ear, 0, y, y === -10 ? 15 : 20, 3.5, 136, 4, 1.5, black, bevel);
    }
    if (commsFor(p) === "headset" && p.covering !== "gas") {
      const boom = (t) =>
        V(
          125 - 89 * t ** 2,
          -103 - 45 * sin((PI * t) / 2),
          13 + (p.covering === "half" || p.covering === "skull" ? 135 : 117) * sin((PI * t) / 2),
        );
      bead(boom(0), 9, 10, 10, steel);
      cord(boom, 3.4, steel, 16);
      bead(boom(1), 16, 10, 10, recess);
      bead(boom(0.91), 4, 7, 7, light);
    }
  }
  if (hat === "ranger") {
    const point = brim(209, (a) => 41 * sin(a) ** 4 - 13 * cos(a) + 4 * sin(a));
    for (const r of [191, 197])
      ring(band, (a, v) => point(a, r - v * 1.5, 2.3));
    profile(
      [
        [0, 118],
        [36, 116, main],
        [73, 108, main],
        [96, 96, main],
        [102, 87, glint],
        [101, 71, main],
        [88, 54, shade],
        [87, 0, shade],
      ],
      (a, v) => {
        const t = max(0, v.y - 50) / 50;
        v.z *= 1 - 0.12 * t * max(0, cos(a)) ** 4;
        v.y -= 8 * t * sin(a) ** 2;
        return v;
      },
    );
    banded();
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16;
      bead(dome(a, 12, 120), 3.6, 3.6, 3.6, gold, 0, 6);
    }
    feather(V(83, 14, 99), V(184, 115, 42), 15, band, light);
    feather(V(87, 12, 101), V(178, 62, 70), 11, cream, gold);
    jewel(V(85, 16, 101), 14);
  }
  if (hat === "beret") {
    profile(
      [
        [0, 113],
        [7, 126, shade],
        [23, 143, main],
        [52, 147, main],
        [74, 132, main],
        [94, 100, main],
        [108, 56, main],
        [112, 0, main],
      ],
      (a, pt) => {
        const t = min(1, pt.y / 45);
        const fade = min(1, hypot(pt.x, pt.z) / 70);
        pt.x += t * 16;
        pt.y += t * (pt.x * 0.12 + 3 * fade * sin(a * 7));
        pt.z *= 1 - 0.11 * t;
        return pt;
      },
    );
    profile([
      [-6, 115],
      [-3, 116, gold],
      [8, 118, band],
      [10, 120, gold],
    ]);
    bead(V(18, 115, 0), 9, 7, 9, band);
    feather(V(-82, 21, 117), V(-178, 124, 65), 19, cream, gold);
    feather(V(-83, 24, 118), V(-179, 81, 91), 12, light, band);
    jewel(V(-85, 27, 121), 18);
    const chain = (t) =>
      dome(-0.61 + 0.61 * t, 26 - 12 * sin(PI * t * 0.85), 142, 150);
    cord(chain, 1.6, gold);
    bead(chain(1), 4, 4, 5, gold);
  }
  if (hat === "officer") {
    visor(65);
    profile(
      [
        [0, 117],
        [25, 117, band],
        [50, 132, main],
        [73, 139, main],
        [77, 138, gold],
        [80, 133, main],
        [94, 88, main],
        [100, 0, main],
      ],
      (a, v) => {
        const t = max(0, (v.y - 28) / 70);
        v.y += t * 21 * cos(a) * min(1, hypot(v.x, v.z) / 132);
        v.z += 12 * t;
        return v;
      },
    );
    banded();
    for (const k of [0, 1])
      cord(
        (t) => {
          const a = (t - 0.5) * 2.51;
          return dome(a, 17 - 10 * sin(PI * t) + k * 4, 122);
        },
        1.7,
        k ? shine : gold,
        32,
      );
    for (const s of [-1, 1]) {
      bead(dome(s * 1.24, 18, 123), 6, 6, 6, gold);
      for (let j = 0; j < 3; j++) {
        const r = 46 - j * 8;
        patch(
          8,
          1,
          j === 0 ? shine : gold,
          (u, v) => {
            const x = 12 + u * r;
            const h = 53 - j * 6 + u * u * 14 - v * 5 * (1 - u);
            return V(s * x, h, 149 + (h - 47) * 0.43 - 0.003 * x * x);
          },
          s > 0,
        );
      }
    }
    jewel(V(0, 47, 145), 20);
  }
  if (hat === "witch") {
    const point = brim(
      211,
      (a) => 17 * sin(a * 3 + 0.6) + 8 * sin(a * 2) + 9 * cos(a),
    );
    profile(
      [
        [1, 118],
        [31, 115, main],
        [67, 101, main],
        [98, 82, main],
        [130, 63, main],
        [154, 47, main],
        [179, 32, main],
        [188, 16, main],
        [162, 0, main],
      ],
      (a, v) => {
        const t = max(0, v.y - 75) / 115;
        v.x -= t * t * 96;
        if (abs(v.z) < 0.0001 && v.y === 162) v.x = -153;
        return v;
      },
      32,
    );
    banded();
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16;
      bead(dome(a, 13, 120), 3, 6, 3, gold, 0.55, 6);
    }
    feather(V(87, 15, 106), V(145, 109, 71), 17, band, light);
    flower(V(83, 29, 107), 23, band, light);
    flower(V(109, 25, 88), 15, cream, cream);
    star(V(65, 22, 132), 18, shine);
    cord((t) => V(-153, 162 - 28 * t, 0), 1.2, gold, 3);
    star(V(-153, 126, 0), 13, gold);
    const anchor = point(0.96, 208, 0),
      tip = anchor.clone().add(V(0, -48, 0));
    cord((t) => anchor.clone().lerp(tip, t), 1.2, gold, 4);
    star(tip, 13, shine);
  }
  if (hat === "sun") {
    const point = brim(205, (a) => -24 + 7 * sin(3 * a) + 14 * cos(a));
    for (let r = 130; r < 205; r += 9)
      ring(r > 190 ? band : shade, (a, v) => point(a, r - v * 0.95, 1.65));
    profile([
      [0, 118],
      [55, 115, main],
      [78, 108, main],
      [95, 95, main],
      [103, 73, main],
      [106, 0, main],
    ]);
    profile([
      [0, 120],
      [4, 121, deep],
      [21, 120, band],
      [27, 120, light],
      [28, 118, band],
    ]);
    for (let i = 0; i < 7; i++)
      ring(shade, (a, v) =>
        dome(
          a,
          32 + i * 6.5 + v * 0.85,
          117.2 - (i * 6.5 + 32) * 0.054 - max(0, i - 3) * 1.55,
        ),
      );
    for (const s of [-1, 1]) {
      feather(
        V(-71, 17, 111),
        V(-73 + s * 43, 44 + s * 12, 101 + s * 30),
        11,
        band,
        light,
      );
    }
    flower(V(-65, 23, 125), 22, band, light);
    flower(V(-91, 14, 102), 15, cream, cream);
    flower(V(-42, 12, 131), 12, cream, cream);
  }
  if (hat === "cap" || hat === "fieldcap") {
    // A low, six-panel crown. The bill bends down toward the temples,
    // with a slim bound edge and two rows of topstitching.
    const cap = (a, b) => {
      const r = 114 * cos(b) * (1 + 0.009 * cos(a * 6) * cos(b));
      return dome(a, 101 * sin(b), r, r * 1.123);
    };
    patch(60, 12, main, (u, v) => cap(u * tau, (v * PI) / 2), false, true);
    profile([
      [-3, 112],
      [-2, 116, deep],
      [3.5, 116, band],
      [5, 113, shade],
    ]);
    const bill = (u, v, bias) => {
      const t = 2 * u - 1,
        a = 1.08 * t;
      const x = sin(a) * 110;
      const root = 124 * cos(a);
      const end =
        205 - 19 * t * t - 37 * t ** 6 - (149 - 124 * cos(1.08)) * t ** 14;
      const drop = ((end - root) * v) / 81;
      const arch = x / 94;
      return V(
        x,
        1.2 + bias - 16 * drop - (21 * v * (1 - t ** 14) + 2) * arch ** 2,
        root * (1 - v) + end * v,
      );
    };
    patch(48, 7, deep, (u, v) => bill(u, v, -3.8));
    patch(48, 1, gold, (u, v) => bill(u, 1, -3.8 + v * 1.35));
    patch(48, 1, band, (u, v) => bill(u, 1, -2.45 + v * 2.45));
    patch(48, 7, band, (u, v) => bill(u, v, 0), true);
    for (const step of [5, 10]) {
      patch(
        48,
        1,
        light,
        (u, v) =>
          bill(
            0.5 + (u - 0.5) * (1 - step * 0.003),
            1 - (step + 0.86 * v) / 81,
            0.5,
          ),
        true,
      );
    }
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) * tau) / 6;
      cord((t) => cap(a, 0.041 + t * 1.51), 0.84, shade, 18);
      if (hat === "fieldcap") {
        // Eyelet rings hug the same curved panel as the crown.
        for (const [radius, depth, col] of [[3.9, .35, band], [2.35, .49, lining]])
          patch(16,1,col,(u,v)=>cap(tau*i/6+sin(tau*u)*radius*v/65,.98+cos(tau*u)*radius*v/104).multiplyScalar(1+depth/100),false,true);
        continue;
      }
      const vent = cap((i * tau) / 6, 0.98);
      bead(vent, 3.3, 2.6, 3.3, band, 0, 8);
      bead(
        vent.clone().add(vent.clone().normalize().multiplyScalar(1.5)),
        2,
        1.7,
        2,
        lining,
        0,
        8,
      );
    }
    bead(V(0, 101, 0), 8.2, 4.2, 8.2, band);
    if (hat === "cap") {
      // The piping shares an edge with the inset star so it cannot shimmer
      // against the embroidery in a moving close-up.
      const emblem = (u, i, radius, height) => {
        const r = radius * (i % 2 ? 0.37 : 1),
          x = sin(tau * u) * r,
          y = 43 + cos(tau * u) * r;
        return V(
          x,
          y,
          height + 128 * Math.sqrt(1 - (x / 114) ** 2 - (y / 101) ** 2),
        );
      };
      patch(
        8,
        2,
        gold,
        (u, v, i) => emblem(u, i, 18 * v, 4.5 - 1.7 * v),
        false,
        true,
      );
      patch(
        8,
        1,
        band,
        (u, v, i) => emblem(u, i, 18 + 6 * v, 2.8 - 0.6 * v),
        false,
        true,
      );
      patch(
        8,
        1,
        band,
        (u, v, i) => emblem(u, i, 24, 2.2 - 4 * v),
        false,
        true,
      );
      star(V(17, 55, 2), 7, shine, (pt) => {
        pt.z += 128 * Math.sqrt(1 - (pt.x / 114) ** 2 - (pt.y / 101) ** 2);
        return pt;
      });
    }
  }
  if (
    ["watch", "patrol", "fieldcap", "service", "shemagh", "boonie"].includes(
      hat,
    )
  ) {
    fieldHats({ hat, steps, patch, ring, profile, bead, cord, visor, star });
  }
  if (hat === "beanie") {
    const crown = [
      [0, 117],
      [40, 118],
      [62, 114],
      [81, 106],
      [96, 97],
      [109, 85],
      [118, 70],
      [124, 51],
      [127, 27],
      [128, 0],
    ];
    for (let panel = 0; panel < 8; panel++)
      patch(
        8,
        crown.length - 1,
        (u, v, i, j) => [
          0.02 + 0.96 * u,
          0.27 + 0.24 * (1 - j / (crown.length - 1)),
        ],
        (u, _, i, j) => {
          const a = (tau * (panel + u)) / 8;
          const [h, r] = crown[j],
            v = dome(a, h, r);
          const t = max(0, (v.y - 75) / 55);
          v.y -= 3 * t * cos(a * 6) * min(1, hypot(v.x, v.z) / 55);
          v.x -= 15 * t;
          v.z -= 33 * t;
          return v;
        },
      );
    // Fold the lower edge around to the outside and curl the upper lip in.
    // Duplicate the seam so both UV ends sample the same rib.
    const rows = [
      [0, 116],
      [-3.5, 119],
      [-2, 123],
      [2, 125],
      [7, 126],
      [34, 126],
      [39, 125],
      [42, 123],
      [43, 119],
      [41, 116],
    ];
    const cuffCols = 128;
    for (let panel = 0; panel < 8; panel++)
      patch(
        cuffCols / 8,
        rows.length - 1,
        (u, v, i, j) => [
          0.02 + 0.96 * u,
          0.56 + 0.42 * (1 - (rows[j][0] + 4) / 47),
        ],
        (u, v, i, j) => {
          const [h, r] = rows[j];
          return dome((tau * (panel + u)) / 8, h, r + (i % 2 ? 0.35 : 0));
        },
      );
    patch(14, 1, lining, (u, v) => dome(0.15 + 0.35 * u, 2 + 33 * v, 127.5));
    patch(14, 1, main, (u, v) => dome(0.16 + 0.33 * u, 4 + 29 * v, 128));
    patch(14, 1, deep, (u, v) => dome(0.16 + 0.33 * u, 6 + 25 * v, 128.5));
    star(dome(0.325, 19, 130), 10.5, gold);
  }
  flush(mat, true);
}
