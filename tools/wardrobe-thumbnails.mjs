// Run from the project root with Playwright + Chrome available. Pass the
// piece IDs to render, e.g. node tools/wardrobe-thumbnails.mjs Tops-Bardot hat-patrol
import { createRequire } from "node:module";
import fs from "node:fs";
import { createServer } from "vite";
import { sculptStarter } from "../src/catalog.js";
import { traits } from "../src/traits.js";
import { compose } from "../src/compose.js";
import { selectPiece } from "../src/pieces.js";
const { chromium } = createRequire(import.meta.url)("playwright");
const load = (file) =>
  new Uint8Array(fs.readFileSync("public/library/" + file));
const read = (file) =>
  JSON.parse(fs.readFileSync("public/library/" + file, "utf8"));
const lib = read("index.json"),
  catalog = read("pieces/index.json");
const ids = process.argv.slice(2);
if (!ids.length) throw Error("Choose one or more garment or equipment IDs");
let data;
const app = await createServer({
  configFile: false,
  appType: "custom",
  publicDir: false,
  server: { host: "127.0.0.1", watch: null, hmr: false },
  optimizeDeps: { entries: [] },
  logLevel: "error",
});
app.middlewares.use("/model.vrm", (_, res) => {
  res.writeHead(200, { "Content-Type": "model/gltf-binary" });
  res.end(data);
});
app.middlewares.use("/tile", (_, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end("<!doctype html><title>Wardrobe</title>");
});
await app.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto(app.resolvedUrls.local[0] + "tile");
  await page.evaluate(async () => {
    const T = await import("/node_modules/three/build/three.module.js"),
      { GLTFLoader } = await import(
        "/node_modules/three/examples/jsm/loaders/GLTFLoader.js"
      ),
      { VRMLoaderPlugin, VRMUtils } = await import(
        "/node_modules/@pixiv/three-vrm/lib/three-vrm.module.js"
      ),
      { studioLights, applyMazatStyle } = await import(
        "/src/integration/loader.mjs"
      );
    const loader = new GLTFLoader().register((p) => new VRMLoaderPlugin(p));
    const r = new T.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: true,
    });
    r.setSize(800, 800);
    window.render = async ({ id, key, label, layer, portrait }) => {
      const gloves = id === "AccessoryArm-Combat";
      const neck = [
        "AccessoryNeck-Gorget",
        "covering-gaiter",
        "covering-scarf",
      ].includes(id);
      const pair = ["AccessoryShoulder", "AccessorySide"].includes(key);
      const belt = key === "AccessoryWaist";
      const gltf = await loader.loadAsync("/model.vrm?id=" + id),
        v = gltf.userData.vrm;
      applyMazatStyle(v, gltf.parser.json);
      const scene = new T.Scene();
      scene.add(...studioLights(), v.scene);
      for (const side of ["left", "right"]) {
        const arm = v.humanoid.getNormalizedBoneNode(side + "UpperArm");
        arm.rotation.z = gloves
          ? 0
          : (side === "left" ? -1 : 1) * (key === "AccessoryArm" ? 0.26 : 1.18);
      }
      v.update(0);
      v.scene.updateMatrixWorld(true);
      const targets = [],
        face = [];
      // Only include primitives belonging to this catalog entry. A second
      // material may carry outlines, visor glass or tinted lenses.
      v.scene.traverse((o) => {
        if (!o.isMesh) return;
        const { meshes, primitives } = gltf.parser.associations.get(o) || {};
        const doc = gltf.parser.json;
        const index = doc.meshes[meshes]?.primitives[primitives]?.material;
        const mat = doc.materials[index],
          name = mat?.name ?? "";
        o.visible = layer
          ? name.includes("_Body_00_SKIN")
          : !!mat?.extras?.mazatFabric?.key?.startsWith(id + ".") ||
            (!!label &&
              (name.startsWith("Mazat · " + label) ||
                (id === "hat-riot" && name.includes("Riot visor")) ||
                (id === "optics-goggles" && name.includes("Goggle lens"))));
        if (o.visible) targets.push(o);
        if (portrait) {
          if (
            /_Face_\d+_SKIN/.test(name) ||
            (key === "optics" && name.endsWith("High-cut tactical helmet"))
          )
            face.push(o);
          o.visible = true;
        }
        if (gloves && name.includes("_Body_00_SKIN")) o.visible = true;
      });
      if (!targets.length)
        throw Error(
          id + ": no geometry " + gltf.parser.json.materials.map((m) => m.name),
        );
      targets.push(...face);
      if (layer) {
        const map = await new T.TextureLoader().loadAsync(layer);
        map.flipY = false;
        map.colorSpace = T.SRGBColorSpace;
        for (const o of targets)
          o.material = new T.MeshBasicMaterial({
            map,
            alphaTest: 0.5,
            side: T.DoubleSide,
          });
      }
      const angle = portrait
        ? key === "comms"
          ? 1.18
          : 0.53
        : gloves
          ? 0
          : pair
            ? 1.18
            : belt
              ? 0.48
              : neck
                ? 0.62
                : key === "AccessoryBand"
                  ? 1.32
                  : key === "AccessoryBack"
                  ? 2.64
                  : key === "Shoes"
                    ? 1.05
                    : key === "AccessoryArm"
                      ? 0.84
                      : key === "covering" || key === "eyewear"
                        ? 0.32
                        : key.startsWith("Accessory") || key === "Outerwear"
                          ? 0.36
                          : 0.08;
      const tilt = portrait
        ? 0.12
        : gloves
          ? 50
          : pair
            ? 0.26
            : belt
              ? 0.68
              : neck
                ? 0.46
                : key === "AccessoryArm"
                  ? 1.45
                  : key === "Shoes" || key === "eyewear"
                    ? 0.19
                    : 0.09;
      const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
      cam.position
        .set(Math.sin(angle), tilt, Math.cos(angle))
        .normalize()
        .multiplyScalar(5);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      const halves = [new T.Box3(), new T.Box3()];
      const cropFloor = {
        "Tops-115126bfcfd4b272": 1.215,
        "Tops-49d69e9e862956a6": 1.215,
        "Tops-148": 1.07,
        "Tops-152": 1.14,
        "Tops-0e27d05e7afe4cfb": 1.14,
        "Tops-029": 1.09,
      }[id] ?? -Infinity;
      const box = new T.Box3(),
        pt = new T.Vector3();
      for (const o of targets) {
        for (const i of new Set(o.geometry.index.array)) {
          // Ignore the transparent lower leg on the cropped trouser block.
          if (id === "Bottoms-153" && o.geometry.attributes.uv.getY(i) > 0.8) continue;
          // Cropped textures can extend over a much longer, invisible mesh.
          if (o.geometry.attributes.position.getY(i) < cropFloor) continue;
          o.getVertexPosition(i, pt).applyMatrix4(o.matrixWorld);
          if (gloves || pair) {
            const side = Number(pt.x > 0);
            const point = pt.clone();
            if (pair && !side) point.x *= -1;
            halves[side].expandByPoint(
              point.applyMatrix4(cam.matrixWorldInverse),
            );
          } else if (key === "AccessoryArm" && pt.x < 0) continue;
          if (layer && (pt.y < 1 || pt.y > 1.55 || Math.abs(pt.x) > 0.27))
            continue;
          box.expandByPoint(pt.applyMatrix4(cam.matrixWorldInverse));
        }
      }
      const size = box.getSize(pt),
        w = Math.max(size.x, size.y) * (portrait ? 0.535 : 0.56),
        center = box.getCenter(new T.Vector3());
      cam.left = center.x - w;
      cam.right = center.x + w;
      cam.top = center.y + w;
      cam.bottom = center.y - w;
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      if (gloves || pair) {
        // Photograph left and right separately at the same scale. Turn
        // toward the outside of each pad, and put both glove thumbs out.
        const half = Math.max(
          ...halves.map((b) => {
            const d = b.getSize(pt);
            return gloves
              ? Math.max(d.x * 0.71, d.y * 1.13)
              : Math.max(d.x * 1.17, d.y * 0.55);
          }),
        );
        for (let j = 0; j < 2; j++) {
          const sign = j ? 1 : -1;
          const center = halves[j].getCenter(pt);
          if (pair) {
            // Stop just behind the near pad to exclude the opposite arm.
            cam.far = -halves[j].min.z + 0.001;
            cam.position.x = sign * Math.abs(cam.position.x);
            cam.lookAt(0, 0, 0);
          }
          const x = pair ? sign * center.x : center.x - sign * half * 0.15;
          cam.left = x - half;
          cam.right = x + half;
          cam.top = center.y + half;
          cam.bottom = center.y - half;
          cam.updateProjectionMatrix();
          r.render(scene, cam);
          ctx.save();
          ctx.beginPath();
          ctx.rect(160 * (1 - j), 0, 160, 320);
          ctx.clip();
          ctx.translate(240 - 160 * j, 160);
          if (gloves) ctx.rotate((sign * Math.PI) / 2);
          ctx.drawImage(r.domElement, -160, -160, 320, 320);
          ctx.restore();
        }
      } else ctx.drawImage(r.domElement, 0, 0, 320, 320);
      const pixels = ctx.getImageData(0, 0, 320, 320).data;
      if (!pixels.some((a, i) => i % 4 === 3 && a > 120))
        throw Error("Empty tile " + id);
      const out = canvas.toDataURL("image/webp", 0.97).split(",")[1];
      VRMUtils.deepDispose(v.scene);
      return out;
    };
  });
  for (const id of ids) {
    const [key, ...parts] = id.split("-"),
      style = parts.join("-");
    const item = catalog.find((row) => row.id === id),
      label = traits[key]?.[style];
    if (!label && !item) throw Error(id);
    const q = sculptStarter(
      ["Tops-Baby", "Tops-Bardot"].includes(id)
        ? "Astrid"
        : "Rimor",
    );
    const portrait = ["hat", "optics", "comms"].includes(key);
    q.locks = { AllHair: portrait ? "AllHair-caesar" : "Bald" };
    q.wear = portrait ? { Tops: "Tops-001" } : {};
    q.outfit = "none";
    q.tints = {};
    if (item) selectPiece(q, key, id, catalog);
    else {
      q[key] = style;
      if (key === "optics") q.hat = "highcut";
    }
    const layer =
      item && !item.parts.length
        ? "data:image/png;base64," +
          Buffer.from(load(lib.solar[item.layers[0]])).toString("base64")
        : null;
    data = await compose(q, lib, load);
    const tile = await page.evaluate((arg) => window.render(arg), {
      id,
      key,
      label,
      layer,
      portrait,
    });
    fs.writeFileSync(
      "public/library/pieces/" + id + ".webp",
      Buffer.from(tile, "base64"),
    );
    console.log(id);
  }
} finally {
  await browser.close();
  await app.close();
}
