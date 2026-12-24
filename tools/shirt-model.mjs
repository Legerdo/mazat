import { compose, imageAt } from "../src/compose.js";
import { readAvatar } from "../src/avatar.js";
import { sculptStarter } from "../src/catalog.js";
import { stream } from "../src/fit.js";
import { bindMatrices } from "../src/sculpt.js";
import { wardrobeCatalog, rackEntries, cutName } from "../src/wardrobe.js";
import { readFile } from "node:fs/promises";

export const load = async (name) =>
  new Uint8Array(
    await readFile(new URL("../public/library/" + name, import.meta.url)),
  );
const json = async (file) =>
  JSON.parse(new TextDecoder().decode(await load(file)));
const lib = await json("index.json");
const catalog = wardrobeCatalog(await json("pieces/index.json"));
export function outfits(bottom = "Bottoms-004") {
  if (!catalog.some((row) => row.id === bottom && row.slot === "Bottoms"))
    throw Error("Unknown bottom: " + bottom);
  return ["Female", "Male"].flatMap((body) =>
    rackEntries(catalog, "Tops", body).map((row) => ({
      body,
      top: row.id,
      label: cutName(row),
      bottom,
    })),
  );
}

export async function capture({
  body,
  top,
  bottom,
  build = "Sculpt",
  arms = false,
  torso = false,
  preserveFullBody = false,
}) {
  const recipe = sculptStarter(body === "Male" ? "Rimor" : "Astrid");
  recipe.build = build;
  if (top === null) delete recipe.wear.Tops;
  else recipe.wear.Tops = top;
  recipe.wear.Bottoms = bottom;
  recipe.tints = {};
  if (preserveFullBody) recipe.preserveFullBody = true;
  const model = readAvatar(await compose(recipe, lib, load));
  const { doc } = model;
  const node = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const skin = doc.skins[node.skin];
  const bones = doc.extensions.VRMC_vrm.humanoid.humanBones;
  const joints = Object.fromEntries(
    Object.entries(bones).map(([name, bone]) => [
      name,
      skin.joints.indexOf(bone.node),
    ]),
  );
  const parts = [];
  for (const p of doc.meshes[node.mesh].primitives) {
    const m = doc.materials[p.material];
    // With no shirt, the male starter's ribbed tank is the outer hem.
    const fabric = m.extras?.mazatFabric;
    const slot = /_Body_\d+_SKIN/.test(m.name)
      ? "Skin"
      : top === null && fabric?.key === "InnerTop-003.layer"
        ? "Tops"
        : fabric?.slot;
    if (
      !(arms || torso ? ["Tops", "Skin", "InnerTop"] : ["Tops", "Bottoms"]).includes(
        slot,
      )
    )
      continue;
    const a = p.attributes;
    parts.push({
      slot,
      pos: stream(model, a.POSITION).slice(),
      uv: stream(model, a.TEXCOORD_0).slice(),
      weights: stream(model, a.WEIGHTS_0).slice(),
      indices: stream(model, a.JOINTS_0).slice(),
      tri: stream(model, p.indices).slice(),
      png: imageAt(model, p.material)?.slice(),
      cutoff: m.alphaCutoff ?? 0.45,
    });
  }
  const rolls = [];
  const parents = new Map();
  for (const [i, node] of doc.nodes.entries())
    for (const child of node.children ?? []) parents.set(child, i);
  const ancestors = skin.joints.map((node) => {
    const path = [];
    for (let i = parents.get(node); i != null; i = parents.get(i)) {
      const k = skin.joints.indexOf(i);
      if (k >= 0) path.push(k);
    }
    return path;
  });
  skin.joints.forEach((index, k) => {
    if (!/^MazatHem_[LR]$/.test(doc.nodes[index].name)) return;
    const roll =
      doc.nodes[index].extensions?.VRMC_node_constraint?.constraint.roll;
    if (!roll) return;
    const name = Object.keys(bones).find((n) => bones[n].node === roll.source);
    if (!name || roll.rollAxis !== "X")
      throw Error("Unexpected hem constraint");
    rolls.push({ k, name, weight: roll.weight ?? 1 });
  });
  return {
    parts,
    joints,
    ancestors,
    rolls,
    arms: arms || torso,
    torso,
    binds: bindMatrices(model, skin).slice(),
  };
}
