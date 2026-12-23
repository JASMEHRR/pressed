// Decides x. No screen code, no network.
// Warmth uses "clo", the unit heating engineers use for clothing. Values follow the ISO 9920 / ASHRAE 55 garment tables, rounded;
// puffer, coat and leather are our own estimates because the tables do not list them.
import { hsl } from './image.js';
import { ACTS } from './plan-text.js';
import { degU as deg, span as between } from './units.js';
export { ACTS };
export const TYPES = { // g is the weight in grams of a plain piece in size M, see bag.js
  tee: { label: 'T-shirt', slot: 'top', clo: 0.09, smart: 0.8, g: 160 }, tank: { label: 'Vest or tank', slot: 'top', clo: 0.06, smart: 0.3, g: 110 }, polo: { label: 'Polo', slot: 'top', clo: 0.17, smart: 1.4, g: 210 },
  shirt: { label: 'Shirt or blouse', slot: 'top', clo: 0.22, smart: 1.9, g: 230 }, kurta: { label: 'Kurta', slot: 'top', clo: 0.24, smart: 1.8, g: 280 }, longsleeve: { label: 'Long-sleeve top', slot: 'top', clo: 0.2, smart: 0.9, g: 210 },
  dress: { label: 'Dress or jumpsuit', slot: 'onepiece', clo: 0.33, smart: 1.6, g: 320 }, saree: { label: 'Saree, lehenga or suit set', slot: 'onepiece', clo: 0.5, smart: 2, g: 800 },
  crew: { label: 'Sweatshirt', slot: 'mid', clo: 0.34, smart: 0.6, g: 420 }, vneck: { label: 'Sweater', slot: 'mid', clo: 0.32, smart: 1.3, g: 400 }, halfzip: { label: 'Half-zip', slot: 'mid', clo: 0.34, smart: 1.2, g: 400 }, hoodie: { label: 'Hoodie', slot: 'mid', clo: 0.38, smart: 0.3, g: 500 }, cardigan: { label: 'Cardigan', slot: 'mid', clo: 0.31, smart: 1.3, over: true, g: 380 }, waistcoat: { label: 'Waistcoat or Nehru jacket', slot: 'mid', clo: 0.15, smart: 2, over: true, g: 280 },
  jacket: { label: 'Denim or cord jacket', slot: 'outer', clo: 0.4, smart: 1.4, g: 800 }, leather: { label: 'Leather jacket', slot: 'outer', clo: 0.42, smart: 1.5, shell: true, g: 1500 }, blazer: { label: 'Blazer', slot: 'outer', clo: 0.4, smart: 2, g: 750 }, puffer: { label: 'Puffer', slot: 'outer', clo: 0.62, smart: 0.6, shell: true, bulky: true, g: 650 }, coat: { label: 'Winter coat', slot: 'outer', clo: 0.75, smart: 1.6, shell: true, bulky: true, g: 1400 }, rainjacket: { label: 'Rain jacket', slot: 'outer', clo: 0.3, smart: 0.6, shell: true, wet: true, g: 350 },
  jeans: { label: 'Jeans', slot: 'bottom', clo: 0.24, smart: 1.1, g: 650 }, trousers: { label: 'Trousers', slot: 'bottom', clo: 0.2, smart: 1.8, g: 420 }, joggers: { label: 'Joggers or sweatpants', slot: 'bottom', clo: 0.28, smart: 0.2, g: 420 }, leggings: { label: 'Leggings', slot: 'bottom', clo: 0.17, smart: 0.5, g: 200 }, skirt: { label: 'Skirt', slot: 'bottom', clo: 0.16, smart: 1.4, g: 260 }, shorts: { label: 'Shorts', slot: 'bottom', clo: 0.08, smart: 0.3, g: 240 },
  shoes: { label: 'Sneakers', slot: 'shoes', clo: 0.05, smart: 1, g: 750 }, boots: { label: 'Boots', slot: 'shoes', clo: 0.1, smart: 1.3, g: 1300 }, formal: { label: 'Formal shoes', slot: 'shoes', clo: 0.04, smart: 2, g: 900 }, sandals: { label: 'Sandals', slot: 'shoes', clo: 0.02, smart: 0.5, g: 450 },
  cap: { label: 'Cap or sun hat', slot: 'extra', clo: 0, smart: 0.5, g: 90 }, sunglasses: { label: 'Sunglasses', slot: 'extra', clo: 0, smart: 1, g: 100 }, scarf: { label: 'Scarf or stole', slot: 'extra', clo: 0, smart: 1.2, g: 150 }, beanie: { label: 'Warm cap', slot: 'extra', clo: 0, smart: 0.6, g: 70 }, gloves: { label: 'Gloves', slot: 'extra', clo: 0, smart: 1, g: 80 }, belt: { label: 'Belt', slot: 'extra', clo: 0, smart: 1.2, g: 180 }, watch: { label: 'Watch', slot: 'extra', clo: 0, smart: 1.5, g: 90 }, jewellery: { label: 'Jewellery', slot: 'extra', clo: 0, smart: 1.8, g: 50 }, bag: { label: 'Day bag', slot: 'extra', clo: 0, smart: 1, g: 500 }, tights: { label: 'Tights', slot: 'extra', clo: 0, smart: 1.2, g: 60 }, swim: { label: 'Swimwear', slot: 'extra', clo: 0, smart: 0, g: 160 },
};
export const BAGS = { light: { label: 'As little as possible', fresh: 0.42 }, normal: { label: 'A normal bag', fresh: 0.2 }, fresh: { label: 'More variety', fresh: 0.04 } };
export const slotOf = i => TYPES[i.type]?.slot || 'extra';
const T = i => TYPES[i.type], clo = list => list.reduce((s, i) => s + (T(i)?.clo || 0), 0.04);
export const isLayer = i => ['mid', 'outer'].includes(slotOf(i));
// Days a piece can be worn before a wash. A knit over a shirt lasts longer than a T-shirt.
export const wears = i => ({ top: 1, onepiece: 1, mid: 4, bottom: i.type === 'jeans' ? 4 : ['shorts', 'leggings'].includes(i.type) ? 2 : 3 }[slotOf(i)] ?? 99);
// How somebody who feels the cold, or never does, shifts the thermometer.
export const FEEL = { cold: { label: 'I feel the cold', adj: -3 }, normal: { label: 'Average', adj: 0 }, warm: { label: 'I run warm', adj: 3 } };
export const cloFor = (t, move) => Math.max(0.33, 0.4 + (25 - t) * 0.055) * (move ? 0.72 : 1);

