# Shirt fit review

## Front and back gallery

In the source checkout, double-click **Review Shirts.cmd** on Windows or run
`npm run review:shirts`. Install development dependencies with `npm ci` on a
fresh checkout. The renderer uses Chrome or Edge, or you can install Chromium
with `npx playwright-core install chromium`.

The [local gallery](http://127.0.0.1:46128/) opens and fills in while the
script renders. Keep the terminal running. Agents can use
`npm run review:shirts -- --no-open` and open the same URL in the user's browser.
Each eligible garment tile gets two views of its default finish on each
applicable Athletic starter. Both wear starter trousers. Undershirts are
shown alone, tops over the starter underlayer and outerwear over a plain
T-shirt. The arms are slightly apart to expose side seams.

Click a view to enlarge it. Typing a note flags that fit for repair. Use
**Looks good** to mark a reviewed fit, or click the active status to clear it.
Notes and statuses autosave by body and item ID in
`exports/shirt-review/notes.json`, outside Git and the published build.
**Export notes** downloads every card without images, even when filtered.
An empty status means unreviewed. The download includes edits still waiting
to save locally. Failed saves retry while the review is open.

Screenshots live in memory. Starting another batch discards the previous
previews and retains the feedback. Ctrl+C or closing the last gallery tab
for a minute stops the server. A static review complements the motion checks below.

## Shirt fit in motion

Run from the source checkout with the usual editor dependencies installed. Start with a single cut when iterating. The full run takes longer and builds each visible top on both rigs with dark jeans. No browser or running editor is required.

```sh
npm run qa:shirts -- --top Tops-Initial_050 --bottom Bottoms-Cargo --out exports/hoodie
npm run qa:shirts -- --arms --out exports/underarms
npm run qa:shirts -- --torso --out exports/torso
npm run qa:shirts -- --torso --full --top Tops-115126bfcfd4b272 --out exports/full-body
npm run qa:shirts -- --out exports/before
# After editing the fit or library
npm run qa:shirts -- --baseline exports/before/scores.json --out exports/after
```

Open the output folder's `index.html`. Hover a cell to identify the clip and frame of the peak crossing. The header counts combinations above the threshold for each motion. The JSON stores every sampled frame in order. With a baseline, red flags mean **an individual frame increased by more than 10 mm**. The command exits with code 1 after writing the report if any such increase needs review. A lower peak can still hide an increase on another frame. New combinations without a match are shown with only the current number.

- Repeat `--top` for more cuts. Use `node tools/create.mjs --pieces --slot Tops` and the equivalent for Bottoms to find IDs. Test a loose pair of trousers, shorts and a skirt as well as jeans.
- Use `--body Female` or `--body Male` to isolate a rig. Use `--build Sculpt` (Anime, default), `--build Chibi` or `--build PS2`. Keep each build, bottom, body region and constraint mode in its own output folder.
- The default sweep checks the hip area in 38 frames. Use `--arms` for 18 upper-body samples including punches, stretches, guard and running. Supply a matching arms baseline for comparisons.
- Use `--torso` to inspect the chest, abdomen and waistband against skin and undershirts in the same 18 samples. `--full` switches to the optional full-body export. Check the two modes separately. Inspect the view up through the hem and down through the collar as well as looking along the outside of each sleeve.
- Use `--fallback` for a comparison with a previous export pipeline that included roll constraints. This ignores those helpers and compares ordinary skeletal deformation. Current shirt fitting uses no helper joints.
- Use `--jobs 1` for less memory use. The default is four workers.

## What to inspect

The check reads meshes and skin weights back from generated VRMs. It applies sampled library motions relative to the pelvis and measures the summed length of intersecting triangle segments. The hip sweep tests tops against bottoms, including the inside leg seam. The underarm sweep measures tops against skin and undershirts around the shoulders and upper arms. Both sample texture alpha to exclude cutouts. This is a screening metric. It is sensitive to hidden lining and internal crossings. It measures neither penetration depth nor visible pixels. It does not cover the whole body, every clothing layer, every physique, alternate finishes or every frame in a clip.

Inspect flagged frames from front, three-quarter, side and back, then play through the motion. Look for disappearing seams, a belt passing through cloth, an opening revealing skin and a hem that follows the wrong leg. Review extreme sitting, crouching and high kicks separately. In a target game, check the actual retargeted animation and the transitions into and out of these poses. To add coverage, extend the motion table in `tools/shirt-poses.mjs` and regenerate both sides of the comparison.

## Export behavior

For fitted characters, **Body → VRM export → Preserve full body** keeps skin geometry and disables clothing cutouts on the skin texture. The preview, saved project and export use the same setting. Use `preserveFullBody: true` in an agent recipe. It is off by default because tightly fitted garments can show skin in motion. It does not reconstruct skin in imported VRMs, undo character styling or preserve all hidden polygons in the garments themselves.

To update a fitted top, run `node tools/bake-shirt-coverage.mjs`, then compare the motion sweeps against the prior version. The bake measures contact on each rig with the shirt's usual skin cutouts disabled. It records the affected regions in body texture coordinates in `src/shirt-coverage.json`. Only areas inside the existing garment coverage are eligible for removal. Unmeasured cuts fall back to the original conservative fitting. Other layers such as shoes and trousers can still hide skin independently.

The editor fits the assembled character before writing the VRM. It trims covered triangles beneath opaque fabric, nests the waistband and blends ordinary hip, spine and upper-leg weights across the overlap. Skirt combinations keep their shared drape. Open and split panels have different movement from closed hems. Fit is baked into each outfit. Reopen the saved Mazat project and export again to pick up changes or swap clothes. Removing a garment from a finished VRM can expose omitted triangles.

The fit uses standard indexed geometry and up to four joint weights. Preserve the original bind pose, joint weights, indices and material alpha cutoffs on import. Test an exported file with a plain glTF loader and no constraint solver. Check the outline and shading separately with the intended renderer. Arbitrary retargets, extreme ranges of motion and alternate body shapes can still produce intersections.

The rapid checks in `npm test` protect representative hoodie and blazer cases. Run the full comparison before shipping a change to shared skinning. Keep the before and after scores separate until the increases have been reviewed.
