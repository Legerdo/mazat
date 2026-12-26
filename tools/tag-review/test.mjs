import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { catalog, file, pieces } from "./catalog.mjs";
import { check, ids, problem, vocabulary } from "./schema.mjs";

test("All wearable assets have valid tags, alias mappings and review thumbnails", () => {
  const items = catalog();
  const tags = JSON.parse(readFileSync(file));
  check(items, tags);
  assert.equal(new Set(vocabulary).size, 30);
  const seen = new Set(items.flatMap(ids));
  for (const piece of JSON.parse(readFileSync(new URL("index.json", pieces)))) {
    assert.ok(seen.has(piece.id), piece.id);
  }
  for (const item of items) {
    assert.ok(item.category && item.label, item.id);
    assert.ok(existsSync(new URL(item.id + ".webp", pieces)), item.id);
  }
});

test("Respect tag groups, incompatible selections and the five-tag limit", () => {
  for (const invalid of [
    [], ["Cool"], ["Neutral","Unknown"], ["Neutral","Neutral"], ["Minimal","Detailed"],
    ["Masculine","Neutral"], ["Cool","Cute","Playful","Minimal"],
    ["Casual","School","Formal","Neutral"], ["Masculine","Detailed","Statement"],
    ["Cool","Serious","Formal","School","Masculine","Detailed"],
  ]) assert.ok(problem(invalid));
  assert.ok(!problem(["Neutral"]));
  assert.ok(!problem(["Cool","Serious","Formal","School","Masculine"]));
  assert.throws(() => check([{id:"a",aliases:["b"]}],{a:["Detailed"],b:["Neutral"]}));
});
