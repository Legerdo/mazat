# Working in Mazat

Mazat is a 3D character builder for games and media. It combines a rigged body, fitted wardrobe, hairstyles, face controls and toon materials. A character request normally means **create an editable `.avatar.json` and a rigged VRM 1.0 using the existing library**. If the user requests an engine or scene, **integrate the chosen shader and verify the rendered result there**.

## Start here

1. Read [create-avatar](.agents/skills/create-avatar/SKILL.md). Work from the Mazat root. If dependencies are missing, use Node 22.12+ and run `npm ci` in a checkout or `npm ci --omit=dev` in an extracted desktop ZIP.
2. Get current options with MCP `avatar_options` or `node tools/create.mjs --list`. Check the brief for target, proportions, silhouette, colors, layers and finish. Use a template for a close starting look or `body` for a plain starter. Preview templates at `public/library/templates/<id>-full.webp`.
3. For revisions, copy the user's project and preserve untouched selections, build, physique, shading and custom colors. A VRM alone lacks the fitted wardrobe recipe. Follow [edit-avatar-item](.agents/skills/edit-avatar-item/SKILL.md) for imports and omit `shading` to preserve source materials unless asked to restyle them.

## Choose proportions and physique

| Editor style | Recipe `build` | Best use |
| --- | --- | --- |
| Anime | `Sculpt` | Default for PC, console and anime-themed games. Full-height proportions show facial detail, silhouettes and layered outfits well. |
| Chibi | `Chibi` | Especially useful on mobile and in distant gameplay cameras. The large head and compact body keep expressions and silhouettes readable at small sizes. |
| PS2 | `PS2` | Retro games with an early-2000s look. Faceted forms, chunky hair and low-resolution textures. |

All three share the wardrobe. For new Anime and PS2 starters choose `body` and `sculpt.preset`. Both default to **Athletic**. Templates keep their authored proportions. Chibi uses its own proportions and standard `values` controls.

| Body | Physique presets |
| --- | --- |
| `Female` | `Slim` narrow frame, `Athletic` defined shoulders and legs, `Curvy` fuller hips and thighs, `Hourglass` pronounced waist contrast |
| `Male` | `Slim` lean frame, `Athletic` defined taper, `Muscular` broad chest and arms, `Heavyweight` largest overall frame and thicker waist |

Use `sculpt.values` for individual **absolute** overrides from −100 to 100. Check `--list` for the chosen body's keys. Here is a starter recipe for a broad-shouldered character.

```json
{"name":"Rowan","body":"Male","build":"Sculpt","sculpt":{"preset":"Muscular"},"shading":{"preset":"Anime"}}
```

## Find hair and clothes by tag

Use [asset-tags.json](src/asset-tags.json) to shortlist each part of the look. Pick one or two relevant tags per slot. For a cozy student, try Cozy on knitwear, School on bottoms and Nerdy on hair. A plain shoe can complete the look without sharing those tags. Confirm fit separately with the body filter.

| Group | Vocabulary |
| --- | --- |
| Vibe | Cool, Cute, Sexy, Handsome, Elegant, Nerdy, Frumpy, Cozy, Rugged, Edgy, Playful, Serious |
| Aesthetic | Casual, Streetwear, Formal, School, Sporty, Tactical, Workwear, Fantasy, Traditional, Futuristic, Alternative, Loungewear |
| Presentation | Masculine, Feminine, Neutral, Minimal, Detailed, Statement |

The map is keyed by asset ID. `--pieces` and MCP `list_pieces` search names and IDs. For a tag intersection, run the first command with the desired tag names, then look up candidates with the second.

```sh
node -e "const want=process.argv.slice(1); for(const [id,t] of Object.entries(require('./src/asset-tags.json'))) if(want.every(x=>t.includes(x))) console.log(id,t.join(' '))" Tactical Rugged
node tools/create.mjs --pieces Tops-Combat --body Male --details
node tools/create.mjs --pieces hoodie --slot Tops --body Female
node tools/create.mjs --pieces bob --slot AllHair
```

