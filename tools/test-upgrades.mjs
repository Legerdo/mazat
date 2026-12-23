import { libraryUrl } from "../src/library-url.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decode } from "fast-png";
import { animeSettings } from "../src/integration/loader.mjs";
import recorded from "./compatibility.json" with { type: "json" };
import saved from "./projects-v1.json" with { type: "json" };
import { readAvatar } from "../src/avatar.js";
import { compose, imageAt } from "../src/compose.js";
import { wardrobeCatalog, normalizeOutfit } from "../src/wardrobe.js";
import { bald, normalizeHair, hairStyle } from "../src/hair.js";
import { clothes, styles } from "../src/pieces.js";
import { traits } from "../src/traits.js";
import { presets, shadingFor, ranges } from "../src/shading.js";
import { templates, fromTemplate } from "../src/templates.js";
import { buildLocks } from "../src/strands.js";
import { listPieces, pieceArgs } from "./pieces.mjs";

const load = (file) => new Uint8Array(readFileSync("public/library/" + file));
const json = (file) => JSON.parse(new TextDecoder().decode(load(file)));
const lib = json("index.json");
const rows = wardrobeCatalog(json("pieces/index.json"));
const pieces = new Map(rows.map(r => [r.id, r]));
const record = " is new. Review it and run npm run compatibility:record.";

test("the agent wardrobe walkthrough resolves fitted pieces, previews and finish-specific keys", async () => {
  const example = JSON.parse(readFileSync("examples/wardrobe.json"));
  const opts = pieceArgs(["hoodie", "--body", "Female", "--slot", "Tops"]);
  const result = await listPieces(opts);
  assert(result.items.some(r => r.id === example.wear.Tops));
  assert(result.items.every(r => r.field === "wear" && r.slot === "Tops" && !r.finishes));
  for (const [slot, id] of Object.entries(example.wear)) {
    const { items } = await listPieces(pieceArgs([id, "--details", "--body", "Female"]));
    assert.equal(items[0].id, id);
    assert.equal(items[0].slot, slot);
    assert(readFileSync(items[0].preview).length);
    if (slot === "Tops")
      assert(items[0].dyes.some(d => d.key in example.tints));
  }
  const hair = await listPieces({ slot: "AllHair", query: "bob" });
  assert.equal(hair.items[0].field, "locks");
  assert((await listPieces({query: "t shirt"})).total > 0);
  assert((await listPieces({query: "missing-garment-xyz"})).hint);
  assert.throws(() => pieceArgs(["--offset", "-1"]));
});

test("app and lockfile versions agree", () => {
  assert.equal(JSON.parse(readFileSync("package.json")).version,
    JSON.parse(readFileSync("package-lock.json")).packages[""].version,
    "Bump the app with npm version so the lockfile agrees");
});

test("saved hats are still available", () => {
  assert.deepEqual(Object.keys(traits.hat).sort(), recorded.hats);
});

test("every released item still resolves in its saved slot or has a migration", () => {
  assert.equal(rows.length, pieces.size, "Duplicate piece ID");
  assert.ok(!pieces.has(bald));
  for (const r of rows) {
    const slots = r.parts ? clothes : styles;
    assert.ok(Object.hasOwn(slots, r.slot), r.id);
    const known = r.parts ? recorded.wear : recorded.locks;
    assert.ok(known[r.slot]?.includes(r.id), r.id + record);
    if (r.family) assert.ok(pieces.has(r.family), r.id + " needs its base cut");
    if (r.shape) assert.notEqual(hairStyle(r).order, Infinity, r.id + " needs a style label");
  }
  for (const key of ["wear", "locks"]) {
    for (const [slot, ids] of Object.entries(recorded[key])) {
      for (const id of ids) {
        const old = { [key]: { [slot]: id } };
        const next = normalizeHair(normalizeOutfit(old));
        assert.deepEqual(normalizeHair(normalizeOutfit(next)), next, id);
        if (key === "wear" && slot === "Socks" && ["Socks-110", "Socks-111"].includes(id)) {
          assert.deepEqual(next, { wear: {}, outfit: "none" });
          const combo = normalizeOutfit({
            wear: { Socks: id, Tops: "Tops-001" },
            tints: { [id + ".0.primary"]: "#aa2211", "Tops-001.0": "#222222" },
            textures: { [id + ".0"]: "retired" },
          });
          assert.deepEqual(combo.wear, { Tops: "Tops-001" });
          assert.deepEqual(combo.tints, { "Tops-001.0": "#222222" });
          assert.deepEqual(combo.textures, {});
          continue;
        }
        assert.ok(Object.keys(next[key]).length, id + " lost its replacement");
        for (const [target, item] of Object.entries(next[key])) {
          if (item === bald && key === "locks" && target === "AllHair") continue;
          const row = pieces.get(item);
          assert.ok(row && (row.slot === target || row.legacySlot === target) &&
            (key === "wear") === Boolean(row.parts), id + " no longer loads in " + slot);
        }
      }
    }
  }
});

