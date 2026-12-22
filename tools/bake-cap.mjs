// Uses the same optional resvg install as bake-shirts.mjs.
import { createRequire } from "node:module";
import fs from "node:fs";
import { encode } from "fast-png";
import { camouflage } from "./camouflage.mjs";
const { Resvg } = createRequire(
  new URL("../exports/shirt-tools/bake.cjs", import.meta.url),
)("@resvg/resvg-js");
const print = camouflage(false);
const mask = Uint8Array.from({ length: 512 * 512 }, (_, i) => {
  const [ink, level] = print((i % 512) * 1.15, Math.floor(i / 512) * 1.15);
  return ink | (Math.round(level * 40) << 2);
});
const size = 128;
const pixels = new Resvg(fs.readFileSync("src/marks/fawn.svg"), {
  fitTo: { mode: "width", value: size },
}).render().pixels;
const logo = Uint8Array.from(
  { length: size * size },
  (_, i) => pixels[4 * i + 3],
);
for (const [file, width, data] of [
  ["patrol", 512, mask],
  ["fawn", size, logo],
]) {
  const path = "public/library/patterns/hat/" + file + ".png";
  const bytes = encode({ width, height: width, channels: 1, data });
  if (process.argv.includes("--write")) fs.writeFileSync(path, bytes);
  else if (!fs.readFileSync(path).equals(bytes)) throw Error(path);
}
