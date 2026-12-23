import { decode, convertIndexedToRgb } from "fast-png";
import { bandProfile } from "./equipment.js";
import { stream, syncBounds } from "./fit.js";
import { coverUnderarms, nestWaist } from "./shirt-fit.js";

// A cylindrical depth map around the waist. Distances are in Astrid's
// bind-space metres. Both fitted rigs use the same garment topology.
const columns = 96,
  rows = 106,
  start = 0.52,
  step = 0.006,
  // The origin is almost on the back seam of fitted blouses. Centre the
  // rays inside the waist so that seam is sampled like the rest of the hem.
  centerZ = 0.034;
const angle = (x, z) => (Math.atan2(x, z) * columns) / (2 * Math.PI);
const wrap = (x) => (x + columns) % columns;
const clamp = (x, max) => Math.max(0, Math.min(x, max));
const ring = (y) => (y - start) / step;

function coverage(png) {
  const image = decode(png),
    { width, height } = image;
  const data = image.palette ? convertIndexedToRgb(image) : image.data;
  const stride = data.length / (width * height);
  if (stride !== 4 && stride !== 2) return () => true;
  return (u, v) => {
    const x = clamp(Math.floor(u * width), width - 1),
      y = clamp(Math.floor(v * height), height - 1);
    return data[(y * width + x + 1) * stride - 1] >= 115;
  };
}

// Rasterize only visible cloth. Many short garments are made by painting
// transparent areas on a full-length coat or pair of trousers.
function project(depth, { pos, uv, index, map }, scale, ankle = null, band = null) {
  const visible = map ? coverage(map) : () => true;
  const corners = [];
  for (let i = 0; i < pos.length / 3; i++) {
    const px = pos[i * 3] / scale,
      x = band ? pos[i * 3 + 1] / scale - band.height : ankle ? Math.abs(px) - ankle.x : px,
      z = pos[i * 3 + 2] / scale - (band ? band.depth : ankle ? ankle.z : centerZ);
    corners.push({
      x: angle(x, z),
      y: band ? (px - band.pivot + 0.04) / 0.004 : ankle
        ? pos[i * 3 + 1] / (scale * ankle.step)
        : ring(pos[i * 3 + 1] / scale),
      r: Math.hypot(x, z),
      u: uv[i * 2],
      v: uv[i * 2 + 1],
    });
  }
  for (let j = 0; j < index.length; j += 3) {
    const a = corners[index[j]],
      b = corners[index[j + 1]],
      c = corners[index[j + 2]];
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))),
      y1 = Math.min(rows - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    if (y1 < y0 || Math.min(a.r, b.r, c.r) < (ankle || band ? 0.008 : 0.035)) continue;
    const bx = b.x - a.x - Math.round((b.x - a.x) / columns) * columns,
      cx = c.x - a.x - Math.round((c.x - a.x) / columns) * columns;
    const by = b.y - a.y,
      cy = c.y - a.y;
    const det = bx * cy - by * cx;
    if (Math.abs(det) < 1e-7) continue;
    const x0 = Math.ceil(a.x + Math.min(0, bx, cx)),
      x1 = Math.floor(a.x + Math.max(0, bx, cx));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const t = ((x - a.x) * cy - (y - a.y) * cx) / det,
          s = ((y - a.y) * bx - (x - a.x) * by) / det,
          w = 1 - t - s;
        if (Math.min(t, s, w) < -1e-6) continue;
        const r = w * a.r + t * b.r + s * c.r;
        const k = y * columns + wrap(x);
        if (
          r > depth[k] &&
          r < (band ? 0.087 : 0.3) &&
          visible(w * a.u + t * b.u + s * c.u, w * a.v + t * b.v + s * c.v)
        )
          depth[k] = r;
      }
  }
}

