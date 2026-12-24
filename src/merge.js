// Puts two copies of a wardrobe together: this device (m) and the account (t). `b` is the copy both had the last time they agreed.
// What changed on one side only is taken from that side. When both changed the same thing, this device wins.
// At a first login there is no `b`: then the account stays as it is, and this device only adds to it.
import { PER_TRIP, roles } from './state.js';

export const blank = s => !s || (!s.items?.length && !s.trip && !s.trips?.length && !s.extras?.some(x => x.own));
// The order of keys does not matter, and something missing is the same as null.
export function same(a, b) {
  if ((a ?? null) === (b ?? null)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, k) => same(x, b[k]));
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => same(a[k], b[k]));
}
// One value. `undefined` for b means there is no common copy, `null` means the common copy did not have it.
const pick = (b, m, t) => (b === undefined ? t ?? m : same(m, b) ? t : m), had = (b, v) => (b === undefined ? b : v ?? null);
const fields = (b, m, t) => Object.fromEntries([...new Set([...Object.keys(t || {}), ...Object.keys(m || {})])].map(k => [k, pick(had(b, b?.[k]), m?.[k], t?.[k])]).filter(([, v]) => v != null));
// Lists of things with an id. When both have it but the common copy does not, it went up and the answer got lost, so `join` gets null and this device still wins. Taken away on one side means gone, unless the other side has changed it since: a change is never thrown away. `alike` says what counts as unchanged.
function rows(b, m, t, id, join, alike = same) {
  const at = l => new Map((l || []).map(x => [id(x), x])), B = b === undefined ? null : at(b), M = at(m), T = at(t), all = new Map(), stays = (k, x) => !B?.has(k) || !alike(B.get(k), x);
  for (const [k, x] of T) if (M.has(k)) all.set(k, join(B ? B.get(k) ?? null : undefined, M.get(k), x)); else if (stays(k, x)) all.set(k, x);
  for (const [k, x] of M) if (!T.has(k) && stays(k, x)) all.set(k, x);
  // The order of the side that changed it. What only the other side has goes behind the thing it stood behind there.
  const mine = [...M.keys()], theirs = [...T.keys()], [first, then] = B && same(theirs, [...B.keys()]) ? [mine, theirs] : [theirs, mine], out = first.filter(k => all.has(k));
  then.forEach((k, n) => { if (!all.has(k) || out.includes(k)) return; let i = -1; for (let j = n - 1; j >= 0 && i < 0; j--) i = out.indexOf(then[j]); out.splice(i < 0 ? (B ? 0 : out.length) : i + 1, 0, k); });
  return out.map(k => all.get(k));
}

