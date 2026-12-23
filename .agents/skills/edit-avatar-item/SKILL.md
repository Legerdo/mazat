---
name: edit-avatar-item
description: Edit a specific clothing, hair or face material on an exported VRM character using Mazat. Use for texture replacement and geometry fitting requests.
---

## Prefer an editable project

When the project is available, copy the .avatar.json and follow [create-avatar](../create-avatar/SKILL.md). Use `list_pieces` or `node tools/create.mjs --pieces` to match fitted items, finishes and dye regions. Preserve the other slots and style. For a requested custom silhouette, follow [wardrobe authoring](../../../docs/wardrobe-authoring.md) and equip the new library ID.

## Direct VRM edits

Use this route for edits to a flattened file. Importing an arbitrary VRM cannot restore the template's fitted slots. Start with `inspect_avatar` on the requested VRM. Identify the item by material name and mesh usage. Several items can share a mesh and a single vertex buffer. Select the material index from this exact model.

Use `replace_item_texture` with a PNG matching the item's UV layout. It rebinds base color and a linked MToon shade texture while preserving other material settings. For a small fit adjustment, use `offset_item_surface` on that material. Positive values expand along local vertex normals. Inspect a bent-limb pose for clipping. Each tool writes a new VRM in exports. Use that output as input for the next edit.

For an explicit external mesh repair, work on a duplicate, preserve UVs, joint weights and shape keys, and check neutral and bent poses after export. Keep new clothing design in the Mazat library.

Use Open character on the edited VRM 1.0 to review the actual maps. Imported models open with their existing textures. Select a tile only to replace them. A material edit to a VRM leaves the source recipe unchanged. For editable texture revisions, use the fitted fabric key from list_pieces or the source rig material index from avatar_options in the recipe's textures map with the base64 PNG. Chibi compacts materials on export, so exported indices can differ from recipe indices. Preserve the build and use create_avatar to export a fresh pair. For geometry edits, open the new VRM and save it as an imported project. This embeds the new mesh and retains its own outfit.

For Three.js, Blender, Unity, Godot or Unreal handoff, follow [Import a Mazat character](../import-mazat/SKILL.md). Use the matching kit preview to check the chosen style, particularly PS2.
