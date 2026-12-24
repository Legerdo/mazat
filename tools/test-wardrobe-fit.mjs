import { test } from "node:test";
import { printCuts, prints, printFile, setPrint } from "../src/patterns.js";
import { Matrix4, Quaternion, Ray, Triangle, Vector3 } from "three";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decode, encode } from "fast-png";
import { markings } from "../src/markings.js";
import {
  wardrobeCatalog,
  cutName,
  normalizeOutfit,
  rackEntries,
} from "../src/wardrobe.js";
import { bald, defaultScalp, hairRack, normalizeHair } from "../src/hair.js";
import { selectPiece } from "../src/pieces.js";
import { brows, project, sculptStarter, validate } from "../src/catalog.js";
import { traits, validateTraits, commsFor, fitFaceGear, neckWrap } from "../src/traits.js";
import { compose, editableParts, imageAt } from "../src/compose.js";
import { readAvatar } from "../src/avatar.js";
import { fitBrows, stream } from "../src/fit.js";
import { bindMatrices, resculpt, sculptSource } from "../src/sculpt.js";
import { loadRig } from "../src/rig.js";

const load = async (name) =>
  new Uint8Array(
    await readFile(new URL("../public/library/" + name, import.meta.url)),
  );
const lib = JSON.parse(new TextDecoder().decode(await load("index.json")));
const catalog = wardrobeCatalog(
  JSON.parse(new TextDecoder().decode(await load("pieces/index.json"))),
);

test("pleated finishes and dye masks use the complete source UV rectangle", async () => {
  for (const id of ["Bottoms-106", "Bottoms-108"]) {
    const row = catalog.find((r) => r.id === id);
    const atlas = decode(await load(lib.solar[row.parts[0].map]));
    const zone = decode(await load("pieces/" + row.zone.file));
    assert.deepEqual([atlas.width, atlas.height], [1024, 512], id);
    assert.deepEqual([zone.width, zone.height], [atlas.width, atlas.height]);
    assert.ok(zone.data.subarray(-zone.width * 16).some(Boolean), id);
    if (atlas.channels === 4)
      assert.ok(
        atlas.data
          .subarray(-atlas.width * 4)
          .every((x, i) => i % 4 !== 3 || x > 114),
        id,
      );
  }
});

test("leather set replaces separates and retired cuts reopen safely", () => {
  const p = sculptStarter("Yvette-Proto");
  const id = "Tops-26c1db2e2c035ca5";
  const retired = "Bottoms-8390ec170bdb1a5f";
  assert.ok(!catalog.some((r) => r.family === retired));
  assert.ok(
    !rackEntries(catalog, "Tops", "Female").some((r) => r.family === id),
  );
  assert.ok(
    rackEntries(catalog, "Onepiece", "Female").some((r) => r.family === id),
  );
  assert.ok(!catalog.some((r) => r.id === "Bottoms-129"));
  p.wear.Bottoms = "Bottoms-129";
  p.tints["Bottoms-129.0.primary"] = "#443322";
  const oat = normalizeOutfit(p);
  assert.equal(oat.wear.Bottoms, "Bottoms-104");
  assert.ok(!oat.tints["Bottoms-129.0.primary"]);
  p.wear.Bottoms = retired;
  p.tints[retired + ".0"] = "#707070";
  const migrated = normalizeOutfit(p);
  assert.equal(migrated.wear.Bottoms, "Bottoms-104");
  assert.ok(!migrated.tints[retired + ".0"]);
  p.wear.Tops = id;
  const old = normalizeOutfit(p);
  selectPiece(p, "Onepiece", id, catalog);
  assert.deepEqual(old.wear, p.wear);
  assert.ok(!p.wear.Tops && !p.wear.Bottoms && p.wear.InnerBottom);
});

test("poncho and lace panels have normalized weights without finger joints", async () => {
  const p = sculptStarter("Yvette-Proto");
  selectPiece(p, "Outerwear", "Outerwear-Initial_010", catalog);
  selectPiece(p, "Bottoms", "Bottoms-137", catalog);
  const model = readAvatar(await compose(p, lib, load));
  const { doc } = model;
  const body = doc.nodes.find((n) => n.name === "Body");
  const bones = doc.skins[body.skin].joints.map((i) => doc.nodes[i].name);
  let checked = 0;
  for (const q of doc.meshes[body.mesh].primitives) {
    const info = doc.materials[q.material].extras?.mazatFabric;
    if (!info || !["Bottoms", "Outerwear"].includes(info.slot)) continue;
    if (info.slot === "Bottoms") assert.ok(info.bell);
    const weights = stream(model, q.attributes.WEIGHTS_0);
    const joints = stream(model, q.attributes.JOINTS_0);
    for (const i of new Set(stream(model, q.indices))) {
      let sum = 0;
      for (let j = i * 4; j < i * 4 + 4; j++) {
        sum += weights[j];
        if (weights[j] > 0)
          assert.doesNotMatch(bones[joints[j]], /Thumb|Finger|Hand/);
      }
      assert.ok(Math.abs(sum - 1) < 0.001);
    }
    checked++;
  }
  assert.equal(checked, 4);
});

test("exported hoodie clears strides with ordinary skinning and a close hem", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = await poses();
  for (const body of ["Female", "Male"]) {
    const model = await capture({ body, top: "Tops-Initial_050", bottom: "Bottoms-004" });
    assert.deepEqual(model.rolls, []);
    for (const { slot, weights, indices, tri, pos } of model.parts) {
      let hem = 0, waist = 0;
      const height = new Matrix4().fromArray(model.binds, 16 * model.joints.leftUpperLeg)
        .invert().elements[13];
      for (const i of new Set(tri)) {
        const y = pos[3*i+1] / height;
        if (y < 0.95) hem = Math.max(hem, Math.abs(pos[3*i]));
        if (y >= 1 && y < 1.1) waist = Math.max(waist, Math.abs(pos[3*i]));
        let total = 0;
        for (let k = 4 * i; k < 4 * i + 4; k++) {
          assert.ok(indices[k] < model.binds.length / 16 && weights[k] >= 0);
          total += weights[k];
        }
        assert.ok(Math.abs(total - 1) < 0.001);
      }
      if (slot === "Tops") assert.ok(hem > 0 && hem < waist * 1.14, body + " flared hem");
    }
    const enabled = sweep(model, frames);
    for (const [i, frame] of frames.entries()) {
      if (["Bind", "Walk", "Standing", "Crossed idle", "Run", "Strafe"].includes(frame.label))
        assert.ok(enabled[i] <= 10, body + " " + frame.label);
    }
  }
});

test("T-shirt covers the underarms in exported motion without clipping off the hands", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = await poses(true);
  for (const body of ["Female", "Male"]) {
    const model = await capture({ body, top: "Tops-001", bottom: "Bottoms-004", arms: true });
    const skin = model.parts.find(p => p.slot === "Skin");
    assert.ok(skin.tri.some(i => skin.pos[3*i] > 0.55));
    assert.ok(skin.tri.some(i => skin.pos[3*i] < -0.55));
    const scores = sweep(model, frames);
    for (const [i, frame] of frames.entries())
      if (["Bind", "Standing", "Breathing"].includes(frame.label))
        assert.ok(scores[i] <= 10, body + " " + frame.label);
  }
});

test("each top has a motion mask for both fitted bodies", async () => {
  const { outfits } = await import("./shirt-model.mjs");
  const { shirtContact } = await import("../src/shirt-fit.js");
  for (const { top, body } of outfits()) {
    const contact = shirtContact([{ slot: "Tops", id: top }], body === "Male" ? "Rimor" : "Astrid");
    assert.equal(typeof contact, "function", body + " " + top);
  }
});

test("the soccer jersey stays above the waistband in exported idle and stride poses", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = (await poses()).filter(({ label }) =>
    ["Bind", "Crossed idle", "Standing", "Walk", "Run", "Strafe"].includes(label),
  );
  for (const body of ["Female", "Male"]) {
    const model = await capture({ body, top: "Tops-Football", bottom: "Bottoms-004" });
    const scores = sweep(model, frames);
    frames.forEach(({ label, frame }, i) =>
      assert.ok(scores[i] <= 10, body + " " + label + " frame " + frame),
    );
  }
});

test("the Solar racing jersey retains torso skin between its openings", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const model = await capture({
    body: "Female", top: "Tops-115126bfcfd4b272", bottom: "Bottoms-004", torso: true,
  });
  const { pos, tri, uv, png } = model.parts.find(p => p.slot === "Skin");
  const { data, width, height, channels } = decode(png);
  let visible = 0;
  for (let i = 0; i < tri.length; i += 3) {
    const ids = tri.subarray(i, i + 3);
    const avg = (a, stride, offset) =>
      ids.reduce((sum, k) => sum + a[k * stride + offset], 0) / 3;
    const y = avg(pos, 3, 1);
    if (y < 0.9 || y > 1.3 || Math.abs(avg(pos, 3, 0)) > 0.14) continue;
    const col = Math.floor(avg(uv, 2, 0) * width);
    const row = Math.floor(avg(uv, 2, 1) * height);
    if (channels === 3 || data[4 * (row * width + col) + 3] >= 128) visible++;
  }
  // The original blanket mask retained 748 out of 2,042 samples.
  assert.ok(visible >= 1500, "Only " + visible + " torso samples survived");
});

