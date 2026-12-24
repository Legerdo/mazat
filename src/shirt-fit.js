import { stream, syncBounds } from "./fit.js";
import atlas from "./shirt-coverage.json" with { type: "json" };

export const schoolBlazer = id => /^Tops-(12[3-6]|13[1-4])$/.test(id);
export const exposedArms = id => id === "Tops-147" || id === "Tops-155";

// Only use a stock cutout where the exposed body touched this cut during
// the motion sweep. Share a contact map across finishes of the same mesh.
export function shirtContact(garments, rig, build) {
  const top = garments?.find(row => row.slot === "Tops");
  if (!top) return;
  const prefix = rig === "Rimor" ? "Male/" : "Female/";
  const encoded = atlas.contacts[prefix + top.id] ?? atlas.contacts[prefix + top.family];
  if (!encoded) return;
  const size = atlas.size;
  const reduced = build === "Chibi" || build === "PS2";
  const pad = reduced ? 2 : 1;
  const data = atob(encoded);
  const risk = new Uint8Array(size * size);
  for (let i = 0; i < risk.length; i++) {
    if (!(data.charCodeAt(i >> 3) & (1 << (i & 7)))) continue;
    const x = i % size, y = Math.floor(i / size);
    for (let v = Math.max(0, y - pad); v <= Math.min(size - 1, y + pad); v++)
      risk.fill(1, v * size + Math.max(0, x - pad), v * size + Math.min(size, x + pad + 1));
  }
  const cell = value => Math.min(size - 1, Math.max(0, Math.floor(value * size)));
  // Keep existing protection on the upper-arm islands, where elbows can
  // fold back against a sleeve. Reduced meshes need their collar guard too.
  // These checks only allow a cut inside the item's own covered area.
  return (u, v) =>
    ((u < 0.14 || u > 0.86) && v > 0.18 && v < 0.34) ||
    (reduced && v < 0.24) ||
    risk[cell(v) * size + cell(u)];
}

// Work on the assembled mesh only. Preserve index order, seam duplicates and
// a complete border around every opening. No runtime clip planes or masks.
function trim(model, primitive, inside, contact) {
  const ids = stream(model, primitive.indices);
  const pos = stream(model, primitive.attributes.POSITION);
  const uv = contact && stream(model, primitive.attributes.TEXCOORD_0);
  const touches = (i) => contact(uv[2 * i], uv[2 * i + 1]);
  const atRisk = (a, b, c) =>
    !contact || touches(a) || touches(b) || touches(c) ||
    contact(
      (uv[2 * a] + uv[2 * b] + uv[2 * c]) / 3,
      (uv[2 * a + 1] + uv[2 * b + 1] + uv[2 * c + 1]) / 3,
    );
  const flags = new Int8Array(pos.length / 3);
  const covered = (i) => {
    if (!flags[i])
      flags[i] = inside(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]) ? 1 : -1;
    return flags[i] > 0;
  };
  let end = 0;
  for (let j = 0; j < ids.length; j += 3) {
    const a = ids[j],
      b = ids[j + 1],
      c = ids[j + 2];
    if (
      covered(a) &&
      covered(b) &&
      covered(c) &&
      atRisk(a, b, c) &&
      inside(
        (pos[3 * a] + pos[3 * b] + pos[3 * c]) / 3,
        (pos[3 * a + 1] + pos[3 * b + 1] + pos[3 * c + 1]) / 3,
        (pos[3 * a + 2] + pos[3 * b + 2] + pos[3 * c + 2]) / 3,
      )
    )
      continue;
    ids[end++] = a;
    ids[end++] = b;
    ids[end++] = c;
  }
  if (!end || end === ids.length) return;
  const accessor = model.doc.accessors[primitive.indices];
  accessor.count = end;
  if (accessor.min || accessor.max) {
    let lo = Infinity,
      hi = 0;
    for (let i = 0; i < end; i++) {
      lo = Math.min(lo, ids[i]);
      hi = Math.max(hi, ids[i]);
    }
    accessor.min = [lo];
    accessor.max = [hi];
  }
}

const width = 280,
  height = 136;
const pixel = 0.003;
// Project each opaque fabric triangle on the XY plane in the bind pose.
// Check both sides so scoop necks, straps and cutouts stay open.
function silhouette(model, p, scale, visible, near, far) {
  const a = p.attributes;
  const pos = stream(model, a.POSITION);
  const tex = stream(model, a.TEXCOORD_0);
  const ids = stream(model, p.indices);
  const points = [];
  for (let i = 0; i < pos.length / 3; i++)
    points.push({
      x: pos[i * 3] / scale / pixel + width / 2,
      y: (pos[i * 3 + 1] / scale - 0.97) / pixel,
      z: pos[i * 3 + 2] / scale,
      u: tex[i * 2],
      v: tex[i * 2 + 1],
    });
  for (let i = 0; i < ids.length; i += 3) {
    const a = points[ids[i]],
      b = points[ids[i + 1]],
      c = points[ids[i + 2]];
    const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
    const x1 = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)));
    const y1 = Math.min(height - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    if (x1 < x0 || y1 < y0) continue;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      ex = c.x - a.x,
      ey = c.y - a.y;
    const det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-8) continue;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const s = ((x - a.x) * ey - (y - a.y) * ex) / det;
        const t = ((y - a.y) * dx - (x - a.x) * dy) / det;
        const r = 1 - s - t;
        if (
          Math.min(s, t, r) < -1e-6 ||
          !visible(r * a.u + s * b.u + t * c.u, r * a.v + s * b.v + t * c.v)
        )
          continue;
        const z = r * a.z + s * b.z + t * c.z,
          k = x + y * width;
        near[k] = Math.max(near[k], z);
        far[k] = Math.min(far[k], z);
      }
  }
}