// ---- colour: 1 is a safe pairing, 0 is a clash ------------------------------------------------
const rgb = i => [1, 3, 5].map(k => parseInt((i.color || i.spec?.color || '#888888').slice(k, k + 2), 16));
const neutral = i => { const [h, s, l] = hsl(rgb(i)), c = s * (1 - Math.abs(2 * l - 1)); return c < 0.12 || l < 0.16 || l > 0.9 || (h > 200 && h < 250 && c < 0.36) || (h > 15 && h < 60 && c < 0.38); };
const paired = new Map();
export function match(a, b) { let m = paired.get(a.color); if (!m) { if (paired.size > 400) paired.clear(); paired.set(a.color, m = new Map()); } let l = m.get(b.color); if (!l) m.set(b.color, l = [null, null, null, null]); const k = (a.pattern ? 2 : 0) + (b.pattern ? 1 : 0); return l[k] ||= pairUp(a, b); }
function pairUp(a, b) {
  const [h1, , l1] = hsl(rgb(a)), [h2, , l2] = hsl(rgb(b)), n1 = neutral(a), n2 = neutral(b), gap = Math.abs(l1 - l2), dh = Math.min(Math.abs(h1 - h2), 360 - Math.abs(h1 - h2));
  if (a.pattern && b.pattern) return { s: 0.15, why: 'two patterns fight' };
  if (n1 && n2) { const near = Math.hypot(...rgb(a).map((v, k) => v - rgb(b)[k])); return near < 48 ? { s: 0.55, why: 'almost the same shade' } : { s: gap > 0.18 ? 1 : 0.85, why: gap > 0.18 ? 'light against dark' : 'quiet neutrals' }; }
  if (n1 || n2) return { s: 0.92, why: 'one colour, one neutral' };
  if (dh < 35) return { s: 0.7, why: 'same colour family' }; if (dh > 145) return { s: 0.7, why: 'opposite colours' }; return { s: 0.3, why: 'the colours clash' };
}
const harmony = (i, list) => { let s = 1; for (const x of list) if (slotOf(x) !== 'shoes') s = Math.min(s, match(i, x).s); return s; };

// ---- the day in blocks ---------------------------------------------------------------------------
const PARTS = [['Early morning', 3.5, 8, 5, 8], ['Day', 8, 17, 10, 17], ['Evening', 17, 27, 18, 22]];
export const partOf = h => (h < 3.5 ? 'Evening' : PARTS.find(([, a, b]) => h >= a && h < b)?.[0] || 'Evening');
const range = (d, a, b) => { const v = []; for (let h = Math.floor(a); h <= Math.ceil(b); h++) v.push(d.feel[Math.min(23, Math.max(0, h))]); return [Math.min(...v), Math.max(...v)]; };
const wetIn = (d, a, b) => { if (!d.wet) return d.rain || 0; let r = 0; for (let h = Math.floor(a); h <= Math.ceil(b); h++) r = Math.max(r, d.wet[Math.min(23, Math.max(0, h))]); return Math.round(r); };
export function blocks(d, events, last, adj = 0) {
  const mine = events.filter(e => e.date === d.date).map(e => ({ ...e, h: e.h < 3.5 ? e.h + 24 : e.h })), leaves = last && mine.length && !mine.some(e => e.none) && mine.every(e => e.h < 12) && mine.some(e => e.acts.includes('travel')), out = [];
  if (leaves) { const s = mine[0].h, e = Math.min(12, mine.at(-1).h + 1), [cold, warm] = range(d, s, e), acts = [...new Set(mine.flatMap(x => x.acts))]; return [{ when: 'Morning', from: s, to: e, what: mine.slice(0, 3).map(x => x.what).join(', '), acts, cold: Math.round(cold), warm: Math.round(warm), wind: 0, rain: wetIn(d, s, e), adj }]; }
  for (const [when, a, b, da, db] of PARTS) {
    const ev = mine.filter(e => e.h >= a && e.h < b);
    if ((!ev.length && when === 'Early morning') || ev.some(e => e.none)) continue;
    if (!ev.length && when === 'Evening' && last) continue;
    const s = ev.length ? Math.min(...ev.map(e => e.h)) : da, e = ev.length ? Math.min(when === 'Evening' ? 23 : b, Math.max(...ev.map(x => x.h)) + 2) : db, acts = [...new Set(ev.flatMap(x => x.acts))], [cold, warm] = range(d, s, Math.max(s, e));
    out.push({ when, from: s, to: e, what: ev.length ? [...new Set(ev.map(x => x.what))].slice(0, 3).join(', ') + (ev.length > 3 ? ` and ${ev.length - 3} more` : '') : when === 'Evening' ? 'Evening out' : 'Out and about', acts: acts.length ? acts : ['walk'], cold: Math.round(cold), warm: Math.round(warm), wind: Math.max(0, ...acts.map(k => ACTS[k]?.wind || 0)), rain: wetIn(d, s, Math.max(s, e)), adj });
  }
  return out;
}
const smartOf = b => Math.max(0, ...b.acts.map(k => ACTS[k]?.smart || 0)), needOf = b => cloFor((b.adj || 0) + (b.when === 'Day' ? b.cold * 0.35 + b.warm * 0.65 : b.cold + 0.5) - b.wind * (b.when === 'Day' ? 0.4 : 1), b.acts.includes('hike'));

