import { camouflage } from "./camouflage.mjs";
export const packShell = [8, 52, 464, 502];

// Letter outlines for the scroll keep the bake independent of system fonts.
const letters = {
  E: "M5 0H0V8H5 M0 4H4",
  X: "M0 0L5 8M0 8L5 0",
  P: "M0 8V0H4L5 1V3L4 4H0",
  R: "M0 8V0H4L5 1V3L4 4H0M2 4L5 8",
  I: "M1 0H4M2.5 0V8M1 8H4",
  N: "M0 8V0L5 8V0",
  T: "M0 0H5M2.5 0V8",
  A: "M0 8L2.5 0L5 8M1 5H4",
  O: "M1 0H4L5 1V7L4 8H1L0 7V1Z",
  G: "M5 1L4 0H1L0 1V7L1 8H5V4H3",
  S: "M5 0H1L0 1V3L1 4H4L5 5V7L4 8H0",
  U: "M0 0V7L1 8H4L5 7V0",
};
function motto(word, x, y, angle) {
  return (
    '<g transform="translate(' +
    x +
    " " +
    y +
    ") rotate(" +
    angle +
    ')" stroke="#242338" stroke-width="1.45" fill="none">' +
    [...word]
      .map(
        (ch, i) =>
          '<path transform="translate(' +
          i * 7.8 +
          ' 0)" d="' +
          letters[ch] +
          '"/>',
      )
      .join("") +
    "</g>"
  );
}

// Embroidered interpretation of the Army Medical Department regimental crest.
function crest() {
  let stars = "";
  for (let i = 0; i < 20; i++)
    stars +=
      '<path transform="translate(' +
      (56 + (i % 5) * 14) +
      " " +
      (94 + Math.floor(i / 5) * 12) +
      ')" d="M0 -5L1.6 -1.6L5 -1.5L2.5 1L3 4L0 2.5L-3 4L-2.5 1L-5 -1.5L-1.6 -1.6Z" fill="#fff3d4" stroke="none"/>';
  return `<rect width="240" height="240" rx="20" fill="#483928"/>
 <rect x="4" y="4" width="232" height="232" rx="18" stroke="#d4b987" stroke-width="3" stroke-dasharray="5 2" fill="none"/>
 <g stroke="#201d2a" stroke-width="3" stroke-linejoin="round">
 <path d="M99 77L103 61Q73 40 99 20Q101 5 117 21L110 30Q112 43 123 46Q130 16 151 25Q160 26 175 46L164 44L166 51L153 46L157 56L143 51Q147 65 125 65L123 76H116L117 63H109L106 76Z" fill="#713d2d" stroke="#e4c88b"/>
 <path d="M86 30L100 25L99 33ZM93 45Q106 53 129 50Q105 67 93 45" fill="#f0bc62" stroke="none"/>
 <path d="M133 41Q146 19 161 42M132 47Q146 32 154 48M104 26L106 25" stroke="#e6b777" stroke-width="2" fill="none"/>
 <rect x="40" y="70" width="160" height="13" rx="6" fill="#fff4d7"/>
 <path d="M52 70H73L84 83H63ZM94 70H115L126 83H105ZM136 70H157L168 83H147Z" fill="#2c396b" stroke="none"/>
 <path d="M35 83H205L196 100V158Q193 181 120 211Q47 181 44 158V100Z" fill="#fff6df" stroke="#e0bb80" stroke-width="5"/>
 <path d="M39 85H120V139H46V99Z" stroke="none" fill="#263b7d"/>${stars}
 <path d="M46 139H55V174L46 159ZM59 139H68V183L59 176ZM72 139H81V190L72 185ZM85 139H94V197L85 192ZM98 139H107V203L98 198ZM111 139H120V208L111 204Z" stroke="none" fill="#b82835"/>
 <path d="M155 109V180M135 123Q171 99 173 120C177 139 135 131 139 151S174 161 163 179M154 105Q140 128 162 136C184 144 167 162 152 156Q134 148 154 139" fill="none" stroke="#17613e" stroke-width="8" stroke-linecap="round"/>
 <circle cx="155" cy="101" r="9" fill="#206546" stroke="none"/>
 <path d="M14 166L25 153L104 201L107 197H135L136 201L215 153L226 166L218 182L206 181L141 219L133 216L132 228H108L105 216L98 219L33 181L20 183Z" fill="#f2e9d3" stroke="#b69c70"/>
 </g>${motto("EXPERIENTIA", 27, 161, 31)}${motto("ET", 114, 214, 0)}${motto("PROGRESSUS", 146, 201, -31)}`;
}

