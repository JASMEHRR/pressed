// node tools/test.mjs : checks the planner's promises.
import assert from 'node:assert/strict';
import { planTrip, wornOn, essentials, dateList, slotOf, wears, match, TYPES } from '../src/planner.js';
import { readPlan } from '../src/plan-text.js'; import { curve } from '../src/weather.js'; import { SAMPLE_ITEMS, SAMPLE_TRIP, SAMPLE_DAYS } from '../src/sample.js';
const D = SAMPLE_DAYS.map(d => d.date), read = readPlan(SAMPLE_TRIP.text, D);
assert.equal(read.events.length, 10); assert.ok(read.events.find(e => /Nahargarh/.test(e.what)).acts.includes('ride')); assert.equal(read.events[1].h, 16);
for (const [text, n] of [['', 0], ['Day 1: temple and lunch\nDay 2 - beach', 3], ['15 Jan\n09:30 City Palace\n16 January 2027\nEvening\nBoat ride', 2], ['January 17th\n7:30pm Dinner', 1], ['no dates here', 0]]) assert.equal(readPlan(text, D).events.length, n, text);
const dressed = (items, p) => { const all = [...items, ...p.wants], worn = wornOn(p.days); for (const d of p.days) for (const l of d.looks) { const s = l.wear.map(id => slotOf(all.find(i => i.id === id))); assert.equal(new Set(s).size, s.length, 'one piece per slot'); assert.ok(s.includes('shoes') && (s.includes('onepiece') || (s.includes('bottom') && (s.includes('top') || s.includes('mid')))), 'dressed'); } if (p.days.length <= 7) for (const [id, on] of worn) assert.ok(on.length <= wears(all.find(i => i.id === id)), id); return worn; };
for (const bag of ['light', 'normal', 'fresh']) { const p = planTrip(SAMPLE_ITEMS, SAMPLE_DAYS, read.events, { bag }), worn = dressed(SAMPLE_ITEMS, p); const home = SAMPLE_ITEMS.filter(i => !worn.has(i.id)); assert.ok(home.length > 3); assert.ok(p.wants.some(w => slotOf(w) === 'top'), 'asks for light tops'); }
const at = (lo, hi, n = 1) => dateList('2027-03-01', `2027-03-${String(n).padStart(2, '0')}`).map(date => ({ date, lo, hi, feel: curve(lo, hi), rain: 0 })), ev = what => [{ date: '2027-03-01', h: 11, what, acts: [what] }];
const none = planTrip([], at(12, 27)); dressed([], none); assert.ok(none.wants.length >= 3);
const cold = planTrip([], at(-8, 0)); assert.ok(cold.wants.some(w => TYPES[w.type].slot === 'outer') && cold.wants.some(w => w.key === 'thermal'), 'cold needs a coat and thermals');
const hot = planTrip([], at(27, 38)); assert.ok(!hot.wants.some(w => ['mid', 'outer'].includes(slotOf(w))), 'no layers in the heat');
const temple = planTrip([{ id: 's', name: 'Shorts', type: 'shorts', color: '#b8a888' }], at(24, 33), ev('temple')); assert.ok(!temple.days[0].looks[0].wear.includes('s'), 'no shorts at a temple');
const long = planTrip(SAMPLE_ITEMS, at(9, 24, 31)); dressed(SAMPLE_ITEMS, long); assert.equal(long.washes.length, 4); assert.ok(long.wants.length < 10, 'a wash each week keeps the bag small, got ' + long.wants.length);
assert.ok(match({ color: '#cf3f22', pattern: true }, { color: '#2a2a30', pattern: true }).s < 0.3);
assert.deepEqual(dateList('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']); assert.deepEqual(dateList('2026-12-30', '2026-12-29'), []);
assert.equal(essentials(none.days)[0].n, 2);
for (const bag of ['light', 'normal', 'fresh']) { const p = planTrip(SAMPLE_ITEMS, SAMPLE_DAYS, read.events, { bag, own: true }), mine = new Set(SAMPLE_ITEMS.map(i => i.id)); for (const d of p.days) for (const l of d.looks) for (const id of l.wear) assert.ok(mine.has(id) || id === 'want-shoes', 'only his own clothes, got ' + id); assert.ok(p.asks.some(a => a.key === 'tee') && p.asks.some(a => a.key === 'shoes')); if (bag === 'fresh') assert.ok(wornOn(p.days).size >= 9, 'uses many pieces, got ' + wornOn(p.days).size); }
console.log('planner ok');
