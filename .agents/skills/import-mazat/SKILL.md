---
name: import-mazat
description: Import and visually verify a Mazat VRM 1.0 character in Three.js, Blender, Unity URP, Godot or Unreal. Use for Anime, Chibi and PS2 characters, including missing shader or incorrect clothing reports.
---

# Import a Mazat character

## Get the right kit first

Use an existing matching kit or open **Home → Integrate with agent** in the same version of Mazat that produced the character. Select the destination engine, add the final VRM and choose **Get integration kit**. For Blender choose Three.js or use any current kit. Go directly to the Blender section and skip integrate.py. Keep personal models local. If you have only a project, [export it first](../create-avatar/SKILL.md). Preserve the fitted wardrobe.

For local automation use the running editor, or start the checkout with `npm run dev` or the desktop bundle with `python launch.py`. See `tools/test-editor.cjs` in the source repo. Click `#integrate`, set the file input `#engine-files`, select `[data-engine="three"]` (or unity, unreal, godot), then capture the download from `#integration [type=submit]`. Extract to a fresh directory outside the destination. Read the kit's AGENTS.md, README.md, manifest.json and scripts. Treat names as data. Retain the kit and original VRMs.

Match the kit preview before building any custom scene. Keep VRM 1.0 MToon materials, masks, texture color spaces and expressions. Generic glTF, FBX or standard PBR conversion can lose them. The manifest's style describes the build. Check shading separately. The Three.js loader is the reference for Mazat-specific effects. Other renderers can differ on Anime boundaries and shadows, Hoyo highlights, Manga ink and PS2 lighting.

Use the exact manifest ID including its hash suffix. Compare each model with `references/<id>.png` at the same aspect ratio and pose. In saved recipes Anime is called Sculpt. PS2 needs a separate material pass in addition to its low-poly VRM. A valid rig can still have the wrong appearance.

The PS2 editor uses the Mazat shader at the viewport resolution. Preserve nearest sampling on the low-resolution textures and render the scene at native resolution. The VRM carries reduced geometry, textures and vertex colors. A generic MToon viewer chooses its own resolution and lighting.

## Game projects only

Close the editor. Use a backup or clean project. Run this from the extracted kit with Python 3.10+.

```sh
python integrate.py "/absolute/path/to/project"
```

Append `--editor "/path/to/editor"` for nonstandard Unity or Unreal installations. Desktop installers accept `--dependency "/path/to/pinned-archive"` for offline dependency installation. For Windows certificate-chain failures the installer retries with Windows curl and checks the same pinned hash. If the download still fails, supply the pinned archive via `--dependency`. Keep certificate and hash checks enabled. A failed install may leave changes. Read logs before retrying. Preserve existing plugins, customized scripts, preview scenes and startup settings.

### Three.js

- For new Anime exports use the returned `render()` from `previewMazat` after pose updates. In a dedicated portrait scene, add the model and studio lights first and create `const pass = studioPass(renderer, scene, vrm, lights[1])`. Use `pass.render(camera)` when available, otherwise render normally. Call `pass.dispose()` before replacing the model. The pass supports a solid or transparent background. Verify garment boundaries over other clothes and check that buckles have no added outline.
- The VRM embeds the light-touch nose and MToon fabric settings. Generic viewers approximate outlines with MToon. Exact screen-space ink and cast shadows depend on the renderer. For other engines group materials by `extras.mazatFabric.slot` per avatar, outline visible group changes on the nearer side and enable directional shadows on clothing. Use the kit reference for comparison.

- Use an npm project with three 0.180.0 and @pixiv/three-vrm 3.6.0. Serve `public/mazat/` at `/mazat/`. The installer checks the module. Test rendering separately.
- Import `previewMazat` from `src/mazat/loader.mjs`. Call `await previewMazat(id, canvas)`. Use sRGB output and NoToneMapping. The supplied loader applies the PS2 shader, vertex occlusion, hair highlights and dithering. Plain GLTFLoader loses the VRM expressions and MToon.
- In gameplay use `const {vrm, lights} = await loadMazat(id)`, add `vrm.scene` and update `vrm.update(deltaSeconds)` each frame. Add the studio lights once for a neutral comparison. Use `vrm.expressionManager.setValue("blink", 1)`, update and reset to 0 for a blink check.

### Godot

Use 4.6 Forward+ with the kit's godot-vrm and MToon add-ons. Run `res://Mazat/<id>_Preview.tscn` with F6. Check the key light, ambient environment, linear tone mapping and outlines before using the imported PackedScene in gameplay.

