# Mazat tag review

From the repo root run `npm run review:tags` or double-click **Review Tags.cmd** on Windows. The gallery opens at [127.0.0.1:46132](http://127.0.0.1:46132/). Use one tab at a time. Stop the server with Ctrl+C.

- Click a card to edit. Use the arrow keys to move through the results, or **Approve & next** to mark each item reviewed as you go. The circle on a card toggles its review status without opening it.
- Pick a tag in the sidebar. Switch between **Tagged** and **Missing tag**. The counters respect search, category and review status. Quick additions and removals leave the review status unchanged.
- Changes save immediately to `src/asset-tags.json` by stable ID. **Undo** reverses the last change in the current tab. **Reset edits** restores the open asset to its state at page load. **Export all** downloads the full tag map even when filtered. Review status lives only in ignored `exports/tag-review/progress.json`.
- A hairstyle with verified duplicates shares its tags across those IDs. Clothing finishes have their own entries. The male tank uses the review key `InnerTop-003-male` for the male variant of `InnerTop-003`. Trait keys use the slot and choice separated by a hyphen. Review keys are for metadata lookup and are not interchangeable with wearable IDs. Legacy items are labeled.

## Consistency

Choose up to two **Vibe** tags for the impression an item gives, up to two **Aesthetic** tags for the setting or style it suggests, and one or two **Presentation** tags for how it reads visually. Use at most five tags in total. Leave weak associations out. Presentation describes styling. Body compatibility comes from the editor. A plain piece can have just Neutral or Minimal. Tag the default silhouette and design, ignoring temporary dyes.

Run `node --test tools/tag-review/test.mjs` after adding assets or changing tags. It checks coverage against the library, thumbnail availability, linked styles and the vocabulary rules.