test("full body keeps skin indices and alpha, even under the seamless suit", async () => {
  const skin = async (recipe) => {
    const model = readAvatar(await compose(recipe, lib, load));
    const { doc } = model;
    const node = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
    const mesh = doc.meshes[node.mesh].primitives.find((p) =>
      /_Body_\d+_SKIN/.test(doc.materials[p.material].name));
    const image = decode(imageAt(model, mesh.material));
    return {
      indices: stream(model, mesh.indices).slice(),
      transparent: image.channels === 4 && image.data.some((a, i) => i % 4 === 3 && a < 128),
    };
  };
  for (const base of ["Astrid", "Rimor"]) {
    const p = sculptStarter(base);
    p.tints = {};
    p.wear.Tops = "Tops-115126bfcfd4b272";
    p.wear.Bottoms = "Bottoms-004";
    if (base === "Rimor") p.wear.InnerTop = "InnerTop-Initial_010";
    const reference = await skin({ ...p, outfit: "none", wear: {} });
    const normal = await skin(p);
    assert.ok(normal.transparent || normal.indices.length < reference.indices.length);
    assert.deepEqual(await skin({ ...p, preserveFullBody: true }), {
      indices: reference.indices,
      transparent: false,
    });
    assert.deepEqual(await skin(p), normal, "switching back must restore the fitted export");
    assert.throws(() => validate({ ...p, preserveFullBody: "false" }, lib), /body export/);
  }
});

test("the long open coat keeps the exposed trouser inseam on both rigs", async () => {
  const { capture } = await import("./shirt-model.mjs");
  for (const body of ["Female", "Male"]) {
    const pants = async top => {
      const model = await capture({ body, top, bottom: "Bottoms-004" });
      return model.parts.find(p => p.slot === "Bottoms");
    };
    const reference = await pants("Tops-147");
    const coat = await pants("Tops-Initial_061");
    const faces = new Set();
    for (let i = 0; i < coat.tri.length; i += 3)
      faces.add(coat.tri.subarray(i, i + 3).join(","));
    const scale = body === "Male" ? 1.17 : 1;
    let checked = 0;
    for (let i = 0; i < reference.tri.length; i += 3) {
      const face = reference.tri.subarray(i, i + 3);
      if (!face.every(k => {
        const [x, y, z] = reference.pos.subarray(3 * k, 3 * k + 3);
        return Math.abs(x) < scale * 0.05 && y > scale * 0.68 && y < scale * 0.78 && z > -0.015 * scale;
      })) continue;
      assert.ok(faces.has(face.join(",")), body + " missing inseam " + face);
      checked++;
    }
    assert.ok(checked > 0, body + " inseam samples");
  }
});

test("blazer cuffs survive while the inner shirt stays out of the elbow", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = await poses(true);
  for (const body of ["Female", "Male"]) {
    const scale = body === "Male" ? 1.17 : 1;
    const model = await capture({ body, top: "Tops-123", bottom: "Bottoms-004", arms: true });
    const shirt = model.parts.filter(p => p.slot === "Tops")[2];
    const span = i => Math.abs(shirt.pos[3 * i]) / scale;
    assert.ok(shirt.tri.some(i => span(i) > 0.47), body + " cuffs");
    assert.ok(!shirt.tri.some(i => span(i) > 0.28 && span(i) < 0.39), body + " elbow");
    sweep(model, frames).forEach((score, i) =>
      assert.ok(score <= 10, body + " " + frames[i].label + " contact " + score));
  }
});

test("the lining in both male tie blazers clears the waistband through a stride", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = (await poses()).filter(f => ["Walk", "Run"].includes(f.label));
  for (const top of ["Tops-133", "Tops-134"]) {
    const model = await capture({ body: "Male", top, bottom: "Bottoms-004" });
    const scores = sweep(model, frames);
    for (const [i, f] of frames.entries())
      assert.ok(scores[i] <= 10, top + " " + f.label + " frame " + f.frame);
  }
});

test("shirt fronts stay on their own side when thighs cross in the breathing idle", async () => {
  const clips = JSON.parse(new TextDecoder().decode(await load("motion/index.json")));
  const clip = clips.find((c) => c.id === "kawaii-idle-01");
  const data = new Float32Array((await load("motion/" + clip.id + ".bin")).buffer);
  const stride = (clip.bones.length + Number(clip.offset)) * 4;
  for (const [base, top] of [
    ["Ella", "Tops-Initial_050"],
    ["Ella", "Tops-001"],
    ["Rimor", "Tops-Initial_050"],
  ]) {
    const p = sculptStarter(base);
    p.wear = { Tops: top, Bottoms: "Bottoms-004" };
    p.tints = {};
    const model = readAvatar(await compose(p, lib, load));
    const { doc } = model;
    const body = doc.nodes.find((n) => n.name === "Body");
    const skin = doc.skins[body.skin];
    const binds = bindMatrices(model, skin);
    // Work in pelvis space. Only the two thigh rotations can fold the
    // centre of the hem across itself, regardless of the parent's pose.
    const legs = new Map();
    for (const bone of ["leftUpperLeg", "rightUpperLeg"]) {
      const index = skin.joints.indexOf(doc.extensions.VRMC_vrm.humanoid.humanBones[bone].node);
      const pivot = new Vector3().setFromMatrixPosition(
        new Matrix4().fromArray(binds, index * 16).invert(),
      );
      const rotation = new Quaternion().fromArray(data, 30 * stride + 4 * clip.bones.indexOf(bone));
      legs.set(index, { pivot, rotation });
    }
    const { x: radius, y: height } = legs.values().next().value.pivot;
    let checked = 0;
    for (const q of doc.meshes[body.mesh].primitives) {
      if (doc.materials[q.material].extras?.mazatFabric?.slot !== "Tops") continue;
      const pos = stream(model, q.attributes.POSITION);
      const weights = stream(model, q.attributes.WEIGHTS_0);
      const joints = stream(model, q.attributes.JOINTS_0);
      for (const i of new Set(stream(model, q.indices))) {
        const v = new Vector3().fromArray(pos, i * 3);
        if (v.y > height || v.z < radius || Math.abs(v.x) > radius * 0.7) continue;
        const posed = new Vector3();
        for (let j = i * 4; j < i * 4 + 4; j++) {
          const leg = legs.get(joints[j]);
          const u = v.clone();
          if (leg) u.sub(leg.pivot).applyQuaternion(leg.rotation).add(leg.pivot);
          posed.addScaledVector(u, weights[j]);
        }
        if (Math.abs(v.x) > 0.01)
          assert.ok(posed.x * v.x > 0, `${base} ${top}: ${v.x} crossed to ${posed.x}`);
        else
          assert.ok(posed.z > v.z * 0.8, `${base} ${top}: centre pulled inward`);
        checked++;
      }
    }
    assert.ok(checked > 5, `${base} ${top} sampled ${checked} front vertices`);
  }
});

test("seamless suit takes the masked body surface and keeps its dye channel", async () => {
  const p = sculptStarter("Yvette-Proto");
  p.wear.Tops = "Tops-140";
  p.wear.InnerTop = "InnerTop-Initial_010";
  const key = p.wear.InnerTop + ".0";
  p.tints = { [key]: "#922838" };
  const model = readAvatar(await compose(p, lib, load));
  const { doc } = model;
  const parts =
    doc.meshes[doc.nodes.find((n) => n.name === "Body").mesh].primitives;
  const skin = parts.find((q) => /_Body_/.test(doc.materials[q.material].name));
  const suit = parts.find(
    (q) => doc.materials[q.material].extras?.mazatFabric?.key === key,
  );
  assert.deepEqual(suit.attributes, skin.attributes);
  const vertices = new Set(stream(model, suit.indices));
  assert.ok(vertices.size > 4000);
  const pos = stream(model, skin.attributes.POSITION);
  for (const j of stream(model, skin.indices))
    assert.ok(pos[j * 3 + 1] > 1.299);
  const { data, width, height } = decode(imageAt(model, suit.material));
  const sample = (u, v) =>
    4 * (Math.floor(v * height) * width + Math.floor(u * width));
  assert.equal(data[sample(0.55, 0.248) + 3], 0);
  const arm = sample(0.84, 0.349);
  assert.equal(data[arm + 3], 255);
  assert.ok(data[arm] > 2 * data[arm + 1]);
});
test("both Onyx outfits keep the forearms, wrists and hands visible", async () => {
  for (const id of ["Onepiece-109", "Onepiece-110"]) {
    const row = catalog.find((r) => r.id === id);
    const { data, width, height, channels } = decode(
      await load("pieces/" + row.mask[0]),
    );
    for (const [u, v] of [
      [0.79, 0.36],
      [0.6, 0.08],
      [0.63, 0.14],
      [0.66, 0.79],
    ]) {
      for (const x of [u, 1 - u])
        assert.ok(
          data[
            (Math.floor(v * height) * width + Math.floor(x * width)) * channels
          ] >= 128,
          id,
        );
    }
  }
});
test("butterfly panels follow the skirt on both rigs", async () => {
  const gown = catalog.find((r) => r.id === "Onepiece-112");
  for (const rig of ["Astrid", "Rimor"]) {
    const read = async (part) => {
      const { file, n } = gown.parts[part][rig];
      const buf = await load("pieces/" + file);
      return {
        pos: new Float32Array(buf.buffer, buf.byteOffset, 3 * n),
        joints: new Uint16Array(buf.buffer, buf.byteOffset + 32 * n, 4 * n),
        uv: new Float32Array(buf.buffer, buf.byteOffset + 24 * n, 2 * n),
      };
    };
    const skirt = await read(1);
    for (const part of [0, 2]) {
      const panel = await read(part);
      for (let i = 0; i < panel.pos.length / 3; i++) {
        if (panel.uv[2 * i + 1] < 0.82) continue;
        assert.ok(
          Math.abs(panel.pos[3 * i + 1] - skirt.pos[3 * i + 1]) < 0.035,
        );
        if ([97, 113, 287, 303].includes(Math.round(panel.uv[2 * i] * 400)))
          assert.deepEqual(
            panel.joints.slice(4 * i, 4 * i + 4),
            skirt.joints.slice(4 * i, 4 * i + 4),
          );
      }
    }
  }
});
test("retired robe outfits reopen with separates and without stale fabric edits", () => {
  for (const id of ["Tops-6742d2ec49e19676", "Tops-80d0c92afccac01a"]) {
    assert.ok(!catalog.some((x) => x.id === id));
    const p = normalizeOutfit({
      wear: { Onepiece: id, Shoes: "Shoes-011" },
      tints: { [id + ".1"]: "#aaccee" },
    });
    assert.deepEqual(p.wear, {
      Shoes: "Shoes-011",
      Tops: "Tops-001",
      Bottoms: "Bottoms-118",
    });
    assert.deepEqual(p.tints, {});
  }
});
test("weathering is deterministic, adjustable and preserves alpha", () => {
  const data = new Uint8Array(400*400*4).fill(160);
  const base = encode({width:400,height:400,channels:4,data});
  for (const facePaint of ["camo", "grime"]) {
    const apply = paintStrength => decode(markings(base,{facePaint,paintStrength})).data;
    const full = apply(100);
    assert.deepEqual(apply(0), data);
    assert.deepEqual(apply(undefined), full);
    assert.deepEqual(apply(100), full);
    assert.ok(full.every((v,i)=>i%4!==3 || v===160));
    const delta = a => a.reduce((n,v)=>n+Math.abs(v-160),0);
    assert.ok(delta(full)>delta(apply(50)) && delta(apply(50))>0);
  }
});