// In the T pose the upper arm runs along X. Sample the visible skin and
// sleeve before physique sliders deform them and the band together.
export function fitArmband(model, maps, rig) {
  const { doc } = model;
  const scale = rig === "Rimor" ? 1.17 : 1;
  const profile = bandProfile(scale > 1);
  const band = {
    pivot: profile.pivot / 1000,
    height: profile.height / 1000,
    depth: profile.depth / 1000,
  };
  const depth = new Float32Array(columns * rows);
  const pieces = [];
  for (const mesh of doc.meshes)
    for (const p of mesh.primitives) {
      const mat = doc.materials[p.material];
      const slot = mat.extras?.mazatFabric?.slot;
      if (slot === "AccessoryBand") pieces.push(p);
      const skin = /_Body_\d+_SKIN/.test(mat.name);
      if (!skin && !["Tops", "Onepiece", "InnerTop", "Outerwear"].includes(slot))
        continue;
      if (doc.accessors[p.attributes.POSITION].max[0] < scale * (band.pivot - 0.04))
        continue;
      project(depth, {
        pos: stream(model, p.attributes.POSITION),
        uv: stream(model, p.attributes.TEXCOORD_0),
        index: stream(model, p.indices),
        map: skin ? null : maps.get(p.material),
      }, scale, null, band);
    }
  for (const p of pieces) {
    const a = p.attributes.POSITION;
    const pos = stream(model, a);
    for (let i = 0; i < pos.length; i += 3) {
      const t = pos[i] / scale - band.pivot;
      const y = pos[i+1] / scale - band.height;
      const z = pos[i+2] / scale - band.depth;
      const row = (t + 0.04) / 0.004;
      const col = Math.round(angle(y, z));
      // Bridge hems and small gaps, preserving the stand-off of each
      // stitched layer relative to the original tapered cloth.
      let radius = 0;
      for (let j = 2; j <= 18; j++)
        for (let k = -5; k <= 5; k++)
          radius = Math.max(radius, depth[j * columns + wrap(col+k)] -
            0.00075 * Math.abs(k) - 0.00042 * Math.abs(row - j));
      if (radius < 0.018) continue;
      const offset = radius + 0.0035 - (profile.radius / 1000 - t * 0.055);
      const push = offset * scale / Math.hypot(y, z);
      pos[i+1] += y * push;
      pos[i+2] += z * push;
    }
    syncBounds(doc.accessors[a], pos);
  }
}

// Measure the visible shaft, including alpha-cut uppers. Folding both
// feet into the same frame keeps the two cuffs symmetric. An open sandal
// or tongue alone does not make a complete ring around the ankle.
export function fitCuffs(model, maps, rig) {
  const { doc } = model,
    male = rig === "Rimor",
    scale = male ? 1.17 : 1;
  const ankle = { x: male ? 0.073 : 0.076, z: -0.033, step: 0.004 };
  const legs = [],
    shoes = [];
  for (const mesh of doc.meshes)
    for (const p of mesh.primitives) {
      const f = doc.materials[p.material]?.extras?.mazatFabric;
      if (f?.slot === "Shoes" && maps.has(p.material)) shoes.push(p);
      if (
        f?.slot === "Bottoms" &&
        !f.skirt &&
        doc.accessors[p.attributes.POSITION].min[1] < 0.43 * scale
      )
        legs.push(p);
    }
  if (!legs.length || !shoes.length) return;
  const depth = new Float32Array(columns * rows);
  for (const p of shoes)
    project(
      depth,
      {
        pos: stream(model, p.attributes.POSITION),
        uv: stream(model, p.attributes.TEXCOORD_0),
        index: stream(model, p.indices),
        map: maps.get(p.material),
      },
      scale,
      ankle,
    );
  // Estimate the inner clearance from the near side of the boot,
  // ignoring projecting laces and the toe box.
  const radius = new Float32Array(rows);
  let top = 0;
  for (let y = 10; y < rows; y++) {
    const ring = depth.slice(y * columns, (y + 1) * columns).sort();
    if (ring[15] < 0.019) continue;
    top = y;
    radius[y] = clamp(ring[20] - 0.007, 0.069);
  }
  if (top < 19) return;
  const cloth = new Float32Array(columns * rows);
  for (const p of legs)
    project(
      cloth,
      {
        pos: stream(model, p.attributes.POSITION),
        uv: stream(model, p.attributes.TEXCOORD_0),
        index: stream(model, p.indices),
        map: maps.get(p.material),
      },
      scale,
      ankle,
    );
  // Short or painted-out legs may share a full trouser mesh.
  if (!cloth.subarray(0, (top + 1) * columns).some((r) => r > 0)) return;
  // A narrow opening can force the cuff inside the ankle. Reserve space
  // for both layers only where there is a complete trouser leg.
  const skin = doc.meshes
    .flatMap((m) => m.primitives)
    .find((p) => /_Body_\d+_SKIN/.test(doc.materials[p.material]?.name));
  if (skin && radius[top] < 0.036) {
    const a = skin.attributes.POSITION,
      pos = stream(model, a);
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1] / scale,
        h = y - top * ankle.step;
      if (h > 0.068 || h < -0.065 || y < 0.059) continue;
      const row = clamp(Math.round(y / ankle.step), rows - 1);
      if (
        cloth.subarray(row * columns, (row + 1) * columns).filter((r) => r > 0)
          .length <
        0.85 * columns
      )
        continue;
      const x = pos[i] / scale,
        dx = Math.abs(x) - ankle.x,
        dz = pos[i + 2] / scale - ankle.z;
      const d = Math.hypot(dx, dz / 1.18);
      const blend =
        clamp((0.068 - Math.abs(h)) / 0.042, 1) * clamp((y - 0.059) / 0.025, 1);
      const tuck =
        blend * clamp(1 - (radius[top] - 0.006) / Math.max(0.001, d), 0.59);
      pos[i] -= scale * Math.sign(x) * dx * tuck;
      pos[i + 2] -= scale * dz * tuck;
    }
    syncBounds(doc.accessors[a], pos);
  }
  for (const p of legs) {
    const a = p.attributes.POSITION,
      pos = stream(model, a);
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1] / scale,
        h = y - top * ankle.step;
      if (h > 0.064) continue;
      const x = pos[i] / scale,
        dx = Math.abs(x) - ankle.x,
        dz = pos[i + 2] / scale - ankle.z;
      const d = Math.hypot(dx, dz / 1.18);
      if (d < 0.012) continue;
      const row = clamp(Math.round(y / ankle.step), top);
      let clearance = radius[row] || radius[top];
      for (let t = Math.max(10, row - 3); t <= Math.min(top, row + 3); t++)
        if (radius[t]) clearance = Math.min(clearance, radius[t]);
      // Reserve another ring at the lip for low-poly trouser hems whose
      // nearest edge can be several centimetres above the opening.
      const blend = clamp((0.039 - h) / 0.043, 1);
      const tuck = blend * clamp(1 - Math.max(0.015, clearance) / d, 1);
      pos[i] -= scale * Math.sign(x) * dx * tuck;
      pos[i + 2] -= scale * dz * tuck;
    }
    syncBounds(doc.accessors[a], pos);
  }
}