// ---- planning ---------------------------------------------------------------------------------------
const SHADES = [['White', '#f1f0ec'], ['Black', '#232327'], ['Navy', '#2c3654'], ['Grey', '#a3a5aa'], ['Olive', '#6b6f4a'], ['Maroon', '#6e2433'], ['Sky blue', '#a9c6e2']];
// Tries every small set of jackets and sweaters and keeps the one that dresses the whole trip best, so one good jacket beats three half-used ones.
export function planTrip(items, days, events = [], opt = {}) {
  items = items.filter(i => !i.skip); const legs = items.filter(i => ['bottom', 'top', 'onepiece'].includes(slotOf(i))), low = Math.min(...days.flatMap(d => d.feel)) + (opt.adj || 0), held = new Set((opt.keep || []).flatMap(k => k.wear));
  // Only the likeliest few jackets and sweaters are tried together, or a big wardrobe would take minutes.
  const worth = i => (i.must || held.has(i.id) ? -9 : 0) + (legs.length ? legs.reduce((s, l) => s + 1 - match(i, l).s, 0) / legs.length : 0) + Math.abs(cloFor(low) - 0.6 - T(i).clo) * 0.6, rank = l => [...l].sort((a, b) => worth(a) - worth(b)).slice(0, items.length > 40 ? 5 : 7);
  const sets = l => [[], ...l.map(i => [i]), ...l.flatMap((a, k) => l.slice(k + 1).map(b => [a, b]))], out = rank(items.filter(i => slotOf(i) === 'outer')), mid = rank(items.filter(i => slotOf(i) === 'mid')), rest = items.filter(i => !isLayer(i));
  const all = l => (opt.own && l.length > 2 ? [...sets(l), l] : sets(l));
  let win = null, os = null, ms = null; const go = (o, m) => { const p = attempt([...rest, ...o, ...m], days, events, { ...opt, all: items }); if (!win || p.total < win.total - 1e-9) { win = p; os = o; ms = m; } };
  // Every pair of sets for a normal trip. For a long trip or a big wardrobe: the best jackets first, then the sweaters that go with them, and round again.
  if (items.length * days.length <= 200) for (const o of all(out)) for (const m of all(mid)) go(o, m); else { go(out, mid); for (let k = 0; k < 2; k++) { for (const o of all(out)) go(o, ms); for (const m of all(mid)) go(os, m); } }
  if (!opt.own) return win;
  const find = id => items.find(i => i.id === id); // a piece somebody wants to take always gets a day
  for (const i of items.filter(i => i.must && !wornOn(win.days).has(i.id))) { const b = fitIn(i, win.days, l => l.wear.map(find).filter(Boolean)); if (b) putOn(win.days[b.di], b.li, i, b.out, find); }
  if (!opt.home) leatherRides(win.days, items, new Set((opt.keep || []).map(k => k.date + k.when)));
  return { ...win, asks: asksFrom(planTrip(items, days, events, { ...opt, own: false }), items) };
}
// Folded leather creases, so a leather jacket that comes along is on somebody for the way there and back, see bag.js. Then it is also the jacket of the first and the last outfit. Not in the rain, not where somebody chose (`held`), and never in place of a piece they want to wear and have no other day for.
function leatherRides(days, items, held) {
  const on = wornOn(days), hide = items.find(i => i.type === 'leather' && on.has(i.id)), other = id => { const i = items.find(x => x.id === id); return i && slotOf(i) === 'outer' && !(i.must && days.flatMap(d => d.looks).filter(l => l.wear.includes(id)).length < 2); }; if (!hide) return;
  for (const [d, l] of [[days[0], days[0].looks[0]], [days.at(-1), days.at(-1).looks.at(-1)]]) { if (!l || held.has(d.date + l.when) || (l.rain || 0) >= 50 || l.wear.includes(hide.id)) continue; const k = l.wear.findIndex(other); if (k >= 0) l.wear[k] = hide.id; }
}
// Changes as little as possible: days that are not `free` keep their outfits, unless a piece is now worn more often than it can be.
export function planAround(items, days, events, opt, free) {
  const had = days.flatMap(d => (d.looks || []).map(l => ({ date: d.date, when: l.when, wear: l.wear, only: l.only, soft: true }))), fixed = new Set((opt.keep || []).map(k => k.date + k.when)), bare = days.map(({ looks, ...d }) => d), open = new Set(free), wash = opt.wash ?? 7, week = days.map((d, n) => [d.date, wash ? Math.floor(n / wash) : 0]);
  for (let tries = 0; ; tries++) {
    const keep = [...(opt.keep || []), ...had.filter(k => !open.has(k.date) && !fixed.has(k.date + k.when))], p = planTrip(items, bare, events, { ...opt, keep }); if (tries > 6) return p;
    const on = wornOn(p.days), over = new Set(); for (const [id, dates] of on) { const i = items.find(x => x.id === id); if (!i) continue; for (const w of new Set(week.map(x => x[1]))) { const l = dates.filter(d => week.find(x => x[0] === d)[1] === w); if (l.length > wears(i)) for (const d of l) if (!open.has(d) && !p.days.find(x => x.date === d).looks.some(k => k.keep && k.wear.includes(id))) over.add(d); } }
    if (!over.size) return p; open.add([...over].at(-1));
  }
}
// What an ideal bag would also hold, turned into questions. The outfits never depend on the answers.
function asksFrom(ideal, items) {
  const on = wornOn(ideal.days), by = new Map(), kind = { tee: 'T-shirt', longsleeve: 'long-sleeve top', shirt: 'shirt' };
  for (const w of ideal.wants) { const key = slotOf(w) === 'top' && !w.under ? w.type : w.key.replace(/\d+$/, ''), a = by.get(key) || { key, type: w.type, color: w.color, n: 0, dates: [] }; a.n++; a.dates = [...new Set([...a.dates, ...(on.get(w.id) || [])])].sort(); a.name = kind[key] ? (a.n > 1 ? `${a.n} light ${kind[key]}s` : `a light ${kind[key]}`).replace('light shirt', 'smart shirt') : { shoes: 'walking shoes', formal: 'smart shoes', swim: 'swimwear', rain: 'a rain jacket', thermal: 'a thermal inner set', coat: 'a ' + w.name.toLowerCase(), mid: 'a warm sweater' }[key] || w.name.replace('Another pair: ', '').toLowerCase(); by.set(key, a); }
  return [...by.values()].filter(a => a.key !== 'shoes' || !items.some(i => slotOf(i) === 'shoes'));
}
// Takes an outfit apart: a sweater with nothing under it counts as the top.
const parts = w => { const of = (...s) => w.find(i => s.includes(slotOf(i))), top = of('top', 'onepiece') || w.find(i => slotOf(i) === 'mid' && !T(i).over); return { top, bottom: of('bottom'), shoes: of('shoes'), layers: w.filter(i => isLayer(i) && i !== top), extras: w.filter(i => slotOf(i) === 'extra') }; };
// Small things that earn their place: the useful ones first, then the ones that dress it up. Two at most, plus swimwear.
const SMALL = [['tights', (b, t, w) => t < 16 && w.some(i => ['skirt', 'dress'].includes(i.type))], ['beanie', (b, t) => t < 8], ['gloves', (b, t) => t < 5], ['scarf', (b, t) => t < 12 || b.acts.some(a => ACTS[a]?.cover)], ['sunglasses', b => b.sun], ['cap', b => b.sun && smartOf(b) < 1.2 && !b.acts.some(a => ACTS[a]?.cover)],
  ['jewellery', b => smartOf(b) >= 1, 1], ['watch', b => smartOf(b) >= 1 || b.when === 'Evening', 1], ['belt', (b, t, w) => w.some(i => ['jeans', 'trousers'].includes(i.type)) && (smartOf(b) >= 1 || w.some(i => ['shirt', 'polo'].includes(i.type))), 1], ['bag', b => b.when === 'Day', 1]];