function surfaces(model) {
  const { doc } = model;
  const body = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const panels = doc.meshes[body.mesh].primitives;
  const bySlot = (p) => doc.materials[p.material].extras?.mazatFabric?.slot;
  return {
    tops: panels.filter((p) => bySlot(p) === "Tops"),
    inside: panels.filter(
      (p) =>
        (bySlot(p) === "InnerTop" &&
          !/^InnerTop-(PlateCarrier|LoadedCarrier|SoftArmor|Service)\./.test(
            doc.materials[p.material].extras.mazatFabric.key,
          )) ||
        /_Body_\d+_SKIN/.test(doc.materials[p.material].name),
    ),
  };
}

export function coverUnderarms(model, maps, rig, coverage, { preserveFullBody, contact }) {
  const { tops, inside } = surfaces(model);
  if (!tops.length) return;
  // The overhanging panels on these cuts can project over a bare arm.
  const [cut] = model.doc.materials[tops[0].material].extras.mazatFabric.key.split(".");
  if (exposedArms(cut)) return;
  // The closed blazer sleeves also cover the elbow when fully flexed.
  const limit = schoolBlazer(cut) ? 0.39 : 0.286;
  const scale = rig === "Rimor" ? 1.17 : 1;
  const near = new Float32Array(width * height).fill(-Infinity);
  const far = new Float32Array(width * height).fill(Infinity);
  for (const p of tops) {
    const png = maps.get(p.material);
    if (png) silhouette(model, p, scale, coverage(png), near, far);
  }
  function enclosed(X, Y, Z) {
    const x = X / scale,
      y = Y / scale,
      z = Z / scale;
    if (Math.abs(x) < 0.05 || Math.abs(x) > limit || y < 1.013 || y > 1.303)
      return false;
    const k =
      Math.round(x / pixel + width / 2) +
      width * Math.round((y - 0.97) / pixel);
    if (z > near[k] + 0.006 || z < far[k] - 0.006) return false;
    // An inset guard band protects the end of a short sleeve as it rotates.
    for (let v = -4; v <= 4; v++)
      for (let u = -4; u <= 4; u++) {
        const i = k + v * width + u;
        if (near[i] - far[i] < 0.025) return false;
      }
    return true;
  }
  for (const p of inside) {
    const skin = /_Body_\d+_SKIN/.test(model.doc.materials[p.material].name);
    if (skin && preserveFullBody) continue;
    trim(model, p, enclosed, skin && contact);
  }
}

const clamp = (x) => Math.min(1, Math.max(0, x));

