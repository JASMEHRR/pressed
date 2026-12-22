// Decides x. No screen code, no network.
// Warmth uses "clo", the unit heating engineers use for clothing. Values follow the ISO 9920 / ASHRAE 55 garment tables, rounded;
// puffer, coat and leather are our own estimates because the tables do not list them.
import { hsl } from './image.js';
import { ACTS } from './plan-text.js';
export { ACTS };
export const TYPES = {
  tee: { label: 'T-shirt', slot: 'top', clo: 0.09, smart: 0.8 }, tank: { label: 'Vest or tank', slot: 'top', clo: 0.06, smart: 0.3 }, polo: { label: 'Polo', slot: 'top', clo: 0.17, smart: 1.4 },
  shirt: { label: 'Shirt or blouse', slot: 'top', clo: 0.22, smart: 1.9 }, kurta: { label: 'Kurta', slot: 'top', clo: 0.24, smart: 1.8 }, longsleeve: { label: 'Long-sleeve top', slot: 'top', clo: 0.2, smart: 0.9 },
  dress: { label: 'Dress', slot: 'onepiece', clo: 0.33, smart: 1.6 }, saree: { label: 'Saree or suit set', slot: 'onepiece', clo: 0.5, smart: 2 },
  crew: { label: 'Sweatshirt', slot: 'mid', clo: 0.34, smart: 0.6 }, vneck: { label: 'Sweater', slot: 'mid', clo: 0.32, smart: 1.3 }, halfzip: { label: 'Half-zip', slot: 'mid', clo: 0.34, smart: 1.2 }, hoodie: { label: 'Hoodie', slot: 'mid', clo: 0.38, smart: 0.3 }, cardigan: { label: 'Cardigan', slot: 'mid', clo: 0.31, smart: 1.3 },
  jacket: { label: 'Denim or cord jacket', slot: 'outer', clo: 0.4, smart: 1.4 }, leather: { label: 'Leather jacket', slot: 'outer', clo: 0.42, smart: 1.5, shell: true }, blazer: { label: 'Blazer', slot: 'outer', clo: 0.4, smart: 2 }, puffer: { label: 'Puffer', slot: 'outer', clo: 0.62, smart: 0.6, shell: true, bulky: true }, coat: { label: 'Winter coat', slot: 'outer', clo: 0.75, smart: 1.6, shell: true, bulky: true }, rainjacket: { label: 'Rain jacket', slot: 'outer', clo: 0.3, smart: 0.6, shell: true, wet: true },
  jeans: { label: 'Jeans', slot: 'bottom', clo: 0.24, smart: 1.1 }, trousers: { label: 'Trousers', slot: 'bottom', clo: 0.2, smart: 1.8 }, joggers: { label: 'Joggers or sweatpants', slot: 'bottom', clo: 0.28, smart: 0.2 }, leggings: { label: 'Leggings', slot: 'bottom', clo: 0.17, smart: 0.5 }, skirt: { label: 'Skirt', slot: 'bottom', clo: 0.16, smart: 1.4 }, shorts: { label: 'Shorts', slot: 'bottom', clo: 0.08, smart: 0.3 },
  shoes: { label: 'Sneakers', slot: 'shoes', clo: 0.05, smart: 1 }, boots: { label: 'Boots', slot: 'shoes', clo: 0.1, smart: 1.3 }, formal: { label: 'Formal shoes', slot: 'shoes', clo: 0.04, smart: 2 }, sandals: { label: 'Sandals', slot: 'shoes', clo: 0.02, smart: 0.5 },
  cap: { label: 'Cap or hat', slot: 'extra', clo: 0, smart: 0.5 }, scarf: { label: 'Scarf or stole', slot: 'extra', clo: 0, smart: 1.2 }, swim: { label: 'Swimwear', slot: 'extra', clo: 0, smart: 0 },
};
export const BAGS = { light: { label: 'As little as possible', fresh: 0.42 }, normal: { label: 'A normal bag', fresh: 0.2 }, fresh: { label: 'More variety', fresh: 0.04 } };
export const slotOf = i => TYPES[i.type]?.slot || 'extra';
const T = i => TYPES[i.type], clo = list => list.reduce((s, i) => s + (T(i)?.clo || 0), 0.04);
export const isLayer = i => ['mid', 'outer'].includes(slotOf(i));
// Days a piece can be worn before a wash. A knit over a shirt lasts longer than a T-shirt.
export const wears = i => ({ top: 1, onepiece: 1, mid: 4, bottom: i.type === 'jeans' ? 4 : ['shorts', 'leggings'].includes(i.type) ? 2 : 3 }[slotOf(i)] ?? 99);
export const cloFor = (t, move) => Math.max(0.33, 0.4 + (25 - t) * 0.055) * (move ? 0.72 : 1);

