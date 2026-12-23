import { prints, printCuts } from "../src/patterns.js";
import { bald, hairChoice, hairStyle } from "../src/hair.js";
import {
  wardrobeCatalog,
  defaultTints,
  fitFor,
  fits,
  garmentName,
  surfaces,
  finishes,
  dyeOptions,
  cutName,
} from "../src/wardrobe.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const preview = id => id === bald ? null : path.join(root, "public/library/pieces", id + ".webp");

// Keep the agent catalog on the same normalized slots, labels, finishes
// and body filters as the editor, including pieces with legacy filenames.
export async function listPieces({ slot = "", body, query = "", offset = 0, compact = false } = {}) {
  const entries = wardrobeCatalog(
    JSON.parse(
      await readFile(
        path.join(root, "public/library/pieces/index.json"),
        "utf8",
      ),
    ),
  );
  entries.push({ id: bald, slot: "AllHair", label: bald });
  const normalize = text => text.toLowerCase().replace(/[-_\s]+/g, " ").trim();
  const needle = normalize(query);
  const ranked = [];
  for (const x of entries) {
    if (x.hidden || (slot && x.slot.toLowerCase() !== slot.toLowerCase()) || !fits(x, body)) continue;
    const labels = x.parts
      ? [garmentName(x), cutName(x)]
      : [hairStyle(x).label, hairStyle(x).group, x.label];
    const score = x.id.toLowerCase() === query.toLowerCase() ? 0
      : labels.some(name => name && normalize(name).includes(needle)) ? 1
      : normalize(x.id).includes(needle) ? 2
      : x.parts && surfaces(x).some(m => normalize(m.label).includes(needle)) ? 3
      : null;
    if (score !== null) ranked.push({ x, score });
  }
  ranked.sort((a, b) => a.score - b.score || hairStyle(a.x).order - hairStyle(b.x).order);
  const matches = ranked.map(r => r.x);
  const seen = new Set();
  const found = matches.filter((x) => {
    const id = x.parts ? (x.family ?? x.id) : hairChoice(x).ids[0];
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const page = found.slice(offset, offset + 24);
  return {
    slots: [...new Set(entries.map((x) => x.slot))],
    total: found.length,
    nextOffset: offset + page.length < found.length ? offset + page.length : null,
    ...(found.length ? {} : { hint: "Try one broader search term or browse the slot without a query. Check the thumbnail before choosing a nearby cut." }),
    items: page.map((x) => ({
      id: x.id,
      label: x.parts ? cutName(x) : hairStyle(x).label,
      slot: x.slot,
      ...(compact
        ? { ...(x.parts && { finish: garmentName(x) }) }
        : x.parts
        ? {
            fit: fitFor(x),
            defaultTints: defaultTints(x),
            materials: surfaces(x),
            dyes: dyeOptions(x),
            patterns: printCuts.includes(x.id) ? Object.keys(prints) : undefined,
            finishes: finishes(entries, x, body).map((r) => ({
              id: r.id,
              label: garmentName(r),
              preview: preview(r.id),
              dyes: dyeOptions(r),
              materials: surfaces(r),
            })),
          }
        : {
            group: hairStyle(x).group,
            aliases: hairStyle(x).ids.filter((id) => id !== x.id),
          }),
      field: x.parts ? "wear" : "locks",
      preview: preview(x.id),
    })),
  };
}

export function pieceArgs(args) {
  const options = { compact: true };
  if (args[0] && !args[0].startsWith("--")) options.query = args.shift();
  while (args.length) {
    const flag = args.shift();
    if (flag === "--details") {
      options.compact = false;
      continue;
    }
    if (!["--slot", "--body", "--offset"].includes(flag) || !args[0] || args[0].startsWith("--"))
      throw Error("Use --pieces [query] [--slot Tops] [--body Male|Female] [--offset 24] [--details]");
    options[flag.slice(2)] = args.shift();
  }
  if (options.body && !["Male", "Female"].includes(options.body)) throw Error("Choose Male or Female.");
  if (options.offset !== undefined) {
    options.offset = Number(options.offset);
    if (!Number.isSafeInteger(options.offset) || options.offset < 0) throw Error("Use a non-negative integer offset.");
  }
  return options;
}