test("face gear resolves conflicting slots and preserves independent layers", () => {
  const p = { hat:"ach", optics:"dual", comms:"earpiece", eyewear:"shades",
    eyewearColors:{ primary:"#123456" }, covering:"half", facePaint:"camo", paintStrength:50 };
  assert.throws(() => validateTraits(p));
  fitFaceGear(p, "eyewear");
  assert.equal(p.opticsRaised, true);
  validateTraits(p);
  p.covering = "gas";
  fitFaceGear(p, "covering");
  assert.equal(p.eyewear, undefined);
  assert.equal(p.eyewearColors, undefined);
  p.opticsRaised = false;
  fitFaceGear(p, "optics");
  assert.equal(p.covering, undefined);
  assert.equal(p.comms, "earpiece");
  assert.equal(p.facePaint, "camo");
  validateTraits(p);
  assert.throws(() => validateTraits({covering:"gas", eyewear:"ballistic"}));
  assert.throws(() => validateTraits({coveringColors:{tertiary:"red"}}));
  assert.throws(() => validateTraits({paintStrength:101}));
});

test("face gear exports head and neck anchors, tinted glass and textures", async () => {
  for (const [i, covering] of Object.keys(traits.covering).entries()) {
    const p = sculptStarter(i % 2 ? "Yvette-Proto" : "Rimor");
    p.build = ["Sculpt","Chibi","PS2"][i%3];
    p.covering = covering;
    if (covering !== "gas") p.eyewear = i%2 ? "shades" : "ballistic";
    p.coveringColors = { primary:"#942333" };
    p.facePaint = i%2 ? "grime" : "camo";
    const model = readAvatar(await compose(JSON.parse(JSON.stringify(p)),lib,load));
    const {doc} = model;
    const hair = doc.nodes.find(n => n.name === "Hair" && n.mesh != null);
    const lens = doc.materials.find(m => m.name.endsWith(" lenses"));
    assert.equal(lens.alphaMode, "BLEND");
    assert.ok(lens.pbrMetallicRoughness.baseColorFactor[3] < 1);
    for (const key of p.eyewear ? ["covering","eyewear"] : ["covering"]) {
      const part = doc.meshes[hair.mesh].primitives.find(q =>
        doc.materials[q.material].name === "Mazat · " + traits[key][p[key]]);
      assert.ok(part, p[key]);
      const a = part.attributes;
      const bone = key === "covering" && neckWrap(p) ? "neck" : "head";
      const joint = doc.extensions.VRMC_vrm.humanoid.humanBones[bone].node;
      assert.ok(stream(model,a.POSITION).every(Number.isFinite));
      const weights = stream(model,a.WEIGHTS_0);
      const joints = stream(model,a.JOINTS_0);
      for(let j=0;j<weights.length;j+=4) {
        assert.equal(weights[j],1);
        assert.equal(doc.skins[hair.skin].joints[joints[j]],joint);
      }
    }
  }
});

test("optics and comms stay rigid on the head across styles and saved loadouts", async () => {
  assert.equal(commsFor({ hat: "ach" }), "headset");
  assert.equal(commsFor({ hat: "ach", comms: "none" }), "none");
  assert.equal(commsFor({ hat: "maritime" }), "none");
  assert.throws(() => validateTraits({ optics: "dual" }));
  assert.throws(() => validateTraits({ opticsRaised: "false" }));
  assert.throws(() => validateTraits({ hat: "flight", comms: "headset" }));
  assert.throws(() => validateTraits({ hat: "ach", optics: "unknown" }));
  for (const [i, setup] of [
    { hat: "ach", optics: "dual", comms: "none" },
    { hat: "highcut", optics: "quad", opticsRaised: true },
    { hat: "maritime", optics: "mono", comms: "earpiece" },
    { hat: "covered", optics: "goggles", opticsRaised: true },
    { comms: "headset" },
    { comms: "earpiece" },
  ].entries()) {
    const p = sculptStarter(i % 2 ? "Yvette-Proto" : "Rimor");
    p.build = ["Sculpt", "Chibi", "PS2"][i % 3];
    Object.assign(p, setup);
    validateTraits(p);
    const model = readAvatar(await compose(JSON.parse(JSON.stringify(p)), lib, load));
    const { doc } = model;
    const head = doc.extensions.VRMC_vrm.humanoid.humanBones.head.node;
    const hair = doc.nodes.find(n => n.name === "Hair" && n.mesh != null);
    for (const key of ["optics", "comms"]) {
      const label = traits[key][p[key]];
      if (!label) continue;
      const part = doc.meshes[hair.mesh].primitives.find(q =>
        doc.materials[q.material].name === "Mazat · " + label);
      assert.ok(part, label);
      const a = part.attributes;
      assert.ok(stream(model, a.POSITION).every(Number.isFinite));
      const joints = stream(model, a.JOINTS_0), weights = stream(model, a.WEIGHTS_0);
      for (let j = 0; j < joints.length; j += 4) {
        assert.equal(doc.skins[hair.skin].joints[joints[j]], head);
        assert.equal(weights[j], 1);
      }
    }
    if (p.optics === "goggles")
      assert.equal(doc.materials.find(m => m.name === "Mazat · Goggle lens").alphaMode, "BLEND");
  }
});

test("hats, short cuts and shirts survive head binding and VRM export", async () => {
  assert.throws(() => validateTraits({ hat: "missing" }));
  assert.throws(() => validateTraits({ hatColors: { primary: "red" } }));
  assert.throws(() => validateTraits({ hatColors: { unknown: "#112233" } }));
  const cuts = ["caesar", "quiff", "ivy", "curtains", "tempest", "ronin"];
  const shirts = ["Combat", "Polo", "Oxford", "Henley"];
  for (const [i, hat] of Object.keys(traits.hat).entries()) {
    const p = sculptStarter(i % 2 ? "Yvette-Proto" : "Rimor");
    p.build = ["Sculpt", "Chibi", "PS2"][i % 3];
    p.hat = hat;
    p.hatColors = { primary: "#ba2077" };
    const id = "Tops-" + shirts[i % shirts.length];
    selectPiece(p, "Tops", id, catalog);
    selectPiece(p, "AllHair", i < cuts.length ? "AllHair-" + cuts[i] : bald, catalog);
    const model = readAvatar(await compose(p, lib, load));
    const { doc } = model;
    assert.ok(doc.materials.some(m => m.extras?.mazatFabric?.key?.startsWith(id + ".")), id);
    const head = doc.extensions.VRMC_vrm.humanoid.humanBones.head.node;
    const hair = doc.nodes.find(n => n.name === "Hair" && n.mesh != null);
    const part = doc.meshes[hair.mesh].primitives.find(q =>
      doc.materials[q.material].name.endsWith(traits.hat[hat]));
    assert.ok(part, hat);
    if (hat === "flight") {
      const visor = doc.materials.find(m => m.name === "Mazat · Flight visor");
      assert.equal(visor.alphaMode, "BLEND");
      const alpha = visor.pbrMetallicRoughness.baseColorFactor[3];
      assert.ok(alpha > 0.5 && alpha < 0.9, "pilot visor must stay dark and translucent");
    }
    if (hat === "riot") {
      const shield = doc.materials.find(m => m.name === "Mazat · Riot visor");
      assert.equal(shield.alphaMode, "BLEND");
      const opacity = shield.pbrMetallicRoughness.baseColorFactor[3];
      assert.ok(opacity > 0 && opacity < 0.5, "shield must leave the face visible");
    }
    const uv = stream(model, part.attributes.TEXCOORD_0);
    assert.ok(uv.every(x => x >= 0 && x <= 1), hat + " palette bounds");
    assert.ok(doc.materials[part.material].extensions?.VRMC_materials_mtoon, hat);
    const tex = decode(imageAt(model, part.material));
    assert.deepEqual([...tex.data.slice(0, 3)], [186, 32, 119], hat);
    const a = part.attributes;
    assert.ok(stream(model, a.POSITION).every(Number.isFinite), hat);
    const weights = stream(model, a.WEIGHTS_0);
    const joints = stream(model, a.JOINTS_0);
    assert.ok(joints.length > 0);
    for (let j = 0; j < joints.length; j += 4) {
      assert.equal(doc.skins[hair.skin].joints[joints[j]], head, hat);
      assert.equal(weights[j], 1, hat);
    }
  }
});

test("PS2 preview preserves the clear shield while styling opaque headgear", async () => {
  const { applyMazatStyle } = await import("../src/integration/loader.mjs");
  const { Mesh, MeshBasicMaterial, Scene } = await import("three");
  const scene = new Scene();
  const clear = new MeshBasicMaterial({ transparent: true, opacity: 0.25 });
  const shield = new Mesh(undefined, clear);
  const shell = new Mesh();
  const original = shell.material;
  scene.add(shield, shell);
  applyMazatStyle({ scene }, { asset: { extras: { mazatBuild: "PS2" } } });
  assert.equal(shield.material, clear);
  assert.notEqual(shell.material, original);
  assert.equal(shell.material.vertexColors, true);
});

