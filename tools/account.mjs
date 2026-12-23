// node tools/account.mjs [stories] [first] : the login's joining and saving, with made-up devices, a made-up account and a lot of bad luck. No internet needed.
import assert from 'node:assert/strict';
import { same, refs, EMPTY } from '../src/merge.js'; import { run, describe, canon, hash } from '../src/sync.js';
import { emptyState, clean, replan, shelve, unshelve, today } from '../src/state.js'; import { putOn, TYPES, slotOf, dateList, FEEL } from '../src/planner.js'; import { curve } from '../src/weather.js'; import { SAMPLE_ITEMS } from '../src/sample.js';

let seed = 1, count = 0, clock = 1, L; const R = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }, int = n => Math.floor(R() * n), some = a => a[int(a.length)], odds = p => R() < p, copy = structuredClone;
const start = n => { seed = n * 7919 + 1; count = 0; L = { items: new Map(), extras: new Map(), slept: false }; }, uid = p => p + (++count).toString(36), photo = () => `data:image/webp;base64,${Buffer.from(uid('picture ')).toString('base64')}`;
const kinds = Object.keys(TYPES).filter(k => TYPES[k].slot !== 'extra'), plus = (d, n) => { const [y, m, k] = d.split('-').map(Number), t = new Date(y, m - 1, k + n), p = v => String(v).padStart(2, '0'); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; };
const sky = dates => dates.map(date => { const lo = int(18), hi = lo + 5 + int(14); return { date, lo, hi, feel: curve(lo, hi), rain: int(100), uv: 3 }; });
const trip = (from, n, place = some(['Jaipur', 'Manali', 'Goa', 'Pune'])) => ({ id: uid('t'), place, region: 'India', lat: 20 + int(9), lon: 75, from, to: plus(from, n - 1), text: '', bag: 'normal', source: 'Test', at: ++clock });
const plan = (s, t) => { Object.assign(s, { trip: t, days: sky(dateList(t.from, t.to)).map(d => ({ ...d, looks: [] })), events: [], about: {}, ticks: {}, back: {}, skipped: {} }); delete s.way; replan(s); };

// ---- a device: one storage, and one or two tabs with the page open. A tab can sleep, and then hears later what the other one did. Not calm means somebody has a window open. ----
function device(name, open = 1) { const d = { name, disk: new Map([['state', emptyState()]]), calm: 1, tabs: [] }; for (let k = 0; k < open; k++) d.tabs.push(tab(d)); return d; }
const pics = (d, id) => d.disk.get('pics:' + id), setPics = (d, id, v) => d.disk.set('pics:' + id, v);
function tab(d) {
  const t = { d, on: 'state', state: copy(d.disk.get('state')), people: null, n: 0, news: [] };
  t.tell = key => { for (const o of d.tabs) if (o !== t) { o.news.push(key); if (d.sleepy && odds(0.3)) L.slept = true; else hear(o); } };
  t.save = () => { d.disk.set(t.on, copy(t.state)); t.tell(t.on); t.n++; }; t.keep = () => { d.disk.set('people', copy(t.people)); t.tell('people'); t.n++; };
  t.dev = {
    edits: () => t.n, calm: () => d.free = d.free && (d.calm === 1 || odds(0.99)), record: async id => copy(pics(d, id)), keep: async acc => { d.disk.set('account', copy(acc)); }, shrink: async () => assert.fail('nothing is big here'),
    async folk() { const l = t.people?.list || [{ key: t.on, name: '' }], all = []; let list = t.people?.gen; for (const x of l) { const s = x.key === t.on ? t.state : copy(d.disk.get(x.key)); if (s) all.push({ ...x, state: s }); else list = 'missing'; } return { list, all }; },
    async put({ folk, shots, list, acc }) {
      if (d.crash && odds(0.2)) throw new Error('tab closed'); // all of what follows is one step
      const was = t.people?.list || []; t.on = folk.some(x => x.key === t.on) ? t.on : 'state'; t.people = folk.length > 1 ? { list: folk.map(({ key, name }) => ({ key, name })), gen: list } : null; t.state = { ...emptyState(), ...copy(folk.find(x => x.key === t.on).state) }; t.n++;
      for (const x of shots) { const old = pics(d, x.id); if (old || x.real || x.ironed) setPics(d, x.id, { photo: old && old.real === x.real ? old.photo : null, real: x.real, ironed: x.ironed }); }
      for (const x of folk) d.disk.set(x.key, { ...emptyState(), ...copy(x.state) }); for (const x of was) if (!folk.some(y => y.key === x.key)) d.disk.delete(x.key); if (t.people) d.disk.set('people', copy(t.people)); else d.disk.delete('people'); d.disk.set('account', copy(acc));
      if (d.busy && odds(0.3)) edit(t); t.tell('people'); t.tell(t.on); for (const x of folk) t.tell(x.key); if (d.crash && odds(0.2)) throw new Error('tab closed');
    },
  }; return t;
}
function hear(t) { for (const key of t.news.splice(0)) { t.n++; if (key === 'people') { t.people = copy(t.d.disk.get('people')) || null; if (t.on !== 'state' && !t.people?.list.some(x => x.key === t.on)) { t.on = 'state'; t.state = copy(t.d.disk.get('state')); } } else if (key === t.on) t.state = copy(t.d.disk.get(key)); } }
// ---- the account, with a line that can drop before or after the work is done ----
const server = () => ({ doc: null, time: 0, pics: new Map(), writes: 0 });
const box = (S, bad = 0) => { const line = f => async (...a) => { if (odds(bad)) throw new Error('no line'); const r = await f(...a); if (odds(bad)) throw new Error('answer lost'); return r; };
  return { pull: line(() => (S.doc ? { doc: JSON.parse(S.doc), time: 'v' + S.time } : null)), get: line(ids => new Map(ids.filter(k => S.pics.has(k)).map(k => [k, S.pics.get(k)]))), send: line(l => { for (const [k, v] of l) S.pics.set(k, v); }),
    commit: line((doc, time, gone) => { if (time !== (S.doc ? 'v' + S.time : null)) return null; S.doc = JSON.stringify(doc); S.time++; S.writes++; for (const k of gone) S.pics.delete(k); for (const k of refs(doc)) assert.ok(S.hurt || S.pics.has(k), 'the account names a picture it does not have'); return 'v' + S.time; }) }; };