function smalls(own, b, d, w, bag) {
  if (!own.length || (b.acts.length && b.acts.every(a => a === 'rest'))) return []; const look = { ...b, sun: b.when === 'Day' && (b.rain || 0) < 50 && ((d.uv || 0) >= 5 || b.warm >= 24) }, t = b.cold + (b.adj || 0), best = k => own.filter(i => i.type === k).sort((x, y) => harmony(y, w) - harmony(x, w))[0];
  const out = SMALL.filter(([k, when, extra]) => !(extra && bag === 'light') && best(k) && when(look, t, w)).slice(0, 2).map(([k]) => best(k)); if (b.acts.includes('beach') && best('swim')) out.push(best('swim')); return out;
}
function attempt(items, days, events, { bag = 'normal', own: mine = false, adj = 0, wash = 7, keep = [], all = items } = {}) {
  let total = 0, last = null;
  const fresh = mine ? { light: 0.42, normal: 0.05, fresh: -0.12 }[bag] ?? 0.05 : (BAGS[bag] || BAGS.normal).fresh, over = mine ? 4 : 99, limit = mine ? 50 : 1.25, used = new Map(), days2 = [], wants = [], washes = [], pairs = new Set(), pools = { top: [], mid: [], outer: [], onepiece: [], bottom: [], shoes: [], extra: [] }, own = (a, ...s) => (s.length ? [a, ...s].flatMap(k => pools[k]) : pools[a]); for (const i of items) pools[slotOf(i)].push(i);
  const seen = new Set(keep.flatMap(k => k.wear)), cost = i => (seen.has(i.id) ? 0 : fresh * (T(i).bulky ? 1.7 : 1)), booked = new Map(); let today = '', until; // days already promised to an outfit somebody chose
  for (const k of keep) for (const id of k.wear) booked.set(id, new Set([...(booked.get(id) || []), k.date]));
  const left = i => (used.get(i.id) || 0) + [...(booked.get(i.id) || [])].filter(x => x > today && !(x >= until)).length < wears(i);
  const best = (list, f) => { let v = 50, w = null; for (const i of list) { const n = f(i); if (n < v) { v = n; w = i; } } return w ? [v, w] : [99, null]; };
  const want = (key, make) => { let w = wants.find(x => x.key === key); if (!w) { w = { id: 'want-' + key, key, want: true, ...make() }; wants.push(w); total += mine && slotOf(w) !== 'shoes' ? 60 : ['top', 'shoes', 'bottom'].includes(slotOf(w)) ? 0.8 : 1.4; } return w; };
  // An outfit somebody chose stays, as long as they still have the clothes in it.
  const chosen = (d, b) => { const k = keep.find(k => k.date === d.date && k.when === b.when); if (!k) return null; const ids = k.wear.filter(id => !id.startsWith('want-')), w = ids.map(id => all.find(i => i.id === id)); if (w.includes(undefined)) return null; const p = parts(w); return p.top && (p.bottom || slotOf(p.top) === 'onepiece') ? { ...p, only: k.only, past: k.past || k.soft } : null; };
  days.forEach((d, n) => {
    if (wash && n && n % wash === 0) { used.clear(); washes.push(d.date); } today = d.date; until = wash ? days[(Math.floor(n / wash) + 1) * wash]?.date : undefined;
    const bl = blocks(d, events, n === days.length - 1 && days.length > 1, adj), eve = bl.find(b => b.when === 'Evening'), before = bl.filter(b => b !== eve);
    // A formal evening after a casual day gets its own clothes. Otherwise one set does the whole day and only the layers change.
    const change = eve && before.length && smartOf(eve) >= 1.8 && Math.max(...before.map(smartOf)) < 1.2, looks = (change ? [before, [eve]] : [bl]).flatMap((g, k) => dress(d, g, k));
    for (const id of new Set(looks.flatMap(l => l.wear))) used.set(id, (used.get(id) || 0) + 1); days2.push({ ...d, looks });
  });
  function dress(d, bl, nth) {
    const picks = bl.map(b => chosen(d, b)), lead = picks.find(k => k && !k.only) || (picks.every(Boolean) ? picks[0] : null), day = bl.find(b => b.when === 'Day') || bl[0], hot = Math.max(...bl.map(b => b.warm)), smart = Math.max(...bl.map(smartOf)), acts = new Set(bl.flatMap(b => b.acts)), easy = bl.every(b => b.acts.every(a => ['travel', 'rest'].includes(a)) && !smartOf(b));
    const cover = [...acts].some(a => ACTS[a]?.cover), gap = (i, sm) => Math.max(0, sm - T(i).smart) * 0.45 + (sm >= 1.8 && T(i).smart < 1.2 ? 0.5 : 0);
    let top = lead?.top, bottom = lead?.bottom;
    if (!lead) {
      const [bs, bottom0] = best(own('bottom'), i => (left(i) ? 0 : over) + cost(i) + gap(i, smart) + (i.id === last && bag !== 'light' ? 0.16 : 0) + (i.type === 'shorts' ? (cover || hot < 22 ? 99 : acts.has('beach') || hot > 29 ? -0.25 : 0.05) : hot > 31 ? T(i).clo : 0) - (easy && i.type === 'joggers' ? 0.62 : 0) + (used.get(i.id) || 0) * 0.03);
      bottom = bottom0 && bs < limit ? bottom0 : null;
      const need = cloFor(day.warm + adj - 0.5, acts.has('hike')), fit = (i, legs) => { const c = clo([i, ...(legs ? [legs] : [])]) + 0.05; return Math.max(0, c - need - 0.13) * 7 + Math.max(0, need - c - 0.75) * 1; };
      const [ts, top0] = best(own('top', 'mid', 'onepiece'), i => { const solo = slotOf(i) === 'mid'; if (T(i).over || (slotOf(i) !== 'onepiece' && !bottom && slotOf(i) !== 'top' && !solo)) return 99;
        return (left(i) ? 0 : over) + cost(i) + gap(i, smart) + fit(i, slotOf(i) === 'onepiece' ? null : bottom || { type: 'jeans' }) + (slotOf(i) !== 'onepiece' && bottom ? (1 - harmony(i, [bottom])) * 0.7 + (pairs.has(i.id + bottom.id) ? 0.3 : 0) : 0) + (slotOf(i) === 'onepiece' && (acts.has('hike') || acts.has('ride')) ? 0.6 : 0) + (cover && i.type === 'tank' ? 99 : 0) + (solo ? (used.get(i.id) || 0) * 0.5 + 0.05 + Math.max(0, day.warm + adj - 18) * 0.28 : 0); });
      top = ts < limit ? top0 : null; if (top && slotOf(top) === 'onepiece') bottom = null;
      total += (bottom ? bs : 0) + (top ? ts : 0);
      if (!bottom && slotOf(top || {}) !== 'onepiece') { const short = hot > 30 && !cover && smart < 1; bottom = want(`bottom-${short ? 's' : 'l'}${wants.filter(w => slotOf(w) === 'bottom' && !left(w)).length}`, () => ({ type: short ? 'shorts' : smart >= 1.8 ? 'trousers' : 'jeans', name: (wants.some(w => slotOf(w) === 'bottom') ? 'Another pair: ' : '') + (short ? 'Shorts' : smart >= 1.8 ? 'Smart trousers' : hot > 28 ? 'Light trousers' : 'Jeans or trousers'), color: short ? '#b8a888' : '#3b4a68' })); }
      if (!top) {
        const taken = wants.filter(w => slotOf(w) === 'top'), light = day.warm + adj >= 21, kind = smart >= 1.8 ? 'shirt' : light ? 'tee' : 'longsleeve', again = taken.find(w => w.type === kind && left(w)); // washed since last time
        const layersHere = own('mid', 'outer'), shade = SHADES.filter(([s]) => !taken.some(w => w.shade === s)).map(([s, c]) => { const me = { color: c, type: kind }; return [s, c, Math.min(match(me, bottom).s, 1) * 2 + layersHere.reduce((a, l) => a + match(me, l).s, 0) / (layersHere.length || 1)]; }).sort((a, b) => b[2] - a[2])[0] || SHADES[0];
        top = again || want('top-' + (taken.length + 1), () => ({ type: kind, shade: shade[0], color: shade[1], name: `${shade[0]} ${{ shirt: 'shirt', tee: 'T-shirt', longsleeve: 'long-sleeve top' }[kind]}` }));
      }
    }
    if (!nth) last = bottom?.id; if (bottom) pairs.add(top.id + bottom.id); const wear = [top, ...(bottom ? [bottom] : [])];
    // Shoes for the hours: a second pair only when the evening asks for it.
    const shoe = (sm, on, now) => best(own('shoes'), i => cost(i) + gap(i, sm) + (1 - harmony(i, wear)) * 0.2 - (i === now ? 0.12 : 0) + (i.type === 'sandals' ? (on.has('beach') ? -0.3 : cover ? 0 : hot > 24 ? 0.3 : 99) : 0) + (i.type === 'formal' && (on.has('hike') || sm < 1.8) ? 1 : 0) + ((on.has('hike') || on.has('snow')) && i.type === 'boots' ? -0.4 : 0))[1];
    const shoes = lead?.shoes || shoe(change2(bl) ? smart : Math.min(smart, 1.7), acts) || want('shoes', () => ({ type: 'shoes', name: 'Comfortable walking shoes', color: '#efeeea' })), smartShoes = !mine && smart >= 1.8 && T(shoes).smart < 1.5 ? want('formal', () => ({ type: 'formal', name: 'Smart shoes', color: '#3a2a22' })) : null, carried = new Set();
    [top, bottom, shoes].forEach(i => i && seen.add(i.id));
    return bl.map((b, j) => {
      const sm = smartOf(b), pick = picks[j], put = (layers, base, extras, more) => { layers.forEach(x => { carried.add(x.id); seen.add(x.id); }); return { ...b, wear: [...layers, ...base, ...extras].map(i => i.id), ...more }; };
      if (pick) return put(pick.layers, [pick.top, ...(pick.bottom ? [pick.bottom] : []), pick.shoes || shoes], pick.extras, { ...(pick.past ? {} : { keep: 1 }), ...(pick.only ? { only: 1 } : {}) });
      const feet = smartShoes && sm >= 1.8 ? smartShoes : (sm >= 1.8 && !lead && shoe(sm, new Set(b.acts), shoes)) || shoes, have = [...wear, feet], c0 = clo(have), nd = needOf(b), mids = slotOf(top) === 'mid' ? [null] : [null, ...own('mid').filter(left)], outs = [null, ...own('outer')]; seen.add(feet.id);
      let win = [], bestS = 1e9;
      for (const m of mids) for (const o of outs) { const l = [o, m].filter(Boolean), c = c0 + clo(l) - 0.04; let v = Math.max(0, nd - c - (b.when === 'Day' && b.warm > 20 ? 0.3 : 0.12)) * 3.4 + Math.max(0, c - nd - 0.12) * 1.9 + l.length * 0.07;
        for (const x of l) v += cost(x) + Math.max(0, sm - T(x).smart) * 0.3 + (1 - harmony(x, [...have, ...l.filter(y => y !== x)])) * 0.35 - (carried.has(x.id) ? 0.12 : 0) + (b.rain >= 40 ? (T(x).wet ? -0.5 : x.type === 'leather' ? 0.5 : 0) : T(x).wet ? 0.15 : 0); if (b.wind > 3 && b.when !== 'Day' && !l.some(x => T(x).shell) && nd > 0.7) v += 0.3; if (v < bestS) { bestS = v; win = l; } }
      total += bestS;
      const short = nd - (c0 + clo(win) - 0.04); if (short > 0.3 && !(mine && items.some(isLayer))) { const coat = short > 0.6 && !win.some(x => slotOf(x) === 'outer'); const add = coat ? want('coat', () => ({ type: b.cold < 6 ? 'coat' : 'jacket', name: b.cold < 6 ? 'Insulated winter coat' : 'Warm jacket', color: '#2f3440' })) : slotOf(top) !== 'mid' && !win.some(x => slotOf(x) === 'mid') ? want('mid', () => ({ type: 'vneck', name: 'Warm sweater', color: '#8a8378' })) : null; if (add) win = coat ? [add, ...win] : [...win.filter(x => slotOf(x) === 'outer'), add]; if (coat && nd - (c0 + clo(win) - 0.04) > 0.3 && slotOf(top) !== 'mid' && !win.some(x => slotOf(x) === 'mid')) win = [...win, want('mid', () => ({ type: 'vneck', name: 'Warm sweater', color: '#8a8378' }))]; if (b.cold < 6 && nd - (c0 + clo(win) - 0.04) > 0.35) want('thermal', () => ({ type: 'longsleeve', name: 'Thermal inner set', color: '#55565c', under: true })); }
      if (!mine && b.rain >= 50 && nd > 0.4 && !win.some(x => slotOf(x) === 'outer') && !all.some(i => T(i).wet)) win = [want('rain', () => ({ type: 'rainjacket', name: 'Rain jacket', color: '#2c3654' })), ...win];
      if (!mine && b.acts.includes('beach') && !all.some(i => i.type === 'swim')) want('swim', () => ({ type: 'swim', name: 'Swimwear', color: '#1f7a8c' }));
      return put(win, have, smalls(own('extra'), b, d, [...win, ...wear], bag));
    });
  }
  return { days: days2, wants, washes, total };
}
// Formal shoes are only worn from the start when every part of these hours is formal.
const change2 = bl => bl.every(b => smartOf(b) >= 1.8);

