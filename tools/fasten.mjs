import { Vector3, Triangle } from "three";

// Project each button fastening through the front placket UVs. The disk has
// a physical radius and a shared skin binding, independent of atlas stretch.
export function fasten(key, scale, data, index, custom) {
  const [position, normal, uv, joints, weights] = data;
  const size = index.length;
  const read = (i) => new Vector3().fromArray(position, 3 * i);
  const polo = key === "Polo";
  const rows = polo
    ? [295, 327, 355]
    : [295, 347, 381, 432, 473, 512, 552, 591];
  const placements = custom ?? rows.map((y) => [512, y]);
  if (!custom && !polo) placements.push([63, 143], [961, 143]);
  for (const [x, y] of placements) {
    let found = false;
    for (let f = 0; f < size; f += 3) {
      const ids = index.slice(f, f + 3);
      const pts = ids.map(
        (i) => new Vector3(1024 * uv[2 * i], 1024 * uv[2 * i + 1], 0),
      );
      const b = Triangle.getBarycoord(
        new Vector3(x, y, 0),
        ...pts,
        new Vector3(),
      );
      if (!b || Math.min(...b.toArray()) < -1e-5) continue;
      const center = new Vector3(),
        axis = new Vector3(),
        influence = new Map();
      for (const [k, i] of ids.entries()) {
        const weight = b.getComponent(k);
        center.addScaledVector(read(i), weight);
        axis.addScaledVector(new Vector3().fromArray(normal, i * 3), weight);
        for (let c = 4 * i; c < 4 * i + 4; c++)
          influence.set(
            joints[c],
            (influence.get(joints[c]) || 0) + weight * weights[c],
          );
      }
      axis.normalize();
      if (axis.z < 0) axis.negate();
      const bones = [...influence].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = bones.reduce((s, [, w]) => s + Math.max(0, w), 0);
      while (bones.length < 4) bones.push([0, 0]);
      const right = new Vector3(0, 1, 0).cross(axis).normalize(),
        up = axis.clone().cross(right);
      const n = 16,
        radius = scale * (polo ? 0.0064 : 0.0058);
      function vertex(x, y, h, edge) {
        const point = center
          .clone()
          .addScaledVector(right, radius * x)
          .addScaledVector(up, radius * y)
          .addScaledVector(axis, scale * h);
        const norm = axis
          .clone()
          .addScaledVector(right, edge * x)
          .addScaledVector(up, edge * y)
          .normalize();
        position.push(...point.toArray());
        normal.push(...norm.toArray());
        uv.push((512 + 52 * x) / 1024, (768 - 52 * y) / 1024);
        for (const [j, w] of bones) {
          joints.push(j);
          weights.push(Math.max(0, w) / total);
        }
      }
      const start = position.length / 3;
      vertex(0, 0, 0.0032, 0);
      for (const [r, h, edge] of [
        [0.87, 0.003, 0.12],
        [1, 0.002, 1.25],
        [1, -0.0015, 3],
      ]) {
        for (let k = 0; k < n; k++) {
          const a = (2 * Math.PI * k) / n;
          vertex(r * Math.cos(a), r * Math.sin(a), h, edge);
        }
      }
      for (let k = 0; k < n; k++) {
        const i = start + 1 + k,
          j = start + 1 + ((k + 1) % n);
        index.push(start, i, j);
        for (const d of [0, n])
          index.push(i + d, i + d + n, j + d, j + d, i + d + n, j + d + n);
      }
      found = true;
      break;
    }
    if (!found) throw new Error(key + " missing fastening at " + x + ", " + y);
  }
}