// ---- trips ----
const WHERE = ['place', 'region', 'lat', 'lon', 'from', 'to', 'stops', 'home'], where = p => WHERE.map(k => p.trip[k] ?? null), slot = (d, l) => d.date + l.when, chosen = l => (l && (l.keep || l.worn) ? { wear: l.wear, keep: l.keep, only: l.only, worn: l.worn } : null);
// Every trip of a person, the one on screen first.
const plans = s => { const seen = new Set(); return [...(s.trip ? [{ ...Object.fromEntries(PER_TRIP.map(k => [k, s[k]])), roles: roles(s), had: [] }] : []), ...(s.trips || [])].map(p => { let key = p.trip.id; while (seen.has(key)) key += '+'; seen.add(key); return { ...p, key }; }); };
// What a person did to a trip, without what the forecast did to it.
const gist = p => ({ trip: { ...p.trip, at: null, source: null }, events: p.events, about: p.about, skipped: p.skipped, ticks: p.ticks, back: p.back, put: p.put || {}, way: p.way, roles: p.roles, looks: p.days.flatMap(d => d.looks.map(l => chosen(l) && [slot(d, l), chosen(l)]).filter(Boolean)) });
// One trip that both sides have. Also gives the dates that need new outfits, because both sides changed what happens on them.
function plan(b, m, t) {
  if (b && same(t, b)) return { plan: m, redo: [] }; if ((b && same(m, b)) || same(m, t)) return { plan: t, redo: [] };
  const first = b === undefined, old = k => (first ? b : b?.[k] || {}), W = pick(b && where(b), where(m), where(t)), fit = [m, t].filter(p => same(where(p), W)).sort((x, y) => (y.trip.at || 0) - (x.trip.at || 0)), [src] = fit, dates = new Set(src.days.map(d => d.date)), redo = []; // src has the newest forecast for the place and the dates that won
  const trip = fields(old('trip'), m.trip, t.trip); for (const k of [...WHERE, 'at', 'source']) if (src.trip[k] == null) delete trip[k]; else trip[k] = src.trip[k];
  const order = l => l.sort((x, y) => x.date.localeCompare(y.date) || x.h - y.h || x.what.localeCompare(y.what)), events = order(rows(first ? b : b?.events || [], m.events, t.events, e => [e.date, e.h, e.what].join('|'), pick).filter(e => dates.has(e.date))), on = (l, date) => order(l.filter(e => e.date === date));
  const looks = p => new Map((p?.days || []).flatMap(d => d.looks.map(l => [slot(d, l), l]))), B = looks(b), M = looks(m), T = looks(t);
  const days = src.days.map(d => {
    const now = on(events, d.date), from = fit.find(p => p.days.some(x => x.date === d.date) && same(on(p.events, d.date), now)); if (!from) redo.push(d.date);
    return { ...d, looks: (from || src).days.find(x => x.date === d.date).looks.map(l => {
      const x = M.get(slot(d, l)), y = T.get(slot(d, l)); if (!x || !y) return l; const [cx, cy, cb] = [x, y, B.get(slot(d, l))].map(chosen), mine = same(cx, cb), theirs = same(cy, cb); if (!first && mine && theirs) return l;
      const win = first ? (cy ? y : cx ? x : l) : mine ? y : theirs ? x : cy?.worn && !cx?.worn ? y : x, { keep, only, worn, ...rest } = l; return { ...rest, wear: win.wear, ...Object.fromEntries(['keep', 'only', 'worn'].filter(k => win[k]).map(k => [k, 1])) };
    }) };
  });
  const map = k => fields(old(k), m[k], t[k]);
  return { redo, plan: { ...src, trip, days, events, wants: rows(undefined, m.wants, t.wants, x => x.id, pick), about: map('about'), skipped: map('skipped'), ticks: map('ticks'), back: map('back'), put: map('put'), roles: map('roles'), way: pick(had(b, b?.way), m.way, t.way), had: same(m.had, t.had) ? t.had : [] } };
}

// ---- one person ----
// `redo` is there when both sides changed: the outfits then have to be worked out around the result, from scratch only on the dates in it.
function wardrobe(b, m, t) {
  if (!t || (b && same(t, b)) || (!b && blank(t))) return { state: m || t }; if (!m || (b && same(m, b)) || (!b && blank(m)) || same(m, t)) return { state: t };
  const bare = s => s.items.map(({ must, skip, ...i }) => i), P = b && plans(b), M = plans(m), T = plans(t), again = {}, now = (s, l) => (s.trip ? l[0].key : null);
  if (!b) for (const p of M) if (!T.some(x => x.key === p.key)) { const twin = T.find(x => ['place', 'from', 'to'].every(k => x.trip[k] === p.trip[k]) && !M.some(y => y.key === x.key)); if (twin) p.key = twin.key; } // the same trip, typed on both
  const items = rows(b && bare(b), bare(m), bare(t), i => i.id, fields), all = rows(P, M, T, p => p.key, (b, m, t) => { const r = plan(b, m, t); again[t.key] = r.redo; return { ...r.plan, key: t.key }; }, (x, y) => same(gist(x), gist(y)));
  const want = pick(b ? now(b, P) : undefined, now(m, M), now(t, T)), cur = want && (all.find(p => p.key === want) || all.find(p => [now(t, T), now(m, M)].includes(p.key))), { key, roles: r = {}, had: _, ...mine } = cur || {};
  const pb = b && (b.prefs || {}), pm = m.prefs || {}, pt = t.prefs || {}, hide = rows(b && (pb.hide || []), pm.hide, pt.hide, x => x, pick), set = fields(b && (pb.set || {}), pm.set, pt.set), saved = Math.max(pm.saved || 0, pt.saved || 0);
  const prefs = { ...fields(pb, pm, pt), hide, set, saved }; if (!hide.length) delete prefs.hide; if (!Object.keys(set).length) delete prefs.set; if (!saved) delete prefs.saved;
  return { redo: again[key] || [], state: { v: 2, trip: null, days: [], events: [], about: {}, wants: [], asks: [], washes: [], skipped: {}, ticks: {}, back: {}, put: {}, ...mine, items: items.map(i => (['must', 'skip'].includes(r[i.id]) ? { ...i, [r[i.id]]: 1 } : i)), extras: rows(b && (b.extras || []), m.extras, t.extras, x => x.id, fields), prefs, trips: all.filter(p => p !== cur).map(({ key, ...p }) => p) } };
}