// ---- changing one outfit -----------------------------------------------------------------------------------
// The best hours for a piece no day uses yet, and what it would replace.
export function fitIn(i, days, wearing) {
  let best = null; const s = slotOf(i);
  days.forEach((d, di) => d.looks.forEach((l, li) => {
    const w = wearing(l), solo = w.find(x => slotOf(x) === 'mid') && !w.some(x => ['top', 'onepiece'].includes(slotOf(x))), out = s === 'extra' ? w.find(x => x.type === i.type) : w.find(x => slotOf(x) === s) || (s === 'mid' || s === 'top' ? w.find(x => ['top', 'mid'].includes(slotOf(x))) : s === 'onepiece' ? w.find(x => ['top', 'mid'].includes(slotOf(x))) : null);
    if (out?.must || (T(i).over && !w.some(x => ['top', 'onepiece'].includes(slotOf(x))))) return;
    const others = w.filter(x => x !== out && !(s === 'top' && solo && slotOf(x) === 'mid') && !(s === 'onepiece' && slotOf(x) === 'bottom') && !(s === 'bottom' && slotOf(x) === 'onepiece')), v = verdict(i, l, others);
    if (s === 'bottom' && !others.some(x => ['top', 'mid'].includes(slotOf(x)))) return;
    if (!best || v.s < best.v.s) best = { v, l, d, di, li, out, wear: [...others.filter(x => slotOf(x) === 'outer' && s !== 'outer'), i, ...others.filter(x => slotOf(x) !== 'outer')] };
  }));
  return best;
}
// Puts a piece on. Trousers, tops and shoes change for the whole day unless `only` this outfit is meant; layers change for these hours. Returns the outfits it touched.
export function putOn(day, li, piece, out, find, only = false) {
  const base = p => p && ['top', 'bottom', 'shoes', 'onepiece'].includes(slotOf(p)), all = !only && (base(out) || (base(piece) && !out)), touched = [];
  for (const l of all ? day.looks : [day.looks[li]]) {
    if (out && !l.wear.includes(out.id)) continue; const at = out ? l.wear.indexOf(out.id) : piece && slotOf(piece) === 'extra' ? l.wear.length : 0; l.wear = l.wear.filter(x => x !== out?.id && x !== piece?.id); if (piece) l.wear.splice(at, 0, piece.id);
    const s = piece && slotOf(piece); l.wear = l.wear.filter(x => { const p = find(x); return !p || p === piece || !((s === 'onepiece' && ['bottom', 'top'].includes(slotOf(p))) || (s === 'bottom' && slotOf(p) === 'onepiece') || (s === 'top' && slotOf(p) === 'top')); }); touched.push(l);
  }
  return touched;
}
// Other good outfits for the same hours, best first, each clearly different. Pieces in `hold` stay on.
export function ideas(items, days, di, li, hold = [], count = 6) {
  const l = days[di].looks[li], find = id => items.find(i => i.id === id), on = wornOn(days.filter((_, k) => k !== di)), now = parts(l.wear.map(find).filter(Boolean)), pool = items.filter(i => !i.skip || hold.includes(i.id)), held = hold.map(find).filter(Boolean), nd = needOf(l), sm = smartOf(l), cover = l.acts.some(a => ACTS[a]?.cover), elsewhere = new Set(days.flatMap((d, k) => (k === di ? [] : d.looks.map(x => { const p = parts(x.wear.map(find).filter(Boolean)); return p.top && p.bottom ? p.top.id + p.bottom.id : ''; }))));
  const of = (...s) => { const h = held.filter(i => s.includes(slotOf(i))); return h.length ? h : pool.filter(i => s.includes(slotOf(i))); }, holds = (...s) => held.some(i => s.includes(slotOf(i))), tired = i => (on.get(i.id)?.length || 0) >= wears(i) ? 1.5 : slotOf(i) === 'top' && on.has(i.id) ? 0.4 : 0;
  const some = pool.filter(i => ['bottom', 'top'].includes(slotOf(i))).slice(0, 24), few = (list, n) => (list.length <= n ? list : list.map(i => [tired(i) + Math.max(0, sm - T(i).smart) * 0.35 + some.reduce((s, x) => s + 1 - match(i, x).s, 0) / (some.length || 1), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]));
  const tops = [...few(of('top', 'onepiece'), 16), ...(holds('top', 'onepiece') ? [] : [null])], bottoms = few(of('bottom'), 12), mids = holds('mid') ? of('mid') : [null, ...few(of('mid'), 8)], outs = holds('outer') ? of('outer') : [null, ...few(of('outer'), 7)], all = [];
  for (const t of tops) for (const b of t && slotOf(t) === 'onepiece' ? [null] : bottoms) { if (holds('bottom') && !b) continue; if (b?.type === 'shorts' && (cover || l.warm < 20)) continue; if (cover && t?.type === 'tank') continue;
    const s0 = (b ? tired(b) : 0) + (t ? tired(t) : 0) + (t && b ? (1 - match(t, b).s) * 0.9 : 0);
    for (const m of mids) { if (!t && (!m || T(m).over)) continue; const top = t || m, s1 = s0 + (m && b ? (1 - match(m, b).s) * 0.7 : 0) + (m && t ? (1 - match(m, t).s) * 0.5 : 0) + (m ? tired(m) : 0) + (b && elsewhere.has(top.id + b.id) ? 0.5 : 0);
      for (const o of outs) { const w = [o, m, t, b].filter(Boolean), c = clo(w) + 0.05, low = Math.max(0, nd - c - (l.when === 'Day' && l.warm > 20 ? 0.3 : 0.12)), high = Math.max(0, c - nd - 0.12);
        all.push([s1 + low * 3.4 + high * 2.6 + (w.length - 2) * 0.05 + (o ? (1 - harmony(o, w.filter(x => x !== o))) * 0.5 + (l.rain >= 40 ? (T(o).wet ? -0.5 : o.type === 'leather' ? 0.6 : 0) : 0) : 0) + w.reduce((s, x) => s + Math.max(0, sm - T(x).smart) * 0.35, 0), w]); } } }
  all.sort((a, b) => a[0] - b[0]); const got = [], ids = w => w.map(i => i.id).join(), mine = ids([...now.layers, now.top, now.bottom].filter(Boolean)), seen = new Map(), much = (k, max) => { const n = seen.get(k) || 0; return n >= max; };
  for (const [s, w] of all) { if (got.length >= count || s > (all[0]?.[0] || 0) + 3) break; if (ids(w) === mine) continue; const p = parts(w), pair = p.top.id + (p.bottom?.id || ''), top = 't' + p.top.id, leg = 'b' + p.bottom?.id;
    if (much(pair, held.length > 1 ? 9 : 1) || (!held.includes(p.top) && much(top, 2)) || (p.bottom && !held.includes(p.bottom) && much(leg, 3))) continue; for (const k of [pair, top, leg]) seen.set(k, (seen.get(k) || 0) + 1);
    got.push({ wear: [...w, ...(now.shoes ? [now.shoes] : []), ...now.extras], v: verdict(p.top, l, w.filter(x => x !== p.top), on.get(p.top.id)) }); }
  return got;
}