// Share a smooth adjustment across adjacent folds and UV seams, rather
// than pulling individual shirt vertices through the pleats of a skirt.
function spread(field, across, width) {
  const out = new Float32Array(field.length);
  const limit = Math.ceil(width * 2.5);
  for (let d = -limit; d <= limit; d++) {
    const weight = Math.exp(-((d / width) ** 2));
    for (let y = 0; y < rows; y++) {
      if (!across && (y + d < 0 || y + d >= rows)) continue;
      for (let x = 0; x < columns; x++) {
        const i = y * columns + x,
          j = across ? y * columns + wrap(x + d) : i + d * columns;
        out[i] = Math.max(out[i], field[j] * weight);
      }
    }
  }
  return out;
}

// When a skirt spans both thighs, bind the overlapping ends of long
// shirts to the same hip and thigh blend as the skirt. Keep trousers,
// cropped shirts and the upper torso on their authored weights.
function matchDrape(model, layers, top, bottom, scale) {
  const band = Math.round(ring(0.765)) * columns;
  const skirt =
    bottom[band] > 0.1 - centerZ &&
    bottom[band + columns / 2] > 0.09 + centerZ &&
    bottom[band + columns / 4] > 0.155 &&
    bottom[band + (3 * columns) / 4] > 0.155;
  if (!skirt) return;
  const longTop = top
    .subarray(0, Math.round(ring(0.85)) * columns)
    .some((r) => r > 0);
  const { doc } = model;
  const body = doc.nodes.find((n) => n.name === "Body");
  const names = doc.skins[body.skin].joints.map((i) => doc.nodes[i].name);
  const hips = names.indexOf("J_Bip_C_Hips"),
    left = names.indexOf("J_Bip_L_UpperLeg"),
    right = names.indexOf("J_Bip_R_UpperLeg");
  if (Math.min(hips, left, right) < 0) return;
  for (const { pos, attributes, outer } of layers) {
    if (outer && !longTop) continue;
    const joints = stream(model, attributes.JOINTS_0),
      weights = stream(model, attributes.WEIGHTS_0);
    for (let i = 0; i < pos.length / 3; i++) {
      const h = pos[3 * i + 1] / scale,
        x = pos[3 * i] / scale;
      if (h > 0.84 || h < 0.56 || Math.abs(x) > 0.3) continue;
      const j = 4 * i;
      const main = joints[j];
      if (main !== hips && main !== left && main !== right) continue;
      const amount = 0.66 * clamp((0.84 - h) / 0.17, 1),
        side = 0.5 + 0.5 * Math.tanh(x / 0.085);
      joints.set([hips, left, right, 0], j);
      weights.set([1 - amount, amount * side, amount * (1 - side), 0], j);
    }
  }
}

// A cached PNG may be used on several different meshes. Cache only their
// small depth maps and let the worker evict them with the source texture.
const profiles = new WeakMap();
function profile(model, primitive, file, map, scale) {
  let files = profiles.get(map);
  if (!files) profiles.set(map, (files = new Map()));
  if (!files.has(file)) {
    const depth = new Float32Array(columns * rows);
    project(
      depth,
      {
        pos: stream(model, primitive.attributes.POSITION),
        uv: stream(model, primitive.attributes.TEXCOORD_0),
        index: stream(model, primitive.indices),
        map,
      },
      scale,
    );
    files.set(file, depth);
  }
  return files.get(file);
}