const go = async (d, S, bad = 0, ask = async () => true, t = d.tabs[0]) => { d.free = d.calm === 1 || odds(d.calm); return run({ acc: copy(d.disk.get('account') || { uid: 'u' }), box: box(S, bad), dev: t.dev, ask }); };

// ---- things people do. L remembers what has to come out in the end ----
const by = s => id => s.items.find(i => i.id === id) || s.wants.find(i => i.id === id);
const DO = {
  add(s, t) { const type = some(kinds), i = { id: uid('i'), name: uid('piece '), type, color: '#336699', pattern: false, img: odds(0.8) ? photo() : null }; s.items.push(i); if (i.img && odds(0.7)) setPics(t.d, i.id, { photo: 'full', real: i.img }); if (s.trip) replan(s, []); L.items.set(i.id, { by: t.d.name, name: i.name, key: t.on, gone: false }); },
  name(s, t) { const i = some(s.items.filter(i => L.items.get(i.id)?.by === t.d.name)); if (i) { i.name = uid('new name '); L.items.get(i.id).name = i.name; } },
  off(s, t) { const i = some(s.items.filter(i => L.items.get(i.id)?.by === t.d.name)); if (i && s.items.length > 4) { s.items = s.items.filter(x => x !== i); delete s.ticks[i.id]; if (s.trip) replan(s, []); L.items.get(i.id).gone = true; } },
  colour(s) { const i = some(s.items); if (i) { i.color = some(['#aa0000', '#00aa00', '#0000aa']); if (s.trip) replan(s, []); } },
  role(s) { const i = some(s.items); if (i && s.trip) { delete i.must; delete i.skip; if (odds(0.7)) i[some(['must', 'skip'])] = 1; replan(s, []); } },
  tick(s) { const x = some([...s.items, ...s.extras]); if (x && s.trip) { if (s.ticks[x.id]) delete s.ticks[x.id]; else s.ticks[x.id] = 1; } },
  iron(s, t) { const i = some(s.items.filter(i => pics(t.d, i.id)?.real)); if (i) { i.img = photo(); i.ironed = 1; setPics(t.d, i.id, { ...pics(t.d, i.id), ironed: i.img }); } },
  real(s, t) { const i = some(s.items.filter(i => i.ironed && pics(t.d, i.id)?.real)); if (i) { i.img = pics(t.d, i.id).real; delete i.ironed; } },
  shot(s, t) { const i = some(s.items); if (i) { i.img = photo(); delete i.ironed; setPics(t.d, i.id, { photo: 'full', real: i.img }); } },
  trip(s) { if (s.trip && odds(0.6)) return; if (s.trip) shelve(s); if (s.trips.length > 6) s.trips.length = 5; plan(s, trip(plus(today(), int(20) - 4), 1 + int(5))); },
  dates(s) { if (!s.trip) return; const t = { ...s.trip, to: plus(s.trip.to, 1), at: ++clock }, was = new Map(s.days.map(x => [x.date, x.looks])), dates = dateList(t.from, t.to); if (dates.length > 9) return; s.trip = t; s.days = sky(dates).map(x => ({ ...x, looks: was.get(x.date) || [] })); replan(s); },
  weather(s) { if (!s.trip) return; const was = new Map(s.days.map(x => [x.date, x.looks])); s.days = sky(s.days.map(x => x.date)).map(x => ({ ...x, looks: was.get(x.date) })); s.trip.at = ++clock; replan(s, []); },
  doing(s) { if (!s.trip) return; const x = some(s.days); s.events = [...s.events, { date: x.date, h: 7 + int(15), what: uid('thing '), acts: [some(['walk', 'temple', 'ride', 'dinner'])], mine: 1 }].sort((a, b) => a.date.localeCompare(b.date) || a.h - b.h); replan(s, [x.date]); },
  wear(s) { if (!s.trip || !s.items.length) return; const x = some(s.days), li = int(x.looks.length), i = some(s.items); if (['shoes', 'extra'].includes(slotOf(i)) || !x.looks[li]) return; for (const l of putOn(x, li, i, undefined, by(s)) || []) l.keep = 1; replan(s, [x.date]); },
  worn(s) { const x = some(s.days); if (x) for (const l of x.looks) l.worn = 1; }, back(s) { if (s.trips.length) unshelve(s, int(s.trips.length)); }, forget(s) { if (s.trips.length) s.trips.splice(int(s.trips.length), 1); },
  extra(s, t) { const x = { id: uid('i'), name: uid('thing '), n: 1, note: '', own: true }; s.extras.push(x); L.extras.set(x.id, t.on); }, feel(s) { s.prefs.feel = some(Object.keys(FEEL)); if (s.trip) replan(s, []); }, saved(s) { s.prefs.saved = ++clock; },
  hide(s) { const x = some(s.extras.filter(x => !x.own)); if (x) { s.extras = s.extras.filter(e => e !== x); s.prefs.hide = [...(s.prefs.hide || []), x.id]; } },
  person(s, t) { const l = t.people?.list || [{ key: t.on, name: 'Me' }]; if (l.length > 3) return; const key = 'p:' + uid('q'); t.d.disk.set(key, emptyState()); t.people = { ...t.people, list: [...l, { key, name: uid('Person ') }] }; t.keep(); },
  who(s, t) { const k = some(t.people?.list || [])?.key; if (k && t.d.disk.has(k)) { t.save(); t.on = k; t.state = copy(t.d.disk.get(k)); t.n++; } },
};
function edit(t) { const k = odds(0.25) ? 'add' : some(Object.keys(DO)); DO[k](t.state, t); t.save(); }
const whole = async (d, t = d.tabs[0]) => (await describe(t.dev)).doc;
function sound(s) {
  for (const t of [s, ...s.trips]) if (t.trip) { assert.equal(t.days[0].date, t.trip.from, 'the days fit the trip'); assert.equal(t.days.at(-1).date, t.trip.to); assert.equal(new Set(t.days.map(d => d.date)).size, t.days.length); for (const e of t.events) assert.ok(t.days.some(d => d.date === e.date)); }
  const all = new Set([...s.items, ...s.wants].map(i => i.id)); for (const d of s.days) for (const l of d.looks) for (const id of l.wear) assert.ok(all.has(id), 'only wears what is there'); for (const d of s.days) assert.ok(d.looks.length && d.looks.every(l => l.wear.length), 'every part of every day has an outfit');
}