// ---- colour: 1 is a safe pairing, 0 is a clash ------------------------------------------------
const rgb = i => [1, 3, 5].map(k => parseInt((i.color || i.spec?.color || '#888888').slice(k, k + 2), 16));
const neutral = i => { const [h, s, l] = hsl(rgb(i)), c = s * (1 - Math.abs(2 * l - 1)); return c < 0.12 || l < 0.16 || l > 0.9 || (h > 200 && h < 250 && c < 0.36) || (h > 15 && h < 60 && c < 0.38); };
export function match(a, b) {
  const [h1, , l1] = hsl(rgb(a)), [h2, , l2] = hsl(rgb(b)), n1 = neutral(a), n2 = neutral(b), gap = Math.abs(l1 - l2), dh = Math.min(Math.abs(h1 - h2), 360 - Math.abs(h1 - h2));
  if (a.pattern && b.pattern) return { s: 0.15, why: 'two patterns fight' };
  if (n1 && n2) { const near = Math.hypot(...rgb(a).map((v, k) => v - rgb(b)[k])); return near < 48 ? { s: 0.55, why: 'almost the same shade' } : { s: gap > 0.18 ? 1 : 0.85, why: gap > 0.18 ? 'light against dark' : 'quiet neutrals' }; }
  if (n1 || n2) return { s: 0.92, why: 'one colour, one neutral' };
  if (dh < 35) return { s: 0.7, why: 'same colour family' }; if (dh > 145) return { s: 0.7, why: 'opposite colours' }; return { s: 0.3, why: 'the colours clash' };
}
const harmony = (i, list) => { const l = list.filter(x => slotOf(x) !== 'shoes'); return l.length ? Math.min(...l.map(x => match(i, x).s)) : 1; };

// ---- the day in blocks ---------------------------------------------------------------------------
const PARTS = [['Early morning', 3.5, 8, 5, 8], ['Day', 8, 17, 10, 17], ['Evening', 17, 27, 18, 22]];
const range = (d, a, b) => { const v = []; for (let h = Math.floor(a); h <= Math.ceil(b); h++) v.push(d.feel[Math.min(23, Math.max(0, h))]); return [Math.min(...v), Math.max(...v)]; };
export function blocks(d, events, last) {
  const mine = events.filter(e => e.date === d.date).map(e => ({ ...e, h: e.h < 3.5 ? e.h + 24 : e.h })), leaves = last && mine.length && mine.every(e => e.h < 12) && mine.some(e => e.acts.includes('travel')), out = [];
  if (leaves) { const s = mine[0].h, e = Math.min(12, mine.at(-1).h + 1), [cold, warm] = range(d, s, e), acts = [...new Set(mine.flatMap(x => x.acts))]; return [{ when: 'Morning', from: s, to: e, what: mine.slice(0, 3).map(x => x.what).join(', '), acts, cold: Math.round(cold), warm: Math.round(warm), wind: 0 }]; }
  for (const [when, a, b, da, db] of PARTS) {
    const ev = mine.filter(e => e.h >= a && e.h < b);
    if (!ev.length && (when === 'Early morning')) continue;
    if (!ev.length && when === 'Evening' && last) continue;
    const s = ev.length ? Math.min(...ev.map(e => e.h)) : da, e = ev.length ? Math.min(when === 'Evening' ? 23 : b, Math.max(...ev.map(x => x.h)) + 2) : db, acts = [...new Set(ev.flatMap(x => x.acts))], [cold, warm] = range(d, s, Math.max(s, e));
    out.push({ when, from: s, to: e, what: ev.length ? [...new Set(ev.map(x => x.what))].slice(0, 3).join(', ') + (ev.length > 3 ? ` and ${ev.length - 3} more` : '') : when === 'Evening' ? 'Evening out' : 'Out and about', acts: acts.length ? acts : ['walk'], cold: Math.round(cold), warm: Math.round(warm), wind: Math.max(0, ...acts.map(k => ACTS[k]?.wind || 0)) });
  }
  return out;
}
const smartOf = b => Math.max(0, ...b.acts.map(k => ACTS[k]?.smart || 0)), needOf = b => cloFor((b.when === 'Day' ? b.cold * 0.35 + b.warm * 0.65 : b.cold + 0.5) - b.wind * (b.when === 'Day' ? 0.4 : 1), b.acts.includes('hike'));