test("ear color overrides are optional and validated by channel", () => {
  validateTraits({ ears: "deer" });
  validateTraits({
    ears: "cat",
    earColors: { primary: "#142233", tertiary: "#FBCA13" },
  });
  assert.throws(() => validateTraits({ earColors: { shade: "#aaccee" } }));
  assert.throws(() => validateTraits({ earColors: { primary: "blue" } }));
});
test("standalone male tank clears the trouser fronts without flaring", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = (await poses()).filter(({ label }) =>
    ["Bind", "Standing", "Crossed idle", "Walk", "Run"].includes(label),
  );
  for (const [bottom, preserveFullBody] of [
    ["Bottoms-118", false],
    ["Bottoms-118", true],
    ["Bottoms-006", false],
  ]) {
    const model = await capture({ body: "Male", top: null, bottom, preserveFullBody });
    const scores = sweep(model, frames);
    for (const [i, { label }] of frames.entries())
      assert.equal(scores[i], 0, bottom + " " + label + " frame " + i);
    const tank = model.parts.find((p) => p.slot === "Tops");
    let width = 0;
    for (const i of new Set(tank.tri)) {
      const y = tank.pos[3 * i + 1];
      if (y > 0.99 && y < 1.04) width = Math.max(width, Math.abs(tank.pos[3 * i]));
    }
    assert.ok(width > 0 && width < 0.18, bottom + " tank hem " + width);
  }
});

test("male ribbed tank has a high back, covered straps and an open neckline", async () => {
  const { width, height, data } = decode(await load("pieces/ribbed-tank.png"));
  const alpha = (x, y) =>
    data[
      4 *
        (Math.floor((y * height) / 400) * width +
          Math.floor((x * width) / 400)) +
        3
    ];
  for (const [x, y] of [
    [100, 78],
    [300, 78],
    [225, 49],
    [175, 49],
    [281, 58],
    [119, 58],
  ])
    assert.ok(alpha(x, y) > 128, [x, y].join(","));
  assert.ok(alpha(200, 63) < 128);
});

const bun = "AllHair-9d94523aea539770";
const usedMaterials = ({ doc }) =>
  doc.meshes.flatMap((mesh) =>
    mesh.primitives.map((q) => doc.materials[q.material].name),
  );

test("shared bun tile preserves old projects and retired hime reopens as Side braid", () => {
  const coiled = "AllHair-d8ef7bb1655122d1";
  const retired = "AllHair-3ca2030c14e052a4";
  const rows = catalog.filter((r) => [bun, coiled].includes(r.id));
  assert.equal(rows.length, 2);
  assert.deepEqual(hairRack(rows).map((r) => r.id), [bun]);
  assert.deepEqual(hairRack(rows, coiled).map((r) => r.id), [coiled]);
  assert.ok(!catalog.some((r) => r.id === retired));
  const p = normalizeHair({ locks: { AllHair: retired, Base: "Base-001" } });
  assert.deepEqual(p.locks, { AllHair: "AllHair-229", Base: "Base-001" });
  assert.ok(catalog.some((r) => r.id === p.locks.AllHair));
});

test("automatic scalp uses the chosen color and Bald removes both hair layers", async () => {
  const p = sculptStarter("Yvette-Proto");
  p.hair = "Blue";
  selectPiece(p, "AllHair", bun);
  const cap = async () => {
    const model = readAvatar(await compose(p, lib, load));
    const i = model.doc.materials.findIndex((m) => /_HairBack_/.test(m.name));
    return imageAt(model, i);
  };
  const automatic = await cap();
  selectPiece(p, "Base", defaultScalp);
  assert.deepEqual(automatic, await cap());
  const { data } = decode(automatic);
  const a = data.findIndex((v, i) => i % 4 === 3 && v === 255);
  assert.ok(a > 0 && data[a - 1] > data[a - 3]);
  selectPiece(p, "AllHair", bald);
  assert.deepEqual(p.locks, { AllHair: bald });
  for (const build of ["Sculpt", "Chibi", "PS2"]) {
    const model = readAvatar(await compose({ ...p, build }, lib, load));
    assert.ok(model.doc.meshes.every((m) => m.primitives.length));
    assert.ok(!usedMaterials(model).some((n) => /_Hair(Back)?_/.test(n)));
  }
  const dog = readAvatar(await compose({ ...p, ears: "dog" }, lib, load));
  assert.ok(usedMaterials(dog).some((n) => /dog ears/.test(n)));
});

test("PS2 portrait fades across the forehead on both starters", async () => {
  for (const id of ["Rimor", "Yvette-Proto"]) {
    const p = { ...sculptStarter(id), build: "PS2" };
    const model = readAvatar(await compose(p, lib, load));
    const face = model.doc.materials.findIndex((m) => /_Face_.*SKIN/.test(m.name));
    const { data, width, height, channels } = decode(imageAt(model, face));
    const row = Math.floor((124 * height) / 400);
    const stride = width * channels;
    for (let j = row - 2; j <= row + 2; j++) {
      const k = j * stride + channels * Math.floor(width / 2);
      for (let c = 0; c < 3; c++)
        assert.ok(Math.abs(data[k + c] - data[k + c - stride]) < 16, id);
    }
  }
});

test("new starters and templates link brows to hair, imported models keep their brows", async () => {
  const { templates, fromTemplate } = await import("../src/templates.js");
  for (const id of ["Yvette-Proto", "Rimor"]) {
    assert.equal(project(id, true).browColor, "hair");
    assert.equal(sculptStarter(id).browColor, "hair");
  }
  for (const { id } of templates) assert.equal(fromTemplate(id).browColor, "hair", id);
  assert.equal(project("import").browColor, "");
});

test("eyebrow color preserves alpha, follows hair by default and survives VRM export", async () => {
  const p = sculptStarter("Yvette-Proto");
  delete p.browColor; // Pre-picker projects use the original texture.
  assert.throws(() => validate({ ...p, browColor: "red" }, lib), /swatch/);
  const render = async (recipe) => {
    const model = readAvatar(await compose(recipe, lib, load));
    assert.ok(editableParts(model.doc).brows);
    const index = model.doc.materials.findIndex((m) => /_FaceBrow_/.test(m.name));
    return decode(imageAt(model, index)).data;
  };
  function checkColor(data, expected) {
    const peak = [0, 0, 0];
    const low = [255, 255, 255];
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] > 140)
        for (let j = 0; j < 3; j++) {
          peak[j] = Math.max(peak[j], data[i + j]);
          low[j] = Math.min(low[j], data[i + j]);
        }
    assert.deepEqual(low, expected, "Baked dark strokes leaked into tint");
    assert.deepEqual(peak, expected);
  }
  const original = await render(p);
  const custom = await render({ ...p, browColor: "#ef6655" });
  checkColor(custom, [239, 102, 85]);
  const alpha = (data) => data.filter((_, i) => i % 4 === 3);
  assert.deepEqual(alpha(custom), alpha(original));
  assert.deepEqual(await render({ ...p, browColor: "" }), original);
  checkColor(
    await render({ ...p, build: "Chibi", brow: 153, browColor: "#ef6655" }),
    [239, 102, 85],
  );
  const linked = { ...sculptStarter("Rimor"), build: "PS2", brow: 110 };
  for (const hair of ["Red", "Black"]) {
    const hex = lib.hair.find((h) => h.label === hair).color;
    checkColor(await render({ ...linked, hair }), hex.match(/\w\w/g).map((v) => parseInt(v, 16)));
  }
});

test("all library brow textures fit inside each rig's brow triangles", async () => {
  const masks = new Map();
  for (const style of brows) {
    const { data, width, height } = decode(await load("features/brow-" + style + ".png"));
    const visible = [];
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3]) visible.push(i / 4);
    masks.set(style, { visible, width, height });
  }
  for (const rig of Object.keys(lib.rigs)) {
    const model = await loadRig(lib, load, rig, "Face");
    const face = model.doc.meshes[model.doc.nodes.find((n) => n.name === "Face").mesh];
    const q = face.primitives.find((p) =>
      /_FaceBrow_/.test(model.doc.materials[p.material].name),
    );
    const original = model.binary.slice();
    const count = model.doc.accessors[q.indices].count;
    for (const [style, { visible, width, height }] of masks) {
      model.binary.set(original);
      model.doc.accessors[q.indices].count = count;
      fitBrows(model, style);
      const uv = stream(model, q.attributes.TEXCOORD_0);
      const idx = stream(model, q.indices);
      const covered = new Uint8Array(width * height);
      const point = (i) => [uv[i * 2] * width, uv[i * 2 + 1] * height];
      const edge = ([a, b], [c, d], x, y) =>
        (c - a) * (y - b) - (x - a) * (d - b);
      for (let j = 0; j < idx.length; j += 3) {
        const [a, b, c] = Array.from(idx.subarray(j, j + 3), point);
        const left = Math.min(a[0], b[0], c[0]);
        const top = Math.min(a[1], b[1], c[1]);
        for (let y = Math.floor(top) + 0.5; y < Math.max(a[1], b[1], c[1]); y++)
          for (let x = Math.floor(left) + 0.5; x < Math.max(a[0], b[0], c[0]); x++) {
            const s = edge(a, b, x, y), t = edge(b, c, x, y), u = edge(c, a, x, y);
            if (s * t >= 0 && t * u >= 0 && u * s >= 0)
              covered[Math.floor(y) * width + Math.floor(x)] = 1;
          }
      }
      assert.ok(visible.every((i) => covered[i]), rig + " crops brow " + style);
    }
  }
});

