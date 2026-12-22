// Pure pixel functions, shared by the browser app and the Node tools.

// Keep the main garment in a 0/1 mask: drop specks, fill pinholes, round the edge.
export function cleanMask(mask, w, h, { keep = 0.06, hole = 0.012 } = {}) {
  let m = Uint8Array.from(mask, v => (v ? 1 : 0));
  m = components(m, w, h, 1, (size, max) => size >= max * keep);
  const area = m.reduce((a, b) => a + b, 0) || 1;
  const inv = Uint8Array.from(m, v => 1 - v);
  const bg = components(inv, w, h, 1, (size, max, border) => border || size > area * hole);
  return Uint8Array.from(bg, v => 1 - v);
}

function components(m, w, h, on, test) {
  const label = new Int32Array(w * h), sizes = [0], borders = [false], stack = [];
  for (let i = 0; i < m.length; i++) {
    if (m[i] !== on || label[i]) continue;
    const id = sizes.length; let size = 0, border = false;
    stack.push(i); label[i] = id;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0; size++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border = true;
      if (x > 0 && m[p - 1] === on && !label[p - 1]) { label[p - 1] = id; stack.push(p - 1); }
      if (x < w - 1 && m[p + 1] === on && !label[p + 1]) { label[p + 1] = id; stack.push(p + 1); }
      if (y > 0 && m[p - w] === on && !label[p - w]) { label[p - w] = id; stack.push(p - w); }
      if (y < h - 1 && m[p + w] === on && !label[p + w]) { label[p + w] = id; stack.push(p + w); }
    }
    sizes.push(size); borders.push(border);
  }
  const max = sizes.reduce((a, b) => Math.max(a, b), 0);
  return Uint8Array.from(label, id => (id && test(sizes[id], max, borders[id]) ? 1 : 0));
}

// Three box passes approximate a gaussian blur.
export function blur(src, w, h, r) {
  let a = Float32Array.from(src), b = new Float32Array(w * h);
  if (r < 1) return a;
  for (let n = 0; n < 3; n++) { pass(a, b, w, h, r, 1, w); pass(b, a, h, w, r, w, 1); }
  return a;
}
function pass(src, dst, len, lines, r, step, stride) {
  const k = 1 / (2 * r + 1);
  for (let l = 0; l < lines; l++) {
    const o = l * stride; let sum = 0;
    for (let i = -r; i <= r; i++) sum += src[o + Math.min(len - 1, Math.max(0, i)) * step];
    for (let i = 0; i < len; i++) {
      dst[o + i * step] = sum * k;
      sum += src[o + Math.min(len - 1, i + r + 1) * step] - src[o + Math.max(0, i - r) * step];
    }
  }
}

// Soft alpha from a hard mask: smooth the staircase and pull in slightly to lose the background fringe.
export function featherMask(mask, w, h, r = 2) {
  const s = blur(mask, w, h, r), out = new Uint8ClampedArray(w * h);
  for (let i = 0; i < s.length; i++) out[i] = 255 * Math.min(1, Math.max(0, (s[i] - 0.5) / 0.35));
  return out;
}

// "Iron" the garment. Creases are soft, mid-sized changes in brightness, so shrink those,
// even out the lighting, and leave fine weave and strong edges (prints, zips, stripes) alone.
export function press(rgba, w, h, strength = 1) {
  const n = w * h, L = new Float32Array(n), A = new Float32Array(n);
  let mean = 0, wt = 0;
  for (let i = 0; i < n; i++) {
    const a = rgba[i * 4 + 3] / 255;
    const l = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
    L[i] = l * a; A[i] = a; mean += l * a; wt += a;
  }
  mean /= wt || 1;
  const S = Math.max(w, h), rs = Math.max(1, Math.round(S / 420)), rb = Math.round(S / 14);
  const norm = r => { const x = blur(L, w, h, r), y = blur(A, w, h, r); for (let i = 0; i < n; i++) x[i] = y[i] > 0.004 ? x[i] / y[i] : mean; return x; };
  const small = norm(rs), big = norm(rb), out = new Uint8ClampedArray(rgba);
  const edge = 26 + mean * 0.12;
  for (let i = 0; i < n; i++) {
    const a = A[i]; if (a < 0.01) continue;
    const l = L[i] / a, mid = small[i] - big[i], fine = l - small[i];
    const crease = 1 / (1 + Math.pow(Math.abs(mid) / edge, 4));
    const keepMid = 1 - 0.68 * strength * crease;
    const base = big[i] + (mean - big[i]) * 0.5 * strength * (1 / (1 + Math.pow(Math.abs(mean - big[i]) / 55, 4)));
    const nl = base + mid * keepMid + fine;
    const g = Math.min(2.2, Math.max(0.4, (nl + 6) / (l + 6)));
    for (let c = 0; c < 3; c++) out[i * 4 + c] = rgba[i * 4 + c] * g;
  }
  return out;
}

// Dominant colour of the opaque pixels, plus how mixed the colours are.
export function mainColour(rgba) {
  const bins = new Map(); let total = 0;
  for (let i = 0; i < rgba.length; i += 4 * 7) {
    if (rgba[i + 3] < 200) continue;
    const k = (rgba[i] >> 5) << 6 | (rgba[i + 1] >> 5) << 3 | rgba[i + 2] >> 5;
    const b = bins.get(k) || [0, 0, 0, 0]; b[0]++; b[1] += rgba[i]; b[2] += rgba[i + 1]; b[3] += rgba[i + 2]; bins.set(k, b); total++;
  }
  const list = [...bins.values()].sort((a, b) => b[0] - a[0]).map(b => ({ n: b[0], rgb: [b[1] / b[0], b[2] / b[0], b[3] / b[0]] }));
  if (!list.length) return { hex: '#888888', name: 'grey', pattern: false };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const main = list[0].rgb, close = list.filter(b => near(b.rgb, main) < 60), sum = close.reduce((a, b) => a + b.n, 0);
  const avg = [0, 1, 2].map(c => close.reduce((a, b) => a + b.rgb[c] * b.n, 0) / sum);
  const far = list.filter(b => near(b.rgb, avg) > 110).reduce((a, b) => a + b.n, 0) / total;
  return { hex: '#' + avg.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), name: colourName(avg), pattern: far > 0.2 };
}

export function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function colourName(rgb) {
  const [h, s, l] = hsl(rgb), chroma = (Math.max(...rgb) - Math.min(...rgb)) / 255;
  if (l < 0.13) return 'black';
  if (chroma < 0.07) return l > 0.86 ? 'white' : l < 0.26 ? 'black' : 'grey';
  if (h >= 18 && h < 65 && chroma < 0.42) return l > 0.76 ? 'cream' : l > 0.42 ? 'beige' : 'brown';
  if (h < 12 || h >= 345) return l > 0.72 ? 'pink' : 'red';
  if (h < 40) return l < 0.32 ? 'brown' : 'orange';
  if (h < 68) return l < 0.35 ? 'olive' : 'yellow';
  if (h < 165) return l < 0.35 && s < 0.4 ? 'olive' : 'green';
  if (h < 195) return 'teal';
  if (h < 255) return l < 0.33 ? 'navy' : 'blue';
  if (h < 290) return 'purple';
  return 'pink';
}
