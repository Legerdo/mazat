import { readFileSync } from "node:fs";
import { cast } from "../../src/catalog.js";
import { hairStyle } from "../../src/hair.js";
import { traits, neckWrap } from "../../src/traits.js";
import { wardrobeCatalog, cutName, garmentName, fitFor } from "../../src/wardrobe.js";

export const pieces = new URL("../../public/library/pieces/", import.meta.url);
export const file = new URL("../../src/asset-tags.json", import.meta.url);
const hair = {
  AllHair: "Hairstyles", Front: "Bangs", Back: "Back hair", Tied: "Ties",
  Sideburns: "Sides", Ahoge: "Cowlicks", Hanege: "Flyaways", Base: "Scalp",
};
const clothes = {
  Tops: "Tops", Bottoms: "Bottoms", Socks: "Socks", Shoes: "Shoes", InnerTop: "Undershirts",
  InnerBottom: "Base shorts", Outerwear: "Outerwear", AccessorySide: "Outerwear",
  AccessoryNeck: "Neck", AccessoryArm: "Arms", AccessoryBand: "Arms",
  AccessoryShoulder: "Shoulders", AccessoryLeg: "Legs", AccessoryWaist: "Belts",
  AccessoryBack: "Packs", AccessoryRoll: "Packs", Onepiece: "Outfits",
};
const extras = {
  hat: "Hats", optics: "Hats", comms: "Hats", eyewear: "Face gear",
  covering: "Face gear", earrings: "Earrings", facialHair: "Facial hair", ears: "Animal ears",
};

export function catalog() {
  const rows = wardrobeCatalog(JSON.parse(readFileSync(new URL("index.json", pieces))));
  const items = [];
  // Keep a single edit for verified copies, but let different prints and
  // the two tank silhouettes have independent tags.
  const locks = [...rows.filter(x => !x.parts), ...cast].map(hairStyle);
  for (const h of [...new Set(locks)].sort((a,b) => a.order - b.order)) {
    const [id, ...aliases] = h.ids;
    items.push({ id, aliases, slot: h.slot, label: h.label, sub: h.group, kind: "Hair", category: hair[h.slot] });
  }
  for (const slot of Object.keys(clothes)) {
    const slotRows = rows.filter(x => x.parts && x.slot === slot);
    for (const r of slotRows.sort((a,b) => cutName(a).localeCompare(cutName(b),"en"))) {
      const label = garmentName(r);
      const item = {
        id: r.id, slot, kind: "Clothing", category: clothes[slot], label,
        sub: cutName(r) === label ? "" : cutName(r), family: r.family,
        fit: fitFor(r), legacy: r.hidden || undefined,
      };
      if (r.id === "InnerTop-003") {
        item.fit = "Female";
        items.push({ ...item, id: r.id + "-male", label: "Ribbed tank", fit: "Male" });
      }
      items.push(item);
    }
  }
  for (const [slot, category] of Object.entries(extras)) {
    for (const [value, label] of Object.entries(traits[slot])) {
      items.push({
        id: slot + "-" + value, slot, label, kind: slot === "facialHair" || slot === "ears" ? "Hair" : "Clothing",
        category: slot === "covering" && neckWrap({covering: value}) ? "Neck" : category,
      });
    }
  }
  return items;
}