test("all hair and both body fits have valid buffers, triangles and skin weights", () => {
  for (const row of rows) {
    const meshes = row.shape ? [row.shape] :
      row.parts?.flatMap(part => [part.Astrid, part.Rimor]) ?? [];
    for (const { file, n, count } of meshes) {
      const bytes = load("pieces/" + file);
      const offset = n * (row.shape ? 32 : 56);
      assert.ok(n > 0 && count > 0 && count % 3 === 0, file);
      assert.equal(bytes.length, offset + 2 * count, file);
      const triangles = new Uint16Array(bytes.buffer, offset, count);
      assert.ok(triangles.every(i => i < n), file);
      const attributes = new Float32Array(bytes.buffer, 0, n * 8);
      assert.ok(attributes.every(Number.isFinite), file);
      if (row.shape?.coils) {
        for (let i = 3 * n; i < 6 * n; i += 3)
          assert.ok(Math.abs(Math.hypot(...attributes.subarray(i, i + 3)) - 1) < 0.001, file);
        assert.ok(attributes.subarray(6 * n).every(x => x >= 0 && x <= 1), file);
      } else if (row.shape) {
        assert.equal(n % 5, 0, file);
        for (const mode of ["Sculpt", "Chibi", "PS2"]) {
          const mesh = buildLocks(attributes.subarray(0, n * 3), attributes.subarray(n * 6),
            mode === "Chibi", mode === "PS2");
          assert.ok(mesh.pos.length && mesh.pos.every(Number.isFinite) &&
            mesh.normal.every(Number.isFinite) && mesh.uv.every(Number.isFinite) &&
            mesh.index.length && mesh.index.every(i => i * 3 < mesh.pos.length), file + " " + mode);
        }
      } else {
        const w = new Float32Array(bytes.buffer, n * 40, n * 4);
        for (let i = 0; i < w.length; i += 4) {
          const sum = w[i] + w[i + 1] + w[i + 2] + w[i + 3];
          assert.ok(Math.abs(sum - 1) < 0.001, file + " invalid skin weights");
        }
      }
    }
  }
});

async function roundTrip(project) {
  const recipe = JSON.parse(JSON.stringify(project));
  const { doc } = readAvatar(await compose(recipe, lib, async file => load(file)));
  const vrm = doc.extensions.VRMC_vrm;
  assert.ok(vrm.humanoid.humanBones.head, project.name);
  assert.equal(vrm.meta.name, project.name);
  assert.ok(doc.meshes.every(m => m.primitives.length), project.name);
  assert.ok(doc.materials.some(m => m.extensions?.VRMC_materials_mtoon), project.name);
  if (["Chibi", "PS2"].includes(project.build))
    assert.equal(doc.asset.extras.mazatBuild, project.build);
  if (["Chibi", "PS2"].includes(project.build)) assert.equal(animeSettings(doc), undefined);
  return doc;
}

test("Anime exports keep cel parameters, light-touch face art and a hardware mask", async () => {
  const p = { ...fromTemplate("mika"), wear: {
    Tops: "Tops-Uniform", Bottoms: "Bottoms-Combat", Outerwear: "Outerwear-LoadedCarrier",
  } };
  const render = async shading => readAvatar(await compose({ ...p, shading }, lib, async f => load(f)));
  const model = await render({ preset: "Anime", azimuth: -42 });
  const { doc, binary } = model;
  assert.equal(animeSettings(doc).light.azimuth, -42);
  const carrier = m => m.doc.materials.find(x =>
    x.extras?.mazatFabric?.slot === "Outerwear").extensions.VRMC_materials_mtoon;
  const toon = carrier(model);
  assert.deepEqual(toon.shadeColorFactor, [0.175, 0.207, 0.294]);
  assert.equal(toon.shadingToonyFactor, 0.984);
  assert.ok(Math.abs(toon.shadingShiftFactor + 0.245) < 1e-6);
  const texture = doc.textures[toon.outlineWidthMultiplyTexture.index];
  const view = doc.bufferViews[doc.images[texture.source].bufferView];
  const mask = decode(binary.subarray(view.byteOffset, view.byteOffset + view.byteLength));
  assert.equal(mask.data[2 * mask.width + 66], 0);
  assert.equal(mask.data[40 * mask.width + 24], 255);
  const face = m => decode(imageAt(m, m.doc.materials.findIndex(x => /_Face_\d+_SKIN/.test(x.name))));
  const light = face(model);
  const flat = await render({ preset: "Flat", skin: 36 });
  assert.equal(animeSettings(flat.doc), undefined);
  assert.equal(carrier(flat).outlineWidthMultiplyTexture, undefined);
  const original = face(flat);
  const texel = (x, y) => (y * light.width + x) * light.channels + 1;
  assert.ok(light.data[texel(512, 669)] > original.data[texel(512, 669)]);
  assert.ok(light.data[texel(522, 684)] < original.data[texel(522, 684)]);
  assert.equal(light.data[texel(512, 650)], original.data[texel(512, 650)]);
  const off = await render({ preset: "Anime", outline: 0, clothing: 0 });
  assert.equal(animeSettings(off.doc).outline, 0);
  assert.equal(carrier(off).outlineWidthFactor, 0);
  assert.deepEqual(carrier(off).shadeColorFactor, [1, 1, 1]);
  assert.deepEqual(face(off).data, light.data);
});