async function story(n) {
  start(n); const S = server(), D = ['phone', 'laptop', 'tablet'].slice(0, 2 + int(2)).map(name => device(name, odds(0.3) ? 2 : 1)), bad = some([0, 0, 0.05, 0.2]);
  for (const d of D) { d.calm = some([1, 0.7]); d.busy = odds(0.4); d.crash = odds(0.3); d.sleepy = odds(0.5); if (odds(0.6)) for (let k = int(12); k > 0; k--) edit(some(d.tabs)); }
  for (let k = 20 + int(60); k > 0; k--) {
    const d = some(D), t = some(d.tabs); if (odds(0.6)) { edit(t); continue; } if (odds(0.3)) { hear(t); continue; }
    try { const end = await go(d, S, bad, undefined, t); assert.ok(['ok', 'new', 'wait'].includes(end), end); if (end !== 'wait' && !d.busy) assert.ok(same(await whole(d, t), d.disk.get('account').base), 'both agree on what they have'); } catch (e) { if (!/no line|answer lost|tab closed/.test(e.message)) throw e; if (/closed/.test(e.message)) { t.on = 'state'; t.people = copy(d.disk.get('people')) || null; t.state = copy(d.disk.get('state')); t.news = []; } }
  }
  // Everybody wakes up and has a good line at last.
  for (const d of D) { Object.assign(d, { calm: 1, busy: 0, crash: 0, sleepy: 0 }); d.tabs.forEach(hear); } for (let k = 0; k < 3; k++) for (const d of D) for (const t of d.tabs) await go(d, S, 0, undefined, t);
  const end = canon(JSON.parse(S.doc)), writes = S.writes; for (const d of D) for (const t of d.tabs) { assert.equal(await go(d, S, 0, undefined, t), 'ok'); assert.ok(same(await whole(d, t), end), 'every tab of every device has the same'); } assert.equal(S.writes, writes, 'nobody keeps saving when nothing changes');
  for (const s of Object.values(end.w)) sound(s); for (const k of refs(end)) assert.equal(await hash(S.pics.get(k)), k);
  const has = new Map(Object.entries(end.w).flatMap(([k, s]) => s.items.map(i => [i.id, [k, i]]))), extras = new Set(Object.values(end.w).flatMap(s => s.extras.map(x => x.id))); let back = 0;
  // A tab that slept may lose its own last change, as before the login. Pieces from another device are never lost by it.
  const old = x => L.slept && D.find(d => d.name === x.by).tabs.length > 1; for (const [id, x] of L.items) { if (x.gone) { back += has.has(id); continue; } if (old(x)) continue; assert.ok(has.has(id), `a piece got lost: ${id}`); assert.equal(has.get(id)[0], x.key); assert.equal(has.get(id)[1].name, x.name, 'the newest name of ' + id); } if (!L.slept) for (const id of L.extras.keys()) assert.ok(extras.has(id), 'a line on the list got lost');
  return { items: has.size, writes, back, slept: L.slept };
}