export function fitWaist(model, maps, rig, parts, textures, body = {}) {
  coverUnderarms(model, maps, rig, coverage, body);
  const garments = parts.filter((part) => !part.belt);
  if (garments.some((p) => p.outer) && garments.some((p) => !p.outer))
    fitLayer(model, maps, rig, garments, false, textures, body);
  // A belt rides on top of the fitted shirt hem and the waistband. Measure
  // the deformed shirt again because it depends on the particular bottoms.
  if (parts.some((p) => p.belt)) fitLayer(model, maps, rig, parts, true);
}
function fitLayer(model, maps, rig, parts, beltPass, textures, body) {
  const { doc } = model,
    scale = rig === "Rimor" ? 1.17 : 1;
  const layers = [];
  const top = new Float32Array(columns * rows),
    bottom = new Float32Array(columns * rows);
  for (const partInfo of parts) {
    const { primitive, file } = partInfo;
    const outer = beltPass ? partInfo.belt : partInfo.outer;
    const { attributes, material } = primitive;
    let part;
    if (beltPass && !partInfo.belt) {
      part = new Float32Array(rows * columns);
      project(
        part,
        {
          pos: stream(model, attributes.POSITION),
          uv: stream(model, attributes.TEXCOORD_0),
          index: stream(model, primitive.indices),
          map: maps.get(material),
        },
        scale,
      );
    } else part = profile(model, primitive, file, maps.get(material), scale);
    const depth = outer ? top : bottom;
    for (let i = 0; i < part.length; i++)
      depth[i] = Math.max(depth[i], part[i]);
    layers.push({
      primitive,
      pos: stream(model, attributes.POSITION),
      attributes,
      accessor: doc.accessors[attributes.POSITION],
      outer,
    });
  }
  const trousers = !beltPass && !parts.some(({primitive}) =>
      doc.materials[primitive.material].extras?.mazatFabric?.skirt);
  if (trousers) {
    nestWaist(model, layers, scale, top, bottom, (x, y, z) => {
      const row = Math.round(ring(y));
      const col = wrap(Math.round(angle(x, z-centerZ)));
      return row * columns + col;
    }, columns, textures, body);
  }
  // Leave room for the cel outline and motion. Cap the correction so
  // outlying trim can't turn a fitted sleeve or a belt into a bulge.
  const field = new Float32Array(top.length);
  let peak = 0;
  for (let i = 0; i < field.length; i++) {
    if (!top[i] || !bottom[i]) continue;
    // Short cuts end at the high points of the waistband. Allow slightly
    // more clearance there without widening the bottom of a long shirt.
    const band = trousers ? clamp((Math.floor(i / columns) - ring(0.85)) / 10, 1) : 0;
    field[i] = clamp(
      bottom[i] + (beltPass ? 0.018 : 0.011 + band * 0.006) - top[i],
      beltPass ? 0.046 : trousers ? 0.018 + band * 0.016 : 0.085,
    );
    peak = Math.max(peak, field[i]);
  }
  // Wide shorts also fill the waist ring. They have two independently
  // skinned legs, so only rebind the hem for a confirmed skirt panel.
  if (
    !beltPass &&
    parts.some(
      ({ primitive }) =>
        doc.materials[primitive.material].extras?.mazatFabric?.skirt,
    )
  )
    matchDrape(model, layers, top, bottom, scale);
  if (peak === 0) return;
  const smooth = spread(spread(field, true, 5), false, 11);
  for (const { pos, accessor, outer } of layers) {
    // Tight trousers sit directly on the body. Shrinking the waistband for
    // a long top can push it through the skin, especially under a raised belt.
    if (!outer) continue;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i],
        z = pos[i + 2] - centerZ * scale,
        r = Math.hypot(x, z);
      const y = ring(pos[i + 1] / scale),
        a = angle(x, z);
      if (y < 0 || y >= rows - 1 || r < 0.04 * scale) continue;
      const col = Math.floor(a),
        u = a - col,
        row = Math.floor(y),
        v = y - row;
      const at = (j) =>
        smooth[j * columns + wrap(col)] * (1 - u) +
        smooth[j * columns + wrap(col + 1)] * u;
      const amount = (at(row) * (1 - v) + at(row + 1) * v) * scale;
      const factor = 1 + (amount * 1.16) / r;
      pos[i] *= factor;
      pos[i + 2] += z * (factor - 1);
    }
    syncBounds(accessor, pos);
  }
}
