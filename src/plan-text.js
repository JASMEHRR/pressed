// Reads a pasted trip plan ("Fri 25 / 5:30 AM / Sunrise ride") into dated, timed events. No AI, no network.
export const ACTS = {
  travel: { label: 'Travel', re: /\b(flight|fly|flying|land|landing|airport|train|bus|depart\w*|arriv\w*|check.?(in|out)|cab|transfer|road trip)\b|\b[A-Z0-9]{2} ?\d{3,4}\b.*(→|->|to )/i, h: 10 },
  sunrise: { label: 'Sunrise', re: /\b(sunrise|dawn)\b/i, h: 5.5 },
  walk: { label: 'Sightseeing', re: /\b(palace|fort|museum|market|bazaar|shopping|walk|tour|garden|park|old city|ghat|gallery|zoo|cafe|café|lunch|breakfast|coffee|chai|chaat|lake|view|photo\w*)\b/i, h: 11 },
  temple: { label: 'Temple', re: /\b(temple|mosque|church|cathedral|shrine|gurudwara|monastery|darshan|puja)\b/i, h: 10, cover: true },
  hike: { label: 'Hike', re: /\b(hike|hiking|trek\w*|climb|trail|summit)\b/i, h: 8, move: true },
  ride: { label: 'Scooter or bike', re: /\b(scoot\w*|activa|motorbike|motorcycle|bike|cycling|cycle|quad|atv)\b/i, h: 10, wind: 4 },
  boat: { label: 'Boat', re: /\b(boat|cruise|ferry|kayak\w*|sail\w*|shikara)\b/i, h: 16.5, wind: 2 },
  beach: { label: 'Beach or pool', re: /\b(beach|swim\w*|pool|snorkel\w*|surf\w*|water ?park|spa)\b/i, h: 12 },
  snow: { label: 'Snow', re: /\b(snow|ski|skiing|sledge|glacier)\b/i, h: 11, wind: 2 },
  work: { label: 'Work or college', re: /\b(meeting|conference|office|interview|presentation|seminar|client)\b/i, h: 10, smart: 1.8 },
  dinner: { label: 'Dinner out', re: /\b(dinner|rooftop|lounge|restaurant|show|theatre|sunset)\b/i, h: 19.5, smart: 1 },
  party: { label: 'Party', re: /\b(party|clubbing|dj|concert|gig|pub|nightclub|new year)\b/i, h: 21, smart: 1.1 },
  rest: { label: 'Staying in', re: /\b(rest|relax\w*|stay(ing)? in|sleep in|lazy|chill\w*)\b/i, h: 14 },
  wedding: { label: 'Wedding or formal', re: /\b(wedding|reception|sangeet|mehendi|gala|formal|ceremony)\b/i, h: 18, smart: 2 },
};
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WORDS = { 'early morning': 6, morning: 9.5, noon: 12, midday: 12, afternoon: 14.5, evening: 18.5, night: 21, 'late night': 23, 'if time': null, optional: null };
const NOISE = /^(remove|undo|reset|skip|call|tickets|wake\b|day by day|tap )|\bnight \d|\d ?hrs?$|sleep|prices? rechecked|packed\?$/i;
export const actsIn = s => Object.keys(ACTS).filter(k => ACTS[k].re.test(s));

