import { libraryUrl } from "./library-url.js";
import { sculptSource } from "./sculpt.js";
import { compose } from "./compose.js";
import { PieceMeshError } from "./pieces.js";
const cache = new Map();
function load(file, refresh = false) {
  if (refresh) cache.delete(file);
  if (!cache.has(file) && cache.size >= 56)
    cache.delete(cache.keys().next().value);
  if (!cache.has(file))
    cache.set(
      file,
      fetch(libraryUrl(file, "../library/"), {
        cache: refresh ? "reload" : file.endsWith(".json") ? "no-cache" : "default",
      })
        .then(async (r) => {
          if (!r.ok) throw Error("Missing local asset: " + file);
          return new Uint8Array(await r.arrayBuffer());
        })
        .catch((e) => {
          cache.delete(file);
          throw e;
        }),
    );
  return cache.get(file);
}
async function build({ ticket, recipe }, retry = true) {
  try {
    const lib =
      recipe.base === "import" && !recipe.tone && !recipe.hair
        ? { skins: [], hair: [] }
        : JSON.parse(new TextDecoder().decode(await load("index.json")));
    let source;
    const bytes = await compose(recipe, lib, load, (model) => {
      source = sculptSource(model);
    });
    self.postMessage({ ticket, bytes, source }, [bytes.buffer]);
  } catch (e) {
    // Retry the same selection once before the editor rolls back the edit.
    // Keep unrelated textures, motion and rig data in the warm cache.
    if (retry && e instanceof PieceMeshError && !next) {
      try {
        await Promise.all([load("pieces/index.json", true), load(e.file, true)]);
        if (!next) return build({ ticket, recipe }, false);
        return;
      } catch (err) {
        e = err;
      }
    }
    self.postMessage({ ticket, error: e.message });
  }
}
// Keep at most one outstanding rebuild while a slider is dragged.
let active = false,
  next;
self.onmessage = async ({ data }) => {
  next = data;
  if (active) return;
  active = true;
  try {
    while (next) {
      const pending = next;
      next = null;
      await build(pending);
    }
  } finally {
    active = false;
  }
};
