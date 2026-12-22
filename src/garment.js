// Draws a clean, studio-style garment from a short description: type, fabric, colour, details.
// Everything is generated, so a crumpled phone photo can become a crisp catalogue picture.
import { blur } from './image.js';

const N = 1000;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const canvas = (w = N, h = N) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const dark = (h, t = 0.35) => '#' + mix(hex(h), [10, 8, 12], t).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

// ---- noise ---------------------------------------------------------------
const P = new Uint8Array(512);
{
  let s = 7;
  for (let i = 0; i < 256; i++) P[i] = i;
  for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
}
const lat = (x, y) => P[P[x & 255] + (y & 255)] / 255;
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (lat(xi, yi) * (1 - u) + lat(xi + 1, yi) * u) * (1 - v) + (lat(xi, yi + 1) * (1 - u) + lat(xi + 1, yi + 1) * u) * v - 0.5;
}
const grain = (x, y) => lat(x * 3 + (y >> 3), y * 5 + (x >> 4)) - 0.5;

// ---- fabrics: [brightness change, height] at a pixel ------------------------
const FABRIC = {
  plain: (x, y) => [grain(x, y) * 0.035, 0],
  heather: (x, y) => [noise(x / 9, y / 1.6) * 0.13 + grain(x, y) * 0.08, 0],
  fleece: (x, y) => [grain(x, y) * 0.04 + noise(x / 3, y / 3) * 0.035, 0],
  knit: (x, y) => { const r = (y / 7) | 0, k = Math.sin((x + (r % 2) * 4) * Math.PI / 4) * Math.sin(y * Math.PI / 7); return [k * k * 0.12 - 0.05 + grain(x, y) * 0.03, 0]; },
  fineknit: (x, y) => [Math.sin(x * Math.PI / 2.5 + Math.abs((y % 5) - 2.5)) * 0.035 + grain(x, y) * 0.03, 0],
  rib: (x, y) => [Math.sin(x * Math.PI / 5.5) * 0.1 - 0.03 + grain(x, y) * 0.03, 0],
  cord: (x, y) => [Math.sin(x * Math.PI / 4.5 + noise(x / 60, y / 90) * 0.6) * 0.17 + noise(x / 14, y / 26) * 0.12 + grain(x, y) * 0.05, 0],
  denim: (x, y) => [((x + y * 2) % 5 < 2 ? 0.035 : -0.02) + noise(x / 1.6, y / 22) * 0.1 + grain(x, y) * 0.06, 0],
  twill: (x, y) => [((x + y) % 5 < 2 ? 0.03 : -0.018) + noise(x / 2, y / 20) * 0.04 + grain(x, y) * 0.03, 0],
  leather: (x, y) => [noise(x / 5, y / 5) * 0.05 + noise(x / 2.2, y / 2.2) * 0.05, noise(x / 60, y / 90) * 14 + noise(x / 26, y / 44) * 5],
  nylon: (x, y) => [grain(x, y) * 0.02, noise(x / 46, y / 70) * 5 + noise(x / 20, y / 16) * 1.6],
};
const SHINE = { leather: 1.15, nylon: 0.4 };

