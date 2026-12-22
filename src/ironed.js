// What happens to an ironed picture when it comes back: off its white page, and back to the photo's own colours. Pure pixel work.
// `now` is the picture that came back, `was` the cut-out that was sent, both RGBA at the same size. The garment comes back in the same place.
import { blur, cleanMask } from './image.js';
const pale = (d, i) => { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], lo = Math.min(r, g, b); return lo > 185 && Math.max(r, g, b) - lo < 9; };

// The outline that was sent says where the garment is, so only a narrow band around it is in question: there, anything pale that joins the page is page. Gives a 0/1 mask, or null when the picture is no longer the same garment.
export function offWhite(now, was, w, h) {
  const n = w * h, m = new Uint8Array(n), page = new Uint8Array(n), stack = new Int32Array(n); let top = 0, out = 0, clear = 0, deep = 0, gone = 0, light = 0;
  for (let i = 0; i < n; i++) m[i] = was[i * 4 + 3] > 127 ? 1 : 0; const near = blur(m, w, h, 4);
  for (let i = 0; i < n; i++) { if (near[i] < 0.01) { page[i] = 1; stack[top++] = i; out++; if (pale(now, i)) clear++; } else if (near[i] > 0.99) { deep++; if (pale(now, i)) gone++; if (pale(was, i)) light++; } }
  if (!deep || clear < out * 0.9 || gone - light > deep * 0.15) return null;
  while (top) { const p = stack[--top], x = p % w; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && !page[q] && near[q] < 0.99 && pale(now, q)) { page[q] = 1; stack[top++] = q; } }
  let rim = 0, eaten = 0; for (let i = 0; i < n; i++) if (m[i] && near[i] < 0.99) { rim++; if (page[i]) eaten++; }
  if (eaten > rim * 0.35) return m; // cloth as pale as the page: keep the outline that was sent
  for (let i = 0; i < n; i++) m[i] = 1 - page[i]; const even = blur(m, w, h, 2); for (let i = 0; i < n; i++) m[i] = even[i] > 0.5 ? 1 : 0; // rounds off nibbles
  return cleanMask(m, w, h, { keep: 0.02, hole: 0.002 });
}

const LIN = Float32Array.from({ length: 256 }, (_, v) => (v <= 10.3 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4)), f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 0.13793), g = t => (t > 0.2069 ? t * t * t : (t - 0.13793) / 7.787);
const byte = v => { const x = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055; return x < 0 ? 0 : x > 1 ? 255 : x * 255; };
const lab = (r, G, b) => { r = LIN[r]; G = LIN[G]; b = LIN[b]; const x = f((0.4124 * r + 0.3576 * G + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * G + 0.0722 * b), z = f((0.0193 * r + 0.1192 * G + 0.9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const rgb = (L, a, b) => { const y = (L + 16) / 116, X = 0.9505 * g(y + a / 500), Y = g(y), Z = 1.089 * g(y - b / 200); return [byte(3.2406 * X - 1.5372 * Y - 0.4986 * Z), byte(-0.9689 * X + 1.8758 * Y + 0.0415 * Z), byte(0.0557 * X - 0.204 * Y + 1.057 * Z)]; };

// Every colour gets back the tint it had in the photo, each on its own: a red stripe is compared with red, a white one with white. How light it is stays as it came.
export function recolour(now, was, w, h) {
  const n = w * h, bin = i => ((now[i * 4] >> 4) << 8) | ((now[i * 4 + 1] >> 4) << 4) | (now[i * 4 + 2] >> 4), box = new Map();
  for (let i = 0; i < n; i += 2) {
    if (now[i * 4 + 3] < 250 || was[i * 4 + 3] < 250) continue; const p = lab(now[i * 4], now[i * 4 + 1], now[i * 4 + 2]), q = lab(was[i * 4], was[i * 4 + 1], was[i * 4 + 2]), a = q[1] - p[1], b = q[2] - p[2];
    if (Math.abs(a) + Math.abs(b) > 45 || Math.abs(p[0] - q[0]) > 35) continue; // a stripe or a print that moved a little
    const v = bin(i), t = box.get(v); if (t) { t[0]++; t[1] += a; t[2] += b; } else box.set(v, [1, a, b]);
  }
  const at = v => [(v >> 8) * 16 + 8, ((v >> 4) & 15) * 16 + 8, (v & 15) * 16 + 8], all = [...box].map(([v, t]) => [at(v), t]), shift = new Map();
  const of = v => { let s = shift.get(v); if (s) return s; const c = at(v); let k = 0, a = 0, b = 0; for (const [q, t] of all) { const e = Math.exp(-((c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2) / 1250); k += e * t[0]; a += e * t[1]; b += e * t[2]; } const z = x => (k > 20 ? Math.min(14, Math.max(-14, x / k)) * 0.85 : 0); s = [z(a), z(b)]; shift.set(v, s); return s; };
  const A = new Float32Array(n), B = new Float32Array(n); for (let i = 0; i < n; i++) if (now[i * 4 + 3]) [A[i], B[i]] = of(bin(i));
  const a = blur(A, w, h, 1), b = blur(B, w, h, 1);
  for (let i = 0; i < n; i++) if (now[i * 4 + 3]) { const p = lab(now[i * 4], now[i * 4 + 1], now[i * 4 + 2]), c = rgb(p[0], p[1] + a[i], p[2] + b[i]); now[i * 4] = c[0]; now[i * 4 + 1] = c[1]; now[i * 4 + 2] = c[2]; }
  return now;
}
