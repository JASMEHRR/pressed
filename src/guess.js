// What a cut-out most likely is, from its outline alone. Only sure about things with legs. For the rest it puts the likely kinds first.
const LEGS = ['trousers', 'jeans', 'joggers', 'leggings', 'shorts', 'skirt'], SHORT = ['shorts', 'skirt', 'swim', 'trousers', 'jeans', 'joggers'], LONG = ['dress', 'kurta', 'coat', 'saree', 'shirt', 'cardigan', 'skirt', 'trousers'], WIDE = ['shoes', 'sandals', 'formal', 'cap', 'belt', 'bag', 'sunglasses', 'boots'];
export const USUAL = ['tee', 'shirt', 'crew', 'hoodie', 'vneck', 'jacket', 'longsleeve', 'halfzip'];
export function guess(alpha, w, h, blue = false) {
  let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const W = x1 - x0 + 1, H = y1 - y0 + 1; if (W < 8 || H < 8) return { type: null, likely: USUAL };
  const rows = Array.from({ length: 50 }, (_, k) => { const y = Math.min(y1, Math.round(y0 + (k + 0.5) / 50 * H)), runs = []; let from = -1, a = -1, b = 0; for (let x = x0; x <= x1 + 1; x++) { const on = x <= x1 && alpha[y * w + x] > 127; if (on && from < 0) from = x; if (!on && from >= 0) { if (x - from > W * 0.05) { runs.push((x - from) / W); if (a < 0) a = from; b = x; } from = -1; } } return { two: runs.length === 2 && Math.min(...runs) > Math.max(...runs) * 0.4, wide: a < 0 ? 0 : (b - a) / W }; });
  const most = (a, b) => Math.max(...rows.slice(a, b).map(r => r.wide)), mean = (a, b) => rows.slice(a, b).reduce((s, r) => s + r.wide, 0) / (b - a), tall = H / W, up = most(4, 24), mid = mean(25, 36), low = mean(38, 46);
  let split = 50; for (let k = 14; k < 44; k++) { const l = rows.slice(k, 46); if (rows[k].two && l.filter(r => r.two).length >= l.length * 0.85) { split = k; break; } } // where two legs begin and stay apart
  const legs = blue ? ['jeans', ...LEGS.filter(k => k !== 'jeans')] : LEGS;
  if (split < (tall > 1.15 ? 44 : 29) && (tall > 1.35 || low >= up * 0.95)) return { type: legs[0], likely: legs };
  if (split < 44 && tall < 1.35 && low >= up * 0.95) return { type: 'shorts', likely: SHORT };
  if (tall > 1.35 && up < mid * 1.2 && low < up * 1.3) return { type: legs[0], likely: legs };
  if (tall > 1.35) return { type: null, likely: LONG };
  return { type: null, likely: tall < 0.55 ? WIDE : USUAL };
}
