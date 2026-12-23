// Ways to take a plan out of the app: text, calendar, a link and a picture. Text ones are plain functions, so they can be tested without a browser.
import { slotOf, clock } from './planner.js';
import { span, units } from './units.js';
import { nm } from './clothes-text.js';
const at = (d, o) => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString(units.f ? 'en-US' : 'en-IN', o); }, and = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
export const title = s => (s.trip.home ? `Your week in ${s.trip.place}` : `${s.days.length} ${s.days.length === 1 ? 'day' : 'days'} in ${s.trip.place}`);
const dates = s => { const a = s.days[0].date, b = s.days.at(-1).date, o = { day: 'numeric', month: 'short' }; return a === b ? at(a, o) : `${at(a, o)} to ${at(b, o)}`; };
const ORDER = ['outer', 'mid', 'top', 'onepiece'], cap = t => t.charAt(0).toUpperCase() + t.slice(1), names = w => and(w.map(nm)), has = (w, i) => w.some(j => j.id === i.id);
// wearing(look) gives the pieces really worn, without things nobody has yet
// Parts of a day with the same trousers or dress belong together: what stays on all day (base) and everything worn with it (all)
export function groups(d, wearing) {
  const m = new Map(); for (const l of d.looks) { const w = wearing(l).filter(i => !i.want), k = w.find(i => ['bottom', 'onepiece'].includes(slotOf(i)))?.id || ''; if (w.length) m.set(k, [...(m.get(k) || []), { when: l.when, w }]); }
  return [...m.values()].map(parts => { const all = []; for (const { w } of parts) for (const i of w) if (!has(all, i)) all.push(i); return { parts, all, base: all.filter(i => parts.every(x => has(x.w, i))) }; });
}
// The outfit once, then what goes over it and when: "Grey half-zip and tan jeans. Evening, add the leather jacket"
export function dayWords(gs) {
  const when = l => cap(and(l.map(t => t.toLowerCase()))), out = [];
  for (const { parts, all, base } of gs) {
    const full = base.length === all.length, worn = full || base.some(i => ORDER.includes(slotOf(i))), by = new Map(); // worn: what stays on is an outfit by itself
    if (worn) out.push(gs.length > 1 && full ? `${when(parts.map(x => x.when))}: ${names(all)}` : cap(names(base)));
    if (!full) for (const x of parts) { const k = names(worn ? x.w.filter(i => !has(base, i)) : x.w); if (k) by.set(k, [...(by.get(k) || []), x.when]); }
    for (const [k, l] of by) out.push(`${when(l)}${worn ? ', add the ' : ': '}${k}`);
  }
  return out.join('. ');
}
export function dayLines(d, wearing) {
  let last = ''; return d.looks.map(l => { const w = names(wearing(l).filter(i => !i.want)), same = w === last; last = w; return { when: l.when, what: l.what, wear: w || 'nothing in your wardrobe yet', same }; });
}
export function asText(s, wearing, list) {
  const out = [`${title(s)}, ${dates(s)}`, '']; for (const d of s.days) { out.push(`${at(d.date, { weekday: 'long', day: 'numeric', month: 'short' })}${d.at ? `, ${d.at}` : ''}, ${span(d.lo, d.hi)}`); for (const l of dayLines(d, wearing)) out.push(`${l.when}, ${l.what}: ${l.same ? 'same clothes' : l.wear}`); out.push(''); }
  if (list && !s.trip.home) { out.push('Packing list', ''); for (const [name, l] of list) if (l.length) out.push(name, ...l.map(x => `- ${x.name}${x.n > 1 ? ` x ${x.n}` : ''}`), ''); }
  return out.join('\n').trim();
}
const flat = d => d.replace(/-/g, ''), ics = t => t.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1'), next = (d, k) => { const [y, m, n] = d.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, n + k)); return t.toISOString().slice(0, 10); };
const fold = l => { const b = new TextEncoder().encode(l); if (b.length <= 74) return l; const out = []; let cur = '', size = 0; for (const ch of l) { const n = new TextEncoder().encode(ch).length; if (size + n > (out.length ? 73 : 74)) { out.push(cur); cur = ''; size = 0; } cur += ch; size += n; } return [...out, cur].join('\r\n '); };
export function asCalendar(s, wearing, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, ''), key = flat(s.days[0].date) + s.trip.place.toLowerCase().replace(/[^a-z0-9]/g, ''), out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pressed//Trip wardrobe//EN', 'CALSCALE:GREGORIAN'];
  const add = (id, l) => out.push('BEGIN:VEVENT', `UID:${id}-${key}@pressed`, `DTSTAMP:${stamp}`, ...l, 'END:VEVENT');
  if (!s.trip.home) { const eve = flat(next(s.days[0].date, -1)); add('pack', [`DTSTART:${eve}T190000`, `DTEND:${eve}T200000`, `SUMMARY:${ics(`Pack for ${s.trip.place}`)}`, `DESCRIPTION:${ics('Your list is on the Pack page of Pressed.')}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${ics(`Pack for ${s.trip.place}`)}`, 'END:VALARM']); }
  for (const d of s.days) { const l = dayLines(d, wearing); if (!l.length) continue; add(flat(d.date), [`DTSTART;VALUE=DATE:${flat(d.date)}`, `DTEND;VALUE=DATE:${flat(next(d.date, 1))}`, 'TRANSP:TRANSPARENT', `SUMMARY:${ics(`Wear: ${l[0].wear}`)}`, `DESCRIPTION:${ics([`${d.at ? `${d.at}, ` : ''}${span(d.lo, d.hi)}`, ...l.map(x => `${x.when}, ${x.what}: ${x.same ? 'same clothes' : x.wear}`)].join('\n'))}`]); }
  return [...out, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
// The trip and nothing else, packed after the # of a link, a part browsers never send to a server.
const b64 = t => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unb64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
export function planText(events) { const out = []; let last = ''; for (const e of events) { if (e.none || !e.what) continue; if (e.date !== last) { last = e.date; const [y, m, n] = e.date.split('-').map(Number); out.push(new Date(y, m - 1, n).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')); } out.push(`${clock(e.h)} ${e.what}`); } return out.join('\n'); }
export const tripLink = (s, base) => { const t = s.trip, full = x => [x.place, x.region].filter(Boolean).join(', '); return `${base}#t=${b64(JSON.stringify({ p: full(t.stops?.[0] || t), f: t.from, t: t.to, ...(t.stops ? { s: t.stops.slice(1).map(x => [full(x), x.from]) } : {}), x: planText(s.events).slice(0, 4000) }))}`; };
export function readLink(hash) {
  const m = /^#t=([\w-]+)$/.exec(hash); if (!m) return null; const day = d => (/^\d{4}-\d\d-\d\d$/.test(d) ? d : ''), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  try { const j = JSON.parse(unb64(m[1])), from = day(j.f), to = day(j.t); if (!str(j.p, 80) || !from || !to) return null; const stops = (Array.isArray(j.s) ? j.s : []).filter(x => Array.isArray(x) && str(x[0], 80) && day(x[1])).slice(0, 12).map(([p, f]) => ({ place: str(p, 80), from: f })); return { place: str(j.p, 80), from, to, text: str(j.x, 4000), ...(stops.length ? { stops: [{ place: str(j.p, 80), from }, ...stops] } : {}) }; } catch { return null; }
}

// ---- the picture -------------------------------------------------------------------------------------------------
const open = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
export async function picture(s, wearing, face = 'sans-serif', head = face) {
  const W = 1080, P = 44, cols = s.days.length > 9 ? 3 : s.days.length > 3 ? 2 : 1, gap = 24, cw = (W - P * 2 - gap * (cols - 1)) / cols, ph = cols === 1 ? 380 : cols === 2 ? 330 : 250, top = 236, f = [0, 39, 33, 27][cols], bar = Math.round(38 + f * 1.15); // sized to be read on a phone, where the picture is a third as wide
  const days = s.days.map(d => ({ d, gs: groups(d, wearing) })), pics = new Map(); for (const { gs } of days) for (const { all } of gs) for (const i of all) if (i.img && !pics.has(i.id)) pics.set(i.id, await open(i.img));
  const c = document.createElement('canvas'), g = c.getContext('2d'), wrap = (t, w, size, lines) => { g.font = `400 ${size}px ${face}`; const out = []; let cur = ''; for (const x of t.split(' ')) { if (cur && g.measureText(`${cur} ${x}`).width > w) { out.push(cur); cur = x; } else cur = cur ? `${cur} ${x}` : x; } out.push(cur); if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/[ ,.]*$/, '') + ' ...'; } return out; };
  const words = days.map(({ gs }) => wrap(dayWords(gs) || 'Nothing in your wardrobe yet', cw - 36, f - 3, 6)), rowH = []; days.forEach((_, k) => { const r = Math.floor(k / cols); rowH[r] = Math.max(rowH[r] || 0, bar + ph + 14 + words[k].length * (f + 7) + 24); });
  c.width = W; c.height = top + rowH.reduce((a, b) => a + b + gap, 0) + 70; g.fillStyle = '#fff'; g.fillRect(0, 0, W, c.height); g.fillStyle = '#b3125f'; g.fillRect(0, 0, W, top - 30); g.textBaseline = 'alphabetic'; g.imageSmoothingQuality = 'high';
  let size = 62; do { g.font = `700 ${size}px ${head}`; size -= 3; } while (g.measureText(title(s)).width > W - P * 2 && size > 26); g.fillStyle = '#fff'; g.fillText(title(s), P, 92); g.font = `400 40px ${face}`; const all = s.days.flatMap(d => d.looks); g.fillText(`${dates(s)}, ${span(Math.min(...all.map(l => l.cold)), Math.max(...all.map(l => l.warm)))}`, P, 154);
  const put = (im, i, x, y, w, h) => { if (im) { const k = Math.min(w / im.width, h / im.height); g.drawImage(im, x + (w - im.width * k) / 2, y + (h - im.height * k) / 2, im.width * k, im.height * k); } else { const q = Math.min(w, h) * 0.62; g.fillStyle = i.color; g.beginPath(); g.roundRect(x + (w - q) / 2, y + (h - q) / 2, q, q, 18); g.fill(); g.strokeStyle = '#0002'; g.lineWidth = 2; g.stroke(); } };
  let y = top; days.forEach(({ d, gs }, k) => { const r = Math.floor(k / cols), col = k % cols, x = P + col * (cw + gap); if (!col && r) y += rowH[r - 1] + gap; g.fillStyle = '#fde6ef'; g.beginPath(); g.roundRect(x, y, cw, rowH[r], 26); g.fill(); g.fillStyle = '#2a0a1a'; g.font = `700 ${f + 3}px ${head}`; g.fillText(at(d.date, { weekday: cols === 1 ? 'long' : 'short', day: 'numeric', month: 'short' }), x + 18, y + 20 + f); const t = span(d.lo, d.hi); g.font = `400 ${f - 4}px ${face}`; g.fillStyle = '#6b4657'; g.fillText(t, x + cw - 18 - g.measureText(t).width, y + 20 + f);
    const lw = (cw - 36 - (gs.length - 1) * 14) / Math.max(1, gs.length); gs.forEach(({ all }, n) => { const X = x + 18 + n * (lw + 14), Y = y + bar, of = (...l) => l.flatMap(t => all.filter(i => slotOf(i) === t)), draw = (i, ...box) => put(pics.get(i.id), i, ...box), up = of(...ORDER), [leg] = of('bottom'), low = [...of('shoes').slice(0, 2), ...of('extra').slice(0, 2)], uw = leg ? lw * 0.6 : lw, uh = low.length ? ph * 0.76 : ph, half = Math.ceil(up.length / 2);
      // one or two layers overlap like clothes laid on a bed; from three on they stand in two columns so each can be seen
      up.forEach((i, m) => { if (up.length === 1) return draw(i, X, Y, uw, uh * 0.9); if (up.length === 2) return draw(i, X + uw * 0.3 * m, Y + uh * 0.22 * m, uw * 0.72, uh * 0.78); const c = m < half ? 0 : 1, rows = c ? up.length - half : half; draw(i, X + uw / 2 * c, Y + uh / rows * (m - half * c), uw / 2 - 6, uh / rows - 6); });
      if (leg) draw(leg, X + lw * 0.6, Y, lw * 0.4, ph * 0.94); const wide = i => (slotOf(i) === 'shoes' ? 2 : 1), u = lw * Math.min(0.15, 0.6 / low.reduce((a, i) => a + wide(i), 0)); let q = X; for (const i of low) { draw(i, q, Y + ph * 0.77, u * wide(i) - 6, ph * 0.22); q += u * wide(i); } });
    g.fillStyle = '#2a0a1a'; g.font = `400 ${f - 3}px ${face}`; words[k].forEach((t, n) => g.fillText(t, x + 18, y + bar + ph + f + n * (f + 7))); });
  g.fillStyle = '#6b4657'; g.font = `400 28px ${face}`; g.fillText('Made with Pressed, pressed-wardrobe.vercel.app', P, c.height - 30); return c;
}
