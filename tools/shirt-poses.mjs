import {
  Matrix4,
  Quaternion,
  Vector3,
  Ray,
  Triangle,
  Vector2,
  Box3,
} from "three";
import { convertIndexedToRgb, decode } from "fast-png";
import { load } from "./shirt-model.mjs";

// Use production motion samples, including both legs leading, plus held poses.
const motions = [
  ["kawaii-idle-01", "Crossed idle", 4],
  ["studio-243", "Standing", 2],
  ["studio-215", "Walk", 6],
  ["studio-208", "Run", 8],
  ["studio-8456", "Strafe", 4],
  ["studio-211", "Jump", 5],
  ["studio-184", "Sit", 1],
  ["studio-251", "Crouch", 1],
  ["studio-203", "Kick", 6],
];

const armMotions = [
  ["kawaii-idle-01", "Breathing", 3],
  ["studio-243", "Standing", 2],
  ["studio-229", "Punch", 3],
  ["studio-256", "Stretch", 4],
  ["rpg-unarmed", "Guard", 2],
  ["studio-208", "Run", 3],
];

export async function poses(arms = false) {
  const clips = JSON.parse(
    new TextDecoder().decode(await load("motion/index.json")),
  );
  const result = [{ label: "Bind", rotations: {} }];
  for (const [id, label, count] of arms ? armMotions : motions) {
    const clip = clips.find((c) => c.id === id);
    const data = new Float32Array((await load("motion/" + id + ".bin")).buffer);
    const stride = (clip.bones.length + Number(clip.offset)) * 4;
    for (let i = 0; i < count; i++) {
      const frame = Math.round((i * (clip.frames - 1)) / count);
      const rotations = {};
      for (const [k, name] of clip.bones.entries())
        rotations[name] = new Quaternion().fromArray(
          data,
          frame * stride + k * 4,
        );
      result.push({ label, id, frame, rotations });
    }
  }
  return result;
}

// Normalized humanoid rotations applied about the exported joint centres.
// Root motion cancels out in a view fixed to the pelvis.
function matrices({ joints, binds, rolls = [], arms, ancestors }, rotations) {
  const result = [];
  const identity = new Matrix4();
  const chains = [
    ["spine", "chest", "upperChest"],
    ["leftUpperLeg", "leftLowerLeg"],
    ["rightUpperLeg", "rightLowerLeg"],
  ];
  if (arms) {
    chains.push([...chains[0], "neck", "head"]);
    for (const side of ["left", "right"])
      chains.push([
        ...chains[0],
        side + "Shoulder",
        side + "UpperArm",
        side + "LowerArm",
        side + "Hand",
      ]);
  }
  for (const chain of chains) {
    let parent = identity;
    for (const name of chain) {
      const k = joints[name];
      if (!(k >= 0)) continue;
      const pivot = new Vector3().setFromMatrixPosition(
        new Matrix4().fromArray(binds, 16 * k).invert(),
      );
      parent = parent
        .clone()
        .multiply(new Matrix4().makeTranslation(pivot))
        .multiply(
          new Matrix4().makeRotationFromQuaternion(
            rotations[name] ?? new Quaternion(),
          ),
        )
        .multiply(new Matrix4().makeTranslation(pivot.negate()));
      result[k] = parent.elements;
    }
  }
  for (const { k, name, weight } of rolls) {
    const q = rotations[name];
    if (!q) continue;
    const pivot = new Vector3().setFromMatrixPosition(
      new Matrix4().fromArray(binds, 16 * k).invert(),
    );
    const twist = new Quaternion(q.x, 0, 0, q.w).normalize();
    result[k] = new Matrix4()
      .makeTranslation(pivot)
      .multiply(
        new Matrix4().makeRotationFromQuaternion(
          new Quaternion().slerp(twist, weight),
        ),
      )
      .multiply(new Matrix4().makeTranslation(pivot.negate())).elements;
  }
  // Joint weights can refer to helpers with no animation track, especially
  // on the chest. They inherit the parent transform in a real glTF player.
  if (arms) ancestors.forEach((path, k) => {
    if (result[k]) return;
    const parent = path.find((index) => result[index]);
    if (parent !== undefined) result[k] = result[parent];
  });
  return result;
}

function opacity(part) {
  if (!part.png) return () => true;
  const image = decode(part.png);
  const { width, height } = image;
  const data = image.palette ? convertIndexedToRgb(image) : image.data;
  const stride = data.length / (width * height);
  if (stride !== 2 && stride !== 4) return () => true;
  return (u, v) => {
    const x = Math.min(width - 1, Math.max(0, Math.floor(u * width)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(v * height)));
    return data[(y * width + x + 1) * stride - 1] >= 255 * part.cutoff;
  };
}

