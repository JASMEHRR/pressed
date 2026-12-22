// Decides which parts of a rough cut-out really belong to the garment, then gives it a clean edge. Pure pixel work.
// The rough cut-out stays as the tap model's own scores (`z`, above 0 is garment) at a quarter of the working size, w by h. `d` is the photo's pixels at the working size, W by H.
import { blur, cleanMask } from './image.js';
const bin = (d, i) => ((d[i * 4] >> 4) << 8) | ((d[i * 4 + 1] >> 4) << 4) | (d[i * 4 + 2] >> 4), count = a => { let n = 0; for (let i = 0; i < a.length; i++) n += a[i]; return n; };

// For each colour, the share of the garment's area it turns up in. Cloth colours turn up all over; a patch of bedding does not.
export function spread(d, W, H, m, w, h, cell = 8) {
  const cw = Math.ceil(w / cell), n = cw * Math.ceil(h / cell), hist = new Uint16Array(n * 4096), full = new Uint16Array(n), share = new Float32Array(4096), mark = new Uint8Array(4096); let cells = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[(y >> 2) * w + (x >> 2)]) { const c = (((y >> 2) / cell) | 0) * cw + (((x >> 2) / cell) | 0); hist[c * 4096 + bin(d, y * W + x)]++; full[c]++; }
  for (let c = 0; c < n; c++) {
    if (full[c] < cell * cell * 16 * 0.3) continue; cells++; mark.fill(0);
    for (let v = 0; v < 4096; v++) if (hist[c * 4096 + v] > full[c] * 0.015) for (let t = -2; t <= 2; t++) for (let r = -1; r <= 1; r++) for (let g = -1; g <= 1; g++) for (let b = -1; b <= 1; b++) { // the same cloth in a little more or less light
      const x = (v >> 8) + t + r, y = ((v >> 4) & 15) + t + g, z = (v & 15) + t + b; if (x >= 0 && y >= 0 && z >= 0 && x < 16 && y < 16 && z < 16) mark[(x << 8) | (y << 4) | z] = 1; }
    for (let v = 0; v < 4096; v++) share[v] += mark[v];
  }
  for (let v = 0; v < 4096; v++) share[v] /= cells || 1; return share;
}
// How much of each small square is a colour seen in at least `T` of the garment.
function known(d, W, H, share, T, w, h) { const n = new Float32Array(w * h), all = new Float32Array(w * h); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y >> 2) * w + (x >> 2); all[i]++; if (share[bin(d, y * W + x)] >= T) n[i]++; } for (let i = 0; i < n.length; i++) n[i] /= all[i] || 1; return n; }
// Colour alone: how much more each small square looks like the surroundings than like the garment. Above 0 is surroundings.
function strange(d, W, H, m, cloth, w, h) {
  const deep = blur(m, w, h, 2), box = a => { const o = new Float32Array(4096); let n = 0; for (const v of a) n += v; for (let v = 0; v < 4096; v++) { const r = v >> 8, g = (v >> 4) & 15, b = v & 15; let t = 0; for (let x = Math.max(0, r - 1); x <= Math.min(15, r + 1); x++) for (let y = Math.max(0, g - 1); y <= Math.min(15, g + 1); y++) for (let z = Math.max(0, b - 1); z <= Math.min(15, b + 1); z++) t += a[(x << 8) | (y << 4) | z]; o[v] = t / (n || 1); } return o; };
  const own = new Float32Array(4096), rest = new Float32Array(4096), out = new Float32Array(w * h), all = new Float32Array(w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y >> 2) * w + (x >> 2); if (deep[i] > 0.99 && cloth[i] > 0.5) own[bin(d, y * W + x)]++; else if (deep[i] < 0.01) rest[bin(d, y * W + x)]++; }
  const A = box(own), B = box(rest); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y >> 2) * w + (x >> 2), v = bin(d, y * W + x); all[i]++; out[i] += Math.log((B[v] + 0.002) / (A[v] + 0.002)); }
  for (let i = 0; i < out.length; i++) out[i] /= all[i] || 1; return out;
}
// Separate lumps in a mask, biggest first, each with the point deepest inside it.
function lumps(m, w, h, least) {
  const id = new Int32Array(m.length), out = [], stack = [], deep = blur(m, w, h, 2);
  for (let i = 0; i < m.length; i++) { if (!m[i] || id[i]) continue; const n = out.length + 1; let size = 0, best = i; stack.push(i); id[i] = n;
    while (stack.length) { const p = stack.pop(), x = p % w; size++; if (deep[p] > deep[best]) best = p; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < m.length && m[q] && !id[q]) { id[q] = n; stack.push(q); } }
    out.push({ n, size, x: best % w, y: (best / w) | 0 }); }
  return { id, list: out.filter(l => l.size >= least).sort((a, b) => b.size - a.size) };
}
// `ask(points)` runs the tap model again, points at the working size. A change is believed only when the rest of the garment stays put.
export async function tidy(first, { d, W, H, w, h, matte, ask, taps }) {
  const z = Float32Array.from(first), on = v => Uint8Array.from(v, q => (q > 0 ? 1 : 0)); let m = on(z); const area = count(m), said = [...taps]; if (area < 200) return z;
  const share = spread(d, W, H, m, w, h), cloth = known(d, W, H, share, 0.22, w, h), at = l => ({ x: l.x * 4 + 2, y: l.y * 4 + 2 });
  const told = (id, n, keep) => taps.some(p => !!p.keep === keep && [0, 1, 2, 3, 4, 5, 6, 7, 8].some(k => id[Math.min(h - 1, Math.max(0, Math.round(p.y / 4) + ((k / 3) | 0) * 2 - 2)) * w + Math.min(w - 1, Math.max(0, Math.round(p.x / 4) + (k % 3) * 2 - 2))] === n)); // the person's own taps always win
  const bed = strange(d, W, H, m, cloth, w, h), mean = (id, n) => { let t = 0, c = 0; for (let i = 0; i < id.length; i++) if (id[i] === n) { t += bed[i]; c++; } return t / (c || 1); };
  const soft = blur(Float32Array.from(m, (v, i) => (v && (cloth[i] < 0.5 || bed[i] > 1) ? 1 : 0)), w, h, 1), odd = lumps(Uint8Array.from(m, (v, i) => (v && soft[i] > 0.5 ? 1 : 0)), w, h, area * 0.004), edge = blur(m, w, h, 1);
  for (const l of odd.list.slice(0, 6)) {
    let open = 0, rim = 0; for (let i = 0; i < m.length; i++) if (odd.id[i] === l.n) { if (edge[i] < 0.9) open++; if (odd.id[i - 1] !== l.n || odd.id[i + 1] !== l.n || odd.id[i - w] !== l.n || odd.id[i + w] !== l.n) rim++; } if (open < 5 || told(odd.id, l.n, true)) continue; // closed in by cloth: a logo or a print
    const p = { ...at(l), keep: 0 }, r = await ask([...said, p]); let gone = 0, lost = 0; for (let i = 0; i < m.length; i++) if (m[i] && r[i] <= 0) { if (odd.id[i] === l.n) gone++; else if (cloth[i] > 0.5) lost++; }
    const near = blur(Uint8Array.from(odd.id, v => (v === l.n ? 1 : 0)), w, h, 1), like = mean(odd.id, l.n), agreed = gone >= l.size * 0.6 && lost <= area * 0.04;
    if (agreed) { said.push(p); for (let i = 0; i < m.length; i++) if (m[i] && r[i] <= 0 && near[i] > 0.02) z[i] = r[i]; }
    else if (like > 1.2 && open / rim > 0.15 && lost < area * 0.3) { // losing nearly everything with it means it is sewn on, like a lining
      for (let i = 0; i < m.length; i++) if (odd.id[i] === l.n || (near[i] > 0.02 && bed[i] > 0)) z[i] = -4; } else continue;
    m = on(z);
  }
  if (matte) { // sleeves and legs the first tap missed, but the edge model saw
    const main = known(d, W, H, share, 0.5, w, h), by = blur(m, w, h, 1), seen = Uint8Array.from(m, (v, i) => (matte[Math.min(H - 1, ((i / w) | 0) * 4 + 2) * W + Math.min(W - 1, (i % w) * 4 + 2)] > 127 ? 1 : 0));
    const more = lumps(cleanMask(Uint8Array.from(m, (v, i) => (!v && seen[i] && main[i] > 0.6 ? 1 : 0)), w, h, { keep: 0.05, hole: 0.02 }), w, h, area * 0.01);
    for (const l of more.list.slice(0, 4)) { let touch = 0; for (let i = 0; i < m.length; i++) if (more.id[i] === l.n && by[i] > 0.02) touch++; if (touch < 10 || told(more.id, l.n, false)) continue; if (mean(more.id, l.n) > -0.3) continue; // looks more like the bed
      const p = { ...at(l), keep: 1 }, r = await ask([...said, p]); let got = 0, kept = 0, extra = 0; for (let i = 0; i < m.length; i++) if (r[i] > 0) { if (more.id[i] === l.n) got++; else if (m[i]) kept++; else if (cloth[i] < 0.5) extra++; }
      if (got < l.size * 0.6 || kept < count(m) * 0.93 || extra > l.size * 0.25) continue;
      said.push(p); for (let i = 0; i < m.length; i++) if (r[i] > 0 && seen[i] && cloth[i] > 0.5) z[i] = Math.max(z[i], r[i]); m = on(z); }
  }
  return z;
}
// The mask says which object, the matte says exactly where its edge is. Where the matte wanders off onto something else, the mask's own edge is used.
export function blend(mask, matte, w, h) {
  const near = blur(mask, w, h, 5), off = new Uint8Array(mask.length); for (let i = 0; i < off.length; i++) off[i] = (matte[i] > 127 && near[i] < 0.01) || (matte[i] < 128 && near[i] > 0.99) ? 1 : 0;
  const doubt = blur(off, w, h, 7), own = blur(mask, w, h, 1), out = new Uint8ClampedArray(mask.length);
  for (let i = 0; i < out.length; i++) { const t = Math.max(0, 1 - doubt[i] * 12), b = near[i] < 0.01 ? 0 : near[i] > 0.99 ? 1 : Math.min(1, Math.max(0, (matte[i] / 255 - 0.4) / 0.5)), s = Math.min(1, Math.max(0, (own[i] - 0.45) / 0.45)); out[i] = 255 * (t * b + (1 - t) * s); }
  return out;
}
// The edge model answers with a 1024 by 1024 square. This brings it back to the picture's own shape.
export function fit(matte, w, h, S = 1024) {
  const a = new OffscreenCanvas(S, S), p = a.getContext('2d'), im = p.createImageData(S, S), out = new Uint8Array(w * h); for (let i = 0; i < matte.length; i++) { im.data[i * 4] = matte[i]; im.data[i * 4 + 3] = 255; } p.putImageData(im, 0, 0);
  const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; for (let i = 0; i < out.length; i++) out[i] = d[i * 4]; return out;
}