test("load-bearing gear is independent, with one vest layer and separate dyes", () => {
  for (const body of ["Male", "Female"]) {
    const p = sculptStarter(body === "Male" ? "Rimor" : "Astrid");
    const equip = (id) => {
      const slot = id.split("-")[0];
      assert.ok(rackEntries(catalog, slot, body).some((r) => r.id === id), id);
      selectPiece(p, slot, id, catalog);
    };
    equip("AccessoryArm-Combat");
    equip("AccessoryShoulder-Pauldrons");
    equip("AccessorySide-Flank");
    equip("AccessoryNeck-Gorget");
    equip("AccessoryWaist-Battle");
    equip("AccessoryWaist-Duty");
    p.tints["AccessoryWaist-Duty.0.tertiary"] = "#778899";
    equip("InnerTop-LoadedCarrier");
    p.tints["InnerTop-LoadedCarrier.0.primary"] = "#c2af93";
    for (const id of ["Outerwear-Slick", "Outerwear-ChestRig", "Outerwear-Police"]) {
      equip(id);
      assert.equal(p.wear.InnerTop, undefined);
      assert.equal(p.tints[id + ".0.primary"], undefined);
      equip("InnerTop-SoftArmor");
      assert.equal(p.wear.Outerwear, undefined);
    }
    assert.equal(p.tints["AccessoryWaist-Duty.0.tertiary"], "#778899");
    assert.equal(p.wear.AccessoryArm, "AccessoryArm-Combat");
    assert.equal(p.wear.AccessoryShoulder, "AccessoryShoulder-Pauldrons");
    assert.equal(p.wear.AccessorySide, "AccessorySide-Flank");
    assert.equal(p.wear.AccessoryNeck, "AccessoryNeck-Gorget");
  }
});

test("a full medical pack tint preserves the crest and cross", async () => {
  const p = sculptStarter("Rimor");
  const id = "AccessoryBack-Medical";
  selectPiece(p, "AccessoryBack", id, catalog);
  p.tints[id + ".0"] = "#193d61";
  const model = readAvatar(await compose(p, lib, load));
  const ix = model.doc.materials.findIndex(m => m.extras?.mazatFabric?.key === id + ".0");
  const actual = decode(imageAt(model, ix));
  const row = catalog.find(r => r.id === id);
  const original = decode(await load("pieces/" + row.parts[0].map));
  const mask = decode(await load("pieces/" + row.zone.file));
  let changed = 0;
  for (let i = 0; i < mask.data.length; i++) {
    const a = i * actual.channels, b = i * original.channels;
    if (actual.data[a] === original.data[b] &&
        actual.data[a+1] === original.data[b+1] &&
        actual.data[a+2] === original.data[b+2]) continue;
    assert.ok(mask.data[i], "dyed a protected region at " + i);
    changed++;
  }
  assert.ok(changed > 100000);
});

test("a bedroll travels with its pack and leaves independent accessories alone", () => {
  for (const base of ["Rimor", "Astrid"]) {
    const p = sculptStarter(base);
    const equip = (id) => selectPiece(p, id.split("-")[0], id, catalog);
    equip("AccessoryArm-Combat");
    equip("AccessoryBand-Band");
    equip("AccessoryNeck-Gorget");
    equip("AccessoryNeck-Tags");
    equip("AccessoryRoll-Mat");
    assert.equal(p.wear.AccessoryBack, "AccessoryBack-Assault");
    const dye = "AccessoryRoll-Mat.0.secondary";
    p.tints[dye] = "#2d3032";
    for (const pack of ["AccessoryBack-Medical", "AccessoryBack-Rucksack"]) {
      equip(pack);
      assert.equal(p.wear.AccessoryBack, pack);
      assert.equal(p.wear.AccessoryRoll, "AccessoryRoll-Mat");
      assert.equal(p.tints[dye], "#2d3032");
    }
    selectPiece(p, "AccessoryBack", "", catalog);
    assert.equal(p.wear.AccessoryRoll, undefined);
    assert.equal(p.tints[dye], undefined);
    assert.equal(p.wear.AccessoryNeck, "AccessoryNeck-Tags");
    assert.equal(p.wear.AccessoryArm, "AccessoryArm-Combat");
    assert.equal(p.wear.AccessoryBand, "AccessoryBand-Band");
  }
});

test("Duty belt selection survives a stale catalog or invalid cached triangle", async (t) => {
  const recipe = sculptStarter("Rimor");
  selectPiece(recipe, "AccessoryWaist", "AccessoryWaist-Duty", catalog);
  const { file, n } = catalog.find(r => r.id === recipe.wear.AccessoryWaist).parts[0].Rimor;
  const path = "pieces/" + file;
  const previous = globalThis.self;
  t.after(() => {
    if (previous === undefined) delete globalThis.self;
    else globalThis.self = previous;
  });
  let fault;
  const messages = [], refreshed = [];
  globalThis.self = { postMessage: msg => messages.push(msg) };
  t.mock.method(globalThis, "fetch", async (url, { cache } = {}) => {
    const request = new URL(url, "http://localhost/assets/worker.js");
    assert.match(request.searchParams.get("rev"), /^[0-9a-f]{16}$/);
    const key = request.pathname.slice("/library/".length);
    const bytes = await load(key);
    if (cache === "reload") refreshed.push(key);
    if (cache !== "reload" && fault === "catalog" && key === "pieces/index.json") {
      const old = JSON.parse(new TextDecoder().decode(bytes));
      old.find(r => r.id === recipe.wear.AccessoryWaist).parts[0].Rimor.n -= 24;
      return new Response(JSON.stringify(old));
    }
    if (key === path && (fault === "persistent" || (fault === "index" && cache !== "reload")))
      new DataView(bytes.buffer, bytes.byteOffset).setUint16(n * 56, n, true);
    return new Response(bytes);
  });
  for (fault of ["catalog", "index", "persistent"]) {
    refreshed.length = messages.length = 0;
    await import("../src/worker.js?duty=" + fault);
    await self.onmessage({ data: { ticket: 1, recipe } });
    assert.deepEqual(refreshed.sort(), [path, "pieces/index.json"].sort());
    assert.equal(messages.length, 1);
    if (fault === "persistent") {
      assert.match(messages[0].error, /wardrobe mesh/);
      continue;
    }
    assert.equal(messages[0].error, undefined);
    const { doc } = readAvatar(messages[0].bytes);
    assert.ok(doc.meshes.some(m => m.primitives.some(p =>
      doc.materials[p.material].extras?.mazatFabric?.key === "AccessoryWaist-Duty.0")));
  }
});

test("loadout parts export as separate, recolorable skinned meshes", async () => {
  for (const [build, base, gear] of [
    ["Sculpt", "Rimor", ["Outerwear-Police", "AccessoryWaist-Duty"]],
    ["Sculpt", "Astrid", ["AccessoryBack-Assault", "AccessoryBand-Band", "AccessoryNeck-Tags"]],
    ["Chibi", "Astrid", ["AccessoryBack-Rucksack", "AccessoryRoll-Mat"]],
    ["PS2", "Rimor", ["AccessoryBack-Medical", "AccessoryRoll-Mat", "AccessoryBand-Band"]],
    ["PS2", "Astrid", ["Outerwear-ChestRig", "AccessoryWaist-Battle"]],
    ["Chibi", "Rimor", ["Outerwear-Slick", "AccessorySide-Flank"]],
    ["Sculpt", "Astrid", ["InnerTop-SoftArmor", "AccessoryNeck-Gorget"]],
  ]) {
    const p = sculptStarter(base);
    p.build = build;
    gear.push("AccessoryShoulder-Pauldrons");
    for (const id of gear) selectPiece(p, id.split("-")[0], id, catalog);
    const model = readAvatar(await compose(p, lib, load));
    const { doc } = model;
    const keys = new Set(doc.materials.map((m) => m.extras?.mazatFabric?.key));
    for (const id of gear) {
      assert.ok(keys.has(id + ".0"), build + " " + id);
      const row = catalog.find((r) => r.id === id);
      assert.equal(row.dyes.length, 3);
      const part = row.parts[0][base];
      const bytes = await load("pieces/" + part.file);
      const start = bytes.byteOffset + part.n * 32;
      const joints = new Uint16Array(bytes.buffer, start, part.n * 4);
      const weights = new Float32Array(bytes.buffer, start + part.n * 8, part.n * 4);
      for (const [lo, hi] of part.mounts)
        for (let i = lo; i < hi; i++) {
          assert.equal(joints[i * 4], joints[lo * 4], id);
          assert.equal(weights[i * 4], 1, id);
        }
    }
  }
});

test("carriers change layers without stacking or losing fabric edits", () => {
  for (const body of ["Male", "Female"]) {
    for (const slot of ["Outerwear", "InnerTop"]) {
      const rack = rackEntries(catalog, slot, body);
      for (const style of ["PlateCarrier", "LoadedCarrier"])
        assert.ok(rack.some((r) => r.id === slot + "-" + style));
    }
  }
  const p = sculptStarter("Rimor");
  selectPiece(p, "Tops", "Tops-Field", catalog);
  selectPiece(p, "Outerwear", "Outerwear-LoadedCarrier", catalog);
  p.tints["Outerwear-LoadedCarrier.0.primary"] = "#426651";
  selectPiece(p, "InnerTop", "InnerTop-LoadedCarrier", catalog);
  assert.equal(p.wear.Outerwear, undefined);
  assert.equal(p.wear.Tops, "Tops-Field");
  assert.equal(p.tints["InnerTop-LoadedCarrier.0.primary"], "#426651");
  selectPiece(p, "Outerwear", "Outerwear-PlateCarrier", catalog);
  assert.equal(p.wear.InnerTop, undefined);
  assert.equal(p.tints["Outerwear-PlateCarrier.0.primary"], "#426651");
  selectPiece(p, "Outerwear", "", catalog);
  assert.equal(p.tints["Outerwear-PlateCarrier.0.primary"], undefined);
});