// ---- pictures ----
// The picture on show, whether that is the ironed one, and the two behind it belong together, so they come from one side. A new photo counts more than ironing the old one.
const shots = (d, i) => ({ img: i.img ?? null, on: i.ironed ? 1 : null, real: d.pics[i.id]?.real ?? null, ironed: d.pics[i.id]?.ironed ?? null }), photo = x => x.real || (x.on ? null : x.img), none = x => !x.img && !x.real;
function picture(b, m, t) {
  if (b && same(t, b)) return m; if (b && same(m, b)) return t;
  const fresh = x => b && photo(x) !== photo(b), [win, other] = none(m) || (!none(t) && (b === undefined || (fresh(t) && !fresh(m)))) ? [t, m] : [m, t];
  return { ...win, ironed: win.ironed || (photo(win) === photo(other) ? other.ironed : null) };
}

// ---- everything in an account ----
// { v, people: [{ key, name }], w: { key: wardrobe }, pics: { piece: { real, ironed } } }. Pictures are ids that start with #, never the pictures themselves.
export const EMPTY = { v: 1, people: [], w: {}, pics: {} };
export const pieces = d => new Set(Object.values(d.w).flatMap(s => s.items.map(i => i.id)));
const deeds = s => ({ items: s.items, own: s.extras.filter(x => x.own), prefs: { ...s.prefs, saved: null }, trips: plans(s).map(gist) });
export function merge(b, m, t) {
  const w = {}, redo = {}, pics = {}, both = new Map(); // the pictures behind each piece that both sides have
  for (const k of new Set(['state', ...Object.keys(t.w), ...Object.keys(m.w)])) {
    const B = b?.w[k], M = m.w[k], T = t.w[k]; if (!M && !T) continue;
    if (k !== 'state' && B && !(M && T) && same(deeds(B), deeds(M || T))) continue; // somebody was taken off the list on one side, and nothing was done for them on the other
    const r = wardrobe(B, M, T), [ib, im, it] = [B, M, T].map(s => new Map((s?.items || []).map(i => [i.id, i]))); if (r.redo) redo[k] = r.redo;
    w[k] = { ...r.state, items: r.state.items.map(i => { const [x, y, z] = [ib, im, it].map(l => l.get(i.id)); if (!y || !z) return i; const p = picture(B ? (x ? shots(b, x) : null) : undefined, shots(m, y), shots(t, z)), { ironed, ...rest } = i; both.set(i.id, { real: p.real, ironed: p.ironed }); return { ...rest, img: p.img, ...(p.on ? { ironed: 1 } : {}) }; }) };
  }
  const names = rows(b?.people, m.people, t.people, x => x.key, fields), who = k => [names, m.people, t.people].flat().find(x => x.key === k) || { key: k, name: k === 'state' ? 'Me' : 'Someone' };
  const mine = pieces(m); // a side that no longer has the piece has nothing to say about its pictures
  for (const id of pieces({ w })) { const p = Object.fromEntries(Object.entries(both.get(id) || (mine.has(id) ? m : t).pics[id] || {}).filter(([, v]) => v)); if (Object.keys(p).length) pics[id] = p; }
  return { doc: { v: 1, people: Object.keys(w).length > 1 ? Object.keys(w).map(who) : [], w, pics }, redo };
}
// Every picture an account needs.
export const refs = d => new Set([...Object.values(d.w).flatMap(s => s.items.map(i => i.img)), ...Object.values(d.pics).flatMap(p => [p.real, p.ironed])].filter(x => x?.[0] === '#'));