// Intersect the two skinned triangle surfaces in 3D. A knee in front of
// a shirt can be simple occlusion, so a depth comparison alone is misleading.
function surface(part, hip, shoulder, torso) {
  const { pos, tri, uv, indices, weights } = part;
  const visible = opacity(part);
  const vertices = new Map();
  const faces = [];
  function vertex(i) {
    if (!vertices.has(i))
      vertices.set(i, {
        rest: new Vector3().fromArray(pos, 3 * i),
        point: new Vector3(),
        tex: new Vector2().fromArray(uv, 2 * i),
      });
    return vertices.get(i);
  }
  for (let i = 0; i < tri.length; i += 3) {
    const ids = [tri[i], tri[i + 1], tri[i + 2]];
    if (torso) {
      if (!ids.some(k =>
        Math.abs(pos[3*k]) < 0.22 * hip &&
        pos[3*k+1] > hip * 0.94 && pos[3*k+1] < shoulder[13] + 0.03 * hip
      )) continue;
    } else if (shoulder) {
      const x = shoulder[12],
        y = shoulder[13];
      if (
        !ids.some(
          (k) =>
            Math.abs(pos[k * 3]) > x * 0.62 &&
            Math.abs(pos[k * 3]) < x * 2.05 &&
            pos[k * 3 + 1] > y - x * 1.25 &&
            pos[k * 3 + 1] < y + x * 0.22,
        )
      )
        continue;
    } else if (
      // Ignore the hidden caps closing a shirt. Keep trouser triangles
      // reaching from the inseam to the outer panel as a thigh rises.
      (part.slot === "Tops" && ids.some(
        (k) =>
          Math.hypot(pos[k * 3], pos[k * 3 + 2] - 0.03 * hip) < 0.043 * hip,
      )) ||
      ids.every((k) => pos[3 * k + 1] < 0.53 * hip) ||
      ids.every((k) => pos[3 * k + 1] > 1.29 * hip) ||
      ids.every((k) => Math.abs(pos[3 * k]) > 0.34 * hip)
    )
      continue;
    const corners = ids.map(vertex);
    faces.push({
      slot: part.slot,
      rest: corners.map((c) => c.rest),
      points: corners.map((c) => c.point),
      tex: corners.map((c) => c.tex),
      visible,
      box: new Box3(),
    });
  }
  const temp = new Vector3(),
    m = new Matrix4();
  return (bones) => {
    for (const [i, { rest, point }] of vertices) {
      point.copy(rest);
      for (let k = i * 4; k < i * 4 + 4; k++) {
        const matrix = bones[indices[k]];
        if (!matrix || !weights[k]) continue;
        temp.copy(rest).applyMatrix4(m.fromArray(matrix)).sub(rest);
        point.addScaledVector(temp, weights[k]);
      }
    }
    for (const face of faces) face.box.setFromPoints(face.points);
    return faces;
  };
}

const ray = new Ray(),
  first = new Vector3(),
  hit = new Vector3();
const sample = new Vector3(),
  uv = new Vector2();
function opaque(face) {
  Triangle.getInterpolation(sample, ...face.points, ...face.tex, uv);
  return face.visible(uv.x, uv.y);
}

function intersection(a, b, record) {
  let found = false;
  for (const face of [a, b]) {
    const p = face.points;
    const q = face === a ? b.points : a.points;
    for (let i = 0; i < 3; i++) {
      ray.origin.copy(p[i]);
      ray.direction.subVectors(p[(i + 1) % 3], p[i]);
      if (
        !ray.intersectTriangle(...q, false, hit) ||
        hit.distanceToSquared(ray.origin) > ray.direction.lengthSq()
      )
        continue;
      if (!found) {
        first.copy(hit);
        found = true;
        continue;
      }
      const length = hit.distanceTo(first);
      if (length < 1e-6) continue;
      // Clip the segment against both alpha masks, including open shirts.
      const n = Math.ceil(length / 0.003);
      let count = 0;
      for (let k = 0; k < n; k++) {
        sample.lerpVectors(first, hit, (k + 0.5) / n);
        if (opaque(a) && opaque(b)) {
          count++;
          if (record && b.slot === "Skin") {
            // A sleeve crossing the opposite side of the chest isn't
            // local shirt clearance. Compare the two points at rest.
            const pa = Triangle.getInterpolation(sample, ...a.points, ...a.rest, new Vector3());
            const pb = Triangle.getInterpolation(sample, ...b.points, ...b.rest, new Vector3());
            if (pa && pb) record(uv.x, uv.y, pa.distanceTo(pb));
          }
        }
      }
      return (length * count) / n;
    }
  }
  return 0;
}

export function sweep(model, frames, record) {
  const { parts, joints, binds } = model;
  const hip = new Matrix4().fromArray(binds, 16 * joints.leftUpperLeg).invert()
    .elements[13];
  const shoulder =
    model.arms &&
    new Matrix4().fromArray(binds, 16 * joints.leftUpperArm).invert().elements;
  const layer = (slot) =>
    parts.filter((p) => p.slot === slot).map((p) => surface(p, hip, shoulder, model.torso));
  const tops = layer("Tops"),
    bottoms = model.arms
      ? [...layer("Skin"), ...layer("InnerTop")]
      : layer("Bottoms");
  if (!tops.length || !bottoms.length)
    throw Error("Missing top or underlying mesh");
  return frames.map(({ rotations }) => {
    const bones = matrices(model, rotations);
    const lower = bottoms.flatMap((pose) => pose(bones));
    const bins = new Map();
    const band = (x) => Math.floor(x * 35);
    for (const b of lower)
      for (let i = band(b.box.min.x); i <= band(b.box.max.x); i++) {
        if (!bins.has(i)) bins.set(i, []);
        bins.get(i).push(b);
      }
    let length = 0;
    for (const pose of tops) {
      for (const a of pose(bones)) {
        const start = band(a.box.min.x);
        for (let i = start; i <= band(a.box.max.x); i++) {
          for (const b of bins.get(i) ?? [])
            if (
              (i === start || i === band(b.box.min.x)) &&
              a.box.intersectsBox(b.box)
            )
              length += intersection(a, b, record);
        }
      }
    }
    return Math.round(length * 1000);
  });
}
