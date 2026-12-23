const key = (r) => [r.body, r.top, r.bottom, r.build].join("/");
const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

// Compare like-for-like frames. Allow a small tolerance at UV boundaries.
export function report(run, prior) {
  const { frames, results, fallback } = run;
  const labels = [...new Set(frames.map((f) => f.label))];
  const baseline = new Map(prior?.results.map((r) => [key(r), r.scores]));
  const unscored = results.filter((r) => !baseline.has(key(r))).length;
  let regressions = 0;
  const rows = results
    .map((r) => {
      const before = baseline.get(key(r));
      const flags = r.scores.filter(
        (v, i) => before && v > before[i] + 10,
      ).length;
      regressions += flags;
      const cells = labels.map((label) => {
        const ids = frames.flatMap((f, i) => (f.label === label ? [i] : []));
        const peak = ids.reduce((a, b) => (r.scores[a] >= r.scores[b] ? a : b));
        const f = frames[peak];
        const v = r.scores[peak];
        const old = before && Math.max(...ids.map((i) => before[i]));
        const alert = ids.some((i) => before && r.scores[i] > before[i] + 10);
        return (
          '<td class="' +
          (alert ? "up" : v > 10 ? "flag" : "") +
          '" title="' +
          (f.id ? f.id + " · frame " + f.frame : "Bind pose") +
          '">' +
          (old == null ? "" : "<small>" + old + " → </small>") +
          v +
          "</td>"
        );
      });
      return {
        peak: Math.max(...r.scores),
        html:
          '<tr data-flags="' +
          flags +
          '">' +
          "<th>" +
          escape(r.label) +
          " · " +
          escape(r.body) +
          "<small>" +
          escape(r.top) +
          "</small></th>" +
          cells.join("") +
          "</tr>",
      };
    })
    .sort((a, b) => b.peak - a.peak);
  const stats = labels.map((label) => {
    const indices = frames.flatMap((f, i) => (f.label === label ? [i] : []));
    const count = (a) =>
      a.filter((r) => indices.some((i) => r.scores[i] > 10)).length;
    const compared = results.map((r) => baseline.get(key(r))).filter(Boolean);
    const old =
      compared.length === results.length
        ? count(compared.map((scores) => ({ scores }))) + " → "
        : "";
    return "<td>" + old + count(results) + "</td>";
  });
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Mazat · Shirt fit</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:3vw;background:#111215;color:#f8f7f4;font:15px system-ui}
h1{margin:.4em 0;font-size:clamp(24px,3vw,42px)}p{line-height:1.55;max-width:90ch;color:#c5c5ca}
b{color:#ffb465}section{border:1px solid #36383f;max-height:68vh;overflow:auto;border-radius:12px}
input{background:#23242b;color:inherit;padding:11px;border:1px solid #53565f;border-radius:8px;margin:8px 12px 16px 0}
table{width:100%;font-size:13px;font-variant-numeric:tabular-nums;border-spacing:0;text-align:right}
td,th{padding:10px;white-space:nowrap;border-bottom:1px solid #34363b}td{color:#91949b}
th:first-child{text-align:left;position:sticky;left:0;background:#191b20}
thead{position:sticky;top:0;background:#212228;z-index:1}thead td{color:#fff;font-weight:bold}small{color:#9c9ea7;font-weight:400}th small{display:block}
.flag{color:#ffbc6a;background:#31271e}.up{color:#ffada9;background:#44232a}tr:hover td{outline:1px solid #777}
</style><b>MAZAT &nbsp; / &nbsp; WARDROBE QA</b>
<h1>Shirt fit in motion · ${results[0].torso ? "Torso" : results[0].arms ? "Underarms" : "Hips"}${results[0].preserveFullBody ? " · Full body" : ""}</h1>
<p>${results.length} combinations × ${frames.length} poses · ${escape(results[0].bottom)} · ${escape(results[0].build)} · ${fallback ? "Constraints disabled" : "Exported rig"}</p>
<p>Numbers show the longest total intersection in one frame, in millimetres. Hover for the clip and frame. Orange marks more than 10 mm. A crossing inside a fold may be hidden, so inspect the pose before changing a garment.</p>
${prior ? "<p>Previous → current. Red marks an increase above 10 mm in any matching frame, even if the peak improved. " + regressions + " frames increased. " + unscored + " combinations have no baseline.</p>" : ""}
<input id="find" type="search" placeholder="Filter by shirt or rig" aria-label="Filter by shirt or rig">
${prior ? '<label><input type="checkbox" id="only">Show increases only</label>' : ""}
<section><table><thead><tr><th>Shirt and rig</th>${labels.map((x) => "<th>" + escape(x) + "</th>").join("")}</tr>
<tr><th>Runs above 10 mm</th>${stats.join("")}</tr></thead>
<tbody>${rows.map((r) => r.html).join("")}</tbody></table></section>
<script>
const search = document.getElementById("find"), only = document.getElementById("only");
function filter() {
  for (const r of document.querySelectorAll("tbody tr"))
    r.hidden = !r.cells[0].textContent.toLowerCase().includes(search.value.toLowerCase()) ||
      (only?.checked && Number(r.dataset.flags) === 0);
}
search.oninput = filter;
if (only) only.onchange = filter;
</script>`;
  return { html, regressions };
}
