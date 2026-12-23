import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  isMainThread,
  workerData,
  parentPort,
  Worker,
} from "node:worker_threads";
import { outfits, capture } from "./shirt-model.mjs";
import { poses, sweep } from "./shirt-poses.mjs";
import { report } from "./shirt-report.mjs";

if (!isMainThread) {
  const frames = await poses(workerData.rows[0].arms || workerData.rows[0].torso);
  for (const row of workerData.rows) {
    try {
      const model = await capture(row);
      if (workerData.fallback) model.rolls = [];
      const scores = sweep(model, frames);
      if (scores.some((n) => !Number.isFinite(n)))
        throw Error("Non-finite length");
      parentPort.postMessage({ ...row, scores });
    } catch (e) {
      throw Error(row.body + " " + row.top + " " + e.message, { cause: e });
    }
  }
} else {
  const string = { type: "string" };
  const { values: args } = parseArgs({
    options: {
      top: { ...string, multiple: true },
      bottom: string,
      body: string,
      build: string,
      out: string,
      jobs: string,
      baseline: string,
      fallback: { type: "boolean" },
      arms: { type: "boolean" },
      torso: { type: "boolean" },
      full: { type: "boolean" },
    },
  });
  const build = args.build ?? "Sculpt";
  if (args.arms && args.torso) throw Error("Choose one region per run");
  if (!["Sculpt", "PS2", "Chibi"].includes(build)) throw Error("Unknown build");
  const rows = outfits(args.bottom)
    .filter(
      (r) =>
        (!args.top || args.top.includes(r.top)) &&
        (!args.body || args.body === r.body),
    )
    .map((r) => ({ ...r, build, arms: !!args.arms, torso: !!args.torso, preserveFullBody: !!args.full }));
  if (!rows.length || args.top?.some((t) => !rows.some((r) => r.top === t)))
    throw Error(
      "Unknown top or body. Use a visible top ID and Female or Male.",
    );
  const jobs = Number(args.jobs ?? 4);
  if (!Number.isInteger(jobs) || jobs < 1 || jobs > 8)
    throw Error("Use 1–8 workers");
  const out = resolve(args.out ?? "exports/shirt-qa");
  const frames = (await poses(args.arms || args.torso)).map(({ label, id, frame }) => ({
    label,
    id,
    frame,
  }));
  const prior =
    args.baseline && JSON.parse(await readFile(args.baseline, "utf8"));
  const fallback = !!args.fallback;
  if (
    prior &&
    (prior.fallback !== fallback || !!prior.results[0].torso !== !!args.torso ||
      JSON.stringify(prior.frames) !== JSON.stringify(frames))
  )
    throw Error("Use matching animation samples and constraint mode");
  if (
    prior &&
    !rows.some((r) =>
      prior.results.some(
        (p) =>
          p.build === build &&
          p.body === r.body &&
          p.top === r.top &&
          p.bottom === r.bottom,
      ),
    )
  )
    throw Error("No matching shirt, rig, build and bottom in baseline");
  const results = [];
  await Promise.all(
    Array.from(
      { length: Math.min(jobs, rows.length) },
      (_, k) =>
        new Promise((done, reject) => {
          const worker = new Worker(import.meta.filename, {
            workerData: {
              rows: rows.filter((_, i) => i % jobs === k),
              fallback,
            },
          });
          worker.on("message", (r) => {
            results.push(r);
            console.log(
              results.length + "/" + rows.length,
              r.body,
              r.top,
              Math.max(...r.scores),
              "mm",
            );
          });
          worker.once("error", reject);
          worker.once("exit", (code) =>
            code ? reject(Error("Worker exited " + code)) : done(),
          );
        }),
    ),
  );
  if (results.length !== rows.length) throw Error("Incomplete shirt sweep");
  results.sort((a, b) => (a.body + a.top).localeCompare(b.body + b.top));
  const run = { frames, fallback, results };
  const { html, regressions } = report(run, prior);
  await mkdir(out, { recursive: true });
  await writeFile(resolve(out, "scores.json"), JSON.stringify(run, null, 2));
  await writeFile(resolve(out, "index.html"), html);
  console.log(resolve(out, "index.html"));
  if (regressions) {
    console.error(regressions, "new or worsened intersections for review");
    process.exitCode = 1;
  }
}
