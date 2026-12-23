# Working in Mazat

Use the editor's fitted library for character requests. A description or reference image is a brief for styling a character. It does not by itself call for new assets or changes to the editor.

## Create or revise a character

1. Read [create-avatar](.agents/skills/create-avatar/SKILL.md). Work from this directory. If dependencies are missing, use Node 22.12+ and run `npm ci` in a checkout or `npm ci --omit=dev` in an extracted desktop ZIP.
2. Start from a copy of the user's `.avatar.json`, a template or a starter. Preserve existing build, shading and untouched selections. For a VRM alone, read [edit-avatar-item](.agents/skills/edit-avatar-item/SKILL.md). A flattened import lacks the fitted wardrobe recipe.
3. Search with MCP `avatar_options` and `list_pieces`, or use the CLI below. Inspect the preview images of likely cuts. Browse the whole slot if a keyword misses. Use the closest silhouette, finish, layers, dyes and supported patterns. Explain visible approximations. Raw stock IDs cannot be worn.
4. Use the returned slot and finish ID in `wear`, hairstyle IDs in `locks` and the chosen finish's dye keys in `tints`. Each supplied group replaces that selection. Carry over other desired pieces, including inner layers. Use `Sculpt` for the Anime build. Shading is a separate choice.
5. Run `create_avatar` or the CLI. Check the actual project and VRM, including fit in motion. Return both paths and identify unverified checks. Keep original files intact.

```sh
node tools/create.mjs --list
node tools/create.mjs --pieces hoodie --slot Tops --body Female
node tools/create.mjs --pieces Tops-Initial_050 --details
node tools/create.mjs examples/wardrobe.json sora
```

If a key feature is missing, describe the nearest match. Avoid one-off meshes, primitive clothing, painted substitutes and downstream outfit rebuilds. For a requested custom garment, follow [wardrobe authoring](docs/wardrobe-authoring.md) in the source repo. Use similar fitted pieces as references and add a reusable library item before equipping it.

## Deliver to an engine

Read [import-mazat](.agents/skills/import-mazat/SKILL.md) before importing. Use **Home → Integrate with agent**, add the final VRM and get the target kit. Read its AGENTS.md and manifest. Keep the full model ID. For a bare VRM delivery preserve MToon and tell the user which preview route to use if needed.

| Target | First render |
| --- | --- |
| Three.js | Kit loader, `previewMazat`, then `view.render()` after updates |
| Blender | Any current kit, VRM extension and `blender_preview.py` directly |
| Unity | Generated `<id>_Mazat.unity`, URP MToon outline feature, scene overrides for PS2 |
| Unreal | `MazatPreview` camera and `Studio/SK_Studio` |
| Godot | `<id>_Preview.tscn` with godot-vrm and MToon |

Compare a real target render with `references/<id>.png` before changing scene lighting. File checks and installer logs alone cannot establish shader fidelity. If the target is unavailable, mark visual verification pending.

## Repository maintenance

- Keep the reviewed public/library tree complete. Keep recent characters, personal projects, source VRMs, credentials and exports outside Git and the published build.
- Run `npm ci`, `npm test` and `npm run build` before sharing. The Pages artifact is site/dist.
- Use CONTRIBUTING.md for bug reports. Search open and closed issues before filing. Only file with permission. Do not open pull requests.
