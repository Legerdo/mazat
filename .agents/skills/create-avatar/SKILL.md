---
name: create-avatar
description: Build an editable Mazat character from a written brief, reference photos, or an existing project. Use for choosing a starter, shaping features, styling hair and clothing, and exporting VRM 1.0 with MToon.
---

## Understand the design

Work in the project directory given by the user. If the user provided neither a reference nor a description, ask for one. Treat images as visual references. Use the requested silhouette, eye and brow shapes, face proportions, hair length and volume, outfit cut, colors and styling details. A written preference takes precedence over an inferred detail. Ask about the body starter only if the user has a preference you cannot determine from the brief. Keep source photos local and out of the exported project.

## Choose fitted assets first

Use the installed catalog by default. In the Mazat root, install missing dependencies with Node 22.12+ and `npm ci` (desktop ZIP, `npm ci --omit=dev`). In PowerShell use `npm.cmd` if needed. Start with MCP `avatar_options` and `list_pieces`, or run these equivalent searches.

```sh
node tools/create.mjs --list
node tools/create.mjs --pieces hoodie --body Female --slot Tops
node tools/create.mjs --pieces Tops-Initial_050 --details
node tools/create.mjs --pieces bob --slot AllHair
```

- Use `examples/wardrobe.json` for a complete fitted example. For revisions copy the user's project and preserve untouched settings. Inspect candidate preview files, compare the silhouette and look through the finishes. If the query misses, broaden it or browse the slot without keywords and page with `--offset` using `nextOffset`. Check `--list` for separate controls like hats.
- Use the returned `field`, `slot` and ID. Use the desired clothing finish and its own dye keys. Keep all desired layers when replacing wear. Reset obsolete texture and tint keys. MCP `list_items` and `search_stock` describe source files and do not supply fitted IDs.
- Prefer close catalog cuts, colors and patterns to improvised meshes. Describe differences in the handoff. If custom clothing is requested, [author a reusable library piece](../../../docs/wardrobe-authoring.md) from similar examples before creating the character. Avoid attaching new clothing directly in the destination engine.
- For a bald character set `"locks": {"AllHair":"Bald"}` and omit all other hair slots. Hair color still applies to facial hair. All other styles get a matching scalp automatically.

If `importOnly` is true on an installation expected to include the wardrobe, check the root and restore the matching public/library first. For an actual import use the user's self-contained VRM 1.0. Inspect its materials with `inspect_avatar` before choosing tints. Set `inputVrm` in `examples/anime.json` to the source path relative to the checkout or an absolute path. Preserve the source and omit shading to keep its style. Skip starter, wardrobe and template operations.

For a template, use the `templates` list. Inspect `public/library/templates/<id>-full.webp` and supply the selected `template` id with any overrides. For example, `{"template":"akane","name":"Aya","hair":"White"}` preserves the template's styling while changing the name and hair color. Template shape values merge by key. Supply a complete wear or locks selection to replace that group. The separate `rigs` list describes source geometry for custom recipes.

Anime uses `build: "Sculpt"`. New Anime and `build: "PS2"` starters default to Athletic. PS2 uses compact geometry, faceted hair and baked shading. Keep the PS2 style on export and use the supplied Three.js loader for the exact shader. Templates keep their authored physiques. Set `build` to `Chibi` for compact mobile proportions. For example, `{"template":"mika","build":"Chibi"}` uses the same outfit and exports a smaller rigged model. Preserve the build when revising a project. Choose a starter using `body` ("Female" or "Male"), or set `base` to a rig id. Sculpt starters wear fitted tops and jeans. Starters and templates have removable underwear. When replacing `wear`, include the desired `InnerBottom` and `InnerTop` layers. Use `wear` to choose clothing and `style` to choose a hair mesh. Use `wear.Onepiece` for a single dress or costume. Keep bundled rig outfits only when preserving an existing project. A different hair mesh attaches to the head without independent spring motion. Check the neckline and scalp from multiple angles.