// ---- one cloth panel, lit from the upper left ---------------------------------
export function panel(ctx, o) {
  const c = canvas(), g = c.getContext('2d', { willReadFrequently: true });
  if (o.flip) { g.translate(N, 0); g.scale(-1, 1); }
  g.fill(new Path2D(o.d));
  const im = g.getImageData(0, 0, N, N), px = im.data, n = N * N, m = new Float32Array(n);
  let x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (let i = 0; i < n; i++) {
    m[i] = px[i * 4 + 3] / 255;
    if (m[i]) { const x = i % N, y = (i / N) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const round = o.round ?? 16, soft = blur(m, N, N, round), wide = blur(m, N, N, round * 3);
  const H = new Float32Array(n), T = new Float32Array(n), base = hex(o.color), fab = FABRIC[o.fabric] || FABRIC.plain;
  const folds = o.folds ?? 1, k = o.seed || 0;
  for (let y = Math.max(0, y0 - 2); y <= Math.min(N - 1, y1 + 2); y++) {
    for (let x = Math.max(0, x0 - 2); x <= Math.min(N - 1, x1 + 2); x++) {
      const i = y * N + x, [t, h] = fab(o.ribAngle ? Math.round(x + y * o.ribAngle) : x, y);
      T[i] = t;
      const drape = (noise(x / 95 + k, y / 330 + k) * 15 + noise(x / 48 + k, y / 210) * 5) * folds;
      const gather = o.gather ? Math.sin(x * 0.42 + noise(x / 20, y / 30) * 5) * o.gather : 0;
      H[i] = soft[i] * round * 1.5 + wide[i] * round * 1.6 + drape + h + gather;
    }
  }
  const shine = SHINE[o.fabric] || 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * N + x; if (!m[i]) continue;
      const dx = (H[i + (x < N - 1 ? 1 : 0)] - H[i - (x ? 1 : 0)]) * 0.5, dy = (H[i + (y < N - 1 ? N : 0)] - H[i - (y ? N : 0)]) * 0.5;
      const l = 1 / Math.sqrt(1 + dx * dx + dy * dy), dif = (dx * 0.42 + dy * 0.52 + 0.76) * l;
      const s = 0.5 + dif * 0.66 + T[i];
      let col = o.paint ? o.paint(x, y, base) : base;
      if (o.fade) col = mix(col, hex(o.fade.color), o.fade.at(x, y));
      const sp = shine ? Math.pow(Math.max(0, (dx * 0.3 + dy * 0.5 + 0.82) * l), 26) * shine * 90 : 0;
      for (let ch = 0; ch < 3; ch++) px[i * 4 + ch] = col[ch] * s + sp;
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(im, 0, 0);
  if (o.shadow !== 0) {
    const s = canvas(), q = s.getContext('2d');
    q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#100a10'; q.fillRect(0, 0, N, N);
    ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.filter = `blur(${o.shadow || 7}px)`; ctx.globalAlpha = 0.42; ctx.drawImage(s, 1, 4); ctx.restore();
  }
  ctx.drawImage(c, 0, 0);
}

// ---- small details -------------------------------------------------------------
export const both = (ctx, f) => { f(ctx); ctx.save(); ctx.translate(N, 0); ctx.scale(-1, 1); f(ctx); ctx.restore(); };
export const D = {
  seam(ctx, d, a = 0.3, w = 1.6) {
    ctx.save(); ctx.lineWidth = w; ctx.strokeStyle = `rgba(0,0,0,${a})`; ctx.stroke(new Path2D(d));
    ctx.translate(1.3, 1.5); ctx.strokeStyle = `rgba(255,255,255,${a * 0.4})`; ctx.stroke(new Path2D(d)); ctx.restore();
  },
  stitch(ctx, d, color, w = 1.7) {
    ctx.save(); ctx.lineWidth = w; ctx.setLineDash([5, 2.6]); ctx.translate(0, 1.1); ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.stroke(new Path2D(d));
    ctx.translate(0, -1.1); ctx.strokeStyle = color; ctx.stroke(new Path2D(d)); ctx.restore();
  },
  zip(ctx, x, y0, y1, { tape = '#22222a', teeth = '#b9b9be', w = 9, slant = 0, pull = true } = {}) {
    const line = (c, lw, dash = []) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + slant, y1); ctx.stroke(); };
    ctx.save(); line('rgba(0,0,0,.35)', w + 5); line(tape, w); line(teeth, w * 0.5, [2.2, 1.7]); line('rgba(0,0,0,.45)', 1);
    if (pull) {
      ctx.fillStyle = teeth; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1;
      for (const [a, b, c, d] of [[x - 5, y0 - 2, 10, 13], [x - 3.5, y0 + 10, 7, 24]]) { ctx.beginPath(); ctx.roundRect(a, b, c, d, 3); ctx.fill(); ctx.stroke(); }
    }
    ctx.restore();
  },
  button(ctx, x, y, r, color = '#c9c9cc') {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, 1, x, y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, color); g.addColorStop(1, dark(color, 0.5));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 7); ctx.stroke(); ctx.restore();
  },
  cord(ctx, d, color, w = 7) {
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(new Path2D(d));
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = w * 0.35; ctx.setLineDash([3, 3]); ctx.stroke(new Path2D(d)); ctx.restore();
  },
  tag(ctx, x, y, w, h, color, text, ink = '#fff', font = '600 11px sans-serif') {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1; ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
    ctx.shadowColor = 'transparent'; ctx.fillStyle = ink; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + w / 2, y + h / 2 + 1); ctx.restore();
  },
};

