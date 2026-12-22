// Finds a garment in a photo from one or more taps. Runs SlimSAM on the visitor's own device; the photo is never sent anywhere.
import * as ort from '../vendor/ort/ort.wasm.min.mjs';
import { cleanMask, blur } from './image.js';
import { tidy, blend, fit } from './join.js';
const here = new URL('../vendor/', import.meta.url).href, S = 1024, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
ort.env.wasm.wasmPaths = here + 'ort/'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; ort.env.logLevel = 'error';
let nets = null, seen = null; const photos = new Map(); // `seen` is the photo in hand; others wait in `photos`

async function bytes(url, size, say) {
  const r = await fetch(url); if (!r.ok) throw new Error('The cutting tool could not be downloaded.');
  const read = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); n += value.length; say(Math.min(1, n / size)); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const ready = say => (nets ||= (async () => {
  const [a, b] = await Promise.all([bytes(here + 'slimsam/encoder.onnx', 8882165, say), bytes(here + 'slimsam/decoder.onnx', 4903810, () => {})]);
  const opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  return { enc: await ort.InferenceSession.create(a, opt), dec: await ort.InferenceSession.create(b, opt) };
})().catch(e => { nets = null; throw e; }));

async function look(key, bitmap, say) {
  const { enc } = await ready(say), k = S / Math.max(bitmap.width, bitmap.height), w = Math.round(bitmap.width * k), h = Math.round(bitmap.height * k);
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bitmap, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, t = new Float32Array(3 * S * S);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let j = 0; j < 3; j++) t[j * S * S + y * S + x] = (d[(y * w + x) * 4 + j] / 255 - MEAN[j]) / STD[j];
  say(1); const r = await enc.run({ pixel_values: new ort.Tensor('float32', t, [1, 3, S, S]) });
  const L = new Float32Array(w * h); for (let i = 0; i < L.length; i++) L[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
  photos.set(key, { r, d, k, w, h, L, W: bitmap.width, H: bitmap.height, matte: null });
}
// Taps in, the tap model's scores out, at a quarter of the working size.
async function ask(points) {
  const { dec } = await ready(() => {}), { r, w, h } = seen, n = points.length, q = 256, lw = Math.ceil(w / 4), lh = Math.ceil(h / 4);
  const out = await dec.run({ input_points: new ort.Tensor('float32', Float32Array.from(points.flatMap(p => [p.x, p.y])), [1, 1, n, 2]), input_labels: new ort.Tensor('int64', BigInt64Array.from(points.map(p => BigInt(p.keep ? 1 : 0))), [1, 1, n]), image_embeddings: r.image_embeddings, image_positional_embeddings: r.image_positional_embeddings });
  const iou = out.iou_scores.data, m = out.pred_masks.data, area = [0, 1, 2].map(j => { let a = 0; for (let i = j * q * q; i < (j + 1) * q * q; i++) a += m[i] > 0; return a; });
  const top = Math.max(...iou), tiny = n === 1 && Math.max(...[0, 1, 2].filter(j => iou[j] > top - 0.09).map(j => area[j])) < q * q * 0.05, wide = [0, 1, 2].filter(j => area[j] < q * q * 0.8).sort((x, y) => area[y] - area[x])[0], best = tiny && wide != null ? wide : [0, 1, 2].filter(j => iou[j] > top - 0.09 && area[j] < q * q * 0.9).sort((a, b) => (n === 1 ? area[b] - area[a] : iou[b] - iou[a]))[0] ?? iou.indexOf(top), o = best * q * q;
  const z = new Float32Array(lw * lh); for (let y = 0; y < lh; y++) z.set(m.subarray(o + y * q, o + y * q + lw), y * lw); return z;
}
async function find(points) {
  const { d, k, w, h, L, W, H, matte } = seen, lw = Math.ceil(w / 4), lh = Math.ceil(h / 4), taps = points.map(p => ({ x: p.x * k, y: p.y * k, keep: p.keep })), z = await tidy(await ask(taps), { d, W: w, H: h, w: lw, h: lh, matte, taps, ask });
  const up = new Uint8Array(w * h), at = (x, y) => z[Math.min(lh - 1, y) * lw + Math.min(lw - 1, x)];
  for (let y = 0; y < h; y++) { const v = Math.max(0, (y + 0.5) / 4 - 0.5), y0 = v | 0, fy = v - y0; for (let x = 0; x < w; x++) { const u = Math.max(0, (x + 0.5) / 4 - 0.5), x0 = u | 0, fx = u - x0;
    if ((at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy > 0) up[y * w + x] = 1; } }
  const hard = strays(snap(cleanMask(up, w, h, { keep: 0.5, hole: 0.03 }), L, w, h), d, w, h, taps.filter(p => p.keep).map(p => [p.x, p.y]));
  const s = matte ? blend(hard, matte, w, h) : Uint8ClampedArray.from(blur(hard, w, h, 1), v => 255 * Math.min(1, Math.max(0, (v - 0.45) / 0.45)));
  const small = new OffscreenCanvas(w, h), sg = small.getContext('2d'), im = sg.createImageData(w, h); for (let i = 0; i < s.length; i++) im.data[i * 4 + 3] = s[i]; sg.putImageData(im, 0, 0);
  const full = new OffscreenCanvas(W, H), fg = full.getContext('2d', { willReadFrequently: true }); fg.imageSmoothingQuality = 'high'; fg.drawImage(small, 0, 0, W, H);
  const f = fg.getImageData(0, 0, W, H).data, alpha = new Uint8ClampedArray(W * H); for (let i = 0; i < alpha.length; i++) alpha[i] = f[i * 4 + 3];
  return { alpha, w: W, h: H };
}
// Near the edge, drops patches whose colour never shows up inside the garment: that is the bed, not the cloth.
function strays(mask, d, w, h, taps) {
  const R = Math.max(w, h) * 0.15, by = i => { const x = i % w, y = (i / w) | 0; return taps.some(t => Math.hypot(x - t[0], (y - t[1]) * 1.3) < R); };
  const deep = blur(mask, w, h, 12), bins = new Float32Array(4096), near = new Float32Array(4096); let n = 0;
  const bin = i => ((d[i * 4] >> 4) << 8) | ((d[i * 4 + 1] >> 4) << 4) | (d[i * 4 + 2] >> 4);
  for (let i = 0; i < mask.length; i++) if (deep[i] > 0.99 && by(i)) { bins[bin(i)]++; n++; }
  if (n < 2000) return mask;
  for (let r = 0; r < 16; r++) for (let g = 0; g < 16; g++) for (let b = 0; b < 16; b++) { let s = 0; for (let x = Math.max(0, r - 1); x <= Math.min(15, r + 1); x++) for (let y = Math.max(0, g - 1); y <= Math.min(15, g + 1); y++) for (let z = Math.max(0, b - 1); z <= Math.min(15, b + 1); z++) s += bins[(x << 8) | (y << 4) | z]; near[(r << 8) | (g << 4) | b] = s / n; }
  const lit = v => { const r = v >> 8, g = (v >> 4) & 15, b = v & 15; for (let t = -3; t <= 3; t++) { const x = r + t, y = g + t, z = b + t; if (Math.min(x, y, z) >= 0 && Math.max(x, y, z) < 16 && near[(x << 8) | (y << 4) | z] >= 0.0015) return true; } return false; }; // same cloth in brighter or darker light
  const good = Uint8Array.from({ length: 4096 }, (_, v) => (lit(v) ? 1 : 0)), odd = new Float32Array(mask.length); for (let i = 0; i < odd.length; i++) if (mask[i] && !good[bin(i)]) odd[i] = 1;
  const lump = blur(odd, w, h, 4), here = blur(mask, w, h, 4), left = new Uint8Array(mask.length); for (let i = 0; i < left.length; i++) left[i] = mask[i] && lump[i] < 0.6 * here[i] ? 1 : 0; return cleanMask(left, w, h, { keep: 0.06, hole: 0.012 });
}
// Guided filter: pulls the rough outline onto the real edge of the cloth.
function snap(mask, L, w, h, r = 5, eps = 2e-4) {
  const cut = (n, f) => { const o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = f(i); return o; }, mul = (a, b) => { const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] * b[i]; return o; }, b = v => blur(v, w, h, r);
  const mI = b(L), mP = b(mask), cIP = b(mul(L, mask)), cII = b(mul(L, L)), A = new Float32Array(L.length), B = new Float32Array(L.length);
  for (let i = 0; i < A.length; i++) { A[i] = (cIP[i] - mI[i] * mP[i]) / (cII[i] - mI[i] * mI[i] + eps); B[i] = mP[i] - A[i] * mI[i]; }
  const mA = b(A), mB = b(B); return cleanMask(cut(L.length, i => (mA[i] * L[i] + mB[i] > 0.5 ? 1 : 0)), w, h, { keep: 0.5, hole: 0.03 });
}
let queue = Promise.resolve();
self.onmessage = ({ data: { id, key, bitmap, points, matte, close } }) => { queue = queue.then(async () => {
  try {
    if (close) { photos.delete(key); seen = null; return self.postMessage({ id, ok: 1 }); }
    if (bitmap) { await look(key, bitmap, p => self.postMessage({ id, p })); bitmap.close(); return self.postMessage({ id, ok: 1 }); }
    seen = photos.get(key); if (!seen) throw new Error('That photo is closed.');
    if (matte) { seen.matte = fit(matte, seen.w, seen.h); return self.postMessage({ id, ok: 1 }); }
    const m = await find(points); self.postMessage({ id, ok: m }, [m.alpha.buffer]);
  } catch (e) { self.postMessage({ id, err: e.message || String(e) }); }
}); };
