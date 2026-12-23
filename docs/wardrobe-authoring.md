# Add a reusable fitted garment

Use this workflow for a requested library addition. For ordinary character styling, use [the creation workflow](../.agents/skills/create-avatar/SKILL.md). The desktop ZIP supports styling and export. Use a full Mazat source checkout for generators and catalog updates.

## Find a pattern to work from

- Run `node tools/create.mjs --pieces --slot Tops` with the intended slot. Use `--offset` to page and `--pieces ID --details` for finishes and controls. Inspect previews and the garments on a model. Choose a close cut and a second example with similar closures, layers or dye zones.
- Trace their IDs through `public/library/pieces/index.json`, `src/wardrobe.js`, `src/wardrobe.json` and the corresponding generator. Check which slot the editor exposes. A filename can predate a category change.
- Try the existing finish, pattern or UV-matched texture controls first. For a reusable alternate fabric on an identical cut, follow its finish family. Reserve new geometry for a different silhouette.

## Build in the library

1. Use a new stable ID. Keep older IDs, masks and files usable by saved projects. Record which pieces informed the new design. Work in a separate staging directory under `exports/` and review generated differences before replacing anything.
2. Follow the closest generator. See `tools/bake-urban.mjs` for tailored tops, `tools/bake-shirts.mjs` for shirts, `tools/bake-uniforms.mjs` for uniforms and `tools/bake-carriers.mjs` for layered gear. Inspect output paths and flags first. Some scripts rebuild a whole batch.
3. Preserve the fitted streams, UVs, normals, joint weights and index order. For each supported rig follow the reference part's file, vertex count (`n`) and index count (`count`). Check both Astrid and Rimor for a shared cut. Keep rigid hardware attached appropriately. Avoid attaching props to a single exported character.
4. Follow the example's catalog row, part maps, masks, layers, fit and sleeve rules. Register required shaded maps in the library index as in the source generator. Keep fabric keys stable and match dye controls to the actual zone map. Check the runtime slot and grouping in the wardrobe. Generate a matching preview with `node tools/wardrobe-thumbnails.mjs <id>` using the repo's browser test setup.

## Prove the item works

- Search by ID again. Equip it with the same recipe API as any stock piece. Reopen the saved project, switch colors independently, remove and re-equip. Check front, back and side in T-pose and idle, including overlaps at shoulders, waist and wrists. Test the builds and bodies the item supports.
- Export and reopen a VRM. Verify the actual material, alpha, outline and movement. Follow [import-mazat](../.agents/skills/import-mazat/SKILL.md) for a requested destination.
- For tops, [compare the shirt fit across poses](shirt-qa.md). Check the worst frames and any increases with the intended bottoms.
- Review catalog and asset diffs. For intentional additions record compatibility via `npm run compatibility:record` and refresh the reviewed inventory with `node tools/library-lock.mjs --update`. Investigate unexpected removals or changes before accepting a new inventory. Run `npm run library:check`, `npm test` and `npm run build`. Keep personal character exports out of the library.
