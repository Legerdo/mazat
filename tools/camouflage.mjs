const smooth = (x) => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;

// Rotated, warped fields produce horizontal organic islands with fine torn
// edges. Keep the fields independent between pieces and between ink colors.
export function noiseTable(seed) {
  const table = Float32Array.from({ length: 65536 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  });
  return (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    const a = smooth(x - i),
      b = smooth(y - j);
    const k = (i + 293 * j) & 65535;
    return mix(
      mix(table[k], table[(k + 1) & 65535], a),
      mix(table[(k + 293) & 65535], table[(k + 294) & 65535], a),
      b,
    );
  };
}

export function camouflage(top) {
  const noise = noiseTable(top ? 294 : 152);
  return (x, y) => {
    if (top) {
      // Sleeve UV length runs across the page.
      if (y < 210) [x, y] = [y, x];
      x *= 1.5;
      y *= 1.48;
    }
    const u = x + 17 * noise(x / 32, y / 25) + 3 * noise(y / 6, x / 12);
    const v = y + 8 * noise(y / 19, x / 30) + 2 * noise(x / 7, y / 5);
    const rag = noise(u / 6, v / 4) * 0.17 + noise(x / 2.2, y / 1.5) * 0.11;
    const olive = noise(u / 66, v / 33) + noise(v / 16, u / 25) * 0.54 + rag;
    const brown =
      noise(v / 26, u / 46 + 43) + noise(u / 17, v / 10) * 0.55 - rag;
    const spots = noise(u / 14, v / 6) + noise(y / 3.4, x / 7) * 0.43 + rag;
    // Return a dye channel and its brightness multiplier.
    if (spots > 0.96) return [1, 1.25];
    if (spots < -0.97) return [3, 0.61];
    if (brown > 0.5 || (brown > 0.24 && olive < -0.31))
      return [3, brown > 0.78 ? 0.81 : 1.14];
    if (olive > 0.023) return [2, olive > 0.49 ? 0.85 : 1.13];
    return [1, olive < -0.53 ? 1.06 : 0.91];
  };
}