// ---- reading a plan back, so words always match what is on screen --------------------------------------
export const wornOn = days => { const m = new Map(); for (const d of days) for (const id of new Set(d.looks.flatMap(l => l.wear))) m.set(id, [...(m.get(id) || []), d.date]); return m; };
const clock = h => { const x = ((Math.round(h * 2) / 2) % 24 + 24) % 24, a = Math.floor(x) % 12 || 12; return `${a}${x % 1 ? ':30' : ''} ${x < 12 ? 'AM' : 'PM'}`; };
export { clock };
export function verdict(i, look, others, worn = []) { // how a piece would do in this look. worn: the other days it is already used
  const nd = needOf(look), rest = others.filter(Boolean), c = clo([i, ...rest]), h = harmony(i, rest), sm = smartOf(look);
  const over = c - nd, slot = slotOf(i), bad = [];
  if (slot !== 'shoes' && over > (look.when === 'Day' ? 0.24 : 0.4)) bad.push(`too warm for ${deg(look.warm)}`); if (slot !== 'shoes' && over < -0.4) bad.push(`not enough at ${deg(look.cold)}`);
  if (h < 0.4) bad.push(rest.map(r => match(i, r)).sort((a, b) => a.s - b.s)[0].why); if (slot !== 'extra' && sm - T(i).smart > 0.9) bad.push('too casual for this');
  if (look.acts.some(a => ACTS[a]?.cover) && ['shorts', 'tank'].includes(i.type)) bad.push('temples ask for covered knees and shoulders');
  if (worn.length >= wears(i)) bad.push('already worn by then'); if ((look.rain || 0) >= 50 && i.type === 'leather') bad.push('rain is bad for leather');
  return { ok: !bad.length, s: bad.length * 2 + Math.abs(over) + (1 - h), text: bad.length ? bad[0][0].toUpperCase() + bad[0].slice(1) : h > 0.9 ? 'Right warmth, colours work' : 'Right warmth' };
}
export function why(look, wear, day, days, name) {
  const out = [], lay = wear.filter(isLayer), solo = lay.find(i => slotOf(i) === 'mid' && !wear.some(x => ['top', 'onepiece'].includes(slotOf(x)))), extra = lay.filter(i => i !== solo), t = look.when === 'Day' ? look.warm : look.cold, span = look.when === 'Day' && look.warm - look.cold > 1 ? between(look.cold, look.warm) : deg(t), wind = look.wind && look.acts.includes('ride') ? ' and wind on the ride' : look.wind && look.acts.includes('boat') ? ' and cooler on the water' : '', short = needOf(look) - clo(wear), chilly = short > 0.45 ? 'cold' : 'cool'; // short: how much warmth is missing, 0.055 for each degree
  if (look.when === 'Day' && look.warm >= 21 && !lay.length) out.push(`Feels like ${deg(look.warm)} at the warmest, so no extra layer.`);
  else if (extra.length > 1) out.push(`Feels like ${span}${wind}, so two layers.`); else if (extra.length) out.push(`Feels like ${span}${wind}, so the ${name(extra[0])} goes on.`); else if (solo && look.when === 'Day' && look.warm > 22) out.push(`Feels like ${deg(look.warm)} at the warmest. The ${name(solo)} is fine on its own. Push the sleeves up at midday.`); else if (solo && short > 0.24) out.push(`Feels like ${deg(t)}${wind}, ${chilly} for the ${name(solo)} alone. A layer would help.`); else if (solo) out.push(`Feels like ${deg(t)}${wind}. The ${name(solo)} is warm enough alone.`); else if (short > 0.31) out.push(`Feels like ${deg(t)}${wind}, ${chilly} without a layer.`); else out.push(`Feels like ${deg(t)}${wind}. No layer needed.`);
  if (look.when === 'Day' && !lay.length && look.cold < 17) out.push(`It starts at ${deg(look.cold)}, so carry the evening layer.`);
  if ((look.rain || 0) >= 40) out.push(wear.some(i => T(i)?.wet) ? `Rain is likely (${look.rain}%), so the rain jacket.` : `Rain is likely (${look.rain}%). Take an umbrella.`);
  if (look.acts.some(a => ACTS[a]?.cover)) out.push(wear.some(i => i.type === 'scarf') ? 'Knees and shoulders covered for the temple, and a scarf for your head.' : 'Knees and shoulders covered for the temple.');
  return out.join(' ');
}
export function essentials(days, { wash = 7, items = [] } = {}) {
  const n = days.length, acts = new Set(days.flatMap(d => d.looks.flatMap(l => l.acts))), feel = days.flatMap(d => d.looks.flatMap(l => [l.cold, l.warm])), cold = Math.min(...feel), hot = Math.max(...feel), rain = Math.max(0, ...days.map(d => d.rain || 0)), uv = Math.max(0, ...days.map(d => d.uv || 0)), sets = Math.min(n, wash || n) + 1, has = t => items.some(i => i.type === t && !i.skip);
  const list = [['Underwear', sets, wash && n > wash ? 'One per day, then a wash' : 'One per day and a spare'], ['Socks', sets], ['Nightwear', 1], ['Toothbrush and toiletries', 1], ['Phone charger and power bank', 1, acts.has('travel') ? 'Power bank goes in hand luggage' : ''], ['ID, tickets and some cash', 1, 'Passport and a plug adapter if you are going abroad'], ['Regular medicines', 1], ['Bag for worn clothes', 1]];
  if (hot >= 24 || uv >= 6) list.push([has('sunglasses') ? 'Sunscreen' : 'Sunscreen and sunglasses', 1, uv >= 6 ? `UV index up to ${Math.round(uv)}` : `Sunny days up to ${deg(hot)}`]);
  if (rain >= 30) list.push(['Umbrella', 1, `${rain}% chance of rain`]);
  const warm = [['gloves', 'gloves'], ['scarf', 'scarf'], ['beanie', 'warm cap']].filter(([t]) => !has(t)).map(x => x[1]); if (cold < 7 && warm.length) list.push([(warm.length > 1 ? warm.slice(0, -1).join(', ') + ' and ' + warm.at(-1) : warm[0]).replace(/^./, c => c.toUpperCase()), 1, `Down to ${deg(cold)}`]);
  if (acts.has('temple') && !has('scarf')) list.push(['Scarf or stole', 1, 'To cover head or shoulders at the temple']); if (acts.has('ride')) list.push(['Driving licence', 1, 'For the scooter or bike']);
  if (acts.has('hike')) list.push(['Water bottle and blister plasters', 1, 'For the hike']); if (acts.has('beach')) list.push(['Slippers and a quick-dry towel', 1, 'For the beach or pool']);
  const leave = [['Charger, toothbrush, glasses in the bag', 'The things you use until the last minute'], ...(acts.has('travel') ? [['Check in online', 'If you are flying']] : []), ['Lights, gas and taps off'], ['Windows and doors locked'], ...(n > 2 ? [['Bins out, fridge checked']] : []), ['Keys, phone, wallet and tickets on you']];
  const row = ([name, count, note]) => ({ id: 'x-' + name.toLowerCase().replace(/[^a-z]+/g, '-'), name, n: count, note: note || '' }); return [...list.map(row), ...leave.map(([name, note]) => ({ ...row([name, 1, note]), g: 'leave' }))];
}
// The last look round a room before going home.
export const ROOM = ['Chargers out of the sockets', 'Bathroom and shower', 'Safe, drawers and behind the door', 'Under the bed', 'ID and tickets on you'].map((name, i) => ({ id: 'r-' + i, name, n: 1, note: '', g: 'leave' }));
export const dateList = (from, to) => {
  const out = [], [y, m, d] = from.split('-').map(Number), p = v => String(v).padStart(2, '0');
  for (let i = 0; i < 31; i++) { const t = new Date(y, m - 1, d + i), s = `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; if (s > to) break; out.push(s); }
  return out;
};