// ---- cases somebody would notice ----
const st = d => d.tabs[0].state, done = d => { d.tabs[0].save(); return d; };
const two = async (setup, a, b) => { start(5); const S = server(), P = device('phone'), Q = device('laptop'); SAMPLE_ITEMS.forEach(i => st(P).items.push({ ...i, img: photo() })); plan(st(P), trip(plus(today(), 3), 4, 'Jaipur')); setup?.(st(P), P); done(P); await go(P, S); await go(Q, S); assert.ok(same(await whole(P), await whole(Q))); a(st(P), P); done(P); b(st(Q), Q); done(Q); await go(P, S); await go(Q, S); await go(P, S); assert.ok(same(await whole(P), await whole(Q)), 'both the same'); sound(st(P)); return [st(P), S, P, Q]; };
const without = (s, id) => { s.items = s.items.filter(i => i.id !== id); replan(s, []); }, call = (s, id, name) => { s.items.find(i => i.id === id).name = name; }, none = () => {};
{ const [s] = await two(null, s => { for (const i of s.items.slice(0, 3)) s.ticks[i.id] = 1; }, s => DO.dates(s)); assert.equal(Object.keys(s.ticks).length, 3, 'ticks stay when the dates change on another device'); assert.equal(s.days.length, 5); assert.equal(s.trips.length, 0, 'still one trip'); }
{ const [s] = await two(null, s => without(s, 'tan-jeans'), s => call(s, 'navy-joggers', 'Gym joggers')); assert.equal(s.items.length, SAMPLE_ITEMS.length - 1); assert.ok(s.items.some(i => i.name === 'Gym joggers')); }
{ const [s, , P, Q] = await two((s, d) => { for (const i of s.items) setPics(d, i.id, { photo: 'full', real: i.img, ironed: photo() }); }, s => without(s, 'tan-jeans'), s => call(s, 'tan-jeans', 'Best jeans')); assert.ok(s.items.some(i => i.name === 'Best jeans'), 'a piece somebody still works on stays'); for (const d of [P, Q]) { const r = pics(d, 'tan-jeans'); assert.ok(r.real && r.ironed, 'and keeps its real picture'); assert.equal(r.photo, d === P ? 'full' : null, 'the full photo stays where it was taken'); } }
{ const choose = (s, di, id) => { for (const l of putOn(s.days[di], 0, by(s)(id), undefined, by(s))) l.keep = 1; replan(s, [s.days[di].date]); }, [s] = await two(null, s => choose(s, 0, 'taupe-hoodie'), s => choose(s, 2, 'cream-sweatshirt')); assert.ok(s.days[0].looks.some(l => l.keep && l.wear.includes('taupe-hoodie'))); assert.ok(s.days[2].looks.some(l => l.keep && l.wear.includes('cream-sweatshirt')), 'both choices stay'); }
{ const doing = (s, di, what, acts) => { const { date } = s.days[di]; s.events = [...s.events, { date, h: 11, what, acts, mine: 1 }]; replan(s, [date]); }, [s] = await two(null, s => doing(s, 1, 'Fort', ['walk']), s => doing(s, 1, 'Temple', ['temple'])); assert.deepEqual(s.events.map(e => e.what).sort(), ['Fort', 'Temple']); assert.match(s.days[1].looks.map(l => l.what).join(), /Fort.*Temple|Temple.*Fort/, 'the day has both plans'); }
{ const [s] = await two(s => { shelve(s); plan(s, trip(plus(today(), 30), 3, 'Goa')); }, s => { s.trips.splice(0, 1); }, s => DO.weather(s)); assert.equal(s.trips.length, 0, 'a removed trip does not come back because of new weather'); assert.equal(s.trip.place, 'Goa'); }
{ const [s] = await two(null, s => { shelve(s); plan(s, trip(plus(today(), 30), 3, 'Goa')); }, s => { s.ticks['tan-jeans'] = 1; }); assert.equal(s.trip.place, 'Goa'); assert.deepEqual(s.trips.map(t => [t.trip.place, t.ticks['tan-jeans']]), [['Jaipur', 1]], 'ticks land in the trip they belong to'); }
{ const [, S, , Q] = await two((s, d) => { d.disk.set('p:r', { ...emptyState(), items: [{ id: 'r1', name: 'Shirt', type: 'shirt', color: '#aabbcc', pattern: false, img: photo() }] }); d.tabs[0].people = { list: [{ key: 'state', name: 'Asha' }, { key: 'p:r', name: 'Ravi' }] }; d.tabs[0].keep(); }, (s, d) => { const t = d.tabs[0]; assert.equal(t.people.list[1].name, 'Ravi'); t.people.list.pop(); t.keep(); d.disk.delete('p:r'); }, none); assert.equal(Q.tabs[0].people, null, 'somebody taken off is off everywhere'); assert.ok(!Q.disk.has('p:r')); assert.equal(S.pics.size, SAMPLE_ITEMS.length, 'and their pictures are gone from the account'); }
// A forgotten tab with an old copy: what it does not know about is not removed.
{ start(6); const S = server(), P = device('phone'), Q = device('laptop', 2), [a, b] = Q.tabs; Q.sleepy = 0; st(P).items.push(...SAMPLE_ITEMS.slice(0, 5).map(i => ({ ...i, img: photo() }))); done(P); await go(P, S); await go(Q, S); st(P).items.push(...SAMPLE_ITEMS.slice(5).map(i => ({ ...i, img: photo() }))); DO.person(st(P), P.tabs[0]); done(P); await go(P, S); const asleep = copy(b.state); await go(Q, S, 0, undefined, a); b.news = []; b.state = asleep; b.people = null; b.state.items[0].name = 'Old tab'; b.save(); await go(Q, S, 0, undefined, b); await go(P, S); assert.equal(st(P).items.length, SAMPLE_ITEMS.length); assert.equal(P.tabs[0].people.list.length, 2); }
// A first login on a device that is already in use.
for (const yes of [true, false]) { start(7); const S = server(), P = device('phone'), Q = device('laptop'), t = trip(plus(today(), 3), 4, 'Jaipur'); for (const [d, l] of [[P, SAMPLE_ITEMS.slice(0, 8)], [Q, SAMPLE_ITEMS.slice(5)]]) { l.forEach(i => st(d).items.push({ ...i, img: photo(), id: d.name + i.id })); plan(st(d), { ...t, id: uid('t') }); done(d); } st(Q).ticks['laptoptan-jeans'] = 1; await go(P, S); const was = JSON.stringify(st(Q)), time = S.time; let asked = 0;
  const end = await go(Q, S, 0, async (mine, theirs) => { asked++; assert.equal(mine.w.state.items.length, 7); assert.equal(theirs.w.state.items.length, 8); return yes; }); assert.equal(asked, 1); if (!yes) { assert.equal(end, 'no'); assert.equal(JSON.stringify(st(Q)), was, 'nothing changed here'); assert.equal(S.time, time, 'nor in the account'); continue; }
  assert.equal(end, 'new'); assert.equal(st(Q).items.length, 15); assert.equal(st(Q).trips.length, 0, 'the same trip typed on both is one trip'); assert.ok(st(Q).ticks['laptoptan-jeans']); await go(P, S); assert.ok(same(await whole(P), await whole(Q))); }
{ start(8); const S = server(), P = device('phone'), Q = device('laptop'); st(P).items.push({ ...SAMPLE_ITEMS[0], img: photo() }); done(P); await go(P, S); assert.equal(await go(Q, S, 0, () => assert.fail('nothing to ask')), 'new', 'an empty device just gets the wardrobe'); assert.equal(st(Q).items.length, 1); assert.equal(await go(Q, S), 'ok');
  S.doc = null; S.time = 0; st(Q).items[0].name = 'Mine'; done(Q); assert.equal(await go(Q, S), 'gone', 'an account that was deleted elsewhere is not filled again'); assert.equal(S.writes, 1); assert.equal(st(Q).items.length, 1);
  S.doc = JSON.stringify({ ...EMPTY, v: 2, w: { state: emptyState() } }); S.time = 9; await assert.rejects(go(Q, S), e => e.kind === 'old', 'an older page never writes over what a newer one made'); S.doc = '{"v":1,"w":{"state":{"items":7}}}'; await assert.rejects(go(Q, S)); assert.equal(st(Q).items.length, 1); }
