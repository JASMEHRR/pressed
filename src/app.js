import { mainColour, colourName, featherMask, press, defringe } from './image.js';
import { TYPES, ACTS, BAGS, FEEL, slotOf, isLayer, planTrip, planAround, wornOn, essentials, dateList, why, verdict, match, clock, fitIn, putOn, ideas, partOf } from './planner.js';
import { readPlan } from './plan-text.js';
import { findPlace, forecast, curve } from './weather.js';
import { units, setUnits, deg, degU, span, toC } from './units.js';
import { SAMPLE_ITEMS, SAMPLE_TRIP, SAMPLE_DAYS, SAMPLE_PICS } from './sample.js';
import { load, save, sync, pics } from './store.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const main = $('#main'), dlg = $('#dlg'), uid = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const SEED = globalThis.PRESSED_SEED || null, KEY = SEED ? 'private' : 'state';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
let state, push = null;

// ---- state -----------------------------------------------------------------------------------
const emptyState = () => ({ v: 2, trip: null, items: [], days: [], events: [], about: {}, wants: [], asks: [], washes: [], skipped: {}, extras: [], ticks: {}, prefs: {} });
function sampleState() { const s = { ...emptyState(), sample: true, items: structuredClone(SAMPLE_ITEMS), trip: { ...SAMPLE_TRIP }, days: structuredClone(SAMPLE_DAYS) }; Object.assign(s, readPlan(s.trip.text, s.days.map(d => d.date))); replan(s); return s; }
const safeImg = s => (typeof s === 'string' && /^(data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+|img\/[\w-]+\.webp)$/.test(s) ? s : null), safeHex = (s, d = '#888888') => (/^#[0-9a-f]{6}$/i.test(s) ? s : d);
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d), txt = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : ''), OLD = { 'navy-leather-jacket': 'leather', 'grey-wide-sweatpants': 'joggers' }, flags = (o, ...k) => Object.fromEntries(k.filter(x => o[x]).map(x => [x, 1]));
// Anything read from a file or another device passes through here first.
function clean(s) {
  if (!s || !Array.isArray(s.items)) throw new Error('This file is not a Pressed backup.');
  const piece = i => ({ id: String(i.id), name: txt(i.name, 60) || TYPES[i.type].label, type: OLD[i.id] || i.type, color: safeHex(i.color || i.spec?.color), pattern: !!i.pattern, img: safeImg(i.img), ...flags(i, 'ironed', 'must', 'skip'), ...(i.want ? { want: true, key: txt(i.key, 30) } : {}) });
  const ok = i => i && TYPES[i.type], out = { ...emptyState(), items: s.items.filter(i => ok(i) && !i.missing).map(piece), sample: false };
  if (s.v !== 2 || !s.trip?.from) return { ...out, old: s.trip?.from ? { place: txt(s.trip.place, 80), from: txt(s.trip.from, 10), to: txt(s.trip.to, 10) } : null };
  const t = s.trip; out.trip = { place: txt(t.place, 80), region: txt(t.region, 80), lat: num(t.lat, null), lon: num(t.lon, null), from: txt(t.from, 10), to: txt(t.to, 10), text: txt(t.text, 30000), bag: BAGS[t.bag] ? t.bag : 'normal', source: txt(t.source, 80), at: num(t.at), ...flags(t, 'home'), ...(t.stops?.length > 1 ? { stops: t.stops.map(x => ({ place: txt(x.place, 80), region: txt(x.region, 80), lat: num(x.lat, null), lon: num(x.lon, null), from: txt(x.from, 10) })) } : {}) };
  out.wants = (s.wants || []).filter(ok).map(piece); const ids = new Set([...out.items, ...out.wants].map(i => i.id)), acts = a => (Array.isArray(a) ? a.filter(x => ACTS[x]) : []);
  out.days = (s.days || []).filter(d => /^\d{4}-\d\d-\d\d$/.test(d?.date) && d.feel?.length === 24).map(d => ({ date: d.date, ...(d.at ? { at: txt(d.at, 80) } : {}), ...(d.via ? { via: txt(d.via, 80) } : {}), lo: num(d.lo), hi: num(d.hi), feel: d.feel.map(v => num(v, 20)), rain: num(d.rain), uv: num(d.uv), ...(d.wet?.length === 24 ? { wet: d.wet.map(v => num(v)) } : {}), looks: (d.looks || []).map(l => ({ when: txt(l.when, 30), from: num(l.from), to: num(l.to), what: txt(l.what, 260), acts: acts(l.acts), cold: num(l.cold), warm: num(l.warm), wind: num(l.wind), rain: num(l.rain), adj: num(l.adj), ...flags(l, 'keep', 'only', 'worn'), wear: (l.wear || []).filter(w => ids.has(w)) })) }));
  out.events = (s.events || []).map(e => ({ date: txt(e.date, 10), h: num(e.h), what: txt(e.what, 90), acts: acts(e.acts), ...flags(e, 'mine', 'none') })); out.about = Object.fromEntries(Object.entries(s.about || {}).map(([k, v]) => [k, txt(v)]));
  out.extras = (s.extras || []).map(x => ({ id: String(x.id), name: txt(x.name, 80), n: num(x.n, 1), note: txt(x.note), own: !!x.own })); out.asks = (s.asks || []).filter(ok).map(a => ({ key: txt(a.key, 30), type: a.type, color: safeHex(a.color), name: txt(a.name, 60), n: num(a.n, 1), dates: (a.dates || []).map(x => txt(x, 10)) })); out.washes = (s.washes || []).map(w => txt(w, 10));
  for (const k of ['ticks', 'skipped']) out[k] = Object.fromEntries(Object.keys(s[k] || {}).map(x => [x, 1])); const q = s.prefs || {}; out.prefs = { ...(FEEL[q.feel] ? { feel: q.feel } : {}), ...([0, 3, 4, 7].includes(q.wash) ? { wash: q.wash } : {}), ...(['c', 'f'].includes(q.unit) ? { unit: q.unit } : {}) }; if (s.edited) for (const d of out.days) for (const l of d.looks) l.keep = 1; out.rev = s.rev; return out;
}
async function commit(show = true) {
  if (show) render();
  try { await save(KEY, state); } catch { toast('This browser is not saving. Your changes last until you close the page.'); }
  push?.(state);
}
const today = () => { const t = new Date(), p = v => String(v).padStart(2, '0'); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; }, gone = d => !state?.sample && d.date < today();
// Plans around the outfits somebody chose and the days that are over. With `free`, only those dates are planned again and the rest stay unless they must move. Returns the dates whose clothes changed.
function replan(s = state, free = null) {
  const now = s.sample ? '' : today(), was = new Map(s.days.flatMap(d => (d.looks || []).map(l => [d.date + l.when, l]))), bare = s.days.map(({ looks, ...d }) => d);
  const o = { bag: s.trip.bag, adj: FEEL[s.prefs.feel]?.adj || 0, wash: s.prefs.wash ?? 7, keep: s.days.flatMap(d => (d.looks || []).filter(l => l.keep || d.date < now).map(l => ({ date: d.date, when: l.when, wear: l.wear, only: l.only, past: d.date < now }))) };
  const own = s.items.length > 0, p = free && own ? planAround(s.items, s.days, s.events, { ...o, own }, free) : planTrip(s.items, bare, s.events, { ...o, own }), moved = []; for (const d of p.days) for (const l of d.looks) { const w = was.get(d.date + l.when); if (w?.worn) l.worn = 1; if (w && w.wear.join() !== l.wear.join() && !moved.includes(d.date)) moved.push(d.date); }
  Object.assign(s, { days: p.days, wants: p.wants, asks: (p.asks || planTrip([], bare, s.events, { ...o, keep: [], own: true }).asks).filter(a => !a.dates.length || a.dates.some(x => x >= now)), washes: p.washes, extras: [...essentials(p.days, { wash: o.wash, items: s.items }), ...s.extras.filter(x => x.own)] }); return moved;
}
// Every change to an outfit goes through here: make it, plan the rest around it, say what else moved, and offer to take it back.
function change(text, fn, date) {
  const was = structuredClone(state); fn(); const moved = replan(state, date ? [date] : []).filter(d => d !== date); commit(); toast(`${text}${moved.length ? `. ${list(moved.map(d => day(d, { weekday: 'long' })))} changed too` : ''}`, () => { state = was; commit(); });
}
const byId = id => state.items.find(i => i.id === id) || state.wants.find(i => i.id === id), wants = () => state.wants.filter(w => !state.skipped[w.key]);
const wearing = l => l.wear.map(byId).filter(i => i && !(i.want && (state.skipped[i.key] || (state.items.length && ['shoes', 'extra'].includes(slotOf(i))))));