test("tertiary carrier dye is reserved for magazine inserts and buckles", async () => {
  for (const type of ["Loaded", "Plate"]) {
    const row = catalog.find((r) => r.id === "Outerwear-" + type + "Carrier");
    const { data, width, height } = decode(await load("pieces/" + row.zone.file));
    for (const rig of ["Rimor", "Astrid"]) {
      const { file, n, mounts } = row.parts[0][rig];
      const bytes = await load("pieces/" + file);
      const uv = new Float32Array(bytes.buffer, bytes.byteOffset + 24 * n, 2 * n);
      const hits = new Set();
      for (let i = 0; i < n; i++) {
        const x = Math.floor(width * uv[2 * i]);
        const y = Math.floor(height * uv[2 * i + 1]);
        if (data[y * width + x] !== 3) continue;
        hits.add(mounts.findIndex(([start, end]) => start <= i && i < end));
      }
      // Mounts 0 and 1 are the buckles, 2 the magazine bank, 3 the radio,
      // and 4 the medical kit. No shell or patch vertices should be dyed.
      assert.deepEqual([...hits], type === "Loaded" ? [0, 1, 2] : [0, 1]);
    }
  }
});

test("carrier mounts stay rigid across skinning and live physique changes", async () => {
  for (const [rig, slot, body, preset] of [
    ["Rimor", "Outerwear", "Male", "Muscular"],
    ["Astrid", "InnerTop", "Female", "Hourglass"],
  ]) {
    const p = sculptStarter(rig);
    selectPiece(p, "Tops", slot === "InnerTop" ? "Tops-Field" : "Tops-001", catalog);
    const id = slot + "-LoadedCarrier";
    selectPiece(p, slot, id, catalog);
    let source;
    const model = readAvatar(await compose(p, lib, load, (m) => {
      source = sculptSource(m);
    }));
    const { doc } = model;
    const node = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
    const { attributes } = doc.meshes[node.mesh].primitives.find(
      (q) => doc.materials[q.material].extras?.mazatFabric?.key === id + ".0",
    );
    const pos = stream(model, attributes.POSITION);
    const weights = stream(model, attributes.WEIGHTS_0);
    const joints = stream(model, attributes.JOINTS_0);
    const before = pos.slice();
    resculpt(model, source, body, { preset });
    const groups = source.mounts[id + ".0"];
    assert.equal(groups.length, 5);
    for (const [start, end] of groups) {
      const joint = joints[start * 4];
      assert.match(doc.nodes[doc.skins[node.skin].joints[joint]].name, /Chest$/);
      assert.ok(end > start && end <= pos.length / 3);
      for (let v = start; v < end; v++) {
        assert.equal(joints[v * 4], joint);
        assert.equal(weights[v * 4], 1);
        for (let d = 0; d < 3; d++) {
          const a = start * 3 + d, b = v * 3 + d;
          assert.ok(Math.abs((pos[a] - pos[b]) - (before[a] - before[b])) < 0.000001);
        }
      }
    }
  }
});

test("all undershirt vests include the same black tank lining", () => {
  for (const id of ["PlateCarrier", "LoadedCarrier", "SoftArmor"]) {
    const row = catalog.find(r => r.id === "InnerTop-" + id);
    assert.deepEqual(row.layers, ["5c0fcddca72acd77.png"], id);
  }
  for (const id of ["PlateCarrier", "LoadedCarrier", "Police"])
    assert.deepEqual(catalog.find(r => r.id === "Outerwear-" + id).layers, []);
});

test("trouser cuts keep both copies of the original inseam together", async () => {
  for (const rig of ["Astrid", "Rimor"]) {
    const source = catalog.find(r => r.id === "Bottoms-120").parts[0][rig];
    const readPositions = async (part) => {
      const b = await load("pieces/" + part.file);
      return new Float32Array(b.buffer, b.byteOffset, part.n * 3);
    };
    const block = await readPositions(source);
    for (const id of ["Combat", "Bloused", "Cargo", "Duty"]) {
      const row = catalog.find(r => r.id === "Bottoms-" + id);
      assert.equal(row.dyes.length, 3);
      const pos = await readPositions(row.parts[0][rig]);
      const seen = new Map();
      let checked = 0;
      for (let i = 0; i < block.length; i += 3) {
        if (block[i + 1] > 0.8) continue;
        const key = block.subarray(i, i + 3).join("/");
        const value = pos.subarray(i, i + 3).join("/");
        if (seen.has(key)) {
          assert.equal(value, seen.get(key), rig + " " + id + " seam at " + key);
          checked++;
        }
        seen.set(key, value);
      }
      assert.ok(checked > 10);
    }
  }
});

test("closed boots contain trouser cuffs on both rigs", async () => {
  for (const rig of ["Rimor", "Astrid"]) {
    const p = sculptStarter(rig);
    selectPiece(p, "Bottoms", "Bottoms-001", catalog);
    selectPiece(p, "Shoes", "Shoes-ACU", catalog);
    const model = readAvatar(await compose(p, lib, load));
    const leg = model.doc.meshes.flatMap((m) => m.primitives).find(
      (q) => model.doc.materials[q.material].extras?.mazatFabric?.slot === "Bottoms",
    );
    const pos = stream(model, leg.attributes.POSITION);
    const scale = rig === "Rimor" ? 1.17 : 1;
    const sides = new Set();
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1] / scale;
      if (y < 0.1 || y > 0.18) continue;
      const x = pos[i] / scale, z = pos[i + 2] / scale;
      sides.add(Math.sign(x));
      const radial = Math.hypot(
        Math.abs(x) - (rig === "Rimor" ? 0.073 : 0.076),
        (z + 0.033) / 1.18,
      );
      assert.ok(radial < 0.046, rig + " cuff radius " + radial);
    }
    assert.equal(sides.size, 2);
  }
});

test("duty boot collars and laces stay on the shin when the ankle bends", async () => {
  for (const rig of ["Rimor", "Astrid"]) {
    const p = sculptStarter(rig);
    selectPiece(p, "Bottoms", "Bottoms-Duty", catalog);
    selectPiece(p, "Shoes", "Shoes-Duty", catalog);
    const model = readAvatar(await compose(p, lib, load));
    const mesh = model.doc.meshes.findIndex(m => m.primitives.some(
      q => model.doc.materials[q.material].extras?.mazatFabric?.key === "Shoes-Duty.0"
    ));
    assert.ok(mesh >= 0);
    const shoe = model.doc.meshes[mesh].primitives.find(
      q => model.doc.materials[q.material].extras?.mazatFabric?.key === "Shoes-Duty.0"
    );
    const skin = model.doc.skins[model.doc.nodes.find(n => n.mesh === mesh).skin];
    const pos = stream(model, shoe.attributes.POSITION);
    const joints = stream(model, shoe.attributes.JOINTS_0);
    const weights = stream(model, shoe.attributes.WEIGHTS_0);
    const bones = new Set();
    const scale = rig === "Rimor" ? 1.17 : 1;
    let high = 0;
    for (let i=0; i<pos.length/3; i++) {
      const upper = pos[3*i+1] > 0.165*scale;
      if (upper) high++;
      for(let j=i*4; j<i*4+4; j++) {
        if (!weights[j]) continue;
        const bone = model.doc.nodes[skin.joints[joints[j]]].name;
        if (upper) assert.match(bone, /LowerLeg/, rig + " shaft bound to " + bone);
        bones.add(bone);
      }
    }
    assert.ok(high>100);
    for (const side of ["L","R"])
      for(const name of ["LowerLeg","Foot","ToeBase"])
        assert.ok(bones.has("J_Bip_"+side+"_"+name), rig+" missing "+name);
  }
});

test("legacy OCP trousers keep their material and dyes on the bloused cut", () => {
  const old = {
    wear: { Bottoms: "Bottoms-OCP", Tops: "Tops-OCP" },
    tints: { "Bottoms-OCP.0.primary": "#abd012", "Tops-OCP.0": "#010101" },
    textures: { "Bottoms-OCP.0": "custom" },
  };
  const next = normalizeOutfit(old);
  assert.equal(next.wear.Bottoms, "Bottoms-Bloused");
  assert.deepEqual(next.tints, { "Bottoms-Bloused.0.primary": "#abd012", "Tops-OCP.0": "#010101" });
  assert.deepEqual(next.textures, { "Bottoms-Bloused.0": "custom" });
  assert.equal(old.wear.Bottoms, "Bottoms-OCP");
  assert.ok(!catalog.some(r => r.id === "Bottoms-OCP"));
});

test("the three OCP zones tint independently on the exported shirt, trousers and pack", async () => {
  const p = sculptStarter("Rimor");
  for (const id of [
    "Tops-OCP",
    "Bottoms-Bloused",
    "AccessoryBack-Assault",
    "Shoes-ACU",
    "AccessoryArm-Combat",
    "AccessoryLeg-Knee",
    "Outerwear-LoadedCarrier",
  ]) {
    const row = catalog.find((r) => r.id === id);
    selectPiece(p, row.slot, id, catalog);
    assert.equal(row.dyes.length, 3, id);
    if (["Tops-OCP", "Bottoms-Bloused", "AccessoryBack-Assault"].includes(id))
      row.dyes.forEach(({ key }, i) => {
        p.tints[key] = ["#ff0000", "#00ff00", "#0000ff"][i];
      });
  }
  p.hat = "ach";
  const model = readAvatar(await compose(p, lib, load));
  for (const id of Object.values(p.wear)) {
    if (id.startsWith("Inner")) continue;
    const ix = model.doc.materials.findIndex(
      (m) => m.extras?.mazatFabric?.key === id + ".0",
    );
    assert.ok(ix >= 0, id);
    assert.ok(model.doc.materials[ix].extensions.VRMC_materials_mtoon);
    if (!["Tops-OCP", "Bottoms-Bloused", "AccessoryBack-Assault"].includes(id)) continue;
    const row = catalog.find((r) => r.id === id);
    const atlas = decode(imageAt(model, ix)),
      zone = decode(await load("pieces/" + row.zone.file));
    const hits = [0, 0, 0];
    for (let i = 0; i < zone.data.length; i++) {
      const k = zone.data[i] - 1,
        j = i * atlas.channels;
      if (
        k >= 0 &&
        atlas.data[j + k] > atlas.data[j + ((k + 1) % 3)] + 50 &&
        atlas.data[j + k] > atlas.data[j + ((k + 2) % 3)] + 50
      )
        hits[k]++;
    }
    for (const count of hits)
      assert.ok(count > 1000, id + " " + hits.join("/"));
  }
});