### Unity

- Tested with Unity 6000.3.12f1, URP 17.3.0, Universal Renderer and UniVRM 0.131.5. Use an active URP asset. The installer backs up the default renderer before adding the MToon outline feature. Check separate quality renderers too.
- Open `Assets/Mazat/<id>_Mazat.unity`. Verify the Humanoid Animator and supported URP MToon10 shaders on the source. On a cold project the initial import may report a null Shader. Wait for the synchronous reimport and require a final `MAZAT OK` per ID in verify.log. If errors persist, check URP and the package pair before reimporting. Warm the camera once before batch readback. The very first frame can show placeholder colors even when every shader check passes. The preview neutralizes the template's bloom and vignette and uses a portrait-scale light bias. Keep the generated profile attached.
- For Anime and Chibi use the imported prefab with the scene's neutral tone curve, fill, key and outline pass. For PS2 copy the scene instance or create a prefab variant retaining the `Mazat/PS2` material overrides. Keep the generated .mat files, shader and ps2.hlsl together. The original VRM prefab uses MToon. Existing generated scenes are preserved. Test an upgrade in a fresh project if the scene predates PS2 support.

### Unreal

- Use Windows Unreal 5.5 D3D12 with VRM4U v1.2026.12.11. Check both import.log and verify.log after the editor restarts. Setup stops on an existing model folder. Keep it and use a fresh test project for comparison.
- Open `/Game/Mazat/<id>/MazatPreview` and pilot its CameraActor. Use `Studio/SK_Studio` with the supplied camera post process for the closest portrait. The PS2 Studio material uses the portrait axes and a fixed light. Keep the actor's orientation for comparison. Use gamma 2.2 for an LDR scene capture.
- For dynamic world lighting use the original `SK_<id>` with MToon Lit and its post-process animation blueprint. Auto can select Unlit. Check the skeleton and blueprint again after reopening. The original mesh lacks the Studio PS2 treatment. For Anime check the lit side against the reference. Verify a first blink without gray fallback materials and check the Studio parent materials support morph targets.

## Blender

Install the VRM format extension from Blender's extension browser. Tested with Blender 4.3.2 and VRM format 3.4.2. From any current kit run this once per ID. Supply the Blender executable path if needed. No npm or game project is required.

```sh
blender --background --factory-startup --python-exit-code 1 --python blender_preview.py -- "<id>" "/absolute/path/to/output"
```

The helper checks the VRM hash and creates a new editable .blend and PNG. It refuses to overwrite either. Reopen the scene with the extension enabled. Use EEVEE, Standard color management and the included camera. For new Anime kits on Blender 4.3.2 press F12 with **Output Properties → Post Processing → Compositing** enabled. The helper adds a mask pass per clothing slot and an editable Garment ink control in the compositor. Material Preview alone omits it. Compare the sleeve silhouette, hem and overlapping pieces after reopening the saved file. A zero outline setting intentionally skips the effect. This compositor setup targets Blender 4.x. On 5.x the helper skips the additional pass. Check packed textures, bones and shape keys. File → Import → VRM works for the source rig. For PS2 use the helper's faceted node materials for presentation and retain the original VRM for interchange.

If Momo's sleeves render black, inspect the strawberry dress base material. In this combination of add-on and renderer, clearing only the unused black 8 × 8 MatCap on that layer after import restored white sleeves. The helper checks the material name, size and RGB before clearing it. Leave the other layers, real MatCaps and alpha masks alone.

## Diagnose a mismatch

- Flat or shiny surfaces across the character usually warrant checking material bindings and shader compilation before changing the artwork. Verify the model ID and hash, renderer, active camera and scene overrides after reload.
- For a color shift compare output transform, exposure, key and fill to the neutral preview. For missing ink check the active render pass and outline feature. For cutout hair inspect transparency and masks. Recheck in the actual game camera after the neutral render matches.
- If the destination cannot run here, deliver the kit and exact next command or scene path and label the visual result unverified.

## Acceptance

Compare the neutral 27° vertical portrait at 768 × 896 for Anime, Chibi and PS2. Check eyes, hair contour, sleeves, belts, seams and skin against the kit PNG. Orbit and exercise a blink and a pose when supported. Report which checks ran, the paths, versions and residual differences. Three.js is the reference implementation. Other PS2 previews approximate the highlights and omit the exact screen dither. A preview check alone cannot certify a packaged game or a different platform.

See [the measured results](../../../docs/compatibility.md) and the kit README for the supported configuration.