// ---- upper body ------------------------------------------------------------------
const BODY = 'M418 132 Q500 178 582 132 L694 172 Q716 180 716 214 L708 420 Q706 640 714 838 Q500 852 286 838 Q294 640 292 420 L284 214 Q284 180 306 172 Z';
const SLEEVE = 'M310 170 Q252 186 232 262 Q196 420 164 606 Q146 706 142 790 Q184 808 226 804 Q246 700 270 590 Q288 500 296 410 L300 250 Z';
const SHORT = 'M310 170 Q246 190 222 268 L186 396 Q232 424 284 428 L300 330 Z';
const CUFF = 'M144 782 Q184 798 226 795 L220 862 Q184 872 150 860 Z';
const HEM = 'M286 826 Q500 842 714 826 L706 888 Q500 902 294 888 Z';

function upper(ctx, s) {
  const c = s.color, f = s.fabric || 'fleece', rc = s.ribColor || c, kind = s.type, add = o => panel(ctx, o);
  const short = kind === 'tee' || kind === 'polo', jacket = kind === 'jacket' || kind === 'puffer', shirt = kind === 'shirt';
  if (kind !== 'halfzip') add({ d: kind === 'vneck' ? 'M420 128 Q500 96 580 128 L560 230 L500 300 L440 230 Z' : 'M420 128 Q500 96 580 128 Q560 190 500 214 Q440 190 420 128 Z', color: s.lining || dark(c, 0.38), fabric: 'plain', round: 6, folds: 0, shadow: 0 });
  if (s.hood || kind === 'hoodie') hoodBack(ctx, s, f);
  for (const flip of [false, true]) {
    add({ d: short ? SHORT : SLEEVE, flip, color: s.sleeveColor || c, fabric: f, round: 20, seed: flip ? 9 : 3, shadow: 0, folds: s.folds, paint: s.sleevePaint && (flip ? (x, y, b) => s.sleevePaint(N - x, y, b) : s.sleevePaint) });
    if (!short && !jacket && !shirt) add({ d: CUFF, flip, color: rc, fabric: 'rib', round: 8, folds: 0, shadow: 5 });
    if (jacket || shirt) add({ d: CUFF, flip, color: s.sleeveColor || c, fabric: f, round: 7, folds: 0.3, shadow: 4 });
  }
  add({ d: kind === 'vneck' ? BODY.replace('Q500 178 582 132', 'L500 268 L582 132') : BODY, color: c, fabric: f, round: 22, seed: 5, shadow: 9, paint: s.paint, folds: s.folds });
  if (jacket) add({ d: HEM, color: c, fabric: f, round: 7, folds: 0.4, shadow: 4 });
  else if (!short && !shirt) add({ d: HEM, color: rc, fabric: 'rib', round: 9, folds: 0, shadow: 5 });
  else D.stitch(ctx, 'M290 820 Q500 834 710 820', dark(c, 0.18));
  both(ctx, g => D.seam(g, 'M306 173 Q292 260 294 410', 0.22));
  if (short) both(ctx, g => D.stitch(g, 'M193 378 Q236 404 285 408', dark(c, 0.18)));
  if (kind === 'tee' || kind === 'crew') add({ d: `M412 130 Q500 ${kind === 'crew' ? 210 : 200} 588 130 L574 123 Q500 164 426 123 Z`, color: rc, fabric: 'rib', round: 5, folds: 0, shadow: 4 });
  if (kind === 'vneck') for (const flip of [false, true]) add({ d: 'M410 134 L430 122 L501 246 L501 286 Z', flip, color: rc, fabric: 'rib', round: 5, folds: 0, shadow: 4 });
  if (kind === 'halfzip') {
    add({ d: 'M416 140 Q412 92 424 62 Q500 44 576 62 Q588 92 584 140 Q500 182 416 140 Z', color: rc, fabric: s.collarFabric || 'rib', round: 12, folds: 0.3, shadow: 6 });
    add({ d: 'M482 60 L518 60 L518 366 Q500 374 482 366 Z', color: c, fabric: f, round: 4, folds: 0, shadow: 4 });
    D.stitch(ctx, 'M486 150 L486 360 L514 360 L514 150', dark(c, 0.2));
    D.zip(ctx, 500, 74, 352, { tape: s.zipTape || '#1f1f24', teeth: s.zipTeeth || '#77777c', w: s.zipWidth || 7 });
  }
  if (s.hood || kind === 'hoodie') hoodFront(ctx, s, f);
  if (kind === 'hoodie') kangaroo(ctx, s, f);
  if (jacket && s.zip !== false && !s.details) D.zip(ctx, 500, 200, 884, { w: 11 });
  if (shirt || kind === 'polo' || s.collar === 'point') {
    const end = kind === 'polo' ? 340 : 884;
    D.seam(ctx, `M484 190 L484 ${end}`, 0.3); D.seam(ctx, `M516 190 L516 ${end}`, 0.24);
    if (shirt) for (let y = 230; y < 860; y += 98) D.button(ctx, 500, y, 6, '#eeeae2');
    if (kind === 'polo') for (const y of [226, 290]) D.button(ctx, 500, y, 6, '#eeeae2');
    for (const flip of [false, true]) add({ d: 'M424 128 Q440 96 500 100 L500 116 Q470 128 498 176 L446 236 L396 146 Z', flip, color: c, fabric: f, round: 6, folds: 0, ribAngle: f === 'cord' ? 0.6 : 0, shadow: 8 });
  }
  if (s.collar === 'band') {
    add({ d: 'M414 146 Q408 108 424 84 Q500 66 576 84 Q592 108 586 146 Q500 186 414 146 Z', color: c, fabric: f, round: 9, folds: 0.3, shadow: 7 });
    D.stitch(ctx, 'M424 140 Q500 172 576 140', dark(c, 0.15), 1.2);
  }
  s.details?.(ctx, D, panel);
}
function hoodBack(ctx, s, f) {
  panel(ctx, { d: 'M372 168 Q350 60 432 24 Q500 4 568 24 Q650 60 628 168 Q560 220 500 226 Q440 220 372 168 Z', color: s.color, fabric: f, round: 22, shadow: 0, folds: 0.7 });
  panel(ctx, { d: 'M412 150 Q404 72 448 50 Q500 34 552 50 Q596 72 588 150 Q550 214 500 240 Q450 214 412 150 Z', color: s.lining || dark(s.color, 0.42), fabric: 'plain', round: 14, shadow: 0, folds: 0.6 });
}
function hoodFront(ctx, s, f) {
  for (const flip of [false, true]) panel(ctx, { d: 'M372 160 Q366 120 384 84 Q392 150 432 196 Q466 232 506 250 L496 292 Q420 264 372 160 Z', flip, color: s.color, fabric: f, round: 9, folds: 0.3, shadow: 8 });
  if (s.cord) both(ctx, g => D.cord(g, 'M462 240 Q458 300 462 372', s.cord, 6));
}
function kangaroo(ctx, s, f) {
  panel(ctx, { d: 'M386 590 L614 590 L668 742 L668 818 Q500 828 332 818 L332 742 Z', color: s.color, fabric: f, round: 8, folds: 0.6, shadow: 6, seed: 11 });
  both(ctx, g => D.stitch(g, 'M392 600 L342 742', dark(s.color, 0.22)));
  D.stitch(ctx, 'M392 600 L608 600', dark(s.color, 0.22));
}