test("coiled cuts share the strand texture and keep their rig across exports", async () => {
  const cuts = ["AllHair-high-short", "AllHair-afro-short"];
  const extra = rows.find(r => r.slot === "Ahoge" && r.shape);
  const hair = "Medium Brown";
  for (const build of ["Sculpt", "Chibi", "PS2"]) {
    // Each build may downsample or tint its atlas. Compare with a strand
    // cut exported through the same preset and build, not the raw PNG.
    const reference = readAvatar(await compose({
      ...fromTemplate("mika"), build, hair, locks: { AllHair: "AllHair-caesar" },
    }, lib, async file => load(file)));
    const head = reference.doc.nodes.find(n => n.name === "Hair");
    const first = reference.doc.meshes[head.mesh].primitives[0];
    const source = imageAt(reference, first.material);
    assert.ok(source?.length);
    for (const AllHair of cuts) {
      const model = readAvatar(await compose({
        ...fromTemplate("mika"), build, locks: { AllHair, Ahoge: extra.id }, hair,
        values: { hairLength: 40, hairVolume: -35 },
      }, lib, async file => load(file)));
      const { doc } = model;
      const node = doc.nodes.find(n => n.name === "Hair");
      const primitives = doc.meshes[node.mesh].primitives;
      const coils = primitives.filter(q => q.extras?.mazatCoils);
      assert.equal(coils.length, 1, build);
      const [shell] = coils;
      assert.ok(doc.accessors[shell.attributes.WEIGHTS_0].count > 0);
      assert.ok(primitives.some(q => q !== shell && q.material === shell.material));
      assert.deepEqual(imageAt(model, shell.material), source, build + " " + AllHair);
    }
  }
});

test("v1 projects from the original release and current templates export rigged VRMs", async () => {
  const seen = new Set();
  for (const p of [...saved, ...templates.map(t => fromTemplate(t.id))]) {
    const key = JSON.stringify(p);
    if (seen.has(key)) continue;
    seen.add(key);
    await roundTrip(p);
  }
});

test("old shading IDs load and every Anime preset exports with a custom override", async () => {
  for (const preset of recorded.shaders)
    assert.ok(Object.hasOwn(presets, shadingFor({ shading: { preset } }).preset));
  for (const [preset, defaults] of Object.entries(presets)) {
    assert.ok(recorded.shaders.includes(preset), preset + record);
    for (const key of Object.keys(ranges)) assert.ok(Number.isFinite(defaults[key]), preset + " " + key);
    shadingFor({ shading: { ...defaults, preset } });
    const p = { ...fromTemplate("mika"), shading: { preset, outline: 83 } };
    assert.equal(shadingFor(p).outline, 83);
    const doc = await roundTrip(p);
    if (["Hoyo", "Manga"].includes(preset)) assert.equal(doc.asset.extras.mazatStyle, preset);
  }
});

test("editor and worker resolve revised clothing files under the same library root", () => {
  const folders = JSON.parse(readFileSync("tools/library-lock.json"));
  const root = new URL("https://example.com/studio/");
  for (const file of ["index.json", "pieces/index.json", "pieces/Bottoms-004.webp",
    "pieces/zones/Bottoms-004.png", lib.solar[pieces.get("Bottoms-004").parts[0].map]]) {
    const group = file.includes("/") ? file.split("/")[0] : ".";
    const expected = new URL("library/" + file, root);
    expected.searchParams.set("rev", folders[group].sha256.slice(0, 16));
    assert.equal(new URL(libraryUrl(file), root).href, expected.href);
    const worker = new URL("assets/worker.js", root);
    assert.equal(new URL(libraryUrl(file, "../library/"), worker).href, expected.href);
  }
});
