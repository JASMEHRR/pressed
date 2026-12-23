// Keeps this device and the account the same. Where things are kept (dev) and how they travel (box) come from outside, so every kind of bad luck can be tried in the tests.
import { merge, refs, pieces, same, blank, EMPTY } from './merge.js';
import { clean, replan, safeImg, txt, today } from './state.js';

export const MAX = 4e5; // bytes of one picture in an account
const ref = s => (typeof s === 'string' && /^(#[0-9a-f]{32}|img\/[\w-]+\.webp)$/.test(s) ? s : null), pair = p => Object.fromEntries(['real', 'ironed'].map(k => [k, ref(p?.[k])]).filter(([, v]) => v));
export const hash = async s => '#' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 16).map(v => v.toString(16).padStart(2, '0')).join('');
// A wardrobe in the one form that can be compared: checked, and without what only matters on screen.
const plain = s => { const { sample, old, rev, gen, ...c } = clean(s, ref); return JSON.parse(JSON.stringify(c)); };
// What comes from the account is checked like a file from a stranger.
export function canon(d) {
  const w = Object.fromEntries(Object.entries(d.w).filter(([k]) => /^(state|p:\w+)$/.test(k)).map(([k, s]) => [k, plain(s)])), has = pieces({ w });
  return { v: 1, people: (d.people || []).filter(x => w[x?.key]).map(x => ({ key: x.key, name: txt(x.name, 24) || 'Someone' })), w, pics: Object.fromEntries(Object.entries(d.pics || {}).filter(([k]) => has.has(k)).map(([k, p]) => [k, pair(p)]).filter(([, p]) => Object.keys(p).length)) };
}
// What this device has, with an id in place of every picture. `at` finds the picture again.
let seen = new Map(); // ids of the pictures on show, so each is worked out once
const large = s => s.length > MAX * 4 / 3 + 40, stuck = new Set(); // ids of pictures that could not be made smaller. They stay on this device
export async function describe(dev) {
  let n, got; do { n = dev.edits(); got = await dev.folk(); } while (dev.edits() !== n);
  const { list, all } = got, folk = all.map(x => ({ ...x, state: clean(x.state, s => s) })), at = new Map(), now = new Map(), w = {}, pics = {}, gens = { list: list || '' }; // from the copy on, changes on screen no longer matter here
  const id = async (src, show) => { if (!safeImg(src)?.startsWith('data:')) return ref(src); const h = now.get(src) || seen.get(src) || await hash(src); if (show) now.set(src, h); at.set(h, src); return h; };
  for (const { key, state: s } of folk) { gens[key] = s.gen || ''; const items = []; for (const i of s.items) { items.push({ ...i, img: await id(i.img, true) }); const r = await dev.record(i.id), p = r ? pair({ real: await id(r.real), ironed: await id(r.ironed) }) : {}; if (Object.keys(p).length) pics[i.id] = p; } w[key] = plain({ ...s, items }); }
  seen = now; return { doc: { v: 1, people: folk.length > 1 ? folk.map(({ key, name }) => ({ key, name })) : [], w, pics }, at, n, gens };
}
// Where both sides changed something, the outfits are worked out again around the result.
const settle = ({ doc, redo }) => ({ ...doc, w: Object.fromEntries(Object.entries(doc.w).map(([k, s]) => { const c = clean(s, ref); if (redo[k] && c.trip && c.days.at(-1)?.date >= today()) replan(c, redo[k]); return [k, plain(c)]; })) });
const each = (doc, f) => ({ ...doc, w: Object.fromEntries(Object.entries(doc.w).map(([k, s]) => [k, { ...s, items: s.items.map(i => ({ ...i, img: f(i.img) })) }])), pics: Object.fromEntries(Object.entries(doc.pics).map(([k, p]) => [k, pair(Object.fromEntries(Object.entries(p).map(([n, v]) => [n, f(v)])))]).filter(([, p]) => Object.keys(p).length)) });
const any = d => Object.values(d.w).some(s => !blank(s));

// One round. acc is { uid, sure, base, time, gens, tried }: sure means somebody said yes to putting two wardrobes together, base is what device and account last agreed on, time says which version of the account that was, tried is a save that may or may not have arrived.
// Every wardrobe that comes from the account carries a mark, its gen. One with another mark was not made from base, like the copy in a tab that slept through a change. Then nothing it lacks counts as removed.
// Gives back 'ok', 'new' when this device got something, 'wait' when somebody is in the middle of something, 'no' when two wardrobes should not be put together, 'gone' when the account was deleted.
export async function run({ acc, box, dev, ask, say = () => {} }) {
  for (let turn = 0; turn < 9; turn++) {
    const me = await describe(dev), still = () => dev.edits() === me.n && dev.calm();
    const far = await box.pull(); if (!far && acc.base) return 'gone'; if (far?.doc.v > 1) throw Object.assign(new Error('This page is an older version than your wardrobe. Reload it to carry on.'), { kind: 'old' });
    if (acc.tried && far?.doc.log?.includes(acc.tried.mark)) Object.assign(acc, { base: acc.tried.doc, gens: acc.tried.gens, time: null }); // the last save did arrive, only its answer got lost
    const b = acc.base ? { ...acc.base, w: Object.fromEntries(Object.entries(acc.base.w).filter(([k]) => (k in me.doc.w ? me.gens[k] === (acc.gens?.[k] || '') : me.gens.list === (acc.gens?.list || '')))) } : undefined;
    const T = far ? canon(far.doc) : EMPTY; if (far && far.time === acc.time && same(me.doc, b)) return 'ok';
    const doc = settle(merge(b, me.doc, T)), want = refs(doc), there = refs(T), up = !far || !same(doc, T), down = !same(doc, me.doc);
    if (up && !b && !acc.sure && any(me.doc) && any(T)) { const yes = await ask(me.doc, T); if (!yes) return yes === null ? 'wait' : 'no'; acc.sure = 1; await dev.keep(acc); } // asked once, even when the line drops right after
    if (down && !dev.calm()) return 'wait';
    const send = up ? [...want].filter(x => !there.has(x) && me.at.has(x)).map(x => [x, me.at.get(x)]) : [], big = send.filter(([x, src]) => large(src) && !stuck.has(x)); if (big.length) { for (const [x] of big) stuck.add(x); await dev.shrink(big.map(([, src]) => src), MAX); continue; } // only now, when it is sure that this device saves to the account
    const need = [...want].filter(x => !me.at.has(x)), got = need.length ? await box.get(need, say) : new Map(); for (const [k, src] of got) if (!safeImg(src) || await hash(src) !== k) got.delete(k);
    if (turn < 3 && need.some(x => !got.has(x)) && (await box.pull())?.time !== far?.time) continue; // somebody replaced it a moment ago
    const pic = x => (x?.[0] === '#' ? me.at.get(x) || got.get(x) || null : x || null); let time = far?.time;
    if (up) {
      await box.send(send.filter(([, src]) => !large(src)), say); // pictures go first, so the account never names one it does not have
      const mark = crypto.randomUUID().slice(0, 8); acc.tried = { mark, doc: me.doc, gens: me.gens }; await dev.keep(acc);
      time = await box.commit({ ...doc, log: [...(far?.doc.log || []), mark].slice(-20) }, far ? far.time : null, [...there].filter(x => !want.has(x))); if (!time) continue; // another device was first
      Object.assign(acc, { base: me.doc, gens: me.gens, time: null, tried: null }); if (down) await dev.keep(acc); // the account now has all of this device. The other way round still has to happen
    }
    if (down) {
      const old = pieces(me.doc), shots = [...pieces(doc)].filter(k => !old.has(k) || !same(doc.pics[k], me.doc.pics[k])).map(k => ({ id: k, real: pic(doc.pics[k]?.real), ironed: pic(doc.pics[k]?.ironed) }));
      const gen = crypto.randomUUID().slice(0, 8), folk = Object.entries(doc.w).map(([key, s]) => ({ key, name: doc.people.find(x => x.key === key)?.name || '', state: { ...s, gen, items: s.items.map(i => ({ ...i, img: pic(i.img) })) } }));
      // The wardrobes and what was agreed are written in one go, or not at all.
      const next = { ...acc, base: each(doc, x => (pic(x) ? x : null)), time, tried: null, gens: { list: folk.length > 1 ? gen : '', ...Object.fromEntries(folk.map(x => [x.key, gen])) } }; if (!still()) continue; await dev.put({ folk, shots, list: next.gens.list, acc: next }); Object.assign(acc, next); return 'new';
    }
    Object.assign(acc, { base: doc, gens: me.gens, time, tried: null }); await dev.keep(acc); return 'ok';
  }
  throw Object.assign(new Error('Too much changed at once. It is tried again in a moment.'), { kind: 'busy' });
}