// ---- shared bits --------------------------------------------------------------------------------------
let toastTimer;
function toast(t, undo) { const e = $('#toast'), hide = () => { e.className = ''; }; e.textContent = t; if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { undo(); toast('Undone'); }; e.append(b); } e.className = undo ? 'on act' : 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(hide, undo ? 8000 : 3800); }
const pic = i => (i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy">` : `<span class="noimg${i.want ? ' want' : ''}"><i style="background:${esc(i.color)}"></i><span>${esc(i.name)}</span></span>`);
const day = (d, o) => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString(units.f ? 'en-US' : 'en-IN', o); }, short = d => day(d, { weekday: 'short', day: 'numeric' });
const PLAIN = /^(white|black|navy|grey|olive|maroon|sky|blue|red|pink|green|yellow|orange|brown|beige|cream|purple|tan|taupe|teal|light|dark|warm|smart|comfortable|insulated|jeans|shorts|striped|corduroy)\b/i;
const nm = i => (PLAIN.test(i.name) ? i.name[0].toLowerCase() + i.name.slice(1) : i.name);
function sheet(title, body, foot = '') {
  dlg.innerHTML = `<form method="dialog" class="sheet"><header><h2 id="dlg-title">${esc(title)}</h2><button type="button" class="x" id="shut" aria-label="Close">${CROSS}</button></header>${body}<footer>${foot}</footer></form>`;
  $('#shut', dlg).onclick = () => dlg.close(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; return $('form', dlg);
}

// ---- start page and trip form ----------------------------------------------------------------------------
function formView() {
  const t = (!state.sample && state.trip) || state.old || {}, first = !t.from, bag = t.bag || 'normal', [one, ...more] = t.stops || [t];
  return `<section class="hero start"><div class="in"><div class="say"><h1>${first ? 'Tell it where. It tells you what to wear.' : 'Change your trip'}</h1><p>${first ? 'Enter your trip. You get an outfit for every part of every day, from the real weather, made from your own clothes.' : 'Outfits are worked out again when you save.'}</p>${first ? '<p class="small">Free, no login. Your photos and plans stay on this device, unless you choose to iron one.</p>' : ''}</div>
    <form id="trip" class="card${t.home ? ' home' : ''}"><div class="chips">${[['', 'A trip'], ['1', 'My week at home']].map(([v, n]) => `<label><input type="radio" name="home" value="${v}" ${!!v === !!t.home ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div><label class="f"><span class="away">Where are you going?</span><span class="stay">Which town are you in?</span><input type="text" id="place" value="${esc([one.place, one.region].filter(Boolean).join(', '))}" required maxlength="80" placeholder="Udaipur, or Paris, France" autocomplete="off"></label>
      <div class="pair away"><label class="f">First day<input type="date" id="from" value="${esc(t.from || '')}" required></label><label class="f">Last day<input type="date" id="to" value="${esc(t.to || '')}" required></label></div>
      <div class="away" id="stops">${more.map(stopRow).join('')}<button type="button" class="link" id="more">Add another place</button></div>
      <label class="f"><span class="away">Your trip plan, if you have one</span><span class="stay">Your week, if anything is planned</span><textarea id="plan" rows="5" maxlength="30000" placeholder="Paste it as it is. For example:&#10;Fri 25&#10;9:30 AM Land, check in&#10;7 PM Dinner by the lake">${esc(t.text || '')}</textarea></label>
      <details ${first ? '' : 'open'}><summary>More choices</summary><div><div class="away">${radios('bag', 'How much do you want to carry?', BAGS, bag)}</div>${radios('feel', 'How do you feel the weather?', FEEL, state.prefs.feel || 'normal')}${radios('wash', 'Can you wash clothes?', { 0: { label: 'No' }, 3: { label: 'Every 3 days' }, 7: { label: 'Once a week' } }, String(state.prefs.wash ?? 7))}</div></details>
      <div id="manual" class="pair" hidden><label class="f">Coldest °${units.f ? 'F' : 'C'}<input type="number" id="lo" value="${units.f ? 57 : 14}"></label><label class="f">Warmest °${units.f ? 'F' : 'C'}<input type="number" id="hi" value="${units.f ? 79 : 26}"></label></div>
      <p id="say" role="status" hidden></p><div id="which" class="btns" hidden></div><div class="btns"><button class="btn" id="go">${first ? 'Plan my outfits' : 'Save'}</button>${first ? '' : '<a class="btn line" href="#trip">Cancel</a>'}</div></form></div></section>
    ${first ? `<section class="demo"><div class="in"><div><h2>See it on a real wardrobe</h2><p>12 pieces, photographed on a bed, turned into outfits for a 4 day trip. ${wornOwn(DEMO.days, DEMO.items)} are in the plan and the rest come with an outfit to swap in.</p></div><div class="btns"><button class="btn dark" data-do="demo">Open the example</button><button class="btn line" data-do="import">Open a saved wardrobe</button></div></div>
      <ul class="strip">${DEMO.items.map(i => `<li><img src="${esc(i.img)}" alt="${esc(i.name)}"></li>`).join('')}</ul></section>` : ''}`;
}
const radios = (name, legend, all, on) => `<fieldset><legend>${legend}</legend><div class="chips">${Object.entries(all).map(([k, b]) => `<label><input type="radio" name="${name}" value="${k}" ${k === on ? 'checked' : ''}><span>${b.label}</span></label>`).join('')}</div></fieldset>`;
const wornOwn = (days, items) => { const w = wornOn(days); return items.filter(i => w.has(i.id)).length; };
const stopRow = s => `<div class="pair stop"><label class="f">Then to<input type="text" class="to" value="${esc([s?.place, s?.region].filter(Boolean).join(', '))}" maxlength="80" required autocomplete="off"></label><label class="f">Arriving<input type="date" class="on" value="${esc(s?.from || '')}" required></label><button type="button" class="x" aria-label="Remove this place">${CROSS}</button></div>`;
const ago = t => { const d = new Date(t), time = clockOf(d), n = Math.round((new Date(today() + 'T00:00') - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return n <= 0 ? `today at ${time}` : n === 1 ? `yesterday at ${time}` : d.toLocaleDateString(units.f ? 'en-US' : 'en-IN', { day: 'numeric', month: 'short' }); }, clockOf = d => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`, plusDays = (d, n) => { const [y, m, k] = d.split('-').map(Number), t = new Date(y, m - 1, k + n), p = v => String(v).padStart(2, '0'); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; };
const slimDay = ({ temp, wind, mm, ...d }) => ({ ...d, uv: Math.round(d.uv || 0) });
async function submitTrip(f) {
  const say = (m, bad) => { const e = $('#say', f); e.hidden = !m; e.textContent = m; e.className = bad ? 'bad' : ''; }, v = id => $('#' + id, f).value.trim(), home = !!f.home.value, from = home ? today() : v('from'), to = home ? plusDays(from, 6) : v('to'), dates = dateList(from, to), btn = $('#go', f), idle = () => { btn.disabled = false; btn.classList.remove('busy'); };
  if (!dates.length) return say('The last day is before the first day.', true); if (dates.at(-1) !== to) return say('Trips can be up to 31 days.', true);
  const legs = [{ typed: v('place'), from }, ...(home ? [] : $$('.stop', f).map(r => ({ typed: $('.to', r).value.trim(), from: $('.on', r).value })))]; if (legs.some((l, k) => k && (l.from <= legs[k - 1].from || l.from > to))) return say('Each place needs an arrival date after the one before it, inside the trip.', true);
  btn.disabled = true; btn.classList.add('busy'); say('Checking the weather'); const trip = { place: v('place'), region: '', from, to, text: $('#plan', f).value.trim(), bag: home ? 'fresh' : f.bag.value, ...(home ? { home: 1 } : {}) }, known = f.known ||= new Map(); let days;
  try {
    if (!$('#manual', f).hidden) { const a = toC(+v('lo')), b = toC(+v('hi')), lo = Math.min(a, b), hi = Math.max(a, b); days = dates.map(date => ({ date, lo, hi, feel: curve(lo, hi), rain: 0, uv: 0 })); trip.source = 'Temperatures you typed'; }
    else {
      const stops = [];
      for (const [k, l] of legs.entries()) {
        const p = known.get(l.typed) || await findPlace(l.typed); if (!p.choices) { stops.push({ place: p.name, region: p.region, lat: p.lat, lon: p.lon, from: l.from }); continue; }
        idle(); say(`Which ${l.typed}?`); const o = $('#which', f), field = k ? $$('.to', f)[k - 1] : $('#place', f); o.hidden = false; o.innerHTML = p.choices.map((c, i) => `<button type="button" class="btn line" data-n="${i}">${esc([c.name, c.region].filter(Boolean).join(', '))}</button>`).join('');
        o.onclick = e => { const c = p.choices[e.target.dataset?.n]; if (c) { o.hidden = true; field.value = [c.name, c.region].filter(Boolean).join(', '); known.set(field.value, c); submitTrip(f); } }; o.scrollIntoView({ block: 'nearest' }); return;
      }
      const w = await forecast(stops, dates); days = w.days.map(slimDay); Object.assign(trip, { place: list(stops.map(s => s.place)), region: stops.length > 1 ? '' : stops[0].region, lat: stops[0].lat, lon: stops[0].lon, source: w.source, at: Date.now(), ...(stops.length > 1 ? { stops } : {}) });
    }
  } catch (e) { idle(); $('#manual', f).hidden = false; return say(`${e.message} Fix the place, or type the coldest and warmest temperature below.`, true); }
  const keep = state.sample ? emptyState() : state, read = readPlan(trip.text, dates); for (const d of days) if (d.via && !read.events.some(e => e.date === d.date)) read.events.push({ date: d.date, h: 11, what: `${d.via} to ${d.at}`, acts: ['travel'] }); // the day somebody moves on
  const mine = keep.events.filter(e => (e.mine || e.none) && dates.includes(e.date)), taken = new Set(mine.map(e => e.date + partOf(e.h))), chose = new Map((keep.days || []).map(d => [d.date, d.looks])); // parts of a day changed by hand win over the pasted plan
  state = { ...keep, old: null, trip, days: days.map(d => ({ ...d, looks: chose.get(d.date) || [] })), events: [...read.events.filter(e => !taken.has(e.date + partOf(e.h))), ...mine].sort((a, b) => a.date.localeCompare(b.date) || a.h - b.h), about: read.about, ticks: keep.trip?.from === trip.from && keep.trip.place === trip.place ? keep.ticks : {}, skipped: {}, prefs: { ...keep.prefs, feel: f.feel.value, wash: +f.wash.value } }; replan(); location.hash = '#trip'; if (route() === 'trip') render(); await commit(); scrollTo(0, 0);
  if (trip.text && !read.events.some(e => !/^.+ to .+$/.test(e.what) || !trip.stops)) toast('No times or places could be read from the plan, so each day is a normal day out.');
}

// ---- trip ------------------------------------------------------------------------------------------------------
function tripView() {
  if (!state.trip || !state.days.length) return formView();
  const worn = wornOn(state.days), t = state.trip, asks = (state.asks || []).filter(a => !state.skipped[a.key]), n = state.days.length, all = state.days.flatMap(d => d.looks), cold = Math.min(...all.map(l => l.cold)), hot = Math.max(...all.map(l => l.warm)), rain = Math.max(...state.days.map(d => d.rain || 0));
  const say = `It will feel like ${span(cold, hot)} when you are out, ${rain >= 30 ? `${rain}% chance of rain` : 'no rain expected'}.`, made = new Set(all.map(l => wearing(l).map(i => i.id).sort().join())).size, sub = state.items.length ? `${plural(made, 'outfit')} from your ${plural(state.items.length, 'piece')}.` : 'Add your clothes and the outfits are made from them.';
  return `${state.sample ? '<div class="demo-bar"><div class="in"><p>This is an example trip with a real wardrobe.</p><button class="btn dark" data-do="own">Plan my own trip</button></div></div>' : ''}
    <section class="hero"><div class="in"><h1>${t.home ? `Your week in ${esc(t.place)}` : `${plural(n, 'day')} in ${esc(t.place)}`}</h1><p>${esc(say)} ${esc(sub)}</p>
      <div class="btns">${t.home ? (state.days.at(-1).date < today() ? '<button class="btn" data-do="nextWeek">Plan the next 7 days</button>' : '') : '<a class="btn" href="#pack">Start packing</a>'}${state.items.length ? '' : '<button class="btn line" data-do="add">Add my clothes</button>'}${state.sample || SEED ? '' : `<a class="btn line" href="#plan">${t.home ? 'Change plan' : 'Change trip'}</a>`}</div></div>${board()}<p class="in small src">${esc(t.source)}${t.lat != null && t.at && !SEED ? `, checked ${esc(ago(t.at))}. <button class="link" data-do="refresh">Check again</button>` : '.'} <button class="link" data-do="unit">Show °${units.f ? 'C' : 'F'}</button></p></section>
    ${asks.length ? `<section class="add"><div class="in"><h2>Do you have any of these?</h2><p>Send a photo and it goes straight into your outfits.</p><ul>${asks.map(askRow).join('')}</ul></div></section>` : ''}
    ${state.days.map((d, di) => dayView(d, di)).join('')}${moreOutfits(worn)}
    ${repeats(worn)}`;
}
function askWhy(a) {
  const ds = state.days.filter(d => a.dates.includes(d.date)), when = list(a.dates.map(short)), hot = Math.max(...ds.flatMap(d => d.looks.map(l => l.warm))), cold = Math.min(...ds.flatMap(d => d.looks.map(l => l.cold)));
  if (a.key === 'shoes') return 'One pair does the whole trip.'; if (a.key === 'formal') return `For the formal part, ${when}.`; if (a.key === 'swim') return 'For the beach or pool.';
  if (a.key === 'thermal') return 'It gets very cold. Wear it under everything.'; if (['tee', 'longsleeve', 'shirt'].includes(a.key)) return `${when} would be more comfortable. It feels like up to ${degU(hot)}. Any colour is fine.`;
  return ['coat', 'mid'].includes(a.key) ? `${when} can feel like ${degU(cold)}.` : `For ${when}. Any colour is fine.`;
}
const askRow = a => `<li><i class="sw" style="background:${esc(a.color)}"></i><div><h3>Do you have ${esc(a.name)}?</h3><p>${esc(askWhy(a))}</p></div><div class="btns"><button class="btn dark" data-ask="${esc(a.key)}">Yes, add ${a.n > 1 ? 'photos' : 'a photo'}</button><button class="btn line" data-skip="${esc(a.key)}">No</button></div></li>`;

// Weather and clothes on one board: every column is a day, the line is the temperature hour by hour.
function board() {
  const f = state.days.flatMap(d => d.feel), lo = Math.min(...f) - 1, hi = Math.max(...f) + 1, y = v => 6 + (hi - v) / (hi - lo) * 48;
  return `<div class="board" tabindex="0" aria-label="Weather and clothes, day by day"><ol style="--n:${state.days.length}">${state.days.map((d, di) => {
    const pts = [...d.feel, state.days[di + 1]?.feel[0] ?? d.feel[23]].map((v, h) => `${(h / 24 * 100).toFixed(1)},${y(v).toFixed(1)}`).join(' '), w = [...new Set(d.looks.flatMap(l => l.wear))].map(byId).filter(i => i?.img), up = [...w.filter(i => slotOf(i) === 'outer'), ...w.filter(i => slotOf(i) === 'mid'), ...w.filter(i => ['top', 'onepiece'].includes(slotOf(i)))], show = [up[0], up[1], w.find(i => slotOf(i) === 'bottom')].filter(Boolean);
    return `<li><a href="#day-${di}" data-day="${di}"><b>${esc(day(d.date, { weekday: 'short' }))} <span>${+d.date.slice(8)}</span></b>${state.trip.stops ? `<span class="pl">${esc(d.at)}</span>` : ''}<svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,60 ${pts} 100,60"/><polyline points="${pts}"/></svg><span class="t"><span>${deg(Math.min(...d.feel))}</span><span>${deg(Math.max(...d.feel))}</span></span><span class="hangs">${show.map(i => `<img src="${esc(i.img)}" alt="${esc(i.name)}">`).join('')}</span></a></li>`; }).join('')}</ol></div>`;
}
function dayView(d, di) {
  const about = state.about[d.date], wash = state.washes.includes(d.date);
  return `<section class="day" id="day-${di}"><div class="in"><div class="dayhead"><h2>${esc(day(d.date, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2><p>${esc(`${d.via ? `${d.via} to ${d.at}. ` : d.at ? `${d.at}. ` : ''}${span(d.lo, d.hi)}${d.rain >= 30 ? `, ${d.rain}% chance of rain` : ''}${about ? `. ${about}` : ''}`)}</p>${wash ? '<p class="wash">Wash your clothes today. Everything starts again from here.</p>' : ''}${gone(d) ? '' : `<button class="link" data-doing="${di},">Add something to this day</button>`}</div>
    <div class="looks">${d.looks.map((l, li) => look(l, d, di, li)).join('')}</div></div></section>`;
}
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>', PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>';
function look(l, d, di, li) {
  const w = wearing(l), over = gone(d), at = over ? null : i => (i.want ? `data-fill="${esc(i.id)}"` : `data-swap="${di},${li},${esc(i.id)}"`), prev = i => state.days.slice(0, di).filter(x => x.looks.some(k => k.wear.includes(i.id))).map(x => day(x.date, { weekday: 'long' }));
  const again = w.filter(i => !i.want && ['bottom', 'mid', 'outer'].includes(slotOf(i)) && prev(i).length), first = li === 0;
  return `<article class="look">${flat(w, at)}
    <p class="when">${esc(l.when)}, from ${esc(clock(l.from))}</p><h3>${esc(l.what)}${over ? '' : `<button class="pen" data-doing="${di},${li}" aria-label="Change what you are doing, ${esc(l.when.toLowerCase())}">${PEN}</button>`}</h3><p class="why">${l.keep ? 'You chose this one. ' : ''}${esc(why(l, w, d, state.days, nm))}${first && again.length ? ` Worn before on this trip: ${esc(list(again.map(nm)))}.` : ''}</p>
    <ul class="pieces">${w.map(i => `<li>${at ? `<button ${at(i)}>${esc(i.name)}</button>` : esc(i.name)}${i.want ? ' <small>to add</small>' : ''}</li>`).join('')}</ul>
    ${over || !state.items.length ? '' : `<div class="acts"><button data-ideas="${di},${li}">Other ideas</button>${w.filter(isLayer).length < 2 && state.items.some(isLayer) ? `<button data-swap="${di},${li},">Add a layer</button>` : ''}${l.keep ? `<button data-free="${di},${li}">Choose for me</button>` : ''}</div>`}</article>`;
}
function useIt([di, li, id, out]) { const d = state.days[di]; change(`${byId(id).name} is in ${day(d.date, { weekday: 'long' })}'s outfit`, () => { for (const l of putOn(d, +li, byId(id), byId(out), byId)) l.keep = 1; }, d.date); }
function repeats(worn) {
  const r = state.items.filter(i => (worn.get(i.id) || []).length > 1).sort((a, b) => worn.get(b.id).length - worn.get(a.id).length); if (!r.length) return '';
  return `<section class="rep"><div class="in"><h2>Wear these again</h2><p>Same piece, different outfit, so it does not look repeated.</p><ul>${r.map(i => `<li><span class="pic">${pic(i)}</span><div><h3>${esc(i.name)}, ${worn.get(i.id).length} days</h3><dl>${worn.get(i.id).map(dt => { const d = state.days.find(x => x.date === dt), w = [...new Set(d.looks.filter(l => l.wear.includes(i.id)).flatMap(wearing))].filter(x => x.id !== i.id && slotOf(x) !== 'shoes'); return `<div><dt>${esc(short(dt))}</dt><dd>with ${esc(list(w.map(nm)))}</dd></div>`; }).join('')}</dl></div></li>`).join('')}</ul></div></section>`;
}
// Pieces no day uses yet still get an outfit, with one tap to wear it.
function moreOutfits(worn) {
  const rest = state.items.filter(i => !i.skip && !worn.has(i.id) && !['shoes', 'extra'].includes(slotOf(i))); if (!rest.length) return '';
  const ahead = state.days.map(d => (gone(d) ? { ...d, looks: [] } : d)), rows = rest.map(i => [i, fitIn(i, ahead, wearing)]).filter(r => r[1]); if (!rows.length) return '';
  return `<section class="day more"><div class="in"><div class="dayhead"><h2>More outfits from your clothes</h2><p>Use any of these in place of the planned one.</p></div><div class="looks">${rows.map(([i, b]) => `<article class="look">${flat(b.wear)}<h3>${esc(i.name)}</h3><p class="why">${esc(`With ${list(b.wear.filter(x => x !== i && slotOf(x) !== 'shoes').map(nm))}. Best for ${day(b.d.date, { weekday: 'long' })}, ${b.l.when.toLowerCase()}. ${b.v.ok ? b.v.text : 'Note: ' + b.v.text[0].toLowerCase() + b.v.text.slice(1)}.`)}</p><button class="btn dark" data-use="${b.di},${b.li},${esc(i.id)},${esc(b.out?.id || '')}">Wear it then</button></article>`).join('')}</div></div></section>`;
}
const ORDER = ['outer', 'mid', 'top', 'onepiece', 'bottom', 'shoes', 'extra'];
const flat = (list, at) => { const w = [...list].sort((a, b) => ORDER.indexOf(slotOf(a)) - ORDER.indexOf(slotOf(b))), ups = w.filter(i => !['bottom', 'shoes', 'extra'].includes(slotOf(i))); return `<div class="flat u${Math.min(3, ups.length)}${w.some(i => slotOf(i) === 'bottom') ? '' : ' nob'}${w.some(i => ['shoes', 'extra'].includes(slotOf(i))) ? '' : ' bare'}">${w.map(i => (at ? `<button class="g ${slotOf(i)}" ${at(i)} aria-label="${i.want ? 'Add a photo of' : 'Swap'} ${esc(i.name)}">${pic(i)}</button>` : `<span class="g ${slotOf(i)}">${pic(i)}</span>`)).join('')}</div>`; };
function swapSheet(di, li, id) {
  const d = state.days[di], l = d.looks[li], old = byId(id), slot = old ? slotOf(old) : null, others = wearing(l).filter(i => i.id !== id), have = new Set(others.map(slotOf)), rest = state.days.filter(x => x !== d), worn = wornOn(rest), kinds = !old ? ['mid', 'outer'].filter(s => !have.has(s)) : slot === 'top' ? ['top', 'mid'] : slot === 'mid' && !have.has('top') ? ['mid', 'top'] : [slot], base = ['top', 'bottom', 'shoes', 'onepiece'].includes(slot) || (slot === 'mid' && !have.has('top')), whole = base && d.looks.filter(k => k.wear.includes(id)).length > 1;
  const opts = state.items.filter(i => !i.skip && kinds.includes(slotOf(i)) && !l.wear.includes(i.id)).map(i => [i, verdict(i, l, others, worn.get(i.id))]).sort((a, b) => a[1].s - b[1].s);
  const f = sheet(old ? `Instead of the ${nm(old)}` : 'Add a layer', `<p class="soft">${esc(`${l.when}, ${span(l.cold, l.warm)}. Best choices first.`)}</p>${whole ? radios('span', 'Change it for', { all: { label: 'The whole day' }, one: { label: `Only the ${l.when === 'Day' ? 'daytime' : l.when.toLowerCase()}` } }, 'all') : ''}${opts.length ? `<ul class="grid">${opts.map(([i, v]) => `<li><button type="button" class="piece" data-pick="${esc(i.id)}"><span class="pic">${pic(i)}</span><b>${esc(i.name)}</b><span class="v ${v.ok ? 'good' : 'no'}">${esc(v.text)}</span><span class="small soft">${worn.has(i.id) ? esc(`Also on ${list(worn.get(i.id).map(short))}`) : 'One more piece to carry'}</span></button></li>`).join('')}</ul>` : '<p>You have nothing else of this kind. Add more clothes in Wardrobe.</p>'}`, old && (slot === 'extra' || (isLayer(old) && others.some(i => ['top', 'mid', 'onepiece'].includes(slotOf(i))))) ? '<button type="button" class="btn line" data-pick="">Wear without it</button>' : '');
  f.onclick = e => { const b = e.target.closest('[data-pick]'); if (!b) return; const put = byId(b.dataset.pick), one = f.span?.value === 'one'; dlg.close(); change(put ? `${put.name} it is` : `Without the ${nm(old)}`, () => { for (const k of putOn(d, li, put, old, byId, one || !base)) { k.keep = 1; if (one) k.only = 1; } }, d.date); };
}
const part = (d, l) => `${day(d.date, { weekday: 'long' })} ${l.when === 'Day' ? 'daytime' : l.when.toLowerCase()}`;
// Different outfits for the same hours. Pieces ticked at the top stay on.
function ideasSheet(di, li) {
  const d = state.days[di], l = d.looks[li], now = wearing(l).filter(i => !i.want && !['shoes', 'extra'].includes(slotOf(i)));
  const f = sheet(`Other ideas for ${part(d, l)}`, `<fieldset><legend>Anything you want to keep on?</legend><div class="chips">${now.map(i => `<label><input type="checkbox" name="hold" value="${esc(i.id)}"><span>${esc(i.name)}</span></label>`).join('')}</div></fieldset><div class="looks ideas" id="ideas" aria-live="polite"></div>`);
  const draw = () => { const got = ideas(state.items, state.days, di, li, $$('[name=hold]:checked', f).map(x => x.value)); $('#ideas', f).innerHTML = got.map((g, k) => `<article class="look">${flat(g.wear)}<p>${esc(list(g.wear.filter(i => !['shoes', 'extra'].includes(slotOf(i))).map(nm))).replace(/^./, c => c.toUpperCase())}</p><p class="v ${g.v.ok ? 'good' : 'no'}">${esc(g.v.text)}</p><button type="button" class="btn dark" data-idea="${k}">Wear this</button></article>`).join('') || '<p>Nothing else you have suits these hours. Keep fewer pieces, or add more clothes.</p>';
    for (const b of $$('[data-idea]', f)) b.onclick = () => { const g = got[b.dataset.idea], was = l.wear.filter(id => id.startsWith('want-')); dlg.close(); change('New outfit chosen', () => { for (const k of d.looks) if (k !== l && !k.only) delete k.keep; l.wear = [...g.wear.map(i => i.id), ...was.filter(id => !g.wear.some(i => slotOf(i) === slotOf(byId(id))))]; l.keep = 1; }, d.date); }; };
  f.onchange = draw; draw();
}
// What somebody is doing in one part of a day. It decides the clothes, so it can be changed without touching the pasted plan.
function doingSheet(di, li) {
  const d = state.days[di], l = d.looks[li], plain = ['Out and about', 'Evening out'].includes(l?.what), [a, b] = !l ? [4, 26.5] : { 'Early morning': [3.5, 7.5], Day: [8, 16.5], Evening: [17, 26.5] }[l.when] || [3.5, 11.5], at = l ? Math.min(b, Math.max(a, Math.round(l.from * 2) / 2)) : 18, times = []; for (let h = a; h <= b; h += 0.5) times.push(h);
  const f = sheet(l ? part(d, l) : `Add to ${day(d.date, { weekday: 'long' })}`, `<fieldset><legend>What are you doing?</legend><div class="chips">${Object.entries(ACTS).map(([k, x]) => `<label><input type="checkbox" name="act" value="${k}" ${l?.acts.includes(k) && !(plain && k === 'walk') ? 'checked' : ''}><span>${x.label}</span></label>`).join('')}</div></fieldset>
    <div class="row"><label class="f">Name, if you like<input type="text" id="what" maxlength="70" value="${esc(l && !plain ? l.what : '')}"></label><label class="f">From<select id="hour">${times.map(h => `<option value="${h}" ${h === at ? 'selected' : ''}>${clock(h)}</option>`).join('')}</select></label></div>`, `<button type="submit" class="btn" value="ok">Save</button>${l && d.looks.length > 1 ? '<button type="button" class="btn line" id="none">Nothing planned then</button>' : ''}`);
  const drop = () => { if (l) { const parts = l.when === 'Morning' ? ['Early morning', 'Day'] : [l.when]; state.events = state.events.filter(e => e.date !== d.date || !parts.includes(partOf(e.h))); delete l.keep; } }, put = e => { state.events = [...state.events.filter(x => !(x.none && x.date === d.date && partOf(x.h) === partOf(e.h))), { date: d.date, mine: 1, ...e }].sort((x, y) => x.date.localeCompare(y.date) || x.h - y.h); };
  f.onsubmit = e => { if (e.submitter?.value !== 'ok') return; e.preventDefault(); const acts = $$('[name=act]:checked', f).map(x => x.value), h = +$('#hour', f).value % 24, what = $('#what', f).value.trim() || acts.map(k => ACTS[k].label).join(', ') || (partOf(h) === 'Evening' ? 'Evening out' : 'Out and about'); dlg.close(); change('Plan changed', () => { drop(); put({ h, what, acts: acts.length ? acts : ['walk'] }); }, d.date); };
  const none = $('#none', f); if (none) none.onclick = () => { dlg.close(); change('Taken out of the plan', () => { drop(); put({ h: { 'Early morning': 6, Evening: 20 }[l.when] || 11, what: '', acts: [], none: 1 }); }, d.date); };
}

// ---- wardrobe ----------------------------------------------------------------------------------------------------------
function wardrobeView() {
  const worn = wornOn(state.days), groups = [['outer', 'Jackets'], ['mid', 'Sweaters and hoodies'], ['top', 'Tops'], ['onepiece', 'Dresses'], ['bottom', 'Bottoms'], ['shoes', 'Shoes'], ['extra', 'Extras']];
  return `<div class="in page"><div class="top-row"><div><h1>Wardrobe</h1><p class="soft">${state.items.length ? `${plural(state.items.length, 'piece')}${state.sample ? ', from the example' : ''}` : 'Nothing here yet.'}</p></div><div class="btns"><button class="btn" data-do="add">Add photos</button><button class="btn line" data-do="bare">Add without a photo</button></div></div>
    <p class="soft" id="tidying" role="status" ${tidying ? '' : 'hidden'}>${tidyText()}</p>
    ${state.items.length ? groups.map(([s, t]) => { const g = state.items.filter(i => slotOf(i) === s); return g.length ? `<section class="group"><h2>${t}</h2><ul class="grid">${g.map(i => `<li><button class="piece${i.skip ? ' off' : ''}" data-item="${esc(i.id)}"><span class="pic">${pic(i)}</span><b>${esc(i.name)}</b><span class="small soft">${!state.days.length ? esc(TYPES[i.type].label) : i.skip ? 'Not this trip' : worn.has(i.id) ? esc(`Wear ${list(worn.get(i.id).map(short))}`) : 'Ready to swap in'}</span></button></li>`).join('')}</ul></section>` : ''; }).join('') : `<div class="empty"><h2>Photograph what you might take</h2><p>Lay each piece flat with the sleeves inside the frame. Pick many photos at once. The bed behind it is removed for you.</p></div>`}
    ${SEED || state.sample ? '' : `<div class="btns quiet">${state.items.length ? '<button class="btn line" data-do="export">Save a backup</button>' : ''}<button class="btn line" data-do="import">Open a backup</button>${state.items.length || state.trip ? '<button class="btn line" data-do="reset">Clear everything</button>' : ''}</div>`}</div>`;
}
function itemSheet(i) {
  const worn = wornOn(state.days).get(i.id) || [], pairs = state.items.filter(x => x.id !== i.id && slotOf(x) !== slotOf(i) && !['shoes', 'extra'].includes(slotOf(x)) && !(isLayer(x) && isLayer(i) && slotOf(x) === slotOf(i))).map(x => [x, match(i, x)]).sort((a, b) => b[1].s - a[1].s), good = pairs.filter(p => p[1].s >= 0.7).slice(0, 6), bad = pairs.filter(p => p[1].s < 0.5).slice(0, 3);
  const f = sheet(i.name, `<div class="item"><div class="shots" id="shots"><span class="pic">${pic(i)}</span></div><div class="info">${state.days.length ? `<p>${worn.length ? `Wear it ${esc(list(worn.map(short)))}.` : 'Not in the plan yet. See More outfits on the Trip page.'}</p>` : ''}${good.length ? `<h3>Goes well with</h3><ul class="mini">${good.map(([x, m]) => `<li><span class="pic">${pic(x)}</span><span>${esc(x.name)}<small>${esc(m.why)}</small></span></li>`).join('')}</ul>` : ''}${bad.length ? `<h3>Keep apart from</h3><p>${esc(bad.map(([x, m]) => `${x.name}: ${m.why}`).join('. '))}.</p>` : ''}</div></div>${state.days.length ? radios('role', 'For this trip', { '': { label: 'Use it if it fits' }, must: { label: 'I want to wear it' }, skip: { label: 'Not this time' } }, i.must ? 'must' : i.skip ? 'skip' : '') : ''}${fields(i)}`,
    '<button type="submit" class="btn" value="ok">Save</button><button type="button" class="btn line" id="del">Remove it</button>');
  f.onsubmit = e => { if (e.submitter?.value !== 'ok') return; e.preventDefault(); const as = () => i.type + i.color + (i.must || 0) + (i.skip || 0), was = as(); Object.assign(i, readFields(f)); if (f.role) { delete i.must; delete i.skip; if (f.role.value) i[f.role.value] = 1; } dlg.close(); if (was !== as()) changed([]); commit(); };
  shotsPart(i, f); $('#del', f).onclick = () => { dlg.close(); const was = structuredClone(state); state.items = state.items.filter(x => x.id !== i.id); delete state.ticks[i.id]; changed([]); commit(); toast(`${i.name} removed`, () => { state = was; commit(); }); }; // its pictures are cleared at the next start, so Undo brings everything back
}

// ---- ironing: a free public AI tool, one piece at a time, and never instead of the real photo -----------------------------------
const ironing = new Map(), hf = { get: () => { try { return localStorage.getItem('pressed-hf') || ''; } catch { return ''; } }, set: v => { try { if (v) localStorage.setItem('pressed-hf', v); else localStorage.removeItem('pressed-hf'); } catch { toast('This browser is not saving, so the token lasts until you close the page.'); } } };
const picsOf = async i => ({ ...(SAMPLE_PICS[i.id] && i.img && !i.img.startsWith('data:') ? { real: `img/${i.id}.webp`, ...SAMPLE_PICS[i.id] } : SEED?.pics?.[i.id]), ...(await pics.get(i.id).catch(() => null)) });
// Changes which picture a piece shows, everywhere it is on screen.
async function useImg(i, img, ironed) { const was = i.img; i.img = img; if (ironed) i.ironed = true; else delete i.ironed; for (const x of document.images) if (x.getAttribute('src') === was && !x.closest('.two')) x.src = img; await commit(false); }
const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('This picture is too big for this browser.'))), type, q));
async function onWhite(src) {
  const im = await picture(src), k = 880 / Math.max(im.width, im.height), w = Math.round(im.width * k), h = Math.round(im.height * k), c = canvas(w + 144, h + 144), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 72, 72, w, h);
  const plain = canvas(c.width, c.height); plain.getContext('2d').drawImage(c, 0, 0); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); return { plain, blob: await toBlob(c, 'image/png') };
}
// The ironed picture comes back on white. Cut it out, give it the photo's own colours, and refuse it if it is no longer the same garment.
async function cutBack(blob, sent) {
  const c = await photoCanvas(blob), w = c.width, h = c.height, r = canvas(w, h), g = r.getContext('2d', { willReadFrequently: true }), { offWhite, recolour } = await import('./ironed.js'); g.imageSmoothingQuality = 'high'; g.drawImage(sent.plain, 0, 0, w, h);
  const was = g.getImageData(0, 0, w, h).data, mask = offWhite(c.getContext('2d').getImageData(0, 0, w, h).data, was, w, h); if (!mask) throw Object.assign(new Error('It came back looking like something else, so your photo stays.'), { kind: 'odd' });
  const out = finish(c, featherMask(mask, w, h, 1), 0, d => recolour(d, was, w, h)); if (!out) throw new Error('empty'); return out.img;
}
async function ironIt(id) {
  const job = { stop: new AbortController(), text: 'Getting ready' }, seen = () => dlg.open && $('#iron-say')?.dataset.id === id, say = t => { job.text = t; if (seen()) $('#iron-say').textContent = t; }; ironing.set(id, job); let bad = ''; // a closed sheet is still in the page, so ask whether it is open
  try {
    const i = byId(id), had = await picsOf(i), real = had.real || i.img, sent = await onWhite(real), { iron } = await import('./iron.js'), back = await iron(sent.blob, { token: hf.get(), say, stop: job.stop.signal });
    say('Cutting it out'); const img = await cutBack(back, sent), now = byId(id); if (!now) return; await pics.put(id, { ...had, ...(await pics.get(id)), real, ironed: img, at: Date.now() }); await useImg(now, img, true); if (!seen()) toast(`${now.name} is ironed`);
  } catch (e) { bad = e.kind ? e.message : 'That did not work. Your photo is as it was.'; if (!seen() && e.kind !== 'stopped') toast(bad.replace(', see below', '')); } finally { ironing.delete(id); if (seen()) { await shotsPart(byId(id), $('form', dlg), bad); if (!bad) dlg.scrollTo({ top: 0, behavior: 'smooth' }); } }
}
async function shotsPart(i, f, bad = '') {
  if (!i?.img) return; const had = await picsOf(i), box = $('#shots', f), real = had.real || i.img, job = ironing.get(i.id), two = !!had.ironed; if (!f.isConnected) return; $('.item', f).classList.toggle('wide', two);
  const card = (v, img, name) => `<label><input type="radio" name="shot" value="${v}" ${(v === 'ironed') === !!i.ironed ? 'checked' : ''}><span class="pic"><img src="${esc(img)}" alt="${name}"></span><b>${name}</b></label>`;
  box.innerHTML = `${two ? `<fieldset class="two"><legend>Which picture to use</legend>${card('real', real, 'My photo')}${card('ironed', had.ironed, 'Ironed')}</fieldset><p class="small soft">The ironed one is made by AI and can change small print. Check the logo. If anything looks wrong, choose My photo.</p>` : `<span class="pic">${pic(i)}</span>`}
    ${SEED ? '' : `<div class="btns"><button type="button" class="btn${two ? ' line' : ''}" id="iron">${job ? 'Stop' : two ? 'Iron it again' : 'Iron it'}</button>${had.photo ? '<button type="button" class="btn line" id="recut">Fix the cut-out</button>' : ''}</div>
    <p class="small${bad ? ' bad' : ' soft'}" id="iron-say" data-id="${esc(i.id)}" role="status">${esc(job?.text || bad || 'Takes about 20 seconds. Sends this cut-out, not your room, to a free public AI tool on Hugging Face. Your own photo is always kept.')}</p>
    <details id="tries" ${/used up|token/.test(bad) ? 'open' : ''}><summary>More free tries each day</summary><div><p class="small">Without an account you get a few a day. A free Hugging Face token gives you more.</p><ol class="small"><li>Make a free account at <a href="https://huggingface.co/join" target="_blank" rel="noopener noreferrer">huggingface.co</a>.</li><li><a href="https://huggingface.co/settings/tokens/new?tokenType=read" target="_blank" rel="noopener noreferrer">Make a token</a>. Read access is enough.</li><li>Paste it here.</li></ol>
      <div class="addrow"><input type="password" id="hf" autocomplete="off" spellcheck="false" placeholder="${hf.get() ? 'Token saved' : 'hf_'}" aria-label="Hugging Face token"><button type="button" class="btn line" id="hf-go">${hf.get() ? 'Remove' : 'Save'}</button></div><p class="small soft" id="hf-say" role="status">Kept on this device only. It goes to Hugging Face to check who you are, never to the people who run the tool.</p></div></details>`}`;
  for (const x of $$('[name=shot]', box)) x.onchange = () => useImg(i, x.value === 'ironed' ? had.ironed : real, x.value === 'ironed');
  if (SEED) return; const go = $('#hf-go', box), field = $('#hf', box), tell = (t, b) => { const n = $('#hf-say', box); n.textContent = t; n.className = `small ${b ? 'bad' : 'soft'}`; };
  $('#iron', box).onclick = () => { const on = ironing.get(i.id); if (on) return on.stop.abort(); ironIt(i.id); $('#iron', box).textContent = 'Stop'; $('#iron-say', box).className = 'small soft'; };
  if (had.photo) $('#recut', box).onclick = async () => { dlg.close(); if (await photoSheet(had.photo, '', null, i) === true) { changed(); await commit(); toast('Cut-out saved'); } };
  field.oninput = () => { go.textContent = field.value.trim() || !hf.get() ? 'Save' : 'Remove'; }; field.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } };
  go.onclick = async () => { const t = field.value.trim(); if (!t) { if (hf.get()) { hf.set(''); field.placeholder = 'hf_'; go.textContent = 'Save'; tell('Token removed.'); } else tell('Paste a token first.', true); return; } if (!/^hf_[A-Za-z0-9]{10,}$/.test(t)) return tell('A token starts with hf_ and has no spaces.', true); go.disabled = true; tell('Checking'); try { const { checkToken } = await import('./iron.js'); await checkToken(t); hf.set(t); field.value = ''; field.placeholder = 'Token saved'; go.textContent = 'Remove'; tell('Token works. It is saved on this device.'); } catch (e) { tell(e.message, true); } go.disabled = false; };
}
const fields = i => `<fieldset><legend>What is it?</legend><div class="chips">${Object.entries(TYPES).map(([k, t]) => `<label><input type="radio" name="type" value="${k}" ${k === i.type ? 'checked' : ''} required><span>${t.label}</span></label>`).join('')}</div></fieldset>
  <div class="row"><label class="f">Name<input type="text" id="name" maxlength="40" value="${esc(i.name || '')}"></label><label class="f">Main colour<input type="color" id="colour" value="${esc(i.color || '#888888')}"></label><label class="check"><input type="checkbox" id="pattern" ${i.pattern ? 'checked' : ''}><span>Has a pattern or big print</span></label></div>`;
const hexRgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)), autoName = (c, t) => { const w = colourName(hexRgb(c)), l = TYPES[t].label.split(' or ')[0]; return w[0].toUpperCase() + w.slice(1) + ' ' + (l === 'T-shirt' ? l : l.toLowerCase()); };
const readFields = f => ({ type: f.type.value, color: $('#colour', f).value, pattern: $('#pattern', f).checked, name: $('#name', f).value.trim() || autoName($('#colour', f).value, f.type.value) });
const changed = free => { if (state.days.length) return replan(state, free); };

// ---- pack -----------------------------------------------------------------------------------------------------------------
let justIn = '';
function packView() {
  if (!state.days.length) return '<div class="in page"><h1>Pack</h1><p>Enter your trip first and this list fills itself.</p><div class="btns"><a class="btn" href="#trip">Enter my trip</a></div></div>';
  if (state.trip.home) return '<div class="in page"><h1>Pack</h1><p>This is a week at home, so there is nothing to pack.</p><div class="btns"><a class="btn" href="#plan">Plan a trip</a></div></div>';
  const worn = wornOn(state.days), clothes = [...state.items.filter(i => worn.has(i.id) || state.ticks[i.id]), ...wants()], total = clothes.length + state.extras.length, inBag = clothes.filter(i => state.ticks[i.id]), done = inBag.length + state.extras.filter(x => state.ticks[x.id]).length, half = Math.ceil(clothes.length / 2);
  const side = l => l.map(i => `<button data-out="${esc(i.id)}" class="${i.id === justIn ? 'new' : ''}" aria-label="Take ${esc(i.name)} out">${pic(i)}</button>`).join(''), on = i => (worn.get(i.id) || []).map(short);
  const first = [...new Set(state.days[0].looks[0].wear)].map(byId).filter(Boolean).map(i => i.id), row = (i, img, small) => `<label><input type="checkbox" id="t-${esc(i.id)}" data-tick="${esc(i.id)}" ${state.ticks[i.id] ? 'checked' : ''}>${img}<span>${esc(i.name)}${i.n > 1 ? ` × ${i.n}` : ''}${small ? `<small>${esc(small)}</small>` : ''}</span></label>`;
  return `<div class="in page"><div class="top-row"><div><h1>${done === total ? 'All packed.' : `${done} of ${total} packed`}</h1><p class="soft">Tick a piece and it lands in the case.</p></div></div>
    <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" aria-label="Packed"><i style="width:${done / total * 100}%"></i></div>
    <div class="case"><div class="halves"><div class="half">${side(inBag.slice(0, half)) || '<p>Empty so far</p>'}</div><div class="half">${side(inBag.slice(half)) || '<p>Room for more</p>'}</div></div></div>
    <div class="cols"><section><h2>Clothes</h2><ul class="ticks">${clothes.map(i => `<li>${row(i, `<span class="th">${i.img ? pic(i) : `<i style="background:${esc(i.color)}"></i>`}</span>`, `${on(i).length ? `Wear ${list(on(i))}` : i.want ? 'As needed' : 'In the bag, but no outfit uses it now'}${first.includes(i.id) ? '. Wear it on the way' : ''}${i.want ? '. Not in your wardrobe yet' : ''}`)}</li>`).join('')}</ul></section>
    <section><h2>Everything else</h2><ul class="ticks">${state.extras.map(x => `<li>${row(x, '', x.note)}<button class="x" data-drop="${esc(x.id)}" aria-label="Remove ${esc(x.name)}">${CROSS}</button></li>`).join('')}</ul>
      <form class="addrow" id="extra"><input type="text" id="extra-name" maxlength="60" placeholder="Add something" aria-label="Add something to the list"><button class="btn">Add</button></form></section></div></div>`;
}

