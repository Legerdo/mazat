import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { parseArgs } from "node:util";
import { catalog, file, pieces } from "./catalog.mjs";
import { check, ids, problem, serialize } from "./schema.mjs";

const { values } = parseArgs({ options: { "no-open": { type: "boolean" } } });
const host = "127.0.0.1", port = 46132, origin = "http://" + host + ":" + port;
const folder = new URL("../../exports/tag-review/", import.meta.url);
const progress = new URL("progress.json", folder);
const session = randomUUID();
const items = catalog();
const byId = new Map(items.map(item => [item.id, item]));
let source = readFileSync(file, "utf8"), revision = 0;
const tags = JSON.parse(source);
check(items, tags);
mkdirSync(folder, { recursive: true });
const reviewed = existsSync(progress) ? JSON.parse(readFileSync(progress)) : {};
for (const id of Object.keys(reviewed)) {
  if (!byId.has(id) || reviewed[id] !== tags[id].join()) delete reviewed[id];
}
function atomic(path, data) {
  const temp = new URL(path.href + "." + session + ".tmp");
  writeFileSync(temp, data);
  renameSync(temp, path);
}
const routes = new Map([
  ["/", ["index.html", "text/html"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/review.js", ["review.js", "text/javascript"]],
  ["/schema.mjs", ["schema.mjs", "text/javascript"]],
  ["/logo.svg", ["../../src/marks/fawn.svg", "image/svg+xml"]],
]);
const server = createServer(async (req,res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  function json(body, status = 200) {
    res.writeHead(status, {"Content-Type": "application/json"});
    res.end(JSON.stringify(body));
  }
  if (req.headers.host !== host + ":" + port || (req.headers.origin && req.headers.origin !== origin))
    return json("Forbidden", 403);
  try {
    if (req.method === "GET") {
      if (req.url === "/status") return json("mazat-tag-review");
      if (req.url === "/api") return json({ items, tags, reviewed: Object.keys(reviewed), session, revision });
      const thumb = /^\/thumb\/(\d+)$/.exec(req.url);
      const item = thumb && items[Number(thumb[1])];
      if (item) {
        res.setHeader("Cache-Control","private, max-age=3600");
        res.setHeader("Content-Type","image/webp");
        return res.end(readFileSync(new URL(item.id + ".webp", pieces)));
      }
      if (routes.has(req.url)) {
        const [path,type] = routes.get(req.url);
        res.setHeader("Content-Type", type + "; charset=utf-8");
        return res.end(readFileSync(new URL(path, import.meta.url)));
      }
    }
    if (req.method !== "POST" || req.url !== "/edit") return json("Not found",404);
    if (req.headers["x-review"] !== session || req.headers.origin !== origin) return json("Reopen this gallery",403);
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 2048) return json("Oversize edit",413);
    }
    const edit = JSON.parse(body), item = byId.get(edit.id);
    if (!item || typeof edit.reviewed !== "boolean" || problem(edit.tags)) return json("Invalid edit",400);
    if (edit.revision !== revision) return json("Another tab has saved changes. Reload to continue.",409);
    if (readFileSync(file,"utf8") !== source) return json("Tag file changed on disk. Restart this tool.",409);

    // Save to the stable asset IDs, including every alias. Progress stays local.
    const next = { ...tags };
    for (const id of ids(item)) next[id] = edit.tags;
    const newSource = serialize(next);
    if (newSource !== source) {
      atomic(file, newSource);
      Object.assign(tags, next);
      source = newSource;
    }
    const state = { ...reviewed };
    if (edit.reviewed) state[item.id] = edit.tags.join();
    else delete state[item.id];
    atomic(progress, JSON.stringify(state));
    if (edit.reviewed) reviewed[item.id] = state[item.id];
    else delete reviewed[item.id];
    json({ revision: ++revision });
  } catch (e) {
    console.error(e);
    json("Could not save or read the local file",500);
  }
});
try {
  server.listen(port, host);
  await once(server, "listening");
} catch (error) {
  if (error.code !== "EADDRINUSE" || await fetch(origin + "/status").then(r=>r.json()) !== "mazat-tag-review") throw error;
}
console.log("Mazat tag review • " + origin + " • " + items.length + " assets");
if (server.listening) console.log("Edits save to src/asset-tags.json. Ctrl+C stops the gallery.");
if (!values["no-open"]) {
  const [command, ...args] = process.platform === "win32" ? ["rundll32.exe", "url.dll,FileProtocolHandler"]
    : [process.platform === "darwin" ? "open" : "xdg-open"];
  spawn(command, [...args, origin], { stdio: "ignore", windowsHide: true })
    .on("error", () => console.log("Open " + origin)).unref();
}
