export const earDefaults = {
  primary: "#9f5530",
  secondary: "#f0a774",
  tertiary: "#ffe7b6",
};
export const hatDefaults = {
  ranger: { primary: "#ad6340", secondary: "#493044", tertiary: "#ffcb68" },
  beret: { primary: "#29847e", secondary: "#203452", tertiary: "#f2be58" },
  officer: { primary: "#35446c", secondary: "#1e2036", tertiary: "#efbd62" },
  witch: { primary: "#392c50", secondary: "#ad4671", tertiary: "#ffc667" },
  sun: { primary: "#f3cb86", secondary: "#e7604b", tertiary: "#ffc954" },
  cap: { primary: "#c43e40", secondary: "#55253b", tertiary: "#fff1d5" },
  beanie: { primary: "#35496a", secondary: "#536889", tertiary: "#ffbf49" },
  ach: { primary: "#ad885b", secondary: "#564838", tertiary: "#292b30" },
  highcut: { primary: "#707253", secondary: "#474836", tertiary: "#292c2d" },
  maritime: { primary: "#536473", secondary: "#252d38", tertiary: "#979285" },
  covered: { primary: "#97865c", secondary: "#505c3e", tertiary: "#49372d" },
  boonie: { primary: "#777950", secondary: "#444936", tertiary: "#ac966e" },
  patrol: { primary: "#baa575", secondary: "#74784c", tertiary: "#694934" },
  fieldcap: { primary: "#aa8b63", secondary: "#665140", tertiary: "#393733" },
  service: { primary: "#872e3e", secondary: "#2b252c", tertiary: "#e3b872" },
  watch: { primary: "#505344", secondary: "#414336", tertiary: "#be985d" },
  flight: { primary: "#858c8f", secondary: "#30383e", tertiary: "#505956" },
  riot: { primary: "#303746", secondary: "#191d26", tertiary: "#9aafbb" },
  shemagh: { primary: "#d6bf94", secondary: "#534536", tertiary: "#947a56" },
};
export const faceGearColors = {
  shades: ["#211e20", "#244337", "#c7a771"],
  ballistic: ["#585748", "#68a2a4", "#252834"],
  half: ["#323642", "#20232b", "#878c8b"],
  gaiter: ["#666c50", "#343834", "#b8b48c"],
  gas: ["#343941", "#579393", "#a89b76"],
  scarf: ["#c2a275", "#494338", "#e9d2a3"],
  skull: ["#272730", "#16161c", "#e7decb"],
};
export const coversMouth = (p) => ["half", "gas", "skull"].includes(p.covering);
export const neckWrap = (p) => ["gaiter", "scarf"].includes(p.covering);
export const traits = {
  eyewear: { shades: "Tactical sunglasses", ballistic: "Ballistic goggles" },
  covering: {
    half: "Half balaclava",
    gaiter: "Rolled neck gaiter",
    gas: "Gas mask",
    scarf: "Shemagh scarf",
    skull: "Skull-pattern face covering",
  },
  hat: {
    ranger: "Frontier hat",
    beret: "Feather beret",
    officer: "Peaked cap",
    witch: "Starlight hat",
    sun: "Straw sun hat",
    cap: "Baseball cap",
    beanie: "Cuffed beanie",
    ach: "ACH helmet",
    highcut: "High-cut tactical helmet",
    maritime: "Maritime helmet",
    covered: "Covered ACH helmet",
    boonie: "Boonie hat",
    patrol: "Patrol cap",
    fieldcap: "Tactical baseball cap",
    service: "Military beret",
    watch: "Knit watch cap",
    flight: "Flight helmet",
    riot: "Riot helmet",
    shemagh: "Shemagh head wrap",
  },
  optics: {
    dual: "Dual-tube night vision",
    quad: "Quad-tube night vision",
    mono: "Monocular night vision",
    goggles: "Helmet goggles",
  },
  comms: {
    headset: "Tactical headset",
    earpiece: "Low-profile earpiece",
  },
  ears: {
    deer: "Deer",
    rabbit: "Rabbit",
    dog: "Dog",
    cat: "Cat",
    horse: "Horse",
  },
  facePaint: {
    fawn: "Fawn",
    cat: "Cat whiskers",
    scar: "Cheek scar",
    brow: "Eyebrow scar",
    kiss: "Kiss print",
    bandage: "Bandage",
    war: "Crimson stripe",
    bindi: "Bindi",
    stars: "Star dust",
    freckles: "Freckles",
    camo: "Camouflage face paint",
    grime: "Dirt and grime",
  },
  facialHair: {
    thin: "Pencil mustache",
    thick: "Thick mustache",
    handlebar: "Handlebar",
    stubble: "Stubble",
    medium: "Trimmed beard",
    full: "Full beard",
  },
  earrings: {
    stud: "Gold studs",
    hoop: "Small gold hoops",
    large: "Large gold hoops",
  },
};
export const enabled = (v) => !!v && v !== "none";
export const hasMount = (hat) =>
  ["ach", "covered", "highcut", "maritime"].includes(hat);