// ---- router -----------------------------------------------------------------------------------------------------------------
const VIEWS = { trip: tripView, plan: formView, wardrobe: wardrobeView, pack: packView }, route = () => (VIEWS[location.hash.slice(1)] && !(SEED && location.hash === '#plan') ? location.hash.slice(1) : 'trip');
let shown = '';
function render() {
  const r = route(), focus = document.activeElement?.id, x = $('.board')?.scrollLeft; if (shown === r && $('#trip') && $('#place') && document.activeElement?.closest('#trip') && !state.trip) return;
  main.innerHTML = VIEWS[r](); $$('.bar nav a').forEach(a => (a.hash === '#' + (r === 'plan' ? 'trip' : r) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (shown === r) { if (focus) document.getElementById(focus)?.focus({ preventScroll: true }); if (x && $('.board')) $('.board').scrollLeft = x; } else if (shown) scrollTo(0, 0); shown = r; justIn = '';
}
addEventListener('hashchange', () => { if (state && !/^#day-/.test(location.hash)) render(); }); // before the wardrobe has loaded there is nothing to show yet

// ---- adding clothes ------------------------------------------------------------------------------------------------------------
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That picture could not be opened.')); i.src = src; });
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
async function photoCanvas(file, max = 1100) { const url = URL.createObjectURL(file); try { const im = await picture(url), k = Math.min(1, max / Math.max(im.width, im.height)), c = canvas(Math.round(im.width * k), Math.round(im.height * k)); c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(url); } }
function choosePhotos(want) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = !want || want.n > 1;
  i.onchange = async () => { if (state.sample) { state = emptyState(); await commit(); } const files = [...i.files]; let n = 0; for (let k = 0; k < files.length; k++) { const got = await photoSheet(files[k], files.length > 1 ? `, ${k + 1} of ${files.length}` : '', want); if (got === 'stop') break; if (got) n++; } if (n) { changed(); await commit(); toast(`${plural(n, 'piece')} added`); } };
  i.click();
}
function polyMask(w, h, pts) { const m = canvas(w, h), g = m.getContext('2d', { willReadFrequently: true }); g.beginPath(); pts.forEach(p => g.lineTo(p.x, p.y)); g.closePath(); g.fill(); const d = g.getImageData(0, 0, w, h).data, hard = new Uint8Array(w * h); for (let i = 0; i < hard.length; i++) hard[i] = d[i * 4 + 3] > 127 ? 1 : 0; return featherMask(hard, w, h, 2); }
// Photos already added whose edges are still being cleaned in the background.
let tidying = 0; const tidyText = () => (tidying ? `Cleaning the edges of ${plural(tidying, 'photo')}. Keep this page open.` : ''), tidyNote = () => { const n = $('#tidying'); if (n) { n.hidden = !tidying; n.textContent = tidyText(); } };
async function later(id, c, job, pts, turn, waits) {
  tidying++; tidyNote();
  try { await Promise.all(waits); const { alpha } = await job.find(pts), out = finish(c, alpha, turn), i = byId(id); if (out && i) { await pics.put(id, { ...(await pics.get(id)), real: out.img }); if (!i.ironed) await useImg(i, out.img); } } catch { /* the first cut-out stays */ } finally { tidying--; tidyNote(); job.close(); }
}
// Keep the real cloth and the real shape. Only the light is evened and the creases calmed. An ironed picture gets the photo's own colours back instead.
function finish(c, alpha, turn, colour) {
  const w = c.width, h = c.height, im = c.getContext('2d').getImageData(0, 0, w, h); let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let i = 0; i < alpha.length; i++) { im.data[i * 4 + 3] = alpha[i]; if (alpha[i] > 60) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 - x0 < 8 || y1 - y0 < 8) return null; defringe(im.data, w, h); if (colour) colour(im.data); else im.data.set(press(im.data, w, h, 0.75)); const col = mainColour(im.data), m = canvas(w, h); m.getContext('2d').putImageData(im, 0, 0);
  const W = x1 - x0 + 1, H = y1 - y0 + 1, k = Math.min(1, 800 / Math.max(W, H)), q = turn % 2, o = canvas(Math.round((q ? H : W) * k), Math.round((q ? W : H) * k)), g = o.getContext('2d'); g.translate(o.width / 2, o.height / 2); g.rotate(turn * Math.PI / 2); if (!colour) g.filter = 'brightness(1.06)'; g.imageSmoothingQuality = 'high'; g.drawImage(m, x0, y0, W, H, -W * k / 2, -H * k / 2, W * k, H * k);
  return { img: o.toDataURL('image/webp', 0.88), color: col.hex, pattern: col.pattern, tall: o.height / o.width, cutOff: x0 < 3 || y0 < 3 || x1 > w - 4 || y1 > h - 4 };
}
async function photoSheet(file, count, want, item) {
  let c; try { c = await photoCanvas(file); } catch { toast(`${file.name} could not be opened. Try a JPG or PNG.`); return null; }
  const keep = item ? null : photoCanvas(file, 1600).then(k => toBlob(k, 'image/webp', 0.86)).catch(() => null), tools = await import('./cut.js'), job = tools.photo(c); let fine = null, sharp = false, pts = [{ x: c.width / 2, y: c.height * 0.3, keep: 1 }], mode = 'keep', alpha = null, turn = 0, out = null, round = 0, typed = !!(want || item), named = !!item, tool = 'wait';
  const f = sheet(item ? 'Fix the cut-out' : want ? `Add ${want.key && !want.want ? want.name : nm(want)}${count}` : `Add a piece${count}`, `<div class="edit"><figure><canvas id="photo" aria-label="Your photo. Tap the garment."></canvas><figcaption id="hint" role="status">Getting ready</figcaption><div class="meter" id="load"><i></i></div>
      <div class="chips tools" id="tools" hidden><label><input type="radio" name="mode" value="keep" checked><span>Tap to add</span></label><label><input type="radio" name="mode" value="cut"><span>Tap to remove</span></label><button type="button" id="undo">Undo</button><button type="button" id="trace">Trace by hand</button></div></figure>
      <figure><div class="prev" id="prev"><p>Your piece appears here</p></div><figcaption id="warn"></figcaption><p class="small soft" id="fine" role="status" hidden></p><div class="chips tools"><button type="button" id="turn">Turn it</button><button type="button" id="skip" hidden>Skip the cleaner edges</button></div></figure></div>${fields(item || { type: want?.type, color: want?.color, name: '' })}`, `<button type="submit" class="btn" value="ok" disabled>${item ? 'Save' : 'Add to wardrobe'}</button>`);
  const say = m => { $('#hint', f).textContent = m; }, v = $('#photo', f), ok = $('footer .btn', f), draw = () => { v.width = c.width; v.height = c.height; const g = v.getContext('2d'); g.drawImage(c, 0, 0);
    if (alpha) { const m = canvas(c.width, c.height), mg = m.getContext('2d'), d = mg.createImageData(c.width, c.height); for (let i = 0; i < alpha.length; i++) { d.data[i * 4] = 42; d.data[i * 4 + 1] = 10; d.data[i * 4 + 2] = 26; d.data[i * 4 + 3] = (255 - alpha[i]) * 0.72; } mg.putImageData(d, 0, 0); g.drawImage(m, 0, 0); }
    const r = c.width / 70; g.lineWidth = r / 2.5; if (mode === 'trace' && pts.length) { g.strokeStyle = '#ffc93c'; g.beginPath(); pts.forEach(p => g.lineTo(p.x, p.y)); g.closePath(); g.stroke(); } for (const p of pts) { g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fillStyle = mode === 'trace' || p.keep ? '#ffc93c' : '#fff'; g.fill(); g.strokeStyle = '#2a0a1a'; g.stroke(); if (!p.keep && mode !== 'trace') { g.beginPath(); g.moveTo(p.x - r / 2, p.y); g.lineTo(p.x + r / 2, p.y); g.stroke(); } } };
  const ready = () => { ok.disabled = !(out && f.type.value); $('#undo', f).disabled = !pts.length; };
  const show = () => { out = alpha && finish(c, alpha, turn); $('#prev', f).innerHTML = out ? `<img src="${out.img}" alt="Your piece, cut out">` : '<p>Your piece appears here</p>'; $('#warn', f).textContent = out?.cutOff ? 'Part of it is outside the photo. A new photo with the whole piece in frame will look better.' : ''; if (out) { if (!named) { $('#colour', f).value = out.color; $('#pattern', f).checked = out.pattern; } if (!typed && out.tall > 1.35) { const b = colourName(hexRgb(out.color)); f.type.value = ['blue', 'navy'].includes(b) ? 'jeans' : 'trousers'; } label(); } ready(); };
  const label = () => { if (!named && f.type.value) $('#name', f).value = autoName($('#colour', f).value, f.type.value); };
  const work = async () => { const me = ++round; if (mode === 'trace') { alpha = pts.length > 2 ? polyMask(c.width, c.height, pts) : null; draw(); return show(); } if (!pts.some(p => p.keep)) { alpha = null; draw(); return show(); } draw(); say('Cutting it out'); try { const m = await job.find(pts); if (me !== round) return; alpha = m.alpha; draw(); show(); say('If a part is missing, tap it. If the background got in, choose Tap to remove and tap that.'); } catch (e) { if (me === round) hand(e.message); } };
  const hand = m => { mode = 'trace'; tool = 'hand'; pts = []; alpha = null; round++; $('#fine', f).hidden = $('#skip', f).hidden = true; $('#load', f).hidden = true; const t = $('#tools', f); t.hidden = false; $$('label', t).forEach(l => { l.hidden = true; }); $('#trace', f).hidden = true; draw(); show(); say(`${m ? m + ' ' : ''}Tap around the edge of the piece, point by point.`); };
  draw(); ready();
  const end = new Promise(done => { let saved = false, handed = false;
    f.onsubmit = e => { if (e.submitter?.value !== 'ok') return; e.preventDefault(); if (!out) return; const it = Object.assign(item || { id: uid() }, readFields(f), { img: out.img }); delete it.ironed; if (!item) state.items.push(it);
      const put = (async () => { const had = item ? await pics.get(it.id) : { photo: await keep }; await pics.put(it.id, { ...had, real: out.img, at: Date.now() }); })().catch(() => toast('No room left on this device to keep the original photo.')); if (fine && !sharp && tool === 'tap') { handed = true; later(it.id, c, job, [...pts], turn, [fine, put]); } if (want) { for (const d of state.days) for (const l of d.looks) l.wear = l.wear.map(w => (w === want.id ? it.id : w)); state.wants = state.wants.filter(w => w.id !== want.id); if (state.ticks[want.id]) { state.ticks[it.id] = 1; delete state.ticks[want.id]; } } saved = true; dlg.close(); };
    dlg.addEventListener('close', () => { round++; if (!handed) job.close(); done(saved || 'stop'); }, { once: true }); });
  f.onchange = e => { const t = e.target; if (t.name === 'mode') { mode = t.value; return draw(); } if (t.id === 'name') { named = !!t.value.trim(); return; } if (t.name === 'type') typed = true; label(); ready(); };
  v.onpointerdown = e => { if (tool === 'wait') return; const r = v.getBoundingClientRect(); pts.push({ x: (e.clientX - r.left) / r.width * c.width, y: (e.clientY - r.top) / r.height * c.height, keep: mode === 'cut' ? 0 : 1 }); work(); };
  $('#undo', f).onclick = () => { pts.pop(); work(); }; $('#trace', f).onclick = () => hand(''); $('#turn', f).onclick = () => { turn = (turn + 1) % 4; show(); };
  // The edge model takes a while, so it works while the piece is being named. Its outline is swapped in when it is ready.
  const cleaner = async () => { if (!f.isConnected || tool !== 'tap' || !tools.strong()) return; const n = $('#fine', f), b = $('#skip', f), tell = t => { n.hidden = false; n.textContent = t; }; b.hidden = false; b.onclick = () => tools.skip(); tell('Cleaning the edges. You can carry on.');
    fine = job.fine(p => tell(p < 1 ? `Getting a better edge tool, first time only: ${Math.round(p * 109)} of 109 MB. You can carry on.` : 'Cleaning the edges. It can take a minute or two, and you can carry on.')); try { await fine; sharp = true; if (!f.isConnected || tool !== 'tap') return; await work(); b.hidden = true; tell('Edges cleaned.'); } catch { fine = null; n.hidden = b.hidden = true; } };
  if (SEED) hand(''); else (async () => { try { await job.look(p => { const b = $('#load i', f); if (b) b.style.width = p * 100 + '%'; say(p < 1 ? 'Downloading the cutting tool, first time only' : 'Looking at your photo'); }); if (!f.isConnected || tool === 'hand') return; tool = 'tap'; $('#load', f).hidden = true; $('#tools', f).hidden = false; await work(); } catch (e) { if (f.isConnected) hand(e.message); return; } cleaner(); })();
  return end;
}
function bareSheet(want) {
  if (state.sample) { state = emptyState(); commit(); }
  const f = sheet('Add without a photo', fields({ type: want?.type || 'tee', color: want?.color || '#f1f0ec' }), '<button type="submit" class="btn" value="ok">Add to wardrobe</button>');
  f.onsubmit = e => { if (e.submitter?.value !== 'ok') return; e.preventDefault(); state.items.push({ id: uid(), ...readFields(f), img: null }); dlg.close(); changed(); commit(); };
}
const wipePics = async () => { try { for (const id of await pics.ids()) await pics.drop(id); } catch { /* nothing was saved */ } };
// Gets the newest forecast. Only the days it really changes are planned again.
async function refresh(quiet) {
  const t = state.trip, id = t.from + t.place, dates = state.days.map(d => d.date);
  try {
    const w = await forecast(t.stops || [{ place: t.place, lat: t.lat, lon: t.lon, from: t.from }], dates); if (!state.trip || state.trip.from + state.trip.place !== id) return;
    const was = new Map(state.days.map(d => [d.date, d])), far = (a, b) => a.feel.some((v, h) => h > 5 && Math.abs(v - b.feel[h]) >= 2.5) || (a.rain >= 40) !== (b.rain >= 40), moved = w.days.filter(d => far(was.get(d.date), d) && d.date >= today()).map(d => d.date);
    state.days = w.days.map(d => ({ ...slimDay(d), looks: was.get(d.date).looks })); Object.assign(state.trip, { source: w.source, at: Date.now() }); const out = replan(state, moved); await commit(!(quiet && dlg.open));
    const say = out.length ? `The forecast changed, so ${list(out.map(d => day(d, { weekday: 'long' })))} ${out.length > 1 ? 'have' : 'has'} new outfits` : 'Forecast checked. Your outfits still work'; if (!quiet || out.length) toast(say);
  } catch (e) { if (!quiet) toast(e.message); }
}
// ---- actions ------------------------------------------------------------------------------------------------------------------------
const DO = {
  demo() { state = sampleState(); shown = ''; location.hash = '#trip'; commit(); scrollTo(0, 0); }, own() { state = emptyState(); location.hash = '#trip'; commit(); scrollTo(0, 0); $('#place')?.focus(); },
  add: () => choosePhotos(), bare: () => bareSheet(),
  refresh: () => refresh(), unit() { state.prefs.unit = units.f ? 'c' : 'f'; setUnits(state.prefs.unit); commit(); },
  async nextWeek() { const from = today(), dates = dateList(from, plusDays(from, 6)), t = state.trip; try { const w = await forecast([{ ...t, from }], dates); state = { ...state, trip: { ...t, from, to: dates.at(-1), text: '', source: w.source, at: Date.now() }, days: w.days.map(d => ({ ...slimDay(d), looks: [] })), events: [], about: {}, ticks: {} }; replan(); commit(); scrollTo(0, 0); } catch (e) { toast(e.message); } },
  async export() { const all = {}, text = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); }); try { for (const i of state.items) { const p = await pics.get(i.id); if (p) all[i.id] = { photo: p.photo ? await text(p.photo) : null, real: p.real, ironed: p.ironed }; } } catch { toast('The original photos could not be read, so this backup has the cut-outs only.'); } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...state, pics: all })], { type: 'application/json' })); a.download = 'pressed-wardrobe.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  import() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const raw = JSON.parse(await i.files[0].text()), next = clean(raw); await wipePics(); for (const x of next.items) { const p = Object.hasOwn(raw.pics || {}, x.id) ? raw.pics[x.id] : null, photo = safeImg(p?.photo), real = safeImg(p?.real), ironed = safeImg(p?.ironed); if (real || photo) await pics.put(x.id, { photo: photo?.startsWith('data:') ? await (await fetch(photo)).blob() : null, real: real || x.img, ironed, at: Date.now() }); } state = next; shown = ''; location.hash = '#trip'; await commit(); scrollTo(0, 0); toast('Wardrobe opened'); } catch (e) { toast(e instanceof SyntaxError ? 'This file is not a Pressed backup.' : e.message); } }; i.click(); },
  reset() { const f = sheet('Clear everything?', '<p>This removes your clothes, trip and list from this device. Save a backup first if you might want them.</p>', '<button type="button" class="btn" id="yes">Clear it</button>'); $('#yes', f).onclick = async () => { await wipePics(); hf.set(''); state = emptyState(); dlg.close(); location.hash = '#trip'; commit(); }; },
};
main.addEventListener('click', e => {
  const a = e.target.closest('a[data-day]'); if (a) { e.preventDefault(); $(a.hash)?.scrollIntoView({ behavior: 'smooth' }); return; }
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.do) DO[d.do](); else if (d.fill) choosePhotos(byId(d.fill)); else if (d.ask) choosePhotos(state.asks.find(a => a.key === d.ask)); else if (d.use) useIt(d.use.split(',')); else if (d.ideas) ideasSheet(...d.ideas.split(',').map(Number)); else if (d.doing) { const [x, y] = d.doing.split(','); doingSheet(+x, y === '' ? -1 : +y); } else if (d.free) { const [x, y] = d.free.split(','), dd = state.days[x]; change('Chosen for you', () => { delete dd.looks[y].keep; delete dd.looks[y].only; }, dd.date); } else if (d.skip) { state.skipped[d.skip] = 1; commit(); toast('OK. Your outfits already work without it.'); } else if (d.swap != null) { const [x, y, id] = d.swap.split(','); swapSheet(+x, +y, id); } else if (d.item) itemSheet(byId(d.item)); else if (d.out) { delete state.ticks[d.out]; commit(); } else if (d.drop) { state.extras = state.extras.filter(x => x.id !== d.drop); delete state.ticks[d.drop]; commit(); }
});
main.addEventListener('change', e => { const id = e.target.dataset.tick; if (!id) return; justIn = id; if (e.target.checked) state.ticks[id] = 1; else delete state.ticks[id]; commit(); });
main.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'trip') return submitTrip(e.target); const v = $('#extra-name').value.trim(); if (!v) return; $('#extra-name').value = ''; state.extras.push({ id: uid(), name: v, n: 1, own: true }); commit(); $('#extra-name').focus(); });
main.addEventListener('click', e => { const f = e.target.closest('#trip'); if (!f) return; if (e.target.id === 'more') { e.target.insertAdjacentHTML('beforebegin', stopRow()); const r = $$('.stop', f).at(-1), on = $('.on', r); on.min = $('#from', f).value; on.max = $('#to', f).value; $('.to', r).focus(); } const x = e.target.closest('.stop .x'); if (x) x.closest('.stop').remove(); });
main.addEventListener('change', e => { if (e.target.name !== 'home') return; const f = e.target.form, home = !!f.home.value; f.classList.toggle('home', home); for (const x of $$('.away input', f)) x.disabled = home; });
main.addEventListener('input', e => { if (e.target.classList.contains('to')) $('#which').hidden = true; if (e.target.id === 'place') { $('#which').hidden = true; const m = $('#manual'); if (m && !m.hidden) { m.hidden = true; $('#say').hidden = true; } } if (e.target.id === 'from' && e.target.value) { const to = $('#to'); to.min = e.target.value; if (to.value && to.value < e.target.value) to.value = e.target.value; } });
dlg.addEventListener('click', e => { if (e.target === dlg && !$('#photo', dlg)) dlg.close(); });