- Use a `tone` number from `skinTones` for a matched SkinColor face/body pair or `fantasySkinTones` for non-human colors and a listed `hair` label for cel shading. Zero tone and empty hair retain source maps.
- Use `shading` for rendering preferences. New starters default to `{"preset":"Anime"}`. Choose `Flat` for minimal shading, `Hoyo` for three tones and hair glints or `Manga` for monochrome ink. Use `avatar_options` for control ranges. Preserve existing overrides during revisions. The project stores light settings. New Anime exports also carry light hints for the kit. The destination must provide its own lighting and rendering passes. Textures and MToon material controls travel with the VRM.
- Pick a listed `iris`, optional `eyeColor` as #RRGGBB and numeric `brow`. Set `browColor` to `"hair"` or a `#RRGGBB` value, or omit it to keep the original eyebrow color. Check `public/library/features` for swatches.
- Set only relevant `values` using the exact feature keys. Start with subtle changes in the range −30 to 30. Limits are −100 and 100.
- For headwear, use a listed `hat` style or `"none"`. Set `hatColors` to override the crown, band and accent colors, e.g. `{"hat":"ranger","hatColors":{"primary":"#794328","secondary":"#202942","tertiary":"#edb550"}}`. Hair fits under the hat automatically. Clear `hatColors` when changing styles to restore the new default palette.
- Animal ears support optional `earColors` overrides. For example, `{"ears":"dog","earColors":{"primary":"#563323","secondary":"#d68983","tertiary":"#ffe6c3"}}` colors the fur, inner ear and tuft. Omit any channel to keep its original color.
- Use a fitted garment’s material keys or an imported VRM’s material indices for `tints` (#RRGGBB) or `textures` (base64-encoded UV-matched PNG data without the data URL prefix). Clear those maps when changing outfits. Follow the sibling edit-avatar-item skill for custom surface work.

### Tactical gear

Set one `hat` for tactical headgear. Helmet IDs are `ach`, `highcut` (headset and mic), `maritime` (open ears), `covered` (camouflage ACH), `flight` (smoked visor) and `riot` (transparent shield). Cloth options are `boonie`, `patrol`, `fieldcap` (tactical baseball cap), `service` (military beret), `watch` (knit cap) and `shemagh`. The three hat colors also control the camouflage on `boonie`, `patrol` and `covered`.

On `ach`, `covered`, `highcut` or `maritime`, add `optics` (`dual`, `quad`, `mono` or `goggles`). Set `opticsRaised` to true for a stowed pose. Choose `comms` independently. Use `headset` with one of these helmets or on its own, `earpiece` with uncovered ears, or `none` to remove the default headset on ACH, covered ACH and high-cut helmets. The flight helmet, riot helmet and shemagh do not accept comms. Both device placements are fixed in the exported VRM.

Use `eyewear` (`shades`, `ballistic`) and `covering` (`half`, `skull`, `gas`, `gaiter`, `scarf`) for separate face gear. The gas mask includes its own lenses. Raise mounted optics before adding eyewear or a gas mask. Flight and riot helmets have built-in visors, and the shemagh head wrap replaces the covering. Use `eyewearColors` or `coveringColors` with optional primary, secondary and tertiary hex values. For eyewear and the gas mask the secondary color controls lens tint. Set `facePaint` to `camo` or `grime` with optional integer `paintStrength` from 0 to 100 (default 100). For example, `{"body":"Female","hat":"highcut","optics":"dual","opticsRaised":true,"eyewear":"shades","covering":"half","facePaint":"camo","paintStrength":65}`.

Choose a camouflage print per item in the optional `patterns` object, for example `{"Tops-OCP":"tiger","Bottoms-Bloused":"tiger","AccessoryBack-Assault":"tiger"}`. Other supported pieces are `Tops-Uniform` and `Outerwear-Rain`. Set `patterns.hat` for `covered`, `patrol` or `boonie` headwear. The patrol cap defaults to the uniform camouflage. Use `woodland`, `desert`, `desertDigital`, `woodlandDigital`, `urbanDigital`, `arctic`, `tiger` or `fleck`. Omit the key for the original finish. Existing tints still apply over the new pattern. A full custom PNG takes precedence.

Mix `Tops-OCP`, `Bottoms-Bloused`, `AccessoryArm-Combat`, `AccessoryLeg-Knee` and `Shoes-ACU` in their matching wear slots. For a coordinated camouflage palette, set the same three tints on both garments, e.g. `Tops-OCP.0.primary`, `Tops-OCP.0.secondary`, and `Tops-OCP.0.tertiary` with matching `Bottoms-Bloused.0.*` keys. A whole-material tint recolors the entire print.

For uniforms choose `Tops-Uniform` (woodland), `Tops-Rolled`, `Tops-Sleeveless`, `Tops-Shell` (softshell), `Tops-Fleece` or `Tops-Patrol` (police). Use `InnerTop-Service` for a fitted base tee on either body and tint `InnerTop-Service.layer`. Select `Onepiece-Aviator` for a flight suit in place of both separates. For weather cover choose `Outerwear-Rain` or `Outerwear-Ghillie`. Leave hats off with either hood and use a short hairstyle. The hood follows the head and the mantle stays on the shoulders. Other uniform pieces have three dye channels, e.g. `Tops-Patrol.0.tertiary` for the hardware.

Choose one carrier. Use `Outerwear-PlateCarrier` or `Outerwear-LoadedCarrier` over a shirt. For a jacket over the armor, use `InnerTop-PlateCarrier` or `InnerTop-LoadedCarrier` and set Tops to `Tops-Field` for an open field shirt or `Tops-153c3ae7055ec2e0` for a cropped jacket. The loaded version includes a radio, magazine pouches, a first-aid pouch and a tourniquet. Trouser cuffs tuck into closed footwear automatically.

For lighter kits choose one of `Outerwear-Slick` (minimalist carrier), `Outerwear-ChestRig`, `Outerwear-Police` or `InnerTop-SoftArmor` (concealable vest). These share the one-carrier limit with the plate carriers above. To conceal soft armor, add a closed shirt. For an exposed fit, omit Tops.

The belt, shoulder, side and neck slots are independent of the carrier and gloves. For example, set `wear` to `{"Tops":"Tops-OCP","Bottoms":"Bottoms-Bloused","Outerwear":"Outerwear-Slick","AccessoryShoulder":"AccessoryShoulder-Pauldrons","AccessorySide":"AccessorySide-Flank","AccessoryNeck":"AccessoryNeck-Gorget","AccessoryWaist":"AccessoryWaist-Battle"}`. For a police kit pair `Outerwear-Police` with `AccessoryWaist-Duty`. Each accepts primary, secondary and tertiary tints such as `AccessoryWaist-Duty.0.secondary`. Check the silhouette in motion when mixing armor with bulky clothing.

Choose one pack in `wear.AccessoryBack` from `AccessoryBack-Assault`, `AccessoryBack-Rucksack` and `AccessoryBack-Medical`. For a bedroll, add `"AccessoryRoll":"AccessoryRoll-Mat"` alongside the pack. In the editor, select a backpack under Packs and enable Rolled sleeping mat. Use the material selector to dye either part. In a project file, include both explicitly. Use `"AccessoryBand":"AccessoryBand-Band"` for a left armband that works with gloves and `"AccessoryNeck":"AccessoryNeck-Tags"` for dog tags in place of neck armor. Each item has three fabric tints.

All three undershirt vests include a black tank. Choose `Bottoms-Combat` for olive combat pants with inset knee guards, `Bottoms-Bloused` for gathered uniform cuffs with the OCP print, `Bottoms-Cargo` for tan cargo pants or `Bottoms-Duty` for navy police trousers. Each takes three fabric tints. For a matched field uniform use `Tops-OCP` and `Bottoms-Bloused` with matching primary, secondary and tertiary colors. For a police uniform pair `Bottoms-Duty` with `Outerwear-Police`, `AccessoryWaist-Duty` and `Shoes-Duty`. The black duty boots use `Shoes-Duty.0.primary` for leather and soles, `.secondary` for the padded panels and laces, and `.tertiary` for metal hardware.

### Sculpt

For an adjustable physique choose `build: "Sculpt"` or `build: "PS2"` on a library starter or template. Choose `sculpt.preset` from Slim, Athletic, Curvy and Hourglass for Female or Slim, Athletic, Muscular and Heavyweight for Male. Check `avatar_options` for the exact keys by body. Use absolute overrides under `sculpt.values` in the range −100 to 100, for example `{"body":"Male","build":"Sculpt","sculpt":{"preset":"Muscular","values":{"arms":72,"frame":65}}}`. Ordinary `values` still controls the face and hair. Its five body sliders apply only in the other styles. Preserve both sets of settings on edits. Check the fit in motion. Save the editable project alongside the baked VRM.

### Fitted parts

Use MCP `list_pieces` with `body`, `slot`, `query` and `offset` to search names, filter base layers by fit, and see material keys. For offline lookup use `public/library/pieces/index.json` and `src/wardrobe.json`. Inspect `public/library/pieces/<id>.webp` before selecting. Pass IDs by slot. For example, use `"wear":{"Tops":"Tops-019","Bottoms":"Bottoms-002","Shoes":"Shoes-001"}` with `"locks":{"Front":"Front-001","Back":"Back-101"}`. Use the requested separates or Onepiece. Omit a slot to leave it empty in a fitted selection. Set `"outfit":"none","wear":{}` to remove every item. Optional slots include Outerwear, AccessoryNeck, AccessoryArm, Socks, InnerTop and InnerBottom. Search hair by style or group using `list_pieces`, e.g. `slot: "Front", query: "blunt bangs"`. Use the returned ID in `locks`. Aliases share the same mesh or scalp. AllHair replaces Front and Back. Use the hair color label independently. Remove wear or locks to return to the corresponding template selection.

For clothing, `list_pieces` returns one item per cut. Choose the desired `finishes[].id` for the wear slot and use that finish's `dyes[].key` values for Primary, Secondary and Tertiary. Some simple layers offer fewer areas. Supply hex colors under `tints` or base64 UV-matched RGB/RGBA PNGs under `textures`. For example, `"wear":{"Tops":"Tops-001"},"tints":{"Tops-001.0.primary":"#163058","Tops-001.0.secondary":"#ed5548","Tops-001.0.tertiary":"#ffc141"}` gives a navy tee with coral and gold accents. Preserve other requested slots. Clear obsolete keys for the replaced garment when switching finishes. Check the rendered areas since panel boundaries vary by finish.

Fitted separates use Astrid or Rimor as the receiving rig. Use the `materials[].key` from `list_pieces` for `tints` and `textures`. For example, `"tints":{"Tops-119.0":"#3f6092","Socks-001.layer":"#262837"}` changes a school jacket and tights independently. The `.layer` key controls a painted body layer before compositing. Use `avatar_options` for named fabric colors. Prefer these stable keys for separates, since numeric VRM indices can change with wardrobe order. Recheck fit during motion. The preview clip and facial expression selection stay in the editor.

## Produce and check both files

Call `create_avatar` with a recipe object and simple output stem, or save a UTF-8 JSON recipe and run `node tools/create.mjs recipe.json sora`. Each run makes a new directory in exports. This example uses a fitted tee, trousers and sneakers with a layered crop.

```json
{
  "name": "Sora",
  "base": "Yvette-Proto",
  "style": "Astrid",
  "wear": {"Tops":"Tops-007","Bottoms":"Bottoms-003","Shoes":"Shoes-007","InnerBottom":"InnerBottom-001","InnerTop":"InnerTop-005"},
  "hair": "Blond",
  "tone": 17,
  "iris": "Rimor",
  "eyeColor": "#3676be",
  "brow": 151,
  "values": {"eyeSize": 12, "jaw": -10, "hairVolume": 8},
  "tints": {"Tops-007.0.primary": "#6547ab"}
}
```

Confirm both output paths exist and check the reported MToon count. Open the project via Open character when the editor is available. Check the face, coverage and fit against the brief. Reopen the exported VRM. For engine delivery follow [import-mazat](../import-mazat/SKILL.md) and compare a target render against the kit PNG. A material count alone cannot verify shading. Explain approximations and identify untested views. Give the user both absolute file paths. Keep edits outside original assets and avoid overwriting prior versions.

For Three.js, Blender, Unity or Unreal handoff, follow [Import a Mazat character](../import-mazat/SKILL.md). Use the matching kit preview to check the chosen style, particularly PS2.
