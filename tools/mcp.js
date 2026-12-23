import { listPieces } from "./pieces.mjs";
import {
  readFile,
  mkdir,
  mkdtemp,
  writeFile,
  link,
  rm,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readAvatar, replaceTextures } from "../src/avatar.js";
import { offsetSurface } from "../src/geometry.js";

import { availableOptions, createCharacter } from "./create.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const server = new McpServer({ name: "anime-avatar-api", version: "0.1.0" });
const reply = (value) => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
});
const base = z
  .string()
  .describe("Absolute VRM 1.0 input path, or relative to the repository");
const output = z
  .string()
  .regex(/^[a-zA-Z0-9_-]+\.vrm$/)
  .describe("New filename under exports/");
async function save(name, data) {
  const dir = path.join(root, "exports");
  await mkdir(dir, { recursive: true });
  const tmp = await mkdtemp(path.join(dir, ".pending-"));
  const file = path.join(tmp, "model.vrm"),
    destination = path.join(dir, name);
  try {
    await writeFile(file, data);
    await link(file, destination);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
  return reply({ file: destination });
}
server.tool(
  "list_items",
  "Source files only. For a character recipe use list_pieces. Native Studio files are not fitted wear IDs.",
  { query: z.string().default("") },
  async ({ query }) => {
    const { items } = JSON.parse(
      await readFile(path.join(root, "public/library/index.json"), "utf8"),
    );
    return reply(
      items
        .filter((x) =>
          (x.label + " " + x.category)
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .map(({ id, label, category, file, thumbnail }) => ({ id, label, category, file, thumbnail })),
    );
  },
);
server.tool(
  "search_stock",
  "Raw resources only. For wearable clothing or hair use list_pieces first.",
  {
    query: z.string(),
    offset: z.number().int().nonnegative().default(0),
  },
  async ({ query, offset }) => {
    const all = JSON.parse(
      await readFile(
        path.join(root, "public/library/stock/index.json"),
        "utf8",
      ),
    );
    const matches = all.filter((x) =>
      (x.label + " " + x.category + " " + x.source)
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
    return reply({
      total: matches.length,
      resources: matches.slice(offset, offset + 25),
    });
  },
);
server.tool(
  "list_pieces",
  "Start here for every outfit and hairstyle. Search fitted Mazat assets and inspect preview images before choosing. Use a finish ID in wear, and that finish’s dye keys in tints or textures. Hair IDs go in locks.",
  {
    slot: z.string().default(""),
    compact: z.boolean().default(false),
    body: z.enum(["Female", "Male"]).optional(),
    query: z.string().default(""),
    offset: z.number().int().nonnegative().default(0),
  },
  async options => reply(await listPieces(options)),
);
server.tool(
  "inspect_avatar",
  "List editable material indices and the meshes that use them",
  { base },
  async ({ base }) => {
    const { doc } = readAvatar(await readFile(path.resolve(root, base)));
    return reply(
      doc.materials.map((m, index) => ({
        index,
        name: m.name,
        fabric: m.extras?.mazatFabric,
        meshes: doc.meshes
          .filter((mesh) => mesh.primitives.some((p) => p.material === index))
          .map((mesh) => mesh.name),
      })),
    );
  },
);
server.tool(
  "replace_item_texture",
  "Apply a PNG to one exported material",
  { base, material: z.number().int().nonnegative(), png: z.string(), output },
  async (args) => {
    const [model, image] = await Promise.all(
      [args.base, args.png].map((file) => readFile(path.resolve(root, file))),
    );
    return save(
      args.output,
      replaceTextures(model, new Map([[args.material, image]])),
    );
  },
);
server.tool(
  "offset_item_surface",
  "Move vertices on one material along their normals in local mesh units",
  {
    base,
    material: z.number().int().nonnegative(),
    distance: z.number().finite(),
    output,
  },
  async (args) => {
    const bytes = await readFile(path.resolve(root, args.base));
    return save(
      args.output,
      offsetSurface(bytes, args.material, args.distance),
    );
  },
);
server.tool(
  "avatar_options",
  "List body styles, local template IDs, hair, fabrics, colors, brows and shape controls",
  {},
  async () => reply(await availableOptions()),
);
server.tool(
  "create_avatar",
  "Build an editable Mazat project and VRM using fitted IDs from list_pieces. Recolor existing cuts before authoring any new clothes. Engine delivery requires the integration kit and a visual check.",
  {
    recipe: z.record(z.string(), z.unknown()),
    stem: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,60}$/)
      .default("avatar"),
  },
  async ({ recipe, stem }) => reply(await createCharacter(recipe, stem)),
);
await server.connect(new StdioServerTransport());
