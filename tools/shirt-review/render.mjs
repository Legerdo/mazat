import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import { studioLights, applyMazatStyle, studioPass, animeSettings } from "../../src/integration/loader.mjs";

const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(768, 896);
const loader = new GLTFLoader().register(parser => new VRMLoaderPlugin(parser));

window.capture = async ({ body, id, slot }) => {
  const gltf = await loader.loadAsync("/model.vrm");
  const vrm = gltf.userData.vrm;
  let pass;
  try {
    const doc = gltf.parser.json;
    applyMazatStyle(vrm, doc);
    const scene = new T.Scene();
    scene.background = new T.Color("#494b58");
    const lights = studioLights(animeSettings(doc)?.light);
    scene.add(vrm.scene, ...lights);
    for (const side of ["left", "right"]) {
      vrm.humanoid.getNormalizedBoneNode(side + "UpperArm").rotation.z =
        (side === "left" ? -1 : 1) * 1.17;
    }
    vrm.update(0);
    const unit = body === "Male" ? 1.17 : 1;
    const hood = slot === "Outerwear" && /Hood|Ghillie|Rain|Initial_01[345]/.test(id);
    const high = hood ? 1.76 : 1.47;
    // Include long coats, but keep a consistent close view of normal hems.
    let low = 0.62;
    for (const mesh of doc.meshes) for (const p of mesh.primitives) {
      const info = doc.materials[p.material]?.extras?.mazatFabric;
      if (info?.slot === slot && slot !== "InnerTop")
        low = Math.min(low, doc.accessors[p.attributes.POSITION].min[1] / unit - 0.04);
    }
    const half = (high - low) * unit / 2;
    const wide = half * 768 / 896;
    const camera = new T.OrthographicCamera(-wide, wide, half, -half, 0.05, 10);
    camera.position.set(0, (high + low) * unit / 2, 3);
    pass = studioPass(renderer, scene, vrm, lights[1]);
    const shots = [];
    for (const yaw of [0, Math.PI]) {
      vrm.scene.rotation.y = yaw;
      scene.updateMatrixWorld(true);
      if (pass) pass.render(camera);
      else renderer.render(scene, camera);
      if (renderer.getContext().isContextLost()) throw Error("WebGL context lost");
      shots.push(renderer.domElement.toDataURL("image/webp", 0.94).split(",")[1]);
    }
    return shots;
  } finally {
    pass?.dispose();
    VRMUtils.deepDispose(vrm.scene);
    renderer.renderLists.dispose();
  }
};
