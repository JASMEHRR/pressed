// Finds the product picture in a screenshot of a shop's page. Pure pixel work: no AI, no network, and it says nothing when the picture is an ordinary photo.
const LIKE = 10, near = (d, i, c) => Math.max(Math.abs(d[i] - c[0]), Math.abs(d[i + 1] - c[1]), Math.abs(d[i + 2] - c[2])) <= LIKE;
// A page is drawn, so one exact white, grey or black covers a good part of it. A camera never gives that: even a white sheet is a thousand different whites.
function pageColours(d, n) {
  const seen = new Map(); for (let i = 0; i < n; i++) { const k = d[i * 4] << 16 | d[i * 4 + 1] << 8 | d[i * 4 + 2]; seen.set(k, (seen.get(k) || 0) + 1); }
  return [...seen].filter(([, c]) => c > n * 0.12).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => [k >> 16, k >> 8 & 255, k & 255]).filter(c => Math.max(...c) - Math.min(...c) <= 12);
}
// Everything that hangs together and is not page: a photo is one big lump, a letter is a tiny one, a button is a lump of one flat colour.
function lumps(d, w, h, page) {
  const n = w * h, done = new Uint8Array(n), stack = new Int32Array(n), all = []; for (let i = 0; i < n; i++) if (near(d, i * 4, page)) done[i] = 1;
  for (let s = 0; s < n; s++) {
    if (done[s]) continue; let top = 0, size = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; const tones = new Map(); stack[top++] = s; done[s] = 1;
    while (top) { const p = stack[--top], x = p % w, y = (p / w) | 0, k = d[p * 4] >> 3 << 10 | d[p * 4 + 1] >> 3 << 5 | d[p * 4 + 2] >> 3; size++; tones.set(k, (tones.get(k) || 0) + 1); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x && !done[p - 1]) { done[p - 1] = 1; stack[top++] = p - 1; } if (x < w - 1 && !done[p + 1]) { done[p + 1] = 1; stack[top++] = p + 1; } if (y && !done[p - w]) { done[p - w] = 1; stack[top++] = p - w; } if (y < h - 1 && !done[p + w]) { done[p + w] = 1; stack[top++] = p + w; } }
    if (size < n * 0.02) continue; const flat = [...tones.values()].sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) / size;
    if (flat < 0.94 && x1 - x0 > w * 0.12 && y1 - y0 > h * 0.08) all.push({ size, x0, x1, y0, y1 });
  }
  return all;
}
// → { x, y, w, h } as parts of the whole (0 to 1), or null when this is not a page or the picture already fills it.
export function frame(d, w, h) {
  const best = pageColours(d, w * h).flatMap(c => lumps(d, w, h, c)).sort((a, b) => b.size - a.size)[0]; if (!best) return null;
  const air = Math.round(Math.max(best.x1 - best.x0, best.y1 - best.y0) * 0.03), x0 = Math.max(0, best.x0 - air), y0 = Math.max(0, best.y0 - air), x1 = Math.min(w, best.x1 + 1 + air), y1 = Math.min(h, best.y1 + 1 + air);
  return (x1 - x0) * (y1 - y0) > w * h * 0.94 ? null : { x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h };
}