// The trauma pocket projects onto the unused strip above the main shell.
export const medicPrint = { offset: 52, scale: 0.84, width: 78 };
export const packPrints = new Set(["multicam", "canvas", "rescue"]);

// Short broken yarns with uneven thickness. Two crossing layers give a
// dry cotton grain without the regularly spaced ribs of ripstop.
function canvasGrain() {
  let seed = 1904;
  const cells = Float32Array.from({ length: 65536 }, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  });
  const field = (x, y) => {
    const a = Math.floor(x),
      b = Math.floor(y),
      u = x - a,
      v = y - b;
    const k = a + b * 331;
    return (
      (1 - v) * ((1 - u) * cells[k & 65535] + u * cells[(k + 1) & 65535]) +
      v * ((1 - u) * cells[(k + 331) & 65535] + u * cells[(k + 332) & 65535])
    );
  };
  return (x, y) => {
    const u = x + 1.8 * field(x / 63, y / 31),
      v = y + 1.7 * field(x / 40, y / 55);
    const warp = field(u / 1.6, v / 8),
      weft = field(u / 13, v / 1.4);
    return (
      1 +
      0.042 * warp +
      0.047 * weft +
      0.035 * field(x, y) +
      0.023 * field(x / 19, y / 12) +
      0.032 * field(x / 74, y / 57)
    );
  };
}

// Pack shells use a dedicated portion of their atlas. The same UV region
// on other gear contains plate webbing, so never overwrite the shared mask.
export function printPack(name, rgb, mask, islands, size, dyes, Resvg) {
  const [left, top, width, height] = islands.shell.map((n) => n * 2);
  const camo = name === "multicam" ? camouflage(false) : null;
  const grain = canvasGrain();
  for (let y = -6; y < height + 6; y++)
    for (let x = -6; x < width + 6; x++) {
      const i = (top + y) * size + left + x;
      const [channel, value] = camo ? camo(x * 0.59, y * 0.59) : [1, 1];
      // A fine twill with a heavier reinforcing thread every few rows.
      const thread =
        ((x + y * 2 + 24) % 7 < 2 ? -0.037 : 0.012) +
        ((x + 30) % 27 < 2 || (y + 30) % 27 < 2 ? -0.049 : 0);
      const tone = camo
        ? value *
          (1 +
            thread +
            0.018 * Math.sin(x * 0.038 + Math.cos(y * 0.02)) +
            0.024 * Math.cos(y * 0.021))
        : grain(x, y) *
          (name === "canvas"
            ? y < height / 3
              ? 0.79
              : y < (2 * height) / 3
                ? 1
                : 1.105
            : 1);
      mask[i] = channel;
      for (let d = 0; d < 3; d++)
        rgb[i * 3 + d] = Math.min(255, Math.round(dyes[channel - 1][d] * tone));
    }
  if (name === "rescue") {
    // Print straight on the canvas. Keep its grain through the ink and
    // exclude the printed pixels from both whole-bag and regional dyes.
    const side = 2 * Math.round(medicPrint.scale * medicPrint.width);
    const cross = new Resvg(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        side +
        '" height="' +
        side +
        '" viewBox="0 0 78 78">' +
        '<rect x="1" y="1" width="76" height="76" rx="7" fill="#c33c2b" stroke="#4c2f21" stroke-width="2"/>' +
        '<path fill="#fceabf" d="M30 12h18v18h18v18H48v18H30V48H12V30h18Z"/></svg>',
    ).render().pixels;
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const u = width / 2 + x - side / 2,
          v = 2 * medicPrint.offset + y - side / 2;
        const i = (top + v) * size + left + u,
          src = (y * side + x) * 4;
        const a = cross[src + 3] / 255;
        if (!a) continue;
        mask[i] = 0;
        const yarn = 1 + 0.55 * (grain(u, v) - 1);
        for (let d = 0; d < 3; d++)
          rgb[i * 3 + d] = Math.min(
            255,
            Math.round((1 - a) * rgb[i * 3 + d] + cross[src + d] * yarn),
          );
      }
    const [x0, y0, w, h] = islands.logo.map((n) => n * 2);
    const pixels = new Resvg(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        w +
        '" height="' +
        h +
        '" viewBox="0 0 240 240">' +
        crest() +
        "</svg>",
    ).render().pixels;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y0 + y) * size + x0 + x,
          src = (y * w + x) * 4;
        if (!pixels[src + 3]) continue;
        for (let d = 0; d < 3; d++)
          rgb[3 * i + d] = Math.round(
            pixels[src + d] * ((x + y) % 5 === 0 ? 0.92 : 1),
          );
      }
  }
}
