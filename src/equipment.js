// Shared bind-space measurements for the armband mesh and its sleeve fit (mm).
export function bandProfile(male) {
  return male
    ? { pivot: 293, radius: 60, height: 1217, depth: -18 }
    : { pivot: 258, radius: 51, height: 1226, depth: -20 };
}

// Cinch loose sleeves under the band, preserving the opposite sleeve and torso.
export function cinchSleeve(source, unit) {
  const { pivot, radius, height, depth } = bandProfile(unit > 1);
  const scale = 0.001 * unit;
  const out = source.slice();
  for (let i = 0; i < out.length; i += 3) {
    const t = source[i] / scale - pivot;
    const y = source[i + 1] / scale - height;
    const z = source[i + 2] / scale - depth;
    const r = Math.hypot(y, z);
    if (Math.abs(t) >= 86 || r > 126) continue;
    const u = Math.min(1, (86 - Math.abs(t)) / 40);
    const lift = Math.max(0, r - radius + 5 + t * 0.055);
    const pull = (u * u * (3 - 2 * u) * lift) / Math.max(1, r);
    out[i + 1] -= y * pull * scale;
    out[i + 2] -= z * pull * scale;
  }
  return out;
}

// Bring the chain over the top edge of the plate and keep the pendants
// together above the magazine pouches.
export function overPlate(source, unit) {
  const scale = 0.001 * unit;
  const out = source.slice();
  for (let i = 0; i < out.length; i += 3) {
    const y = source[i + 1] / scale;
    const u = Math.max(0, Math.min(1, (1260 - y) / 108));
    out[i + 1] += 30 * scale * u;
    out[i + 2] += (unit > 1 ? 23 : 17) * scale * u;
  }
  return out;
}
