export const types = [
  Float32Array,
  Float32Array,
  Float32Array,
  Uint16Array,
  Float32Array,
  Uint16Array,
];
const strides = [3, 3, 2, 4, 4];
export function readBlock(rows, load, id, rig) {
  const { file, n, count } = rows.find((r) => r.id === id).parts[0][rig],
    b = load("pieces/" + file);
  let offset = b.byteOffset;
  return types.map((T, i) => {
    let arr = new T(b.buffer, offset, strides[i] * n || count);
    offset += arr.byteLength;
    return Array.from(arr);
  });
}
export function trim(a, remove) {
  const tri = a[5],
    map = new Map(),
    b = a.map(() => []);
  for (let k = 0; k < tri.length; k += 3) {
    const ids = tri.slice(k, k + 3);
    if (ids.every(remove)) continue;
    for (const i of ids) {
      if (!map.has(i)) {
        map.set(i, map.size);
        strides.forEach((s, j) => b[j].push(...a[j].slice(i * s, i * s + s)));
      }
      b[5].push(map.get(i));
    }
  }
  return b;
}
