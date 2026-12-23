// Reads a typed list of clothes ("3 white T-shirts, blue jeans and a black hoodie") into pieces. No AI, no network.
const KINDS = [ // the first one that fits wins, so longer names come first
  ['bag', /(belt|bum|waist) ?bags?/], ['swim', /swim(ming)?[ -]?(shorts|trunks|suits?|wear|costumes?)|swimsuits?|bikinis?|board ?shorts|trunks/], ['tights', /tights|stockings/],
  ['halfzip', /(half|quarter|1\/4)[ -]?zips?( ?(sweaters?|pullovers?))?/], ['hoodie', /hood(ie|y|ies)|hooded (sweat)?shirts?/], ['cardigan', /cardigans?|shrugs?/], ['crew', /sweat ?shirts?|crew ?necks?/],
  ['waistcoat', /(nehru|modi) jackets?|waist ?coats?|(sweater|knit(ted)?|suit) vests?/], ['joggers', /joggers?|sweat ?pants|track ?(pants|suit bottoms?)|trackies|lowers|lounge ?pants/], ['leggings', /leggings?|jeggings?|yoga pants/],
  ['leather', /(leather|biker) jackets?/], ['rainjacket', /rain ?(jackets?|coats?)|wind ?(breakers?|cheaters?)|anoraks?|ponchos?/], ['puffer', /puffers?( jackets?)?|(down|padded|ski|quilted) jackets?/], ['blazer', /blazers?|suit jackets?|sport ?coats?/], ['formal', /(formal|dress|leather|office) shoes|heels|loafers?|oxfords|brogues|pumps|jut+is?|mojaris?/],
  ['coat', /(over|trench|winter|woollen|wool)[ -]?coats?|parkas?|coats?/], ['jacket', /((denim|jean|cord|corduroy|bomber|varsity|cotton) )?jackets?|shackets?|bombers?/],
  ['polo', /polos?( (t-?shirts?|shirts?))?/], ['longsleeve', /(long|full)[ -]?sleeved?s?( (t[ -]?shirts?|tees?|tops?))?|henleys?|thermal tops?/], ['tank', /tank ?tops?|tanks?|vests?|camis?(oles?)?|crop ?tops?|sleeveless tops?|singlets?/], ['tee', /t[ -]?shirts?|tees?|tops?/],
  ['kurta', /kurt[ai]s?/], ['saree', /sar(ee|i)s?|lehengas?|salwars?( (suits?|kameez))?|suit sets?|sherwanis?|anarkalis?/], ['dress', /(maxi |sun ?|slip )?dress(es)?|gowns?|jump ?suits?|rompers?|playsuits?/], ['shirt', /shirts?|blouses?|flannels?|button[ -]?(downs?|ups?)/], ['vneck', /sweaters?|jumpers?|pull ?overs?|turtle ?necks?|knits?/],
  ['jeans', /jeans?|denims/], ['shorts', /shorts/], ['skirt', /skirts?/], ['trousers', /trousers?|pants?|chinos?|slacks|khakis|cargos?( pants)?|cords|corduroys|culottes|palazzos?/],
  ['boots', /boots?/], ['sandals', /sandals?|slippers?|flip[ -]?flops?|slides|chappals?|crocs|floaters/], ['shoes', /(running |walking |sports? |tennis |canvas )?shoes?|sneakers?|trainers?|keds|converse/],
  ['beanie', /beanies?|(woollen|wool|warm|winter|monkey) (caps?|hats?)/], ['cap', /(sun |bucket |baseball |straw )?(hats?|caps?)/], ['sunglasses', /sun ?glasses|shades|sunnies|goggles/], ['scarf', /scar(f|ves|fs)|stoles?|shawls?|dupattas?|mufflers?/], ['gloves', /gloves?|mittens/], ['belt', /belts?/], ['watch', /watch(es)?/],
  ['jewellery', /jewell?e?ry|necklaces?|ear ?rings?|bracelets?|bangles?|rings?|chains?/], ['bag', /((hand|day|sling|tote|cross ?body) ?|back)?(bags?|packs?)|totes?|purses?/],
].map(([k, r]) => [k, new RegExp(`(^|[^a-z])(${r.source})(?![a-z])`)]);
const HUES = { 'off white': '#efebdf', 'sky blue': '#a3c4e2', 'light blue': '#a9c6e2', 'baby blue': '#b5d0ea', 'royal blue': '#2f54b5', 'navy blue': '#1f2a44', 'dark blue': '#243a63', 'bottle green': '#1f4a3a', 'hot pink': '#d6397f', white: '#f4f3ef', black: '#1b1b1e', navy: '#1f2a44', charcoal: '#43454b', grey: '#8f9196', gray: '#8f9196', silver: '#c3c6cb', blue: '#3f6aa8', indigo: '#2f3f7a', denim: '#4f6d94', teal: '#1f7a7a', turquoise: '#3aa7a3', red: '#b3262e', maroon: '#6e2433', burgundy: '#6e2433', wine: '#6e2433', rust: '#a5492a', orange: '#d9772b', peach: '#efb795', coral: '#e2735f', pink: '#e39ab3', magenta: '#b3125f', purple: '#6c4a8c', lavender: '#b9a6d6', lilac: '#b9a6d6', yellow: '#ecc94b', mustard: '#cf9f2d', gold: '#c9a23b', golden: '#c9a23b', green: '#3f7d4f', olive: '#6b6b3a', mint: '#a9d8c0', khaki: '#b5a17a', beige: '#dccdb2', cream: '#efe6d2', ivory: '#f2ecdc', camel: '#bf9160', tan: '#c8a878', brown: '#6b4a34', chocolate: '#4d3325' };
const HUE = new RegExp(`(?<![a-z])(?:(light|pale|dark|deep) )?(${Object.keys(HUES).join('|')})(?![a-z])`, 'g'), PRINT = /(?<![a-z])(strip(ed|es?|y)|check(s|ed|ered)?|plaid|floral|flowery|print(ed|s)?|polka( ?dots?)?|dotted|graphic|pattern(ed)?|camo|tie[ -]?dye|leopard|paisley|embroidered|batik|multi ?colou?r(ed)?|colou?rful)(?![a-z])/;
const USUAL = { jeans: '#4f6d94', leather: '#33251f', shoes: '#efeeea', boots: '#5a3f2e', formal: '#2a211d', sandals: '#7a5a42', belt: '#3a2a22', watch: '#b9b4a8', sunglasses: '#1b1b1e', jewellery: '#c9a23b', bag: '#3b3b40', swim: '#1f3f66', tights: '#1b1b1e' }; // when no colour was typed
// Things that carry the name of a garment but are not one, and what people sleep in or wear underneath. They go to the packing list.
const NOT = /(?<![a-z])((case|cover|cleaner|polish|charger|strap|box|pouch|organi[sz]er|hanger|rack|steamer|spray|brush|lace|cream|lotion|clip|light|sock)s?|(shoe|laundry|jewell?e?ry|garment|suit|toiletry|wash|make ?up|sleeping|dry|bin|trash|garbage|plastic|zip ?lock) ?bags?|shoe ?laces?|under ?(wear|pants|shirts?)|boxer( shorts)?s?|night ?(dress(es)?|gowns?|shirts?|suits?|wear)|(pyjama|pajama|pj|sleep|lounge ?wear)s?( ?(pants|bottoms|shorts|tops?|shirts?|sets?|wear))?|bath ?robes?|dressing gowns?|swim(ming)? (goggles|caps?))$/;
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, couple: 2 };
const mix = (hex, to, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
const cap = s => s[0].toUpperCase() + s.slice(1), ALWAYS = /(jeans|denims|pants|trousers|shorts|joggers|leggings|jeggings|chinos|slacks|khakis|cargos|cords|corduroys|culottes|lowers|trackies|shoes|sneakers|trainers|boots|sandals|slippers|flops|slides|chappals|crocs|floaters|heels|loafers|oxfords|brogues|pumps|gloves|mittens|glasses|shades|sunnies|goggles|tights|stockings|trunks|earrings|keds|dress|converse)$/;
const single = w => (ALWAYS.test(w) ? w : w.replace(/scarves$/, 'scarf').replace(/(ss|ch)es$/, '$1').replace(/ies$/, 'ie').replace(/([^s])s$/, '$1'));

function chunk(raw) {
  let n = 0; const said = ` ${raw.replace(/[’']/g, '').replace(/\s+/g, ' ').trim()} `.replace(/^ (?:my |some |the )*(?:(\d{1,2})\s?(?:x|×)?|(a|an|one|two|three|four|five|six|seven|eight|nine|ten)(?= )|(couple)) (?:(?:pairs?|sets?|couple) of |of |x )?/i, (_, d, w, c) => { n = d ? +d : COUNT[(w || c).toLowerCase()]; return ' '; }).replace(/ (?:x|×) ?(\d{1,2}) $/i, (_, d) => { n = +d; return ' '; }).replace(/^ (?:pairs?|sets?) of /i, ' '), s = said.toLowerCase(); if (n > 12) n = 0; // that was a size
  if (NOT.test(s.trim())) return { n, hues: [], left: 'x', raw: raw.trim() };
  const hues = [], at = [], bare = s.replace(HUE, (m, tone, hue, i) => { hues.push({ hex: HUES[m] ? HUES[m] : tone ? mix(HUES[hue], /dark|deep/.test(tone) ? 0 : 255, 0.38) : HUES[hue], word: m }); at.push(i); return ' '.repeat(m.length); });
  for (const [type, re] of KINDS) { const m = bare.match(re) || (type === 'jeans' && s.match(re)); if (!m) continue; const word = m[2], from = m.index + m[1].length, own = [...bare].map((ch, i) => (ch === ' ' ? ' ' : said[i])).join(''), rest = `${own.slice(0, from)} ${/^(t[ -]?shirts?|tees?)$/.test(word) ? 'T-shirt' : single(word)} ${own.slice(from + word.length)}`.replace(/[^\p{L}\p{N}\/&-]+/gu, ' ').replace(/ (in|with|colou?r(ed)?|of|the|my|some)(?= )/gi, '').trim(); return { type, n, hues, pattern: PRINT.test(s), many: !ALWAYS.test(word) && single(word) !== word, after: at.length ? at[0] > from : /:\s*$/.test(raw), rest: rest.replace(/ (and|or)$/, '') }; }
  return { n, hues, left: bare.replace(PRINT, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), pattern: PRINT.test(s), raw: raw.trim() };
}
// → { pieces: [{ type, color, pattern, name }], other: ['toothbrush'] }
export function readClothes(text) {
  const parts = String(text || '').replace(/(?<=[a-z]{2}) (?=\d{1,2} [a-z])/gi, ', ').split(/[,;\n•+]|\.(?=\s|$)|(?<=:)|\s(?:and|&|plus|with|also)\s/i).map(s => s.replace(/^\s*[-*–—]\s*/, '').trim()).filter(Boolean).map(chunk), all = [], other = []; let wait = [], print = false;
  parts.forEach((c, k) => {
    if (c.type) { all.push({ ...c, hues: [...wait, ...c.hues], pattern: c.pattern || print }); wait = []; print = false; return; }
    if (c.hues.length && !c.left) { const last = all.at(-1); if (last && (last.after || !parts.slice(k + 1).some(x => x.type))) { last.hues.push(...c.hues); last.many = true; } else { wait.push(...c.hues); print ||= c.pattern; } return; } // "white and blue shirts", or "T-shirts: white, black"
    if (c.left && !/^(and|also|etc|then)$/.test(c.left)) other.push(cap(c.raw.replace(/^(?:my|some|the|an?)\s+/i, '')));
  });
  const pieces = all.flatMap(({ type, n, hues, pattern, many, rest }) => {
    const each = hues.length > 1 && (many || n > 1), count = Math.min(20, Math.max(n || 1, each ? hues.length : 1));
    return Array.from({ length: count }, (_, i) => { const h = each ? [hues[i % hues.length]] : hues; return { type, color: h[0]?.hex || USUAL[type] || '#b9b5ac', pattern: pattern || (!each && hues.length > 1), name: cap(`${h.map(x => x.word.trim()).join(' and ')} ${rest}`.trim()).slice(0, 40) }; });
  }).slice(0, 80), seen = new Map();
  for (const p of pieces) { const k = (seen.get(p.name) || 0) + 1; seen.set(p.name, k); if (k > 1) p.name += ` ${k}`; }
  return { pieces, other };
}
// The name of one product, copied from a shop's page, maybe with the lines around it. → { type, name, pattern } or null.
const SHOP = /(?<![a-z])(mens?|womens?|ladies|unisex|adults?|boys?|girls?|for|regular|solid|casual|fit|fitted|new|pure|premium|stylish|latest|pack of \d+|(set|combo) of \d+|size:? ?(xxs|xs|s|m|l|xl|xxl|\d+))(?![a-z])/gi, CLOTH = /(?:(\d{1,3}) ?% ?)?(?<![a-z])(linen|denim|corduroy|merino|cashmere|silk|satin|viscose|rayon|flannel|fleece)(?![a-z])/gi;
export function shopName(text) {
  const lines = String(text || '').slice(0, 3000).split('\n').map(s => s.trim()).filter(Boolean);
  for (const line of lines) {
    if (/^(add|move|go|save|view|buy|see|shop|back)\b.*\b(to|now|all|more|bag|cart|wish ?list)\b|\b(deliver(y|ed)?|returns?|offers?|coupon|cashback)\b/i.test(line)) continue; // buttons and small print
    let s = line.replace(/[’']/g, '').split(/\s[|–—]\s|\(| with /i)[0].replace(/(₹|rs\.?|inr|\$|€|£) ?[\d,.]+/gi, ' '); if (s === s.toUpperCase()) s = s.toLowerCase(); s = s.replace(/[,;:&+•]/g, ' ').replace(SHOP, ' ').replace(/\s+/g, ' ').trim();
    const c = s && chunk(s); if (!c?.type) continue;
    let name = `${c.hues.map(x => x.word.trim()).join(' and ')} ${c.rest}`.trim(); const made = lines.filter(l => /%|fabric|material|composition|made (of|from)/i.test(l)).flatMap(l => [...l.matchAll(CLOTH)]).find(m => !m[1] || +m[1] >= 40)?.[2].toLowerCase();
    name = name.split(' ').map(x => (PLAIN.test(x) ? x.toLowerCase() : x)).join(' ');
    if (made && !name.toLowerCase().includes(made)) name = name.replace(/(\S+)$/, `${made} $1`); while (name.length > 40 && name.includes(' ')) name = name.slice(name.indexOf(' ') + 1); // the brand comes first, the garment last
    return { type: c.type, name: cap(name).slice(0, 40), pattern: !!c.pattern };
  }
  return null;
}
// How a name reads inside a sentence: "grey half-zip", but "Lee leather jacket"
const PLAIN = new RegExp(`^(${Object.keys(HUES).join('|')}|light|pale|dark|deep|warm|smart|comfortable|insulated|striped|checked|plaid|floral|printed|dotted|graphic|embroidered|corduroy|linen|cotton|wool|woollen|silk|leather|suede|velvet|knit|knitted|cropped|oversized|baggy|slim|skinny|wide|long|short|half-zip|sleeveless|hooded|puffer|padded|rain|winter|summer|running|walking|canvas|ankle|formal|casual|jeans|shorts|hoodie|shirt|blouse|sweater|sweatshirt|cardigan|blazer|coat|jacket|kurta|saree|lehenga|dress|skirt|trousers|chinos|joggers|leggings|sneakers|trainers|shoes|boots|sandals|slippers|heels|loafers|scarf|stole|shawl|cap|hat|beanie|gloves|belt|watch|bag|sunglasses)(?![a-z])`, 'i');
export const nm = i => (PLAIN.test(i.name) ? i.name[0].toLowerCase() + i.name.slice(1) : i.name);
