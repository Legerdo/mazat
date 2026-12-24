import { chromium } from "playwright-core";
import { build } from "vite";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

export async function launch(headless = true) {
  for (const channel of ["chrome", "msedge", undefined]) {
    try {
      return await chromium.launch({ channel, headless, args: ["--enable-unsafe-swiftshader"] });
    } catch (e) {
      if (!channel) throw Error("Install Chrome or Edge, or run npx playwright-core install chromium.", { cause: e });
    }
  }
}

export async function render(items, done) {
  const [bundle] = await build({
    configFile: false, logLevel: "error", publicDir: false,
    build: {
      write: false, target: "esnext",
      lib: { entry: fileURLToPath(new URL("render.mjs", import.meta.url)), name: "Review", formats: ["iife"] },
    },
  });
  const browser = await launch();
  const workers = [];
  try {
    let index = 0;
    // Bound memory to one VRM per worker. Serialize renders on one GL context.
    let queue = Promise.resolve();
    let model;
    const page = await browser.newPage();
    await page.route("http://localhost/**", route =>
      route.request().url().endsWith("/model.vrm")
        ? route.fulfill({ contentType: "model/gltf-binary", body: model })
        : route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Studio</title>" }));
    await page.goto("http://localhost/");
    await page.addScriptTag({ content: bundle.output[0].code });
    if (!await page.evaluate(() => !!window.capture)) throw Error("Could not start the WebGL 2 renderer");
    async function runWorker() {
      const worker = new Worker(new URL("worker.mjs", import.meta.url));
      workers.push(worker);
      while (index < items.length) {
        const i = index++;
        worker.postMessage(items[i]);
        const [result] = await once(worker, "message");
        if (result.error) {
          done(i, null, result.error);
          continue;
        }
        queue = queue.then(async () => {
          model = Buffer.from(result.vrm.buffer, result.vrm.byteOffset, result.vrm.byteLength);
          try {
            const images = await page.evaluate(item => window.capture(item), items[i]);
            done(i, images.map(image => Buffer.from(image, "base64")));
          } catch (e) {
            done(i, null, e.message);
          } finally {
            model = null;
          }
        });
        await queue;
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, availableParallelism(), items.length) }, runWorker));
  } finally {
    await Promise.all(workers.map(worker => worker.terminate()));
    await browser.close();
  }
}