// Somebody who said yes is not asked again when the line drops right after.
{ start(10); const S = server(), P = device('phone'), Q = device('laptop'); for (const [d, l] of [[P, SAMPLE_ITEMS.slice(0, 2)], [Q, SAMPLE_ITEMS.slice(4, 6)]]) { st(d).items.push(...l.map(i => ({ ...i, img: photo() }))); done(d); } await go(P, S); let asked = 0; Q.disk.set('account', { uid: 'u' }); const t = Q.tabs[0], b = box(S), once = () => run({ acc: copy(Q.disk.get('account')), box: b, dev: t.dev, ask: async () => { asked++; return true; } }); Q.free = true; const commit = b.commit; b.commit = async () => { throw new Error('no line'); }; await assert.rejects(once()); b.commit = commit; assert.equal(await once(), 'new'); assert.equal(asked, 1); assert.equal(st(Q).items.length, 4); }
// A picture that really is missing leaves the piece alone, on the device and in the account. A wrong picture is not shown.
{ start(9); const S = server(), P = device('phone'), Q = device('laptop'); st(P).items.push(...SAMPLE_ITEMS.slice(0, 3).map(i => ({ ...i, img: photo() }))); done(P); await go(P, S); const [a, b] = [...S.pics.keys()]; S.hurt = true; S.pics.delete(a); S.pics.set(b, photo()); await go(Q, S); assert.deepEqual(st(Q).items.map(i => !!i.img), [false, false, true]); st(Q).items[0].name = 'Still mine'; done(Q); await go(Q, S); const w = JSON.parse(S.doc).w.state.items; assert.equal(w[0].img, a, 'the account still knows which picture belongs there'); assert.equal(w[0].name, 'Still mine'); await go(P, S); assert.ok(st(P).items.every(i => i.img), 'the first device keeps its pictures'); }
console.log('joining two devices ok');

const stories = +process.argv[2] || 400, first = +process.argv[3] || 1, t0 = Date.now(), all = { items: 0, writes: 0, back: 0, slept: 0 };
for (let n = first; n < first + stories; n++) try { const r = await story(n); for (const k in all) all[k] += +r[k]; } catch (e) { console.log('story', n); throw e; }
console.log(`${stories} stories with 2 or 3 devices: ${all.items} pieces, ${all.writes} saves, nothing lost. ${all.slept} had a sleeping tab, ${all.back} removed pieces stayed because somebody still changed them. ${((Date.now() - t0) / 1000).toFixed(1)} s`);