// ---- planning ---------------------------------------------------------------------------------------
const SHADES = [['White', '#f1f0ec'], ['Black', '#232327'], ['Navy', '#2c3654'], ['Grey', '#a3a5aa'], ['Olive', '#6b6f4a'], ['Maroon', '#6e2433'], ['Sky blue', '#a9c6e2']];
// Tries every small set of jackets and sweaters and keeps the one that dresses the whole trip best, so one good jacket beats three half-used ones.
export function planTrip(items, days, events = [], opt = {}) {
  const sets = l => [[], ...l.map(i => [i]), ...l.flatMap((a, k) => l.slice(k + 1).map(b => [a, b]))], rank = l => l.slice(0, 7), out = rank(items.filter(i => slotOf(i) === 'outer')), mid = rank(items.filter(i => slotOf(i) === 'mid')), rest = items.filter(i => !isLayer(i));
  const all = l => (opt.own && l.length > 2 ? [...sets(l), l] : sets(l));
  let win = null; for (const o of all(out)) for (const m of all(mid)) { const p = attempt([...rest, ...o, ...m], days, events, opt); if (!win || p.total < win.total - 1e-9) win = p; }
  return opt.own ? { ...win, asks: asksFrom(planTrip(items, days, events, { ...opt, own: false }), items) } : win;
}
// What an ideal bag would also hold, turned into questions. The outfits never depend on the answers.
function asksFrom(ideal, items) {
  const on = wornOn(ideal.days), by = new Map(), kind = { tee: 'T-shirt', longsleeve: 'long-sleeve top', shirt: 'shirt' };
  for (const w of ideal.wants) { const key = slotOf(w) === 'top' && !w.under ? w.type : w.key.replace(/\d+$/, ''), a = by.get(key) || { key, type: w.type, color: w.color, n: 0, dates: [] }; a.n++; a.dates = [...new Set([...a.dates, ...(on.get(w.id) || [])])].sort(); a.name = kind[key] ? (a.n > 1 ? `${a.n} light ${kind[key]}s` : `a light ${kind[key]}`).replace('light shirt', 'smart shirt') : { shoes: 'walking shoes', formal: 'smart shoes', swim: 'swimwear', thermal: 'a thermal inner set', coat: 'a ' + w.name.toLowerCase(), mid: 'a warm sweater' }[key] || w.name.replace('Another pair: ', '').toLowerCase(); by.set(key, a); }
  return [...by.values()].filter(a => a.key !== 'shoes' || !items.some(i => slotOf(i) === 'shoes'));
}
function attempt(items, days, events, { bag = 'normal', own: mine = false } = {}) {
  let total = 0;
  const fresh = mine ? { light: 0.42, normal: 0.05, fresh: -0.12 }[bag] ?? 0.05 : (BAGS[bag] || BAGS.normal).fresh, over = mine ? 4 : 99, limit = mine ? 50 : 1.25, used = new Map(), days2 = [], wants = [], washes = [], own = (...s) => items.filter(i => s.includes(slotOf(i)));
  let last = null, seen = new Set(); const cost = i => (seen.has(i.id) ? 0 : fresh * (T(i).bulky ? 1.7 : 1)), left = i => (used.get(i.id) || 0) < wears(i);
  const best = (list, f) => list.map(i => [f(i), i]).filter(([v]) => v < 50).sort((a, b) => a[0] - b[0])[0] || [99, null];
  const want = (key, make, date) => { let w = wants.find(x => x.key === key); if (!w) { w = { id: 'want-' + key, key, want: true, ...make() }; wants.push(w); total += mine && slotOf(w) !== 'shoes' ? 60 : ['top', 'shoes', 'bottom'].includes(slotOf(w)) ? 0.8 : 1.4; } return w; };
  days.forEach((d, n) => {
    if (n && n % 7 === 0) { used.clear(); washes.push(d.date); }
    const bl = blocks(d, events, n === days.length - 1 && days.length > 1), day = bl.find(b => b.when === 'Day') || bl[0], hot = Math.max(...bl.map(b => b.warm)), smart = Math.max(...bl.map(smartOf)), acts = new Set(bl.flatMap(b => b.acts)), onlyTravel = bl.every(b => b.acts.includes('travel') && !smartOf(b));
    const cover = [...acts].some(a => ACTS[a]?.cover), dress = i => Math.max(0, smart - T(i).smart) * 0.45 + (smart >= 1.8 && T(i).smart < 1.2 ? 0.5 : 0);
    const [bs, bottom0] = best(own('bottom'), i => (left(i) ? 0 : over) + cost(i) + dress(i) + (i.id === last && bag !== 'light' ? 0.16 : 0) + (i.type === 'shorts' ? (cover || hot < 22 ? 99 : acts.has('beach') || hot > 29 ? -0.25 : 0.05) : hot > 31 ? T(i).clo : 0) - (onlyTravel && i.type === 'joggers' ? 0.62 : 0) + (used.get(i.id) || 0) * 0.03);
    let bottom = bottom0 && bs < limit ? bottom0 : null;
    const need = cloFor(day.warm - 0.5, acts.has('hike')), fit = (i, legs) => { const c = clo([i, ...(legs ? [legs] : [])]) + 0.05; return Math.max(0, c - need - 0.13) * 7 + Math.max(0, need - c - 0.75) * 1; };
    const [ts, top0] = best(own('top', 'mid', 'onepiece'), i => { const solo = slotOf(i) === 'mid'; if (slotOf(i) !== 'onepiece' && !bottom && !own('top').includes(i) && !solo) return 99;
      return (left(i) ? 0 : over) + cost(i) + dress(i) + fit(i, slotOf(i) === 'onepiece' ? null : bottom || { type: 'jeans' }) + (slotOf(i) !== 'onepiece' && bottom ? (1 - harmony(i, [bottom])) * 0.7 : 0) + (slotOf(i) === 'onepiece' && (acts.has('hike') || acts.has('ride')) ? 0.6 : 0) + (cover && i.type === 'tank' ? 99 : 0) + (i.type === 'cardigan' ? 99 : 0) + (solo ? (used.get(i.id) || 0) * 0.5 + 0.05 + Math.max(0, day.warm - 18) * 0.28 : 0); });
    let top = ts < limit ? top0 : null;
    total += (bottom ? bs : 0) + (top ? ts : 0);
    if (!bottom && slotOf(top || {}) !== 'onepiece') { const short = hot > 30 && !cover && smart < 1; bottom = want(`bottom-${short ? 's' : 'l'}${wants.filter(w => slotOf(w) === 'bottom' && !left(w)).length}`, () => ({ type: short ? 'shorts' : smart >= 1.8 ? 'trousers' : 'jeans', name: (wants.some(w => slotOf(w) === 'bottom') ? 'Another pair: ' : '') + (short ? 'Shorts' : smart >= 1.8 ? 'Smart trousers' : hot > 28 ? 'Light trousers' : 'Jeans or trousers'), color: short ? '#b8a888' : '#3b4a68' }), d.date); }
    if (!top) {
      const taken = wants.filter(w => slotOf(w) === 'top'), light = day.warm >= 21, kind = smart >= 1.8 ? 'shirt' : light ? 'tee' : 'longsleeve', again = taken.find(w => w.type === kind && left(w)); // washed since last time
      const layersHere = own('mid', 'outer'), shade = SHADES.filter(([s]) => !taken.some(w => w.shade === s)).map(([s, c]) => { const me = { color: c, type: kind }; return [s, c, Math.min(match(me, bottom).s, 1) * 2 + layersHere.reduce((a, l) => a + match(me, l).s, 0) / (layersHere.length || 1)]; }).sort((a, b) => b[2] - a[2])[0] || SHADES[0];
      top = again || want('top-' + (taken.length + 1), () => ({ type: kind, shade: shade[0], color: shade[1], name: `${shade[0]} ${{ shirt: 'shirt', tee: 'T-shirt', longsleeve: 'long-sleeve top' }[kind]}` }), d.date);
    }
    const [, shoes0] = best(own('shoes'), i => cost(i) + dress(i) + (i.type === 'sandals' ? (acts.has('beach') ? -0.3 : cover ? 0 : hot > 24 ? 0.3 : 99) : 0) + (i.type === 'formal' && (acts.has('hike') || smart < 1.8) ? 1 : 0) + ((acts.has('hike') || acts.has('snow')) && i.type === 'boots' ? -0.4 : 0));
    const shoes = shoes0 || want('shoes', () => ({ type: 'shoes', name: 'Comfortable walking shoes', color: '#efeeea' }), d.date), smartShoes = !mine && smart >= 1.8 && T(shoes).smart < 1.5 ? want('formal', () => ({ type: 'formal', name: 'Smart shoes', color: '#3a2a22' }), d.date) : null;
    const base = [top, ...(slotOf(top) === 'onepiece' ? [] : [bottom]), shoes]; let carried = new Set();
    const looks = bl.map(b => {
      const nd = needOf(b), sm = smartOf(b), have = [...base.slice(0, -1), smartShoes && sm >= 1.8 ? smartShoes : shoes], c0 = clo(have), mids = slotOf(top) === 'mid' ? [null] : [null, ...own('mid').filter(left)], outs = [null, ...own('outer')];
      let win = [], bestS = 1e9;
      for (const m of mids) for (const o of outs) { const l = [o, m].filter(Boolean), c = c0 + clo(l) - 0.04; let v = Math.max(0, nd - c - (b.when === 'Day' && b.warm > 20 ? 0.3 : 0.12)) * 3.4 + Math.max(0, c - nd - 0.12) * 1.9 + l.length * 0.07;
        for (const x of l) v += cost(x) + Math.max(0, sm - T(x).smart) * 0.3 + (1 - harmony(x, [...have, ...l.filter(y => y !== x)])) * 0.35 - (carried.has(x.id) ? 0.12 : 0); if (b.wind > 3 && b.when !== 'Day' && !l.some(x => T(x).shell) && nd > 0.7) v += 0.3; if (v < bestS) { bestS = v; win = l; } }
      total += bestS;
      const short = nd - (c0 + clo(win) - 0.04); if (short > 0.3 && !(mine && items.some(isLayer))) { const coat = short > 0.6 && !win.some(x => slotOf(x) === 'outer'); const add = coat ? want('coat', () => ({ type: b.cold < 6 ? 'coat' : 'jacket', name: b.cold < 6 ? 'Insulated winter coat' : 'Warm jacket', color: '#2f3440' }), d.date) : slotOf(top) !== 'mid' && !win.some(x => slotOf(x) === 'mid') ? want('mid', () => ({ type: 'vneck', name: 'Warm sweater', color: '#8a8378' }), d.date) : null; if (add) win = coat ? [add, ...win] : [...win.filter(x => slotOf(x) === 'outer'), add]; if (coat && nd - (c0 + clo(win) - 0.04) > 0.3 && slotOf(top) !== 'mid' && !win.some(x => slotOf(x) === 'mid')) win = [...win, want('mid', () => ({ type: 'vneck', name: 'Warm sweater', color: '#8a8378' }), d.date)]; if (b.cold < 6 && nd - (c0 + clo(win) - 0.04) > 0.35) want('thermal', () => ({ type: 'longsleeve', name: 'Thermal inner set', color: '#55565c', under: true }), d.date); }
      win.forEach(x => { carried.add(x.id); seen.add(x.id); }); return { ...b, wear: [...win, ...have].map(i => i.id) };
    });
    if (!mine && acts.has('beach') && !own('extra').some(i => i.type === 'swim')) want('swim', () => ({ type: 'swim', name: 'Swimwear', color: '#1f7a8c' }), d.date);
    const today = new Set(looks.flatMap(l => l.wear)); for (const id of today) used.set(id, (used.get(id) || 0) + 1); base.forEach(i => seen.add(i.id)); last = bottom?.id;
    days2.push({ ...d, looks });
  });
  return { days: days2, wants, washes, total };
}