export const fitsComms = (hat, device) =>
  !enabled(hat) ||
  hasMount(hat) ||
  (device === "earpiece" && !["riot", "flight", "shemagh"].includes(hat));
// Older projects have implicit rail headsets. An explicit "none" overrides them.
export const commsFor = (p) =>
  p.comms ?? (hasMount(p.hat) && p.hat !== "maritime" ? "headset" : "none");
// The last selected item wins. Stow the mounted optics whenever possible.
export function fitFaceGear(p, key) {
  function clear(field) {
    delete p[field];
    delete p[field + "Colors"];
  }
  if (key === "hat") {
    if (["flight", "riot"].includes(p.hat)) {
      clear("eyewear");
      if (p.covering === "gas") clear("covering");
    }
    if (p.hat === "shemagh") clear("covering");
  }
  if (key === "eyewear" || key === "covering") {
    const eyes = enabled(p.eyewear) || p.covering === "gas";
    if (eyes && enabled(p.optics)) p.opticsRaised = true;
    if (
      (eyes && ["flight", "riot"].includes(p.hat)) ||
      (enabled(p.covering) && p.hat === "shemagh")
    )
      clear("hat");
    if (p.covering === "gas" && enabled(p.eyewear))
      clear(key === "covering" ? "eyewear" : "covering");
  }
  if (key === "optics" && enabled(p.optics) && !p.opticsRaised) {
    clear("eyewear");
    if (p.covering === "gas") clear("covering");
  }
}
export function validateTraits(p) {
  if (
    p.paintStrength !== undefined &&
    (!Number.isInteger(p.paintStrength) ||
      p.paintStrength < 0 ||
      p.paintStrength > 100)
  )
    throw Error("Invalid paint strength");
  if (
    (enabled(p.eyewear) && p.covering === "gas") ||
    ((enabled(p.eyewear) || p.covering === "gas") &&
      (["flight", "riot"].includes(p.hat) ||
        (enabled(p.optics) && !p.opticsRaised))) ||
    (p.hat === "shemagh" && enabled(p.covering))
  )
    throw Error("Overlapping face gear");
  if (p.opticsRaised !== undefined && typeof p.opticsRaised !== "boolean")
    throw Error("Invalid optics position");
  for (const [k, choices] of Object.entries(traits))
    if (
      p[k] !== undefined &&
      p[k] !== "none" &&
      (typeof p[k] !== "string" || !Object.hasOwn(choices, p[k]))
    )
      throw Error("Unknown " + k);
  if (enabled(p.optics) && !hasMount(p.hat))
    throw Error("Optics require a compatible helmet");
  if (enabled(p.comms) && !fitsComms(p.hat, p.comms))
    throw Error("Incompatible headwear and comms");
  for (const field of [
    "earColors",
    "hatColors",
    "eyewearColors",
    "coveringColors",
  ]) {
    const colors = p[field];
    if (colors === undefined) continue;
    if (
      !colors ||
      typeof colors !== "object" ||
      Array.isArray(colors) ||
      Object.entries(colors).some(
        ([k, v]) =>
          !Object.hasOwn(earDefaults, k) ||
          typeof v !== "string" ||
          !/^#[\da-f]{6}$/i.test(v),
      )
    )
      throw Error("Invalid " + field.replace("Colors", " colors"));
  }
  if (
    p.toenails !== undefined &&
    p.toenails !== "none" &&
    (typeof p.toenails !== "string" || !/^#[\da-f]{6}$/i.test(p.toenails))
  )
    throw Error("Invalid nail color");
}
