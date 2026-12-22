import { printFile, prints } from "./patterns.js";
import { decode, encode, convertIndexedToRgb } from "fast-png";
function pixels(bytes) {
  const image = decode(bytes);
  const data = image.palette ? convertIndexedToRgb(image) : image.data;
  const channels = data.length / (image.width * image.height);
  if (image.depth !== 8 || channels < 3)
    throw Error("Choose an RGB or RGBA PNG for recoloring.");
  return { ...image, channels, data };
}

const rgb = (hex) => hex.match(/\w\w/g).map((v) => parseInt(v, 16));

// The editor worker reuses source bytes between edits. Keep only the
// latest print per source so a face or pose edit can reuse this bake.
const printed = new WeakMap();

// Expand only the selected print. Baking the result into the regular
// fabric image keeps VRM, low-poly builds and custom region dyes in sync.
export async function printedFabric(png, row, pattern, load) {
  const file = printFile(row.id, pattern);
  const previous = printed.get(png);
  if (previous?.file === file) return previous;
  const { data, width, height, channels } = pixels(png);
  const ink = decode(await load(file));
  const mask = decode(await load("pieces/" + row.zone.file));
  for (const image of [ink, mask]) {
    if (
      image.width !== width ||
      image.height !== height ||
      image.channels !== 1
    )
      throw Error("Print layout mismatch for " + row.id);
  }
  const colors = prints[pattern].slice(1);
  const palette = colors.map(rgb);
  const base = row.dyes.map((d) => Math.max(...rgb(d.color)));
  for (let i = 0; i < ink.data.length; i++) {
    const j = i * channels;
    if (channels === 4 && !data[j + 3]) continue;
    const code = ink.data[i];
    const region = code ? code & 3 : mask.data[i];
    if (!region) continue;
    // Flat details keep their original dye assignment and shading.
    const shade = code
      ? (code >> 2) / 40
      : Math.max(data[j], data[j + 1], data[j + 2]) / base[region - 1];
    mask.data[i] = region;
    for (let k = 0; k < 3; k++)
      data[j + k] = Math.min(255, Math.round(palette[region - 1][k] * shade));
  }
  const result = {
    file,
    png: encode({ width, height, channels, data }, { zlib: { level: 1 } }),
    mask,
    dyes: row.dyes.map((d, i) => ({ ...d, color: colors[i] })),
  };
  printed.set(png, result);
  return result;
}

// Region PNGs contain 1-based IDs. Keep the garment silhouette and the
// original cel shading when recoloring a panel or laying a print inside it.
export async function dyeRegions(
  png,
  row,
  p,
  load,
  fromBase64,
  unpainted = png,
  printed,
) {
  const prefix = row.zone.key + ".";
  const changes = (printed?.dyes ?? row.dyes)
    .filter((d) => d.key.startsWith(prefix))
    .map(({ key, color }) => {
      const tint = p.tints[key],
        texture = p.textures[key];
      if (!tint && !texture) return null;
      return {
        print: texture ? pixels(fromBase64(texture)) : null,
        dye: tint?.match(/\w\w/g).map((c) => parseInt(c, 16)),
        mid: Math.max(...color.match(/\w\w/g).map((c) => parseInt(c, 16))),
      };
    });
  // All can tint the three fabrics together. Keep the patch and medical
  // insignia in their original colors even after that whole-material pass.
  const fixedPrint = row.slot === "AccessoryBack" && unpainted !== png;
  if (!fixedPrint && !changes.some(Boolean)) return png;
  const mask = printed?.mask ?? decode(await load("pieces/" + row.zone.file));
  const { data, width, height, channels } = pixels(png);
  // A dark whole-fabric tint must not dim a light accent added on top.
  const source = unpainted === png ? data : pixels(unpainted).data;
  for (let y = 0; y < height; y++) {
    const line = Math.floor(((y + 0.5) * mask.height) / height) * mask.width;
    for (let x = 0; x < width; x++) {
      const region =
        mask.data[line + Math.floor(((x + 0.5) * mask.width) / width)];
      const edit = changes[region - 1];
      const i = (y * width + x) * channels;
      if (fixedPrint && !region) {
        for (let k = 0; k < 3; k++) data[i + k] = source[i + k];
      }
      if (!edit) continue;
      if (channels === 4 && !data[i + 3]) continue;
      const { dye, print, mid } = edit;
      const value = Math.max(source[i], source[i + 1], source[i + 2]);
      const shade = Math.min(1, (value + 8) / (mid + 8));
      const shine = Math.max(0, (value - mid) / Math.max(64, 255 - mid)) * 0.6;
      const j = print
        ? (Math.floor(((y + 0.5) * print.height) / height) * print.width +
            Math.floor(((x + 0.5) * print.width) / width)) *
          print.channels
        : 0;
      const opacity = print?.channels === 4 ? print.data[j + 3] / 255 : 1;
      for (let k = 0; k < 3; k++) {
        let color = dye?.[k] ?? 255;
        if (print) color = (color * print.data[j + k]) / 255;
        const painted = color * shade + (255 - color) * shine;
        data[i + k] = Math.round(
          data[i + k] * (1 - opacity) + painted * opacity,
        );
      }
    }
  }
  return encode({ width, height, channels, data }, { zlib: { level: 1 } });
}
