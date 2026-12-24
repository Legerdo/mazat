import { parentPort } from "node:worker_threads";
import { compose } from "../../src/compose.js";
import { load } from "../shirt-model.mjs";
import { outfit, library } from "./catalog.mjs";

parentPort.on("message", async item => {
  try {
    const vrm = await compose(outfit(item), library, load);
    parentPort.postMessage({ vrm }, [vrm.buffer]);
  } catch (error) {
    parentPort.postMessage({ error: error.message });
  }
});
