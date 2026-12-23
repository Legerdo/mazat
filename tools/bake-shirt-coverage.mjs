// Build small contact maps in shared body UV space, independent of face order
// or the level of mesh reduction used by a particular export.
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { writeFile } from "node:fs/promises";
import { capture, outfits } from "./shirt-model.mjs";
import { poses, sweep } from "./shirt-poses.mjs";
import atlas from "../src/shirt-coverage.json" with { type: "json" };

const size = 96;
if (!isMainThread) {
  // The worker has a private copy. Start with no shirt
  // cutouts, independent of any prior bake.
  atlas.size = size;
  const empty = Buffer.alloc(size * size / 8).toString("base64");
  atlas.contacts = Object.fromEntries(workerData.map(row => [row.body + "/" + row.top, empty]));
  const frames = await poses(true);
  const extra = (await poses()).filter((f) => ["Sit", "Crouch", "Jump", "Kick"].includes(f.label));
  for (const row of workerData) {
    const model = await capture({ ...row, torso: true });
    const cells = new Set();
    const record = (u, v) => {
      cells.add(Math.floor(u * size) + size * Math.floor(v * size));
    };
    sweep(model, frames, record);
    sweep(model, extra, (u, v, distance) => {
      if (distance < 0.07) record(u, v);
    });
    model.torso = false;
    sweep(model, frames, record);
    parentPort.postMessage([row.body + "/" + row.top, [...cells].sort((a, b) => a - b)]);
  }
} else {
  const rows = outfits();
  const jobs = 5;
  const results = [];
  await Promise.all(Array.from({ length: jobs }, (_, i) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(import.meta.filename, {
        workerData: rows.filter((_, k) => k % jobs === i),
      });
      worker.on("message", (result) => {
        results.push(result);
        console.log(results.length, result[0], result[1].length);
      });
      worker.on("error", reject);
      worker.on("exit", (code) => code ? reject(Error("Worker exited " + code)) : resolve());
    })
  ));
  if (results.length !== rows.length) throw Error("Incomplete contact map");
  results.sort(([a], [b]) => a.localeCompare(b, "en"));
  const lines = results.map(([key, cells]) => {
    const bits = Buffer.alloc(size * size / 8);
    for (const k of cells) bits[k >> 3] |= 1 << (k & 7);
    return "    " + JSON.stringify(key) + ": " + JSON.stringify(bits.toString("base64"));
  });
  await writeFile(new URL("../src/shirt-coverage.json", import.meta.url),
    '{\n  "size": ' + size + ',\n  "contacts": {\n' + lines.join(",\n") + '\n  }\n}\n');
}