test("uniforms are available on both rigs and the flight suit replaces separates", async () => {
  const { uniforms } = await import("./uniforms.mjs");
  for (const [cut, slot] of uniforms) {
    const id = slot + "-" + cut;
    for (const rig of ["Rimor", "Astrid"]) {
      const row = rackEntries(catalog, slot, rig).find((r) => r.id === id);
      assert.ok(row, id);
      if (slot === "InnerTop") {
        assert.equal(row.dyes[0].key, id + ".layer");
        continue;
      }
      assert.equal(row.dyes.length, 3, id);
      const { n, count, file } = row.parts[0][rig];
      const mesh = await load("pieces/" + file);
      assert.equal(mesh.byteLength, n * 56 + count * 2);
      const indices = new Uint16Array(mesh.buffer, mesh.byteOffset + n * 56, count);
      assert.ok(indices.every((i) => i < n), id);
      if (slot === "Tops") {
        // A bad cuff offset can create long spikes despite valid indices and weights.
        const pos = new Float32Array(mesh.buffer, mesh.byteOffset, 3 * n);
        for (let i = 0; i < count; i++) {
          const a = indices[i] * 3;
          const b = indices[i % 3 === 2 ? i - 2 : i + 1] * 3;
          const edge = Math.hypot(pos[a] - pos[b], pos[a+1] - pos[b+1], pos[a+2] - pos[b+2]);
          assert.ok(edge < 0.12, file + " stretched triangle at " + i);
        }
      }
    }
    if (slot !== "InnerTop") {
      const zones = decode(await load("pieces/" + catalog.find((r) => r.id === id).zone.file)).data;
      for (const dye of [1, 2, 3]) assert.ok(zones.includes(dye), id);
    }
  }
  const p = sculptStarter("Rimor");
  const equip = (id) => selectPiece(p, id.split("-")[0], id, catalog);
  equip("InnerTop-Service");
  equip("Tops-Patrol");
  equip("Bottoms-Duty");
  equip("Onepiece-Aviator");
  assert.equal(p.wear.Tops, undefined);
  assert.equal(p.wear.Bottoms, undefined);
  assert.equal(p.wear.InnerTop, "InnerTop-Service");
  equip("Tops-Shell");
  assert.equal(p.wear.Onepiece, undefined);
  assert.ok(p.wear.Bottoms);
});

test("field shirts use circular, uniformly weighted fasteners on both rigs", async () => {
  for (const cut of ["OCP", "Uniform", "Patrol"]) {
    const row = catalog.find((r) => r.id === "Tops-" + cut);
    for (const rig of ["Astrid", "Rimor"]) {
      const { file, n } = row.parts[0][rig];
      const bytes = await load("pieces/" + file);
      const pos = new Float32Array(bytes.buffer, bytes.byteOffset, 3 * n);
      const uv = new Float32Array(bytes.buffer, bytes.byteOffset + n * 24, 2 * n);
      const bindings = new Uint16Array(bytes.buffer, bytes.byteOffset + n * 32, 4 * n);
      const weights = new Float32Array(bytes.buffer, bytes.byteOffset + n * 40, 4 * n);
      let buttons = 0;
      for (let i = 0; i < n; i++) {
        if (uv[2*i] !== 0.5 || uv[2*i+1] !== 0.75) continue;
        buttons++;
        const ring = [];
        for (let j = i + 1; j <= i + 16; j++) {
          for (const a of [bindings, weights])
            assert.deepEqual(a.subarray(i*4,i*4+4), a.subarray(j*4,j*4+4));
          ring.push(Math.hypot(...[0,1,2].map(k => pos[3*j+k]-pos[3*i+k])));
        }
        assert.ok(Math.max(...ring) - Math.min(...ring) < 1e-6, file);
      }
      assert.equal(buttons, cut === "Patrol" ? 10 : 7, file);
    }
  }
});

test("weather mantles cover both horizontal sleeves and follow each upper arm", async () => {
  for (const rig of ["Rimor", "Astrid"]) {
    const { doc } = JSON.parse(new TextDecoder().decode(await load(lib.rigs[rig])));
    const body = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
    const bones = doc.skins[body.skin].joints.map((i) => doc.nodes[i].name);
    const scale = rig === "Rimor" ? 1.17 : 1;
    for (const id of ["Outerwear-Rain", "Outerwear-Ghillie"]) {
      const { file, n, count } = catalog.find((r) => r.id === id).parts[0][rig];
      const { buffer, byteOffset: offset } = await load("pieces/" + file);
      const pos = new Float32Array(buffer, offset, n * 3);
      const joints = new Uint16Array(buffer, offset + n * 32, n * 4);
      const weights = new Float32Array(buffer, offset + n * 40, n * 4);
      const indices = new Uint16Array(buffer, offset + n * 56, count);
      const vertices = Array.from({ length: n }, (_, i) =>
        new Vector3().fromArray(pos, 3 * i).divideScalar(scale),
      );
      // Shoot up from inside the sleeve. Cloth must span the arm, not
      // merely end before it, and the hit must move with the correct arm.
      const ray = new Ray(new Vector3(), new Vector3(0, 1, 0));
      const hit = new Vector3();
      for (const sign of [-1, 1]) {
        const arm = bones.indexOf(sign > 0 ? "J_Bip_L_UpperArm" : "J_Bip_R_UpperArm");
        // The shoulder blends with the chest. The elbow moves mostly with the arm.
        const follows = (i, minWeight) => {
          for (let j = i * 4; j < i * 4 + 4; j++)
            if (joints[j] === arm && weights[j] >= minWeight) return true;
          return false;
        };
        for (const x of [0.25, 0.30]) {
          for (const z of [-0.055, 0, 0.03]) {
            ray.origin.set(sign * x, 1.24, z);
            let covered = false;
            for (let i = 0; i < count; i += 3) {
              const a = indices[i], b = indices[i + 1], c = indices[i + 2];
              if (!ray.intersectTriangle(vertices[a], vertices[b], vertices[c], false, hit))
                continue;
              if (hit.y > 1.285 && [a, b, c].every((i) => follows(i, x < 0.3 ? 0.15 : 0.5))) {
                covered = true;
                break;
              }
            }
            assert.ok(covered, file + " missing arm coverage at " + ray.origin.toArray());
          }
        }
      }
    }
  }
});

test("muscular shoulders do not inflate the cloth above a combat sleeve", async () => {
  for (const id of ["Outerwear-Rain", "Outerwear-Ghillie"]) {
    const project = sculptStarter("Rimor");
    project.sculpt = { preset: "Muscular" };
    selectPiece(project, "Tops", "Tops-Combat", catalog);
    selectPiece(project, "Outerwear", id, catalog);
    const model = readAvatar(await compose(project, lib, load));
    const primitives = model.doc.meshes.flatMap((mesh) => mesh.primitives);
    function crest(key, side) {
      const part = primitives.find((p) =>
        model.doc.materials[p.material].extras?.mazatFabric?.key === key + ".0",
      );
      const positions = stream(model, part.attributes.POSITION);
      let peak = -Infinity;
      for (const i of stream(model, part.indices)) {
        const x = side * positions[i * 3];
        if (x > 0.26 && x < 0.34)
          peak = Math.max(peak, positions[i * 3 + 1]);
      }
      assert.ok(Number.isFinite(peak), key + " missing upper arm");
      return peak;
    }
    for (const side of [-1, 1]) {
      const gap = crest(id, side) - crest("Tops-Combat", side);
      assert.ok(gap > 0 && gap < 0.05, id + " shoulder clearance " + gap);
    }
  }
});

test("camouflage prints cover all five cuts with three independent dye zones", async () => {
  for (const id of printCuts) {
    const row = catalog.find((r) => r.id === id);
    const zone = decode(await load("pieces/" + row.zone.file));
    const signatures = new Set();
    for (const key of Object.keys(prints)) {
      const mask = decode(await load(printFile(id, key)));
      assert.equal(mask.width, zone.width);
      assert.equal(mask.height, zone.height);
      const counts = [0, 0, 0, 0];
      for (let i = 0; i < mask.data.length; i += 17) counts[mask.data[i] & 3]++;
      assert.ok(counts.every((n) => n > 10), id + " " + key);
      signatures.add(counts.join("/"));
    }
    assert.equal(signatures.size, Object.keys(prints).length);
  }
});

test("printed uniforms export recolored fabric and retain prints only on equipped pieces", async () => {
  const p = sculptStarter("Astrid");
  selectPiece(p, "Tops", "Tops-OCP", catalog);
  selectPiece(p, "Bottoms", "Bottoms-Bloused", catalog);
  p.hat = "boonie";
  setPrint(p, "hat", "tiger");
  setPrint(p, "Tops-OCP", "tiger");
  setPrint(p, "Bottoms-Bloused", "arctic");
  p.tints["Tops-OCP.0.secondary"] = "#ee2244";
  const model = readAvatar(await compose(p, lib, load));
  const ix = model.doc.materials.findIndex(
    (m) => m.extras?.mazatFabric?.key === "Tops-OCP.0",
  );
  const atlas = decode(imageAt(model, ix));
  const mask = decode(await load(printFile("Tops-OCP", "tiger")));
  const pixel = mask.data.findIndex((code, i) =>
    code === (40 * 4 + 2) && atlas.data[atlas.channels * i + 3] === 255,
  );
  assert.ok(pixel >= 0);
  const j = pixel * atlas.channels;
  assert.deepEqual([...atlas.data.slice(j, j + 3)], [238, 34, 68]);
  selectPiece(p, "Tops", "Tops-Polo", catalog);
  assert.deepEqual(p.patterns, { hat: "tiger", "Bottoms-Bloused": "arctic" });
  setPrint(p, "hat", "");
  setPrint(p, "Bottoms-Bloused", "");
  assert.equal(p.patterns, undefined);
  assert.throws(() => validate({ ...p, patterns: { "Tops-OCP": "../bad" } }, lib));
});

