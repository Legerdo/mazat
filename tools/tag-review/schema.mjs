export const groups = {
  Vibe: ["Cool","Cute","Sexy","Handsome","Elegant","Nerdy","Frumpy","Cozy","Rugged","Edgy","Playful","Serious"],
  Aesthetic: ["Casual","Streetwear","Formal","School","Sporty","Tactical","Workwear","Fantasy","Traditional","Futuristic","Alternative","Loungewear"],
  Presentation: ["Masculine","Feminine","Neutral","Minimal","Detailed","Statement"],
};

export const vocabulary = Object.values(groups).flat();
export const ids = item => [item.id, ...(item.aliases ?? [])];

export function problem(tags) {
  if (!Array.isArray(tags) || tags.some(t => !vocabulary.includes(t))) return "Unknown tag";
  if (new Set(tags).size !== tags.length) return "Duplicate tag";
  if (tags.length > 5) return "Choose up to five tags per asset";
  for (const [group, choices] of Object.entries(groups)) {
    const n = tags.filter(t => choices.includes(t)).length;
    if (n > 2) return "Choose up to two in " + group;
    if (group === "Presentation" && n === 0) return "Choose at least one Presentation tag";
  }
  if (tags.filter(t => groups.Presentation.slice(0, 3).includes(t)).length > 1)
    return "Choose one of Masculine, Feminine or Neutral";
  if (tags.includes("Minimal") && tags.includes("Detailed")) return "Choose Minimal or Detailed";
}

export function check(items, data) {
  const seen = new Set();
  for (const item of items) {
    for (const id of ids(item)) {
      const issue = problem(data[id]);
      if (issue) throw Error(id + ": " + issue);
      if (seen.has(id)) throw Error("Duplicate ID " + id);
      if (data[id].join() !== data[item.id].join()) throw Error("Check duplicate style " + id);
      seen.add(id);
    }
  }
  if (seen.size !== Object.keys(data).length) throw Error("Unexpected assets in tag file");
}

export function serialize(data) {
  return "{\n" + Object.entries(data).map(([id, tags]) =>
    "  " + JSON.stringify(id) + ": " + JSON.stringify(tags)
  ).join(",\n") + "\n}\n";
}
