// What goes in the bag, what somebody wears on the way, and what it all weighs. Nothing here touches the page.
import { TYPES, slotOf } from './planner.js';
import { even } from './units.js';

// TYPES has the weight of a plain piece in size M. What the name says about the cut and the cloth moves it: [words, how much, for these kinds only].
const WORDS = [
  ['baggy|wide|loose|relaxed|oversized?|boxy|flared?|balloon|barrel', 1.2], ['slim|skinny|fitted|cropped', 0.9], ['ultra ?light|light ?weight|thin|packable', 0.75], ['heavy ?weight|heavy|thick|chunky', 1.25],
  ['faux|fake|vegan|artificial|synthetic|leatherette|rexine|pleather|pu', 0.72, 'leather'], ['down|feather', 0.7, 'puffer'], ['reversible', 1.1, 'puffer jacket'], ['bomber|fleece|track', 0.65, 'jacket'], ['varsity', 1.2, 'jacket'],
  ['lined|sherpa|shearling', 1.35, 'jacket hoodie shirt jeans trousers joggers leggings'], ['linen|silk|satin|chiffon|georgette|viscose|rayon', 0.8], ['merino|cashmere', 0.75, 'vneck halfzip cardigan crew'], ['flannel', 1.3, 'shirt'],
  ['denim|corduroy|cord|canvas', 1.5, 'shirt dress skirt shorts'], ['corduroy|cords?', 1.25, 'trousers'], ['running|mesh|knit', 0.8, 'shoes'], ['high[ -]?tops?|hiking|basketball|platform', 1.25, 'shoes'],
].map(([w, k, only]) => [new RegExp(`(?<![a-z])(?:${w})(?![a-z])`, 'i'), k, only?.split(' ')]);
// A size up or down takes about 8% more or less cloth.
export const SIZES = { xs: { label: 'XS', k: 0.86 }, s: { label: 'S', k: 0.93 }, m: { label: 'M', k: 1 }, l: { label: 'L', k: 1.08 }, xl: { label: 'XL', k: 1.16 }, xxl: { label: 'XXL', k: 1.25 } };
export const CASES = { back: { label: 'Backpack', g: 1000 }, cabin: { label: 'Cabin case', g: 2300 }, big: { label: 'Big suitcase', g: 3200 } };
export function guessed(i, size) {
  let k = ['shoes', 'extra'].includes(slotOf(i)) ? 1 : SIZES[size]?.k || 1; for (const [re, by, only] of WORDS) if ((!only || only.includes(i.type)) && re.test(i.name)) k *= by;
  return Math.round(TYPES[i.type].g * Math.min(2, Math.max(0.5, k)) / 10) * 10;
}
// What somebody weighed and typed always counts before a guess.
export const grams = (i, size) => i.g || guessed(i, size);
// The rest of the list, also the things somebody adds, by the words in it.
const THINGS = [['underwear|boxers?|briefs|bras?|panties|undershirts?|vests?', 70], ['socks?', 50], ['night ?(?:wear|dress|gown|shirt|suit)|pyjamas?|pajamas?|sleep ?wear', 350], ['toiletries|toothbrush|shampoo|make ?up|skin ?care', 500], ['laptop|macbook', 1800], ['tablet|ipad|kindle|e-?reader', 500], ['camera|gopro|lens(?:es)?|drone', 700], ['tripod', 900], ['hair ?dr[iy]er|straightener', 500], ['power ?bank|chargers?|adapters?|headphones|speaker', 350], ['towels?', 400], ['slippers?|sandals?|flip ?flops?|chappals?', 400], ['shoes|boots|sneakers', 900], ['books?|diary|journal', 350], ['bottles?|flask', 250], ['snacks?|food|gifts?|presents?', 400], ['umbrella', 300], ['blanket|sleeping bag', 1200], ['scarf|stole|shawl|gloves|warm cap', 150], ['sunscreen|medicines?|perfume|deodorant', 150], ['bag for', 50]].map(([w, g]) => [new RegExp(`(?<![a-z])(?:${w})(?![a-z])`, 'i'), g]);
export const small = x => (THINGS.reduce((n, [re, g]) => n + (re.test(x.name) ? g : 0), 0) || 30) * (x.n || 1);

// Folded leather creases, so a leather jacket travels on somebody and never in the bag. Only one can be worn, so a second one does count as packed.
// `worn` is the outfit for the way. `tip` is the one other heavy thing that is better worn than carried, and what goes into the bag for it. Nothing when it saves little.
// `put` is what somebody decided for a piece, 'on' or 'bag', and that always wins.
export function journey(clothes, worn, size, put = {}) {
  const first = clothes.filter(i => worn.includes(i.id)), hide = first.find(i => i.type === 'leather') || clothes.find(i => i.type === 'leather' && !i.want), auto = hide && !first.includes(hide) ? [hide, ...first.filter(i => slotOf(i) !== 'outer')] : first, on = i => (put[i.id] ? put[i.id] === 'on' : auto.includes(i)), you = [...auto.filter(on), ...clothes.filter(i => on(i) && !auto.includes(i))], inside = clothes.filter(i => !you.includes(i)); let tip = null;
  for (const i of inside) { const s = slotOf(i), not = you.find(w => !w.want && slotOf(w) === s), save = grams(i, size) - (not ? grams(not, size) : 0); if (!i.want && !put[i.id] && (s === 'shoes' || (s === 'outer' && !(hide && you.includes(hide)))) && save >= (not ? 400 : 700) && !(tip?.save >= save)) tip = { wear: i, not, save }; }
  return { you, inside, hide: you.includes(hide) ? hide : undefined, tip };
}
// What the scale at the airport will say, and what is on somebody instead.
export function scale({ inside, you, things }, { size, case: c } = {}) {
  const g = l => even(l.reduce((n, i) => n + grams(i, size), 0)), clothes = g(inside), rest = even(things.reduce((n, x) => n + small(x), 0)), own = CASES[c]?.g || 0; return { clothes, rest, own, all: clothes + rest + own, you: g(you) };
}