// ---- lower body --------------------------------------------------------------------
const FIT = { jogger: [262, 352, 440], straight: [264, 280, 440], wide: [240, 222, 446], baggy: [226, 206, 452], slim: [286, 350, 446], shorts: [262, 236, 474] };
function lower(ctx, s) {
  const c = s.color, f = s.fabric || 'twill', fit = s.fit || (s.type === 'shorts' ? 'shorts' : s.type === 'joggers' ? 'jogger' : 'straight');
  const [hip, out, inn] = FIT[fit], end = fit === 'shorts' ? 520 : fit === 'jogger' ? 872 : 936, st = s.stitch || dark(c, 0.22);
  const leg = `M322 96 L501 96 L501 352 Q494 372 ${inn + 34} ${Math.min(560, end - 60)} L${inn} ${end} Q${(out + inn) / 2} ${end + 12} ${out} ${end - 4} Q${hip - (fit === 'jogger' ? 4 : 16)} 520 ${hip + 14} 300 Q${hip + 26} 170 322 96 Z`;
  for (const flip of [false, true]) {
    const fade = s.fade && { color: s.fade, at: (x, y) => { const q = flip ? N - x : x; return 0.62 * Math.exp(-(((q - (hip + 118)) / 74) ** 2) - (((y - 430) / 230) ** 2)); } };
    panel(ctx, { d: leg, flip, color: c, fabric: f, round: 24, seed: flip ? 13 : 2, shadow: flip ? 6 : 0, fade, folds: s.folds });
    if (fit === 'jogger') panel(ctx, { d: `M${out - 2} 862 Q${(out + inn) / 2} 878 ${inn + 2} 866 L${inn - 6} 936 Q${(out + inn) / 2} 946 ${out + 6} 934 Z`, flip, color: c, fabric: 'rib', round: 8, folds: 0, shadow: 5 });
  }
  if (fit !== 'jogger') both(ctx, g => D.stitch(g, `M${out + 2} ${end - 22} Q${(out + inn) / 2} ${end - 8} ${inn + 1} ${end - 18}`, st));
  D.seam(ctx, 'M500 130 L500 352', 0.3);
  const elastic = s.waist === 'elastic' || fit === 'jogger', jean = s.type === 'jeans';
  panel(ctx, { d: elastic ? 'M318 70 Q500 58 682 70 L688 142 Q500 152 312 142 Z' : 'M322 72 Q500 88 678 72 L686 130 Q500 146 314 130 Z', color: c, fabric: f, round: 7, folds: 0, gather: elastic ? 1.5 : 0, shadow: 5 });
  if (elastic) D.stitch(ctx, 'M316 106 Q500 96 684 106', dark(c, 0.2));
  const curved = jean && s.pocket !== 'slant';
  both(ctx, g => { D.seam(g, curved ? 'M330 140 Q340 214 420 218 L428 142' : 'M352 144 L292 288', 0.34, 2); D.stitch(g, curved ? 'M326 142 Q334 222 426 225' : 'M361 146 L301 290', st); });
  if (jean || s.fly) {
    D.stitch(ctx, 'M536 142 L536 290 Q532 326 502 340', st); D.stitch(ctx, 'M508 142 L508 330', st);
    both(ctx, g => { for (const x of [372, 452]) { g.save(); g.fillStyle = c; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 4; g.shadowOffsetX = 1; g.fillRect(x, 70, 13, 76); g.restore(); D.stitch(g, `M${x + 3} 74 L${x + 3} 142`, st, 1.1); } });
    D.button(ctx, 500, 110, 11, s.button || '#8d8d92');
  }
  if (s.cord) { D.cord(ctx, s.cordPath || 'M488 120 Q470 190 478 286', s.cord); D.cord(ctx, s.cordPath2 || 'M512 120 Q532 200 522 316', s.cord); }
  s.details?.(ctx, D, panel);
}

