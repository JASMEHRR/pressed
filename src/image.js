// Pure pixel functions, shared by the browser app and the Node tools.

// Keep the main garment in a 0/1 mask: drop specks, fill pinholes, round the edge.
export function cleanMask(mask, w, h, { keep = 0.06, hole = 0.012 } = {}) {
  const m = components(mask, w, h, (size, max) => size >= max * keep); let area = 0;
  for (let i = 0; i < m.length; i++) { area += m[i]; m[i] = 1 - m[i]; }
  const bg = components(m, w, h, (size, max, border) => border || size > (area || 1) * hole);
  for (let i = 0; i < bg.length; i++) bg[i] = 1 - bg[i];
  return bg;
}

// Connected areas of a mask that pass the test, as a new 0/1 mask.
function components(m, w, h, test) {
  const n = w * h, label = new Int32Array(n), stack = new Int32Array(n), sizes = [0], borders = [false], last = n - w, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!m[i] || label[i]) continue;
    const id = sizes.length; let size = 0, border = false, top = 0;
    stack[top++] = i; label[i] = id;
    while (top) {
      const p = stack[--top], x = p % w; size++;
      if (x === 0 || x === w - 1 || p < w || p >= last) border = true;
      if (x > 0 && m[p - 1] && !label[p - 1]) { label[p - 1] = id; stack[top++] = p - 1; }
      if (x < w - 1 && m[p + 1] && !label[p + 1]) { label[p + 1] = id; stack[top++] = p + 1; }
      if (p >= w && m[p - w] && !label[p - w]) { label[p - w] = id; stack[top++] = p - w; }
      if (p < last && m[p + w] && !label[p + w]) { label[p + w] = id; stack[top++] = p + w; }
    }
    sizes.push(size); borders.push(border);
  }
  const max = sizes.reduce((a, b) => Math.max(a, b), 0), ok = sizes.map((v, id) => id && test(v, max, borders[id]) ? 1 : 0);
  for (let i = 0; i < n; i++) out[i] = ok[label[i]];
  return out;
}

// Three box passes approximate a gaussian blur.
export function blur(src, w, h, r) {
  const a = new Float32Array(src), b = new Float32Array(w * h);
  if (r < 1) return a;
  for (let n = 0; n < 3; n++) { pass(a, b, w, h, r, 1, w); pass(b, a, h, w, r, w, 1); }
  return a;
}
function pass(src, dst, len, lines, r, step, stride) {
  const k = 1 / (2 * r + 1), end = len - 1;
  for (let l = 0; l < lines; l++) {
    const o = l * stride, z = o + end * step; let sum = 0;
    for (let i = -r; i <= r; i++) sum += src[o + (i < 0 ? 0 : i > end ? end : i) * step];
    for (let i = 0, p = o; i < len; i++, p += step) {
      dst[p] = sum * k;
      sum += src[i + r + 1 > end ? z : p + (r + 1) * step] - src[i < r ? o : p - r * step];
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

// Edge pixels are half cloth, half bed. Where they do not look like the cloth just inside, they take its colour, so no thin line of the old background shows.
export function defringe(rgba, w, h, r = 3) {
  const n = w * h, solid = new Uint8Array(n), wt = new Float32Array(n), ch = [0, 1, 2].map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) solid[i] = rgba[i * 4 + 3] > 250 ? 1 : 0;
  const deep = blur(solid, w, h, 1); for (let i = 0; i < n; i++) if (deep[i] > 0.99) { wt[i] = 1; for (let k = 0; k < 3; k++) ch[k][i] = rgba[i * 4 + k]; }
  const W = blur(wt, w, h, r), C = ch.map(c => blur(c, w, h, r));
  for (let i = 0; i < n; i++) {
    if (!rgba[i * 4 + 3] || deep[i] > 0.99 || W[i] < 0.004) continue;
    const c = [C[0][i] / W[i], C[1][i] / W[i], C[2][i] / W[i]], off = Math.hypot(rgba[i * 4] - c[0], rgba[i * 4 + 1] - c[1], rgba[i * 4 + 2] - c[2]), t = Math.min(1, Math.max(0, (off - 14) / 30));
    for (let k = 0; k < 3; k++) rgba[i * 4 + k] += (c[k] - rgba[i * 4 + k]) * t;
  }
  return rgba;
}
// Lamp light leaves a photo a little yellow: grey cloth turns beige and blue cloth turns grey. The palest things around the garment (a sheet, a wall, the floor) show how yellow.
// Only yellow is ever taken out, and only two thirds of it, because the pale thing may be cream itself. With nothing pale around the garment the photo stays as it is.
export function daylight(rgba) {
  const H = new Float64Array(1024); let all = 0, pale = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] > 8) continue;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2], M = Math.max(r, g, b); all++;
    if (M > 251 || M < 120 || M - Math.min(r, g, b) > M * 0.3) continue;
    const k = ((r * 77 + g * 150 + b * 29) >> 8) * 4; pale++; H[k]++; H[k + 1] += r; H[k + 2] += g; H[k + 3] += b;
  }
  if (pale < rgba.length / 400) return rgba;
  let c = 0, r = 0, g = 0, b = 0; for (let k = 1020; k >= 0 && c < all * 0.05; k -= 4) { c += H[k]; r += H[k + 1]; g += H[k + 2]; b += H[k + 3]; }
  if (r <= g || g <= b) return rgba; // not the colour of a lamp
  const red = Math.max(0.9, g / r) ** 0.65, blue = Math.min(1.25, g / b) ** 0.65;
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3]) { rgba[i] = Math.round(rgba[i] * red); rgba[i + 2] = Math.min(255, Math.round(rgba[i + 2] * blue)); }
  return rgba;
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
  if ((h < 18 || h >= 345) && chroma < 0.2 && l < 0.42) return 'brown';
  if (h < 12 || h >= 345) return l > 0.72 ? 'pink' : 'red';
  if (h < 40) return l < 0.32 ? 'brown' : 'orange';
  if (h < 68) return l < 0.35 ? 'olive' : 'yellow';
  if (h < 165) return l < 0.35 && s < 0.4 ? 'olive' : 'green';
  if (h < 195) return 'teal';
  if (h < 255) return l < 0.33 ? 'navy' : 'blue';
  if (h < 290) return 'purple';
  return 'pink';
}
