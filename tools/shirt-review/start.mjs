import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdirSync, existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { lineup } from "./catalog.mjs";
import { launch, render } from "./batch.mjs";

const { values } = parseArgs({ options: { "no-open": { type: "boolean" } } });
const host = "127.0.0.1", port = 46128, origin = "http://" + host + ":" + port;
const session = randomUUID();
const directory = new URL("../../exports/shirt-review/", import.meta.url);
const file = new URL("notes.json", directory), temp = new URL("notes.tmp", directory);
const items = lineup();
const pictures = new Map();
let notes;
const viewers = new Set();
let finished = 0, failed = 0, idle;
const server = createServer(async (req, res) => {
  // Local-only routes, no directory serving, filesystem paths or arbitrary filenames.
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  const send = (data, type = "application/json", status = 200) => {
    res.writeHead(status, { "Content-Type": type });
    res.end(type === "application/json" ? JSON.stringify(data) : data);
  };
  if (req.headers.host !== host + ":" + port || (req.headers.origin && req.headers.origin !== origin))
    return send(null, undefined, 403);
  const path = req.url;
  try {
    if (req.method === "POST") {
      if (req.headers["x-review"] !== session) return send(null, undefined, 403);
      if (path === "/replace") {
        for (const v of viewers) v.end("event: expired\ndata: {}\n\n");
        pictures.clear();
        send(true);
        server.close();
        setTimeout(() => process.exit(), 150);
        return;
      }
      if (path === "/note") {
        let text = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          text += part;
          if (text.length > 20000) return send(null, undefined, 413);
        }
        const { key, note, status } = JSON.parse(text);
        const item = items.find(i => i.key === key);
        if (!item || typeof note !== "string" || !["", "fix", "ok"].includes(status))
          return send(null, undefined, 400);
        const next = new Map(notes);
        if (note.trim() || status) next.set(key, { ...item, status, note });
        else next.delete(key);
        mkdirSync(directory, { recursive: true });
        writeFileSync(temp, JSON.stringify([...next.values()], null, 2) + "\n");
        renameSync(temp, file);
        notes = next;
        return send(true);
      }
    }
    if (req.method !== "GET") return send(null, undefined, 405);
    if (path === "/") return send(readFileSync(new URL("gallery.html", import.meta.url)), "text/html; charset=utf-8");
    if (path === "/session") return send({ tool: "mazat-shirt-review", session });
    if (path === "/list") return send({ session, items, notes: [...notes.values()] });
    if (path === "/events/" + session) {
      clearTimeout(idle);
      viewers.add(res);
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.write(": connected\n\n");
      for (const [i, entry] of pictures) update(res, i, entry.error);
      res.on("close", () => {
        viewers.delete(res);
        if (!viewers.size) idle = setTimeout(() => process.exit(), 60000);
      });
      return;
    }
    const match = path.match(/^\/image\/(\d+)\/(0|1)$/);
    if (match) {
      const img = pictures.get(+match[1])?.images?.[+match[2]];
      if (img) return send(img, "image/webp");
    }
    send(null, undefined, 404);
  } catch (e) {
    console.error(e.message);
    send(null, undefined, 500);
  }
});

function update(viewer, i, error) {
  viewer.write("data: " + JSON.stringify({ i, error }) + "\n\n");
}

// A second invocation replaces this tool only. Never kill a process by port.
try {
  server.listen(port, host);
  await once(server, "listening");
} catch (error) {
  if (error.code !== "EADDRINUSE") throw error;
  const prior = await fetch(origin + "/session", { signal: AbortSignal.timeout(2000) }).then(r => r.json());
  if (prior.tool !== "mazat-shirt-review") throw error;
  await fetch(origin + "/replace", { method: "POST", headers: { "X-Review": prior.session } });
  await new Promise(resolve => setTimeout(resolve, 500));
  server.listen(port, host);
  await once(server, "listening");
}
notes = new Map((existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : []).map(n => [n.key, n]));
console.log("Wardrobe review • " + origin + " • " + items.length + " pairs");
console.log("Keep this terminal open. Ctrl+C releases all previews.");
if (!values["no-open"]) {
  const args = process.platform === "win32" ? ["rundll32.exe", "url.dll,FileProtocolHandler"]
    : [process.platform === "darwin" ? "open" : "xdg-open"];
  spawn(args[0], [...args.slice(1), origin], { stdio: "ignore", windowsHide: true })
    .on("error", () => console.log("Open " + origin)).unref();
  // Some desktop sessions accept the OS open request without creating a tab.
  // In that case use a temporary browser window and keep its profile isolated.
  setTimeout(async () => {
    if (viewers.size || idle) return;
    try {
      const browser = await launch(false);
      if (viewers.size) return await browser.close();
      const page = await browser.newPage({ viewport: null, acceptDownloads: "internal-browser-default" });
      await page.goto(origin);
    } catch (error) {
      console.error("Open " + origin, error.message);
    }
  }, 5000);
}
await render(items, (i, images, error) => {
  if (error) {
    failed++;
    console.error(items[i].key, error);
  }
  pictures.set(i, { images, error });
  for (const viewer of viewers) update(viewer, i, error);
  if (++finished % 10 === 0 || finished === items.length) console.log(finished + "/" + items.length);
});
console.log("Review ready • " + (finished - failed) * 2 + " images • " + failed + " errors");