// ---- shoes, dress, cap ----------------------------------------------------------------
function shoes(ctx, s) {
  for (const k of [0, 1]) {
    const q = d => d.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${+x + k * 90} ${+y + k * 215 - 40}`);
    panel(ctx, { d: q('M150 560 Q140 612 180 622 L790 626 Q838 620 826 566 Z'), color: s.sole || '#efece6', fabric: 'plain', round: 10, folds: 0, shadow: 8 });
    panel(ctx, { d: q('M156 566 Q150 440 176 372 Q240 402 322 366 Q380 388 442 446 Q560 508 700 512 Q812 520 824 572 Z'), color: s.color, fabric: s.fabric || 'plain', round: 20, folds: 0.5, shadow: 6 });
    panel(ctx, { d: q('M322 366 Q352 348 392 352 Q470 440 566 486 L540 504 Q470 474 430 440 Z'), color: dark(s.color, 0.12), fabric: 'plain', round: 6, folds: 0, shadow: 5 });
    for (let i = 0; i < 5; i++) D.cord(ctx, q(`M${386 + i * 34} ${412 + i * 18} L${422 + i * 34} ${388 + i * 18}`), s.lace || '#f4f2ee', 6);
    D.seam(ctx, q('M640 512 Q612 540 616 566'), 0.3); D.seam(ctx, q('M176 470 Q260 480 300 566'), 0.25);
  }
}
function dress(ctx, s) {
  panel(ctx, { d: 'M418 132 Q500 178 582 132 L672 164 L664 350 Q640 430 664 520 Q700 720 760 920 Q500 950 240 920 Q300 720 336 520 Q360 430 336 350 L328 164 Z', color: s.color, fabric: s.fabric || 'plain', round: 24, folds: 1.6, shadow: 0, paint: s.paint });
  D.seam(ctx, 'M348 440 Q500 456 652 440', 0.3); D.stitch(ctx, 'M414 138 Q500 190 586 138', dark(s.color, 0.2));
}
function cap(ctx, s) {
  panel(ctx, { d: 'M240 560 Q230 280 500 268 Q770 280 760 560 Q500 620 240 560 Z', color: s.color, fabric: s.fabric || 'twill', round: 30, folds: 0.5, shadow: 0 });
  panel(ctx, { d: 'M232 556 Q500 500 768 556 Q850 640 800 690 Q500 610 200 690 Q150 640 232 556 Z', color: s.color, fabric: s.fabric || 'twill', round: 14, folds: 0.2, shadow: 10 });
  D.seam(ctx, 'M500 270 L500 528', 0.3); both(ctx, g => D.seam(g, 'M490 274 Q350 350 330 546', 0.25)); D.button(ctx, 500, 268, 12, s.color);
}

const DRAW = { jeans: lower, trousers: lower, joggers: lower, shorts: lower, shoes, dress, cap };
export function drawGarment(spec, size = 720) {
  const c = canvas(), s = { ...spec };
  if (s.stripes) {
    const cols = s.stripes.map(hex), at = y => cols[Math.floor(Math.max(0, y) / 34) % cols.length];
    s.paint = (x, y) => at(y - 130 + ((x - 500) / 210) ** 2 * 5); s.sleevePaint = (x, y) => at(y - 130 - (x - 230) * 0.22);
  }
  (DRAW[s.type] || upper)(c.getContext('2d'), s);
  return trim(c, size, DRAW[s.type] === lower ? 0.84 : 1);
}
function trim(c, size, squeeze) {
  const d = c.getContext('2d').getImageData(0, 0, N, N).data; let x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) if (d[(y * N + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4);
  const w = Math.min(N, x1 + 6) - x0, h = Math.min(N, y1 + 6) - y0, k = Math.min(1, size / Math.max(w, h)), o = canvas(Math.round(w * k * squeeze), Math.round(h * k)), g = o.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height); return o;
}
