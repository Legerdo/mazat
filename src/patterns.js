// Keys are part of the saved project format. The default is always the
// original baked material, including any legacy edits to its dye channels.
export const printCuts = [
  "Tops-OCP",
  "Tops-Uniform",
  "Bottoms-Bloused",
  "Outerwear-Rain",
  "AccessoryBack-Assault",
];
export const printHats = ["covered", "boonie", "patrol"];
export function hatPalette(p, defaults) {
  const colors = printHats.includes(p.hat) && prints[p.patterns?.hat];
  if (!colors) return defaults;
  const [, primary, secondary, tertiary] = colors;
  return { primary, secondary, tertiary };
}
export const prints = {
  woodland: ["Woodland", "#8f895a", "#485938", "#584035"],
  desert: ["Desert three-color", "#dbbf90", "#b5a377", "#90634a"],
  desertDigital: ["Desert digital", "#dbc397", "#bb9567", "#846046"],
  woodlandDigital: ["Woodland digital", "#95925f", "#506137", "#46342b"],
  urbanDigital: ["Urban digital", "#c1c8ca", "#747f88", "#343c49"],
  arctic: ["Arctic camouflage", "#eef2f3", "#bacad5", "#8797a7"],
  tiger: ["Tiger stripe", "#b5a775", "#596641", "#252a25"],
  fleck: ["Flecktarn-inspired", "#91905c", "#415736", "#774532"],
};

export function printFile(id, pattern) {
  if (
    (id !== "hat" && !printCuts.includes(id)) ||
    typeof pattern !== "string" ||
    !Object.hasOwn(prints, pattern)
  )
    throw Error("Unknown fabric pattern for " + id);
  return "patterns/" + id + "/" + pattern + ".png";
}

export function setPrint(project, id, pattern) {
  if (pattern) {
    printFile(id, pattern);
    project.patterns ??= {};
    project.patterns[id] = pattern;
  } else if (project.patterns) {
    delete project.patterns[id];
    if (!Object.keys(project.patterns).length) delete project.patterns;
  }
}
