import { sculptStarter } from "../../src/catalog.js";
import { selectPiece } from "../../src/pieces.js";
import { cutName, rackEntries, wardrobeCatalog } from "../../src/wardrobe.js";
import { load } from "../shirt-model.mjs";

const json = async file => JSON.parse(new TextDecoder().decode(await load(file)));
const catalog = wardrobeCatalog(await json("pieces/index.json"));
export const library = await json("index.json");
const groups = { InnerTop: "Undershirts", Tops: "Tops", Outerwear: "Outerwear", AccessorySide: "Outerwear" };

export function lineup() {
  const items = [];
  for (const [slot, category] of Object.entries(groups)) {
    const cuts = new Map();
    for (const body of ["Female", "Male"]) {
      for (const row of rackEntries(catalog, slot, body)) {
        const label = body === "Male" && row.id === "InnerTop-003" ? "Ribbed tank" : cutName(row);
        const key = row.family ?? row.id;
        if (!cuts.has(key)) cuts.set(key, []);
        cuts.get(key).push({ body, category, slot, label, id: row.id, key: body + "/" + row.id });
      }
    }
    for (const group of cuts.values()) items.push(...group);
  }
  return items;
}

export function outfit({ body, slot, id }) {
  const p = sculptStarter(body === "Male" ? "Rimor" : "Astrid");
  p.sculpt = { preset: "Athletic" };
  // Use the actual picker so switches also remove obsolete dyes. Outerwear
  // gets the same plain T-shirt on both rigs to expose layering problems.
  selectPiece(p, "Tops", groups[slot] === "Outerwear" ? "Tops-001" : "", catalog);
  selectPiece(p, slot, id, catalog);
  return p;
}