// ---- reading a plan back, so words always match what is on screen --------------------------------------
export const wornOn = days => { const m = new Map(); for (const d of days) for (const id of new Set(d.looks.flatMap(l => l.wear))) m.set(id, [...(m.get(id) || []), d.date]); return m; };
const deg = t => `${Math.round(t)}°C`, clock = h => { const x = ((Math.round(h * 2) / 2) % 24 + 24) % 24, a = Math.floor(x) % 12 || 12; return `${a}${x % 1 ? ':30' : ''} ${x < 12 ? 'AM' : 'PM'}`; };
export { clock };
export function verdict(i, look, others) { // how a piece would do in this look
  const nd = needOf(look), rest = others.filter(Boolean), c = clo([i, ...rest]), h = harmony(i, rest), sm = smartOf(look);
  const over = c - nd, slot = slotOf(i), bad = [];
  if (slot !== 'shoes' && over > (look.when === 'Day' ? 0.24 : 0.4)) bad.push(`too warm for ${deg(look.warm)}`); if (slot !== 'shoes' && over < -0.4) bad.push(`not enough at ${deg(look.cold)}`);
  if (h < 0.4) bad.push(rest.map(r => match(i, r)).sort((a, b) => a.s - b.s)[0].why); if (sm - T(i).smart > 0.9) bad.push('too casual for this');
  if (look.acts.some(a => ACTS[a]?.cover) && ['shorts', 'tank'].includes(i.type)) bad.push('temples ask for covered knees and shoulders');
  return { ok: !bad.length, s: bad.length * 2 + Math.abs(over) + (1 - h), text: bad.length ? bad[0][0].toUpperCase() + bad[0].slice(1) : h > 0.9 ? 'Right warmth, colours work' : 'Right warmth' };
}
export function why(look, wear, day, days, name) {
  const out = [], lay = wear.filter(isLayer), solo = lay.find(i => slotOf(i) === 'mid' && !wear.some(x => ['top', 'onepiece'].includes(slotOf(x)))), extra = lay.filter(i => i !== solo), t = look.when === 'Day' ? look.warm : look.cold, span = look.when === 'Day' && look.warm - look.cold > 1 ? `${Math.round(look.cold)} to ${deg(look.warm)}` : deg(t), wind = look.wind && look.acts.includes('ride') ? ' and wind on the ride' : look.wind && look.acts.includes('boat') ? ' and cooler on the water' : '';
  if (look.when === 'Day' && look.warm >= 21 && !lay.length) out.push(`Feels like ${deg(look.warm)} at the warmest, so no extra layer.`);
  else if (extra.length > 1) out.push(`Feels like ${span}${wind}, so two layers.`); else if (extra.length) out.push(`Feels like ${span}${wind}, so the ${name(extra[0])} goes on.`); else if (solo && look.when === 'Day' && look.warm > 22) out.push(`Feels like ${deg(look.warm)} at the warmest. The ${name(solo)} is fine on its own. Push the sleeves up at midday.`); else if (solo) out.push(`Feels like ${deg(t)}. The ${name(solo)} is warm enough alone.`); else out.push(`Feels like ${deg(t)}${wind}. No layer needed.`);
  if (look.when === 'Day' && !lay.length && look.cold < 17) out.push(`It starts at ${deg(look.cold)}, so carry the evening layer.`);
  if (look.acts.some(a => ACTS[a]?.cover)) out.push('Knees and shoulders covered for the temple.');
  return out.join(' ');
}
export function essentials(days, events = []) {
  const n = days.length, acts = new Set(days.flatMap(d => d.looks.flatMap(l => l.acts))), feel = days.flatMap(d => d.looks.flatMap(l => [l.cold, l.warm])), cold = Math.min(...feel), hot = Math.max(...feel), rain = Math.max(0, ...days.map(d => d.rain || 0)), uv = Math.max(0, ...days.map(d => d.uv || 0)), sets = Math.min(n, 7) + 1;
  const list = [['Underwear', sets, n > 7 ? 'One per day, then a wash' : 'One per day and a spare'], ['Socks', sets], ['Nightwear', 1], ['Toothbrush and toiletries', 1], ['Phone charger and power bank', 1, acts.has('travel') ? 'Power bank goes in hand luggage' : ''], ['ID, tickets and some cash', 1], ['Regular medicines', 1], ['Bag for worn clothes', 1]];
  if (hot >= 24 || uv >= 6) list.push(['Sunscreen and sunglasses', 1, uv >= 6 ? `UV index up to ${Math.round(uv)}` : `Sunny days up to ${deg(hot)}`]);
  if (rain >= 30) list.push(['Umbrella', 1, `${rain}% chance of rain`]);
  if (cold < 7) list.push(['Gloves, scarf and warm cap', 1, `Down to ${deg(cold)}`]);
  if (acts.has('temple')) list.push(['Scarf or stole', 1, 'To cover head or shoulders at the temple']); if (acts.has('ride')) list.push(['Driving licence', 1, 'For the scooter or bike']);
  if (acts.has('hike')) list.push(['Water bottle and blister plasters', 1, 'For the hike']); if (acts.has('beach')) list.push(['Slippers and a quick-dry towel', 1, 'For the beach or pool']);
  return list.map(([name, count, note], i) => ({ id: 'x-' + name.toLowerCase().replace(/[^a-z]+/g, '-'), name, n: count, note: note || '' }));
}
export const dateList = (from, to) => {
  const out = [], [y, m, d] = from.split('-').map(Number), p = v => String(v).padStart(2, '0');
  for (let i = 0; i < 31; i++) { const t = new Date(y, m - 1, d + i), s = `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; if (s > to) break; out.push(s); }
  return out;
};