export function readPlan(text, dates) {
  let lines = String(text || '').split(/\r?\n/).map(s => s.replace(/^[^\p{L}\p{N}~]+/u, '').trim()).filter(Boolean);
  const cut = lines.findLastIndex(l => /^(day by day|itinerary|day.?wise|schedule)\b/i.test(l)); // a whole web page was pasted: keep the itinerary
  if (cut > 0 && lines.slice(cut).filter(l => dayOf(l, dates)).length > 1) lines = lines.slice(cut + 1);
  const out = [], about = {}; let date = dates.length === 1 ? dates[0] : null, hour, ride = {};
  for (let l of lines) {
    if (NOISE.test(l)) continue;
    const d = dayOf(l, dates);
    if (d) { date = d.date; hour = undefined; l = d.rest; if (actsIn(l).includes('ride') || /activa|scoot/i.test(l)) ride[date] = 1; if (l && !timeIn(l)) { about[date] ||= tidy(l); continue; } if (!l) continue; }
    if (!date) continue;
    let t = timeIn(l); if (t && (/(till|until|open|closes|by|opens)\s*$/i.test(l.slice(0, l.indexOf(t.text))) || (hour != null && l.indexOf(t.text) > 2) || l.length > 140)) t = null;
    if (t) { const rest = tidy(l.replace(t.text, ' ')); if (!rest || rest.length < 3) { hour = t.h; continue; } out.push({ date, h: t.h, what: rest, acts: actsIn(rest) }); hour = undefined; continue; }
    const w = Object.keys(WORDS).sort((a, b) => b.length - a.length).find(k => new RegExp('^' + k + '\\b', 'i').test(l));
    if (w) { const rest = tidy(l.slice(w.length)); if (!rest) { hour = WORDS[w]; continue; } if (WORDS[w] != null) out.push({ date, h: WORDS[w], what: rest, acts: actsIn(rest) }); hour = undefined; continue; }
    const acts = actsIn(l);
    if (hour === null) { hour = undefined; continue; } // "if time", "optional"
    if (hour !== undefined) { out.push({ date, h: hour, what: tidy(l), acts }); hour = undefined; } else if (acts.length && l.length < 200) for (const part of l.split(/[,;]| then | · /)) { const a = actsIn(part); if (a.length) out.push({ date, h: ACTS[a[0]].h, what: tidy(part), acts: a, loose: true }); }
  }
  for (const [date, l] of Object.entries(about)) if (!out.some(e => e.date === date)) { for (const part of l.split(/[,;]| then | and | · /)) { const a = actsIn(part); if (a.length) out.push({ date, h: ACTS[a[0]].h, what: tidy(part), acts: a, loose: true }); } }
  const timed = dt => out.filter(e => e.date === dt && !e.loose).length; for (let i = out.length; i--;) { const e = out[i]; if (e.loose && timed(e.date) > 2 && e.acts.every(a => ['walk', 'travel', 'ride', 'dinner'].includes(a))) out.splice(i, 1); }
  for (const e of out) { if (!e.acts.length) e.acts = [e.h >= 18.5 ? 'dinner' : 'walk']; if (ride[e.date] && !e.acts.includes('ride') && !e.acts.includes('travel')) e.acts.push('ride'); }
  return { events: out.sort((a, b) => a.date.localeCompare(b.date) || a.h - b.h), about };
}
const tidy = s => s.replace(/\s*\([^)]*\)/g, '').replace(/(.{4,}?)\s*[₹$€£]\s?\d.*$/, '$1').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/[₹$€£]\s?[\d,]+(?:\s*(?:-|–|to)\s*[\d,]+)?\S*/g, '').replace(/\s*→\s*/g, ' to ').replace(/^(morning|evening|night|afternoon):\s*/i, '').replace(/\s+·\s+(free|student|reserved|maybe)\b/gi, '').replace(/\s+·\s+/g, ', ').replace(/^[\s:.,·|→)\]-]+|[\s:·|→(\[-]+$/g, '').replace(/\s+/g, ' ').replace(/ [–—] /g, ', ').replace(/[–—]/g, ' to ').replace(/\s+(to|and|or)$/, '').slice(0, 70);
function timeIn(s) {
  let m = s.match(/~?\b(\d{1,2})(?:[:.](\d\d))?\s*(?:(am|pm)\s*)?(?:(?:-|–|—|to)\s*\d{1,2}(?:[:.]\d\d)?\s*)?(am|pm)\b/i);
  if (m) { let h = +m[1] % 12; if (/pm/i.test(m[3] || m[4])) h += 12; return { h: h + (+m[2] || 0) / 60, text: m[0] }; }
  m = s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/); return m ? { h: +m[1] + m[2] / 60, text: m[0] } : null;
}
function dayOf(l, dates) {
  let m = l.match(/^day\s*(\d{1,2})\b\s*/i); if (m) return dates[+m[1] - 1] ? { date: dates[+m[1] - 1], rest: tidy(l.slice(m[0].length)) } : null;
  const find = (d, mo, wd) => dates.find(x => +x.slice(8) === +d && (mo == null || +x.slice(5, 7) === mo + 1)) || (d == null ? dates.find(x => new Date(x + 'T12:00').getDay() === wd) : undefined);
  const mon = '(?:' + MON.join('|') + ')[a-z]*', wd = '(' + DAYS.join('|') + ')(?:[a-z]*day)?';
  m = l.match(new RegExp(`^(?:${wd}[,.]?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(${mon})\\b[,.]?(?:\\s*\\d{4})?`, 'i')); if (m) return hit(find(m[2], MON.indexOf(m[3].slice(0, 3).toLowerCase())), m);
  m = l.match(new RegExp(`^(?:${wd}[,.]?\\s+)?(${mon})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s*\\d{4})?`, 'i')); if (m) return hit(find(m[3], MON.indexOf(m[2].slice(0, 3).toLowerCase())), m);
  m = l.match(new RegExp(`^${wd}[,.]?(?:\\s+(\\d{1,2})(?![\\d:.]|\\s*(?:am|pm)))?(?=\\W|[A-Z]|$)`, 'i')); if (m) return hit(find(m[2], null, DAYS.indexOf(m[1].toLowerCase())), m);
  return null;
  function hit(date, m) { return date ? { date, rest: tidy(l.slice(m[0].length)) } : null; }
}