// ---- start -----------------------------------------------------------------------------------------------------------------------------
const DEMO = sampleState(), fromSeed = () => clean(structuredClone(SEED.state)), current = s => !SEED || s.rev === SEED.state.rev;
let stored = null; try { stored = await load(KEY); } catch { /* private browsing: the page still works */ }
try { state = stored && !(stored.sample && stored.v !== 2) && current(stored) ? { ...clean(stored), sample: !!stored.sample } : null; } catch { state = null; }
if (state) (async () => { const mine = new Set(state.items.map(i => i.id)); for (const id of await pics.ids()) if (!mine.has(id) && Date.now() - ((await pics.get(id))?.at || 0) > 864e5) await pics.drop(id); })().catch(() => {}); // pictures of pieces that are gone. Skipped when the saved wardrobe could not be read, so nothing is lost by mistake
state ||= SEED ? { ...fromSeed(), ticks: stored?.ticks || {} } : emptyState(); setUnits(state.prefs.unit); render();
if (!SEED && !state.sample && state.trip?.lat != null && state.trip.at && state.days.at(-1)?.date >= today() && Date.now() - state.trip.at > 3 * 36e5) refresh(true); // a saved trip keeps its forecast fresh by itself
if (SEED) push = await sync(remote => { const imgs = new Map(state.items.map(i => [i.id, i.img])), next = clean(remote); if (!current(next)) { state.ticks = next.ticks; commit(); return; } next.items.forEach(i => { i.img ||= imgs.get(i.id) || null; }); state = next; if (!dlg.open) render(); save(KEY, state).catch(() => {}); }, () => toast('Not synced right now. Your ticks are still saved on this device.'));

// Works offline once opened. The service worker also switches on threads, which makes cutting photos about twice as fast.
if (!SEED && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
