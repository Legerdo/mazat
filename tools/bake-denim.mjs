// node tools/bake-denim.mjs [--write]   (same resvg install as bake-ocp)
import fs from "node:fs";
import { createRequire } from "node:module";
import { decode, encode } from "fast-png";
import { clothArt } from "./cloth-art.mjs";

const { Resvg } = createRequire(
  new URL("../exports/shirt-tools/bake.cjs", import.meta.url),
)("@resvg/resvg-js");
const root = "public/library/";
const read = path => fs.readFileSync(root + path);
const lib = JSON.parse(read("index.json"));
const catalog = JSON.parse(read("pieces/index.json"));
const size = 2048;
const write = process.argv.includes("--write");
const cuts = {
  "001": ["#af966b", "#927a55", "#705738"],
  "002": ["#555a43", "#454936", "#353226"],
  "003": ["#37363c", "#2b2a31", "#63606a"],
  "153": ["#6e717d", "#505461", "#bcb8ab"],
  "004": ["#233149", "#30282a", "#ac8b59"],
  Initial_010: ["#476792", "#593934", "#c5bfae"],
};

function tailor(cut) {
  const denim = cut === "Initial_010" || cut === "004";
  const cropped = cut === "153";
  const art = clothArt();
  const { panel, seam, bar, both } = art;
  // Red records value. Green encodes fabric / trim / hardware.
  const line = (path, width = 1.8, slot = 0) => seam(path, width, 0.49, slot);
  const thread = (path, slot = 0) =>
    seam(path, 1.22, denim ? 1.56 : 1.28, slot, 3.3);
  both((mirror) => {
    // Outseam, turnback and inseam. No folds baked into the knee.
    panel("M262 93H270V1012H262Z", 0.84);
    line("M262 93V1020", 2.1);
    thread("M269 100V1000");
    if (denim) thread("M256 165V1000");
    seam("M491 334V1012", 3, 0.76, 0);
    seam("M485 350V1012", 1.3, 1.25, 0, 3.3);
    if (denim) {
      // Quarter pocket, coin pocket, double needle yoke and rear pocket.
      panel("M265 90H366Q366 150 265 155Z", 0.82);
      if (!mirror) {
        panel("M278 112L329 106V144L278 151Z", 1.04);
        line("M278 112L329 106V144");
        thread("M280 117L325 112V142");
      }
      line("M263 155Q366 152 366 90", 3);
      thread("M269 160Q370 153 371 100M269 165Q373 161 376 101");
      line("M70 148L263 111");
      thread("M70 141L261 105M71 153L262 116");
      const patch = "M107 164L226 144L222 243L175 271L116 252Z";
      panel(patch, 0.93);
      line(patch, 2.4);
      thread("M112 169L221 151L217 239L175 265L121 248ZM113 176L222 157");
      seam("M114 197Q166 187 174 207Q186 181 222 179", 2, 1.36, 0);
      seam("M116 202Q166 192 174 213Q187 185 222 184", 1.15, 1.34, 0);
      for (const [x,y] of [[272,153],[365,103],[115,169],[219,152]]) {
        bar(x-3,y-3,6,6,0.42,0,3);
        bar(x-2,y-2,4,4,1.55,0,2);
      }
    } else {
      panel("M264 91H342L264 213Z", 0.85);
      line("M343 93L264 213", 3);
      thread("M349 99L269 216");
      line("M111 146L222 138", 10, 1);
      seam("M111 149L222 141", 5, 1.16, 1);
      thread("M111 155L222 147");
      line("M167 97L170 136", 1.2);
    }
    line("M458 94V220L462 250M71 93V220");
    thread("M77 100V233");
  });
  line("M589 92V192Q589 219 564 221");
  thread("M583 98V194Q583 214 565 215");
  if (denim) thread("M595 100V195Q595 224 565 227");

  // Cuffs are cut at different heights on this shared trouser block.
  const hem = cropped ? 801 : denim ? 1005 : 963;
  const turn = cropped ? 40 : 17;
  const edge = hem - turn;
  bar(0,edge,1024,turn+12,0.96,cropped ? 1 : 0);
  line("M0 " + edge + "H1024", 2.6);
  thread("M0 " + (edge+5) + "H1024M0 " + (hem-6) + "H1024", cropped ? 1 : 0);
  bar(0,hem-3,1024,5,0.36,cropped ? 1 : 0);
  if (cropped) both(() => {
    bar(241,731,27,50,0.51,1,5);
    bar(243,733,23,47,1,1,4);
    thread("M247 772V739H262V772",1);
    bar(249,743,11,11,0.6,2,6);
    bar(251,744,7,7,1.12,2,4);
  });

  // U=473..551 is a separate overlapping buckle island. Ink the
  // belt underneath as well so the ends stay joined when posed.
  bar(0,50,1024,44,1,denim ? 0 : 1);
  line("M0 55H1024M0 94H1024", 2);
  if (denim) {
    bar(0,59,1024,31,1,1);
    line("M0 59H1024M0 90H1024",2,1);
    thread("M0 63H1024M0 86H1024",1);
    for(let x=364;x<=420;x+=18) bar(x,72,5,5,0.36,1,2.5);
  } else thread("M0 60H1024M0 89H1024",1);
  both(() => {
    for (const x of [124,233,386]) {
      bar(x-2,50,22,52,0.47,0,2);
      bar(x,52,18,48,1.12,0,1);
      thread("M"+(x+3)+" 55v41m12 0V55");
      seam("M"+(x+1)+" 96h16",2,0.62,0);
    }
  });
  if (denim) {
    bar(478,50,68,46,0.85,1,3);
    bar(482,53,60,40,0.45,2,5);
    bar(483,54,58,37,1,2,4);
    bar(488,59,48,27,0.52,2,2);
    bar(490,61,44,24,1,1,1);
    bar(487,55,50,2,1.32,2,1);
    bar(505,72,35,5,0.46,2,2);
    bar(505,71,35,4,1.14,2,2);
  } else {
    bar(505,65,15,15,0.45,2,8);
    bar(506,66,13,12,1,2,6);
    bar(509,67,7,2,1.38,2,1);
  }
  return new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${art.svg()}</svg>`,
  ).render().pixels;
}

function output(file, data, channels) {
  const bytes = encode({ width: size, height: size, channels, depth: 8, data });
  if (write) fs.writeFileSync(root + file, bytes);
  else if (!read(file).equals(bytes)) throw Error("Stale texture " + file);
}

for (const [cut, colors] of Object.entries(cuts)) {
  const row = catalog.find(r => r.id === "Bottoms-" + cut);
  const map = row.parts[0].map;
  const source = decode(read("pieces/" + map));
  if (source.width !== 1024 || source.height !== 1024 || source.channels !== 4)
    throw Error("Unexpected UV layout " + row.id);
  const palette = colors.map(c => c.slice(1).match(/../g).map(v => parseInt(v,16)));
  const data = tailor(cut);
  const mask = new Uint8Array(size * size);
  for (let i = 0; i < mask.length; i++) {
    const j = 4 * i;
    const x = (i % size) >> 1;
    const y = Math.floor(i / (size * 2));
    // The old white jeans have an alpha cutout in the shape of the old
    // buckle. Fill only that island, preserving the leg and cuff masks.
    const alpha = cut === "Initial_010" && x >= 473 && x <= 551 && y >= 48 && y <= 97
      ? 255 : source.data[4 * (y * 1024 + x) + 3];
    const slot = Math.round(data[j+1] / 80);
    const tone = data[j] / 150;
    mask[i] = alpha ? slot + 1 : 0;
    for (let c = 0; c < 3; c++)
      data[j+c] = Math.min(255, Math.round(palette[slot][c] * tone));
    data[j+3] = alpha;
  }
  output(lib.solar[map], data, 4);
  output("pieces/" + row.zone.file, mask, 1);
  row.dyes.forEach((d,i) => {
    if (!write && colors[i] !== d.color) throw Error(row.id);
    d.color = colors[i];
  });
  console.log(row.id);
}
if (write) fs.writeFileSync(root + "pieces/index.json", JSON.stringify(catalog));
