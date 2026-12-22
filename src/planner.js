// Trip planning, no screen code: which clothes on which day, what to pack, what to leave.

export const TYPES = {
  tee: { label: 'T-shirt', slot: 'top', warm: 1 }, polo: { label: 'Polo', slot: 'top', warm: 1, smart: true },
  shirt: { label: 'Shirt', slot: 'top', warm: 1, smart: true }, dress: { label: 'Dress', slot: 'onepiece', warm: 1, smart: true },
  crew: { label: 'Sweatshirt', slot: 'layer', warm: 2 }, vneck: { label: 'V-neck sweater', slot: 'layer', warm: 2, smart: true },
  halfzip: { label: 'Half-zip', slot: 'layer', warm: 2, smart: true }, hoodie: { label: 'Hoodie', slot: 'layer', warm: 2 },
  jacket: { label: 'Jacket', slot: 'layer', warm: 3, smart: true }, puffer: { label: 'Puffer', slot: 'layer', warm: 4 },
  jeans: { label: 'Jeans', slot: 'bottom', warm: 2, smart: true }, trousers: { label: 'Trousers', slot: 'bottom', warm: 1, smart: true },
  joggers: { label: 'Joggers', slot: 'bottom', warm: 2 }, shorts: { label: 'Shorts', slot: 'bottom', warm: 0 },
  shoes: { label: 'Shoes', slot: 'shoes', warm: 0 }, cap: { label: 'Cap', slot: 'extra', warm: 0 },
};
export const ACTS = {
  travel: { label: 'Travel', when: 'day' }, walk: { label: 'Sightseeing', when: 'day' }, temple: { label: 'Temple', when: 'day', cover: true },
  outdoors: { label: 'Hike or ride', when: 'day' }, beach: { label: 'Beach or pool', when: 'day' }, work: { label: 'Work or college', when: 'day', smart: true },
  dinner: { label: 'Dinner out', when: 'night', smart: true }, party: { label: 'Party', when: 'night', smart: true }, sunrise: { label: 'Early start', when: 'early' },
};
export const slotOf = i => TYPES[i.type]?.slot || 'extra';
const NEUTRAL = new Set(['black', 'white', 'grey', 'navy', 'beige', 'cream', 'brown', 'blue']);

export function clash(a, b) {
  let c = 0;
  if (a.name2 && a.name2 === b.name2 && !['black', 'white'].includes(a.name2)) c += 1.5;
  if (!NEUTRAL.has(a.name2) && !NEUTRAL.has(b.name2) && a.name2 !== b.name2) c += 2;
  if (a.pattern && b.pattern) c += 3;
  return c;
}
// How often a piece can be worn before it needs a wash.
export const wears = i => ({ top: 1, onepiece: 1, bottom: 3 }[slotOf(i)] ?? 99);

