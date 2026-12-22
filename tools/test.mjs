// node tools/test.mjs : checks the planner's promises.
import assert from 'node:assert/strict';
import { planTrip, wornCount, leaveReason, essentials, dateList, slotOf, wears } from '../src/planner.js';
import { SAMPLE_ITEMS, SAMPLE_DAYS } from '../src/sample.js';

const by = new Map(SAMPLE_ITEMS.map(i => [i.id, i]));
const { days, gaps } = planTrip(SAMPLE_ITEMS, SAMPLE_DAYS);
const worn = wornCount(days);
for (const [id, n] of worn) assert.ok(n <= wears(by.get(id)), `${id} worn ${n} times`);
for (const d of days) for (const l of d.looks) {
  const slots = l.wear.map(i => slotOf(by.get(i)));
  assert.equal(new Set(slots).size, slots.length, 'one piece per slot in a look');
  assert.ok(slots.includes('onepiece') || (slots.includes('top') && slots.includes('bottom')), 'dressed');
}
assert.deepEqual(gaps, { top: 0, bottom: 0, shoes: 0, layer: 0 });
assert.ok(worn.size < SAMPLE_ITEMS.length, 'something stays home');
// Temple day never gets shorts.
const shorts = planTrip([{ id: 's', name: 'Shorts', type: 'shorts' }], [{ hi: 30, lo: 20, acts: ['temple'] }]);
assert.equal(shorts.gaps.bottom, 1);
// Empty wardrobe: no crash, honest gaps.
const none = planTrip([], [{ hi: 28, lo: 12, acts: ['party'] }]);
assert.deepEqual(none.gaps, { top: 1, bottom: 1, shoes: 1, layer: 1 });
assert.deepEqual(dateList('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
assert.deepEqual(dateList('2026-12-30', '2026-12-29'), []);
assert.match(leaveReason({ type: 'puffer' }, [], [{ lo: 12, hi: 26 }]), /Too warm/);
assert.equal(essentials(SAMPLE_DAYS)[0].n, SAMPLE_DAYS.length + 1);
console.log('planner ok:', worn.size, 'of', SAMPLE_ITEMS.length, 'packed for', days.length, 'days');