// The cylindrical samples come from the actual dyed top. Measure distance
// to openings on both sides of each cell, including the back seam.
export function nestWaist(
  model,
  layers,
  scale,
  top,
  bottom,
  sample,
  columns,
  textures,
  { preserveFullBody, contact },
) {
  if (!top.some((r, k) => r && bottom[k])) return;
  // The standalone ribbed tank is an outer waist layer even though its
  // wardrobe slot is InnerTop. Never tuck a shell inside itself.
  const { tops, inside } = surfaces(model);
  const tank = layers.find(
    ({ outer, primitive }) =>
      outer &&
      model.doc.materials[primitive.material].extras?.mazatFabric?.slot === "InnerTop",
  );
  if (!tops.length && !tank) return;
  if (tank) model.waistShell = tank.attributes.POSITION;
  // An open coat spans both legs. Rays from inside a trouser leg can
  // hit the opposite panel, even on the exposed side of the fly.
  const openCoat = tops.some(p =>
    model.doc.materials[p.material].extras.mazatFabric.key.startsWith("Tops-Initial_061."));
  const custom = layers.some(
    ({ primitive: p }) =>
      textures?.[p.material] ||
      textures?.[model.doc.materials[p.material].extras?.mazatFabric?.key],
  );
  const depth = new Uint8Array(top.length);
  const tuck = new Float32Array(top.length);
  const opaque = new Uint8Array(top.length / columns);
  for (let k = 0; k < bottom.length; k++)
    if (bottom[k]) opaque[Math.floor(k / columns)]++;
  for (let k = 0; k < top.length; k++) {
    if (!top[k]) continue;
    const col = k % columns;
    let n = 0;
    for (; n < 12; n++) {
      const here = k - n * columns - col;
      if (
        !top[here + col] ||
        !top[here + ((col + columns - 2) % columns)] ||
        !top[here + ((col + 2) % columns)]
      )
        break;
    }
    depth[k] = n;
    if (!bottom[k]) continue;
    if (tank) {
      // Keep the original tank profile in fitLayer. Its close hem already
      // allows 18 mm of ease. Nest the excess plus a margin for leg motion.
      tuck[k] = Math.min(0.028, Math.max(0, bottom[k] - top[k] - 0.009));
      continue;
    }
    const tight = clamp((bottom[k] + 0.038 - top[k]) / 0.03);
    tuck[k] = clamp(n / 6) * (0.008 + tight * 0.011);
    // Vertices straddling a boundary receive only a fraction of the inset.
    bottom[k] -= tuck[k] * 0.65;
  }
  const cover = (x, y, z) => {
    if (y < 0.69 * scale || y > 0.976 * scale || Math.abs(x) > 0.214 * scale)
      return false;
    const k = sample(x / scale, y / scale, z / scale);
    return (
      depth[k] >= 10 && top[k + columns * 3] > 0 && top[k + columns * 6] > 0
    );
  };
  // Rays down the inside leg seam can pass between the legs. Require
  // continuous side, seat and front panels before covering the crotch.
  const fullness = (y) =>
    opaque[Math.floor(sample(0, y, 0) / columns)] / columns;
  const solid =
    [0.61, 0.66, 0.7, 0.74].every((y) => fullness(y) >= 0.55) &&
    [0.78, 0.82, 0.85].every((y) => fullness(y) > 0.97);
  model.waistFit = new Map();
  const seen = new Set();
  const pants = layers.filter((l) => !l.outer).map((l) => l.primitive);
  for (const p of [...pants, ...inside]) {
    const a = p.attributes.POSITION;
    if (a === model.waistShell) continue;
    const skin = /_Body_\d+_SKIN/.test(model.doc.materials[p.material].name);
    // Under a tank the body follows the waistband, but keeps its shape.
    // Only the trousers themselves may hide skin in the normal export.
    if (!tank && skin && preserveFullBody) continue;
    if (!tank && !custom && pants.includes(p)) {
      const behindPanel = (x, y, z) =>
        (!openCoat || Math.abs(x) > 0.055 * scale || z < -0.02 * scale) &&
        cover(x, y, z);
      trim(model, p, behindPanel);
    }
    if (!preserveFullBody && !custom && skin) {
      const waistband = (x, y, z) => {
        if (y < 0.56 * scale || y > 0.92 * scale || Math.abs(x) > 0.2 * scale)
          return false;
        const k = sample(x / scale, y / scale, z / scale);
        if (
          solid &&
          y < 0.84 * scale &&
          y > 0.62 * scale &&
          Math.abs(x) < 0.15 * scale
        )
          return true;
        const row = Math.floor(k / columns);
        return (
          [row - 4, row, row + 4].every((i) => opaque[i] >= 0.91 * columns) &&
          bottom[k - columns * 3] &&
          bottom[k] &&
          bottom[k + columns * 3]
        );
      };
      // A single triangle can straddle the waistband and shirt. Keep
      // coverage under trousers independent from shirt contact.
      trim(model, p, waistband);
      if (!tank)
        trim(model, p, (x, y, z) => cover(x, y, z) || waistband(x, y, z), contact);
    }
    if (seen.has(a)) continue;
    seen.add(a);
    const pos = stream(model, a);
    const blend = new Float32Array(pos.length / 3);
    model.waistFit.set(a, blend);
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i] / scale,
        y = pos[i + 1] / scale,
        z = pos[i + 2] / scale;
      if (y < 0.55 || y > 1 || Math.abs(x) > 0.22) continue;
      const k = sample(x, y, z);
      const r = Math.hypot(x, z);
      if (r < 0.02) continue;
      // Feather the change across the lip instead of cutting a groove.
      let inset = 0;
      for (let j = 0; j < 30; j++) {
        const h = k + columns * j;
        if (j < 9) inset = Math.max(inset, tuck[h] * (1 - j / 9));
        if (depth[h])
          blend[i / 3] = Math.max(
            blend[i / 3],
            clamp((depth[h] - 1) / 5) * clamp((30 - j) / 16),
          );
      }
      if (tank) {
        // Only the front hip points penetrate. Leave the side seams and seat alone.
        const front = clamp((z - 0.048) / 0.03);
        inset = skin ? 0 : inset * front;
      }
      const amount =
        inset *
        clamp((y - 0.675) / 0.085) *
        clamp((1.035 - y) / 0.055) *
        clamp((r - 0.056) / 0.028);
      pos[i] -= (scale * x * amount) / r;
      pos[i + 2] -= (scale * z * amount) / r;
    }
    syncBounds(model.doc.accessors[a], pos);
  }
}