export function planTrip(items, days) {
  const used = new Map(), gaps = { top: 0, bottom: 0, shoes: 0, layer: 0 };
  const own = slot => items.filter(i => slotOf(i) === slot);
  const pick = (list, score) => list.map(i => [score(i), i]).filter(([s]) => s < 90).sort((a, b) => a[0] - b[0])[0]?.[1];
  const wear = i => { if (i) used.set(i.id, (used.get(i.id) || 0) + 1); };
  const fresh = (i, cost) => (used.has(i.id) ? 0 : cost);
  let lastBottom = null;

  const out = days.map(day => {
    const acts = (day.acts?.length ? day.acts : ['walk']).filter(a => ACTS[a]), is = k => acts.some(a => ACTS[a][k]);
    const hi = day.hi ?? 24, lo = day.lo ?? 15, night = acts.filter(a => ACTS[a].when === 'night'), early = acts.includes('sunrise');
    const smart = is('smart'), left = i => (used.get(i.id) || 0) < wears(i);
    const bottom = pick(own('bottom'), i => (left(i) ? 0 : 99) + fresh(i, 3) + (i.id === lastBottom ? 1 : 0)
      + (i.type === 'shorts' ? (is('cover') || hi < 24 ? 99 : acts.includes('beach') ? -4 : 1) : 0) + (smart && !TYPES[i.type].smart ? 3 : 0) + (hi > 29 ? TYPES[i.type].warm : 0));
    const top = pick([...own('top'), ...own('onepiece')], i => (left(i) ? 0 : 99) + (smart && !TYPES[i.type].smart ? 1 : 0) + (bottom && slotOf(i) !== 'onepiece' ? clash(i, bottom) : 0)
      + (slotOf(i) === 'onepiece' ? (acts.includes('outdoors') ? 6 : 0.5) : 0));
    const shoes = pick(own('shoes'), i => fresh(i, 3));
    if (!top) gaps.top++;
    if (!bottom && slotOf(top || {}) !== 'onepiece') gaps.bottom++;
    if (!shoes) gaps.shoes = 1;
    const base = [top, slotOf(top || {}) === 'onepiece' ? null : bottom, shoes].filter(Boolean);
    base.forEach(wear);
    if (base.includes(bottom)) lastBottom = bottom.id;

    const layerFor = (temp, dressy) => {
      if (temp >= 22) return null;
      const need = temp < 6 ? 4 : temp < 13 ? 3 : 2;
      const l = pick(own('layer'), i => fresh(i, 3) + Math.abs(TYPES[i.type].warm - need) * (TYPES[i.type].warm < need ? 3 : 1.4) + (dressy && !TYPES[i.type].smart ? 2 : 0) + base.reduce((s, b) => s + clash(i, b), 0));
      if (!l) gaps.layer = 1; else wear(l);
      return l;
    };
    const looks = [], ids = l => [l, ...base].filter(Boolean).map(i => i.id), names = when => acts.filter(a => ACTS[a].when === when).map(a => ACTS[a].label).join(', ');
    if (early) looks.push({ when: 'Early morning', what: names('early'), wear: ids(layerFor(lo, false)) });
    looks.push({ when: 'Day', what: names('day') || 'Out and about', wear: ids(hi < 20 ? layerFor((hi + lo) / 2, smart) : null) });
    const eve = lo + (hi - lo) * 0.4;
    if (night.length || eve < 20) looks.push({ when: 'Evening', what: names('night') || 'After sunset', wear: ids(layerFor(eve, night.length > 0)) });
    return { ...day, looks };
  });
  return { days: out, gaps };
}

export function wornCount(days) {
  const n = new Map();
  for (const d of days) for (const id of new Set(d.looks.flatMap(l => l.wear))) n.set(id, (n.get(id) || 0) + 1);
  return n;
}

// Why a piece stays home, in words a person would use.
export function leaveReason(item, packed, days) {
  const slot = slotOf(item), warm = TYPES[item.type]?.warm || 0, hot = Math.max(...days.map(d => d.hi ?? 24)), cold = Math.min(...days.map(d => d.lo ?? 15));
  if (warm >= 4 && cold > 8) return `Too warm. The coldest it gets is ${Math.round(cold)}°C.`;
  if (item.type === 'shorts' && hot < 24) return `Too cold for shorts. The warmest it gets is ${Math.round(hot)}°C.`;
  const twin = packed.filter(p => slotOf(p) === slot).sort((a, b) => Math.abs((TYPES[a.type].warm) - warm) - Math.abs((TYPES[b.type].warm) - warm))[0];
  return twin ? `The ${twin.name} already does this job.` : 'Nothing on this trip needs it.';
}

export function essentials(days) {
  const n = days.length, acts = new Set(days.flatMap(d => d.acts || [])), cold = Math.min(...days.map(d => d.lo ?? 15)), hot = Math.max(...days.map(d => d.hi ?? 24));
  const list = [['Underwear', n + 1], ['Socks', n + 1], ['Sleepwear', 1], ['Toothbrush and toiletries', 1], ['Phone charger', 1], ['Power bank', 1], ['ID and tickets', 1], ['Regular medicines', 1], ['Laundry bag', 1]];
  if (hot >= 24) list.push(['Sunscreen', 1], ['Sunglasses', 1]);
  if (cold < 8) list.push(['Gloves and warm cap', 1]);
  if (acts.has('beach')) list.push(['Swimwear', 1], ['Slippers', 1]);
  if (acts.has('temple')) list.push(['Scarf or stole for temples', 1]);
  if (days.some(d => d.rain > 40)) list.push(['Umbrella', 1]);
  return list.map(([name, count], i) => ({ id: 'x' + i, name, n: count }));
}

export const dateList = (from, to) => {
  const out = [], [y, m, d] = from.split('-').map(Number), p = v => String(v).padStart(2, '0');
  for (let i = 0; i < 31; i++) { const t = new Date(y, m - 1, d + i), s = `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; if (s > to) break; out.push(s); }
  return out;
};