- Inspect the returned preview files. If matches are sparse, drop a tag, search by cut or browse the slot using `--offset` with `nextOffset`. Verify the exact ID and slot. Some tag keys represent aliases, legacy entries or separate controls.
- Use the returned `field`, `slot` and chosen finish ID. Clothes go in `wear`. Use that finish's `dyes[].key` in `tints` with hex colors. Hair meshes go in `locks`. Choose `AllHair` or modular pieces. Set `hair` for color and `browColor` to `"hair"` to match. Rig hairstyles listed under `rigs` use `style`.
- Trait keys such as `hat-boonie` become `"hat":"boonie"`. Check `--list` for valid choices. The male ribbed tank lookup key `InnerTop-003-male` maps to `wear.InnerTop` = `InnerTop-003` on the Male body.
- Supplying `wear` or `locks` replaces that entire selection. Include desired base layers, shoes and accessories. Choose `Onepiece` or separates. Clear obsolete dye and texture keys. See [a complete recipe](examples/wardrobe.json).
- Use the closest fitted pieces, dyes and supported patterns. Explain visible compromises. Raw stock IDs cannot be worn. Avoid improvised meshes, painted substitutes and downstream clothing rebuilds. For explicitly requested custom clothes, follow [wardrobe authoring](docs/wardrobe-authoring.md) in the source repo and add a reusable fitted item based on similar library pieces.

## Choose the shader before export

`build` controls geometry. `shading.preset` controls the look on Anime and Chibi. Preserve the user's choice. For PS2, set `build` to `PS2` and let Mazat apply its dedicated shader automatically.

| Recipe `shading.preset` | What to look for |
| --- | --- |
| `Anime` | Default cel shading with clear shadow shapes. On Sculpt, look for subtle nose definition, clothing shadows and thin outlines where garments overlap. Small hardware should stay clean. |
| `Flat` | Minimal light and shadow contrast with readable base colors and outlines. |
| `Hoyo` | Three-tone shading, stronger colored shadows, rim light and glints across the hair. |
| `Manga` | Monochrome artwork with high-contrast blacks and heavier ink contours. |

PS2 uses nearest-filtered textures, vertex shading and a dedicated lighting pass at native viewport resolution. Avoid a full-screen pixelation filter.

## Export and verify

Run MCP `create_avatar` or save a UTF-8 JSON recipe and run `node tools/create.mjs recipe.json rowan`. Each run creates a fresh directory under `exports/`. Inspect the reported paths, build, shading and MToon count. Reopen the project and VRM. Check the face, scalp, layers, underarms and hem from multiple angles and in motion. Keep normal clothing coverage unless requested. `preserveFullBody: true` retains skin beneath garments and can expose clipping.

Return both absolute paths, the build, physique where applicable, shader and any approximations or unverified checks. For a file-only request, preserve VRM 1.0 MToon and explain how to preview the chosen style. A generic glTF or PBR import can lose toon materials, outlines and expressions.

## Integrate into the destination

Read [import-mazat](.agents/skills/import-mazat/SKILL.md). Use a matching kit or open **Home → Integrate with agent** in the same Mazat version, add the final VRM and get the target kit. Read its AGENTS.md and manifest. Keep the full model ID including its suffix. Check `style` (build) and `shading` separately against the recipe. Some VRMs report only `Embedded MToon`.

| Target | First render |
| --- | --- |
| Three.js | Use the kit loader and `const view = await previewMazat(id, canvas)`. Each frame call `view.vrm.update(deltaSeconds)` then `view.render()` to retain the studio pass. |
| Blender | Use any current kit, the VRM extension and `blender_preview.py` directly. For Anime garment ink use Blender 4.3.2 and F12 with compositing enabled. Material Preview omits the pass. |
| Unity | Open `<id>_Mazat.unity`. Verify URP MToon outlines and retain the scene's PS2 material overrides. |
| Unreal | Use the `MazatPreview` camera, post process and `Studio/SK_Studio`. |
| Godot | Run `<id>_Preview.tscn` with godot-vrm and MToon. |

Compare a real target render with `references/<id>.png` in the same pose before changing lighting. Carry the shader, lights and required render passes into the delivered scene and recheck its camera. Three.js is the reference for Mazat-specific effects. Other engines can differ. File checks and installer logs alone cannot establish visual fidelity. If the target is unavailable, deliver the kit and exact next command or scene path, and mark visual verification pending.

## Repository maintenance

- Keep the reviewed public/library tree complete. Keep recent characters, personal projects, source VRMs, credentials and exports outside Git and the published build.
- Run `npm ci`, `npm test` and `npm run build` before sharing. The Pages artifact is site/dist.
- Use CONTRIBUTING.md for bug reports. Search open and closed issues before filing. Only file with permission. Do not open pull requests.
