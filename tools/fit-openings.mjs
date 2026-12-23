// Bake against the neutral body, before any of the live physique controls.
// Fit just the binding to the skin and leave the rest of the garment loose.
import { Triangle, Vector3 } from "three";
import { stream } from "../src/fit.js";

const ramp = (x) => Math.min(1, Math.max(0, x));
export function openingFit(model, unit) {
  const body = model.doc.meshes
    .flatMap((m) => m.primitives)
    .find((p) =>
      model.doc.materials[p.material].name.includes("_Body_00_SKIN"),
    );
  const attr = (name) => stream(model, body.attributes[name]);
  const skin = attr("POSITION"),
    bone = attr("JOINTS_0"),
    weight = attr("WEIGHTS_0");
  const indices = stream(model, body.indices),
    faces = [];
  const point = (arr, i) =>
    new Vector3().fromArray(arr, 3 * i).multiplyScalar(1 / unit);
  for (let k = 0; k < indices.length; k += 3) {
    const ids = Array.from(indices.slice(k, k + 3));
    const vertices = ids.map((i) => point(skin, i));
    if (vertices.some((p) => p.y > 1000 && Math.abs(p.x) < 332))
      faces.push({ ids, tri: new Triangle(...vertices) });
  }
  const hit = new Vector3(),
    q = new Vector3(),
    bary = new Vector3();
  return function fit(cut, [p, n, uv, j, w, tri]) {
    const sweater = cut === "Bardot",
      hood = cut === "Cutoff",
      collar = cut === "Diamond";
    const vertices = Array.from({ length: p.length / 3 }, (_, i) =>
      point(p, i),
    );
    // Pair the two sides of every seam in physical space. Cut faces may
    // share a position but have independent UVs on the collar tape.
    const key = vertices.map((v) =>
      v
        .toArray()
        .map((x) => Math.round(x * 100))
        .join(","),
    );
    const edges = new Map();
    for (let k = 0; k < tri.length; k++) {
      const a = tri[k],
        b = tri[k % 3 === 2 ? k - 2 : k + 1];
      const id = [key[a], key[b]].sort().join("/");
      if (!edges.delete(id)) edges.set(id, [a, b]);
    }
    const rim = [...new Set([...edges.values()].flat())]
      .filter((i) => {
        const v = vertices[i],
          x = Math.abs(v.x);
        if (collar) return x < 93 && v.y > 1150;
        if (sweater) return v.y > 1170 && x < 241;
        if (hood) return v.y > 1100 && x > 115 && uv[2 * i + 1] > 0.49;
        return v.y > 1090;
      })
      .map((i) => vertices[i]);
    if (!rim.length) throw Error("No opening on " + cut);
    for (const [i, v] of vertices.entries()) {
      if (v.y < 1020 || Math.abs(v.x) > 324) continue;
      if (hood && (uv[i * 2 + 1] < 0.48 || Math.abs(v.x) < 84)) continue;
      let gap = Infinity;
      for (const r of rim) gap = Math.min(gap, v.distanceToSquared(r));
      const t = ramp(
        1 - Math.sqrt(gap) / (sweater ? 88 : hood ? 54 : collar ? 63 : 68),
      );
      if (!t) continue;
      const blend = t * t * (3 - 2 * t);
      let closest,
        dist = Infinity;
      for (const face of faces) {
        face.tri.closestPointToPoint(v, q);
        const d = v.distanceToSquared(q);
        if (d < dist) {
          closest = face;
          dist = d;
          hit.copy(q);
        }
      }
      if (!closest) throw Error("No body surface for " + cut);
      const { tri: face, ids } = closest;
      face.getBarycoord(hit, bary);
      const delta = v.clone().sub(hit),
        clearance = hood ? 8 : sweater ? 5.4 : 4;
      if (collar && v.z > 0) delta.x *= ramp((Math.abs(v.x) - 11) / 27);
      if (cut === "Mesh") delta.x *= ramp((Math.abs(v.x) - 62) / 34);
      if (delta.length() > clearance) {
        const move = blend * (1 - clearance / delta.length());
        v.clone()
          .addScaledVector(delta, -move)
          .multiplyScalar(unit)
          .toArray(p, i * 3);
      }
      // Follow the same blended bones as the body at the opening. Using
      // sleeve weights on this edge pulls it away as the arm rotates.
      const weights = new Map();
      function add(id, value) {
        if (value > 0) weights.set(id, (weights.get(id) || 0) + value);
      }
      for (let k = 0; k < 4; k++) add(j[4 * i + k], (1 - blend) * w[4 * i + k]);
      for (const [s, index] of ids.entries())
        for (let k = 4 * index; k < 4 * index + 4; k++)
          add(bone[k], weight[k] * bary.getComponent(s) * blend);
      const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = top.reduce((sum, x) => sum + x[1], 0);
      for (let k = 0; k < 4; k++) {
        j[4 * i + k] = top[k]?.[0] ?? 0;
        w[4 * i + k] = (top[k]?.[1] ?? 0) / total;
      }
    }
  };
}
