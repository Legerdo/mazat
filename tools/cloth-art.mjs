// SVG tailoring primitives on the 1024-unit wardrobe drafting grid.
export function clothArt() {
  let svg = "";
  const fill = (tone, ink) =>
    "rgb(" + Math.round(150 * tone) + "," + 80 * ink + ",0)";
  function panel(path, tone = 1, ink = 0) {
    svg += `<path d="${path}" fill="${fill(tone, ink)}"/>`;
  }
  function seam(path, w = 1.3, tone = 0.58, ink = 3, dash = 0) {
    svg += `<path d="${path}" fill="none" stroke="${fill(tone, ink)}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${w}" stroke-dasharray="${dash || "none"}"/>`;
  }
  function bar(x, y, w, h, tone, ink = 0, r = 0) {
    svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill(tone, ink)}"/>`;
  }
  function snap(x, y) {
    for (const [r, tone, ink] of [
      [5, 0.49, 3],
      [3.9, 1.16, 1],
      [3.2, 0.72, 2],
      [1.7, 0.68, 3],
    ])
      bar(x - r, y - r, 2 * r, 2 * r, tone, ink, r);
    bar(x - 2, y - 3, 4, 1, 1.42, 1, 0.5);
  }
  function both(draw) {
    for (const tx of ["", "translate(1024 0) scale(-1 1)"]) {
      svg += `<g transform="${tx}">`;
      draw(Boolean(tx));
      svg += "</g>";
    }
  }
  bar(0, 0, 1024, 1024, 1);
  return {
    panel,
    seam,
    bar,
    snap,
    both,
    add: (markup) => (svg += markup),
    svg: () => svg,
  };
}