test("new male starters keep a white ribbed tank underneath a shirt", () => {
  for (const p of [project("Rimor", true), sculptStarter("Rimor")]) {
    for (const top of ["Tops-Patrol", "Tops-Initial_051", null]) {
      selectPiece(p, "Tops", top, catalog);
      assert.equal(p.wear.InnerTop, "InnerTop-003");
      assert.equal(p.tints["InnerTop-003.layer"], "#ffffff");
    }
  }
  assert.equal(cutName(catalog.find(r => r.id === "Tops-Initial_051")), "Loose cardigan");
});

test("retired tops fall back without changing other layers or dyes", () => {
  for (const id of ["Tops-Compression", "Tops-Rib", "Tops-Halter", "Tops-157"]) {
    assert.ok(!catalog.some(row => row.id === id));
    const p = sculptStarter("Rimor");
    const saved = {
      ...p, wear: { ...p.wear, Tops: id },
      tints: { ...p.tints, [id + ".0.primary"]: "#334455" },
      textures: { [id + ".0"]: "old artwork" },
    };
    const next = normalizeOutfit(saved);
    const fallback = id === "Tops-157" ? "Tops-Initial_050" : "Tops-Initial_1001";
    assert.deepEqual(next.wear, { ...p.wear, Tops: fallback });
    assert.deepEqual(next.tints, p.tints);
    assert.deepEqual(next.textures, {});
    assert.equal(saved.wear.Tops, id);
  }
});

test("urban tops have finite geometry, usable dye zones and a tile on both rigs", async () => {
  const { tops } = await import("./urban-tops.mjs");
  for (const [cut, label] of tops) {
    const id = "Tops-" + cut;
    const row = catalog.find((r) => r.id === id);
    assert.equal(row.label, label);
    assert.equal(row.dyes.length, 3);
    const zones = decode(await load("pieces/" + row.zone.file));
    const map = decode(await load(lib.solar[row.parts[0].map]));
    assert.deepEqual([zones.width, zones.height], [map.width, map.height]);
    assert.ok((await load("pieces/" + id + ".webp")).length > 0);
    for (const rig of ["Rimor", "Astrid"]) {
      assert.ok(rackEntries(catalog, "Tops", rig).includes(row), id);
      const { file, n, count } = row.parts[0][rig];
      const bytes = await load("pieces/" + file);
      assert.equal(bytes.byteLength, n * 56 + count * 2);
      const floats = new Float32Array(bytes.buffer, bytes.byteOffset, 8 * n);
      assert.ok(floats.every(Number.isFinite), file);
      const indices = new Uint16Array(
        bytes.buffer,
        bytes.byteOffset + 56 * n,
        count,
      );
      if (cut === "Cutoff") {
        // Both sleeve islands should be completely removed, including the
        // small cap triangles that overlap the hood region in the atlas.
        for (let i = 0; i < n; i++)
          assert.ok(Math.abs(floats[3 * i]) < (rig === "Rimor" ? 0.2 : 0.19));
      }
      if (cut === "Diamond") {
        // Each button is a 16-sided disk with three rings and a center.
        for (let i = n - 6 * 49; i < n; i += 49)
          assert.ok(Math.abs(floats[3 * i]) < 0.002, "Off-center placket button");
      }
      // Thin piping and printed accents can fall between vertices.
      const used = new Set();
      assert.ok(indices.every((i) => i < n));
      for (let k = 0; k < indices.length && used.size < 3; k += 3) {
        const [a, b, c] = indices.subarray(k, k + 3).map((i) => 2 * i);
        const tex = floats.subarray(6 * n);
        for (let x = 0; x <= 8; x++)
          for (let y = 0; y <= 8 - x; y++) {
            const at = (d) =>
              (tex[a + d] * x + tex[b + d] * y + tex[c + d] * (8 - x - y)) / 8;
            const u = Math.min(
              zones.width - 1,
              Math.floor(at(0) * zones.width),
            );
            const v = Math.min(
              zones.height - 1,
              Math.floor(at(1) * zones.height),
            );
            used.add(zones.data[v * zones.width + u]);
          }
      }
      for (const dye of [1, 2, 3])
        assert.ok(used.has(dye), file + " missing dye " + dye);
    }
  }
});

test("the off-shoulder binding stays near the skin on both sculpted rigs", async () => {
  for (const base of ["Astrid", "Rimor"]) {
    const project = sculptStarter(base);
    project.sculpt = { preset: base === "Rimor" ? "Muscular" : "Athletic" };
    selectPiece(project, "Tops", "Tops-Bardot", catalog);
    const model = readAvatar(await compose(project, lib, load));
    const parts = model.doc.meshes.flatMap((m) => m.primitives);
    const mat = (p) => model.doc.materials[p.material];
    const skin = parts.find((p) => mat(p).name.includes("_Body_00_SKIN"));
    const sweater = parts.find(
      (p) => mat(p).extras?.mazatFabric?.key === "Tops-Bardot.0",
    );
    const body = stream(model, skin.attributes.POSITION);
    const indices = stream(model, skin.indices);
    const cloth = stream(model, sweater.attributes.POSITION);
    const uv = stream(model, sweater.attributes.TEXCOORD_0);
    const faces = [];
    for (let i = 0; i < indices.length; i += 3) {
      const vertices = Array.from(indices.subarray(i, i + 3), (j) =>
        new Vector3().fromArray(body, 3 * j),
      );
      if (vertices.some((v) => v.y > 1.1 && Math.abs(v.x) < 0.35))
        faces.push(new Triangle(...vertices));
    }
    const q = new Vector3(),
      point = new Vector3();
    let maxGap = 0,
      samples = 0;
    for (const i of new Set(stream(model, sweater.indices))) {
      // Upper edge of the ribbed binding island, including both sleeves.
      if (uv[2 * i] !== 14 / 1024 || uv[2 * i + 1] !== 700 / 1024) continue;
      point.fromArray(cloth, 3 * i);
      let gap = Infinity;
      for (const face of faces)
        gap = Math.min(
          gap,
          face.closestPointToPoint(point, q).distanceTo(point),
        );
      maxGap = Math.max(maxGap, gap);
      samples++;
    }
    assert.ok(samples > 50);
    assert.ok(maxGap < 0.012, base + " opening clearance " + maxGap);
  }
});

test("hoods can fit a bald character without a hair mesh", async () => {
  for (const id of ["Outerwear-Ghillie", "Outerwear-Rain"]) {
    const p = sculptStarter("Rimor");
    p.locks = { AllHair: bald };
    selectPiece(p, "Outerwear", id, catalog);
    const { doc } = readAvatar(await compose(p, lib, load));
    assert.ok(doc.materials.some(m => m.extras?.mazatFabric?.key === id + ".0"));
  }
});

test("patrol cap keeps the embroidered mark when changing camouflage", async () => {
  const p = sculptStarter("Rimor");
  p.hat = "patrol";
  async function atlas() {
    const model = readAvatar(await compose(p, lib, load));
    const i = model.doc.materials.findIndex(m => m.name === "Mazat · Patrol cap");
    const texture = decode(imageAt(model, i));
    assert.equal(texture.width, 512);
    return texture.data;
  }
  const base = await atlas();
  setPrint(p, "hat", "arctic");
  const winter = await atlas();
  const split = base.length / 2;
  assert.notDeepEqual(base.subarray(split), winter.subarray(split));
  // The patch's colours may change. Its light logo must survive both palettes.
  for (const data of [base, winter]) {
    let light = 0, dark = 0;
    const channels = data.length / (512 * 512);
    for (let y = 128; y < 256; y++)
      for (let x = 192; x < 320; x++) {
        const r = data[channels * (512 * y + x)];
        if (r > 150) light++;
        if (r < 90) dark++;
      }
    assert.ok(light > 1000 && dark > 1000);
  }
});

test("both denim finishes export independent fabric, belt and buckle colors", async () => {
  for (const id of ["Bottoms-Initial_010", "Bottoms-004"]) {
    const p = sculptStarter("Astrid");
    selectPiece(p, "Bottoms", id, catalog);
    assert.equal(p.tints[id + ".0"], undefined, "keep the authored belt and buckle on selection");
    for (const [i, channel] of ["primary", "secondary", "tertiary"].entries())
      p.tints[id + ".0." + channel] = ["#ed1515", "#15ed15", "#1515ed"][i];
    const model = readAvatar(await compose(p, lib, load));
    const ix = model.doc.materials.findIndex(m => m.extras?.mazatFabric?.key === id + ".0");
    const atlas = decode(imageAt(model, ix));
    assert.equal(atlas.width, 2048);
    for (const [i, [u,v]] of [[350,350], [342,75], [485,70]].entries()) {
      const j = (2 * v * atlas.width + 2 * u) * atlas.channels;
      const rgb = atlas.data.slice(j, j + 3);
      assert.ok(rgb[i] > 185 && rgb[(i+1)%3] < 70, id + " at " + u + "," + v + " " + rgb);
      if (atlas.channels === 4) assert.equal(atlas.data[j+3], 255);
    }
  }
});

test("an armband follows the visible sleeve and shrinks on the bare arm", async () => {
  const p = sculptStarter("Rimor");
  selectPiece(p, "Tops", null, catalog);
  selectPiece(p, "InnerTop", null, catalog);
  selectPiece(p, "AccessoryBand", "AccessoryBand-Band", catalog);
  async function circumference() {
    const { doc } = readAvatar(await compose(p, lib, load));
    const band = doc.meshes.flatMap(m => m.primitives).find(prim =>
      doc.materials[prim.material].extras?.mazatFabric?.key === "AccessoryBand-Band.0");
    const { min, max } = doc.accessors[band.attributes.POSITION];
    return Math.PI * (max[1] - min[1] + max[2] - min[2]) / 2;
  }
  const bare = await circumference();
  selectPiece(p, "Tops", "Tops-OCP", catalog);
  const dressed = await circumference();
  assert.ok(dressed > bare + 0.01, "sleeve " + dressed + " bare " + bare);
});
