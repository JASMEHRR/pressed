import { drawGarment } from './garment.js';
import { mainColour, colourName, featherMask, press } from './image.js';
import { TYPES, ACTS, slotOf, planTrip, wornCount, leaveReason, essentials, dateList } from './planner.js';
import { SAMPLE_ITEMS, SAMPLE_TRIP, SAMPLE_DAYS } from './sample.js';
import { load, save, sync } from './store.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const main = $('#main'), dlg = $('#dlg'), uid = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const SEED = globalThis.PRESSED_SEED || null, KEY = SEED ? 'private' : 'state';
const HANGER = '<svg viewBox="0 0 88 58" aria-hidden="true"><path d="M44 30v-7a8 8 0 1 0-9-8M44 30 6 54h76z"/></svg>';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let state, push = null;

// ---- state -----------------------------------------------------------------
const sampleState = () => ({ v: 1, sample: true, trip: { ...SAMPLE_TRIP }, items: structuredClone(SAMPLE_ITEMS), days: structuredClone(SAMPLE_DAYS), gaps: null, extras: essentials(SAMPLE_DAYS), ticks: {} });
const emptyState = () => ({ v: 1, trip: { place: '', from: '', to: '' }, items: [], days: [], gaps: null, extras: [], ticks: {} });
const safeImg = s => (typeof s === 'string' && /^(data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+|img\/[\w-]+\.webp)$/.test(s) ? s : null);
const safeHex = (s, d = null) => (/^#[0-9a-f]{6}$/i.test(s) ? s : d);

// Anything read from a file or another device passes through here first.
function clean(s) {
  if (!s || !Array.isArray(s.items) || !Array.isArray(s.days)) throw new Error('This file is not a Pressed backup.');
  const items = s.items.filter(i => i && TYPES[i.type]).map(i => {
    const spec = { ...i.spec, type: i.type, color: safeHex(i.spec?.color, '#888888') };
    if (spec.print) spec.print = safeImg(spec.print);
    if (spec.stripes) spec.stripes = spec.stripes.map(c => safeHex(c, '#888888'));
    return { ...i, id: String(i.id), spec, img: safeImg(i.img) };
  });
  const ids = new Set(items.map(i => i.id));
  const days = s.days.filter(d => /^\d{4}-\d\d-\d\d$/.test(d?.date)).map(d => ({ ...d, looks: (d.looks || []).map(l => ({ ...l, wear: (l.wear || []).filter(w => ids.has(w)) })) }));
  const p = s.plan, txt = (v, n = 300) => (typeof v === 'string' ? v.slice(0, n) : ''), plan = p && typeof p === 'object' ? { intro: txt(p.intro), note: txt(p.note), leave: Object.fromEntries(Object.entries(p.leave || {}).map(([k, v]) => [k, txt(v)])) } : null;
  return { ...emptyState(), ...s, plan, items, days, extras: (s.extras || []).map(x => ({ id: String(x.id), name: String(x.name), n: +x.n || 1, note: x.note })), ticks: { ...s.ticks } };
}
async function commit(show = true) {
  if (show) render();
  try { await save(KEY, state); } catch { toast('This browser is not saving. Your changes last until you close the page.'); }
  push?.(state);
}
const words = () => SEED || state.plan; // hand-written notes that came with this wardrobe
const byId = id => state.items.find(i => i.id === id);
const packedIds = () => new Set(state.days.flatMap(d => d.looks.flatMap(l => l.wear)));
function replan() { const p = planTrip(state.items, state.days.map(({ looks, ...d }) => d)); state.days = p.days; state.gaps = p.gaps; state.plan = null; }
async function fillPictures() {
  for (const i of state.items) if (!i.img) { i.img = await draw(i.spec); render(); }
}
async function draw(spec) {
  const s = { ...spec };
  if (s.print) {
    const im = await picture(s.print), [x, y, w] = s.printAt || [390, 330, 220];
    s.details = c => { const h = w * im.height / im.width; c.drawImage(im, x, y, w, h); };
  }
  return drawGarment(s, 640).toDataURL('image/webp', 0.88);
}
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That picture could not be opened.')); i.src = src; });

// ---- shared bits -------------------------------------------------------------
let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.className = ''; }, 3600); }
const pic = i => (i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy"${i.missing ? ' class="ghost"' : ''}>` : '');
const day = (d, o) => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('en-IN', o); };
const temps = d => (d.hi == null ? '' : `${Math.round(d.lo)} to ${Math.round(d.hi)}°C`);
function sheet(title, body, foot = '') {
  dlg.innerHTML = `<form method="dialog" class="sheet"><header><h2 id="dlg-title">${esc(title)}</h2><button class="x" value="close" aria-label="Close" formnovalidate>×</button></header>${body}<footer>${foot}</footer></form>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; return $('form', dlg);
}

// ---- trip ----------------------------------------------------------------------
function tripView() {
  const ids = packedIds(), packed = state.items.filter(i => ids.has(i.id)), t = state.trip, n = state.days.length;
  const order = { layer: 0, top: 1, onepiece: 1, bottom: 2, shoes: 3, extra: 4 }, rail = (packed.length ? packed : state.items).filter(i => slotOf(i) !== 'shoes').sort((a, b) => order[slotOf(a)] - order[slotOf(b)]);
  const home = state.items.filter(i => !i.missing && !ids.has(i.id)).length;
  const head = state.sample ? ['Pack fewer clothes. Wear each one more.', 'Photograph what you own. Pressed turns each photo into a clean, ironed picture, plans every day of your trip, and tells you what to leave at home.']
    : n && packed.length ? [`${plural(n, 'day')} in ${t.place || 'your trip'}, ${plural(packed.length, 'piece')}`, words()?.intro || (home ? `${plural(home, 'piece')} can stay home. Tap anything to swap it.` : 'Everything you own has a job. Tap anything to swap it.')]
      : ['Your wardrobe, ready to plan', state.items.length ? 'Now add where you are going and when.' : 'Start by adding photos of your clothes.'];
  const gaps = state.gaps || {}, need = [gaps.top && plural(gaps.top, 'light top'), gaps.bottom && plural(gaps.bottom, 'pair') + ' of trousers', gaps.shoes && 'shoes', gaps.layer && 'a warm layer'].filter(Boolean);
  const note = words()?.note || (n && need.length ? `Still missing from your wardrobe for this trip: ${need.join(', ')}.` : '');
  return `<section class="hero"><div class="in"><h1>${esc(head[0])}</h1><p>${esc(head[1])}</p>
    <div class="btns"><button class="btn" data-do="${state.sample || !state.items.length ? 'mine' : n ? 'go-pack' : 'trip'}">${state.sample || !state.items.length ? 'Add my clothes' : n ? 'Start packing' : 'Plan a trip'}</button>
    ${state.sample ? '<button class="btn line" data-do="import">Open a saved wardrobe</button>' : ''}${n && !state.sample && !SEED ? '<button class="btn line" data-do="trip">Change trip</button>' : ''}</div>
    ${state.sample ? '<p class="small">These are real clothes on an example trip. Your photos never leave this device.</p>' : ''}</div>
    ${rail.length ? `<div class="rail" tabindex="0" aria-label="Clothes for this trip"><ul>${rail.map((i, k) => `<li class="hang" style="--i:${k}">${HANGER}<img src="${esc(i.img || '')}" alt="${esc(i.name)}"${i.missing ? ' class="ghost"' : ''}></li>`).join('')}</ul></div>` : '<div style="height:44px"></div>'}</section>
    ${note ? `<aside class="note"><div class="in"><p>${esc(note)}</p>${SEED ? '' : '<button class="btn" style="background:#2a0a1a;color:#fff" data-do="add">Add clothes</button>'}</div></aside>` : ''}
    ${state.days.map((d, di) => `<section class="day"><div class="in"><div class="dayhead"><h2>${esc(day(d.date, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2><p>${esc([temps(d), d.about].filter(Boolean).join(', '))}</p></div>
      <div class="looks">${d.looks.map((l, li) => look(l, di, li)).join('')}</div></div></section>`).join('')}`;
}
function look(l, di, li) {
  const w = l.wear.map(byId).filter(Boolean), at = i => `data-swap="${di},${li},${esc(i.id)}"`;
  return `<article class="look"><div class="flat${['', ' nolayer', ' two'][w.filter(i => slotOf(i) === 'layer').length > 1 ? 2 : w.some(i => slotOf(i) === 'layer') ? 0 : 1]}">${w.map(i => `<button class="${slotOf(i)}" ${at(i)} aria-label="Swap ${esc(i.name)}">${pic(i)}</button>`).join('')}</div>
    <time>${esc(l.when)}</time><h3>${esc(l.what)}</h3>${l.tip ? `<p class="small soft">${esc(l.tip)}</p>` : ''}<ul class="pieces">${w.map(i => `<li><button ${at(i)}>${esc(i.name)}</button></li>`).join('')}
    ${w.some(i => slotOf(i) === 'layer') ? '' : `<li><button data-swap="${di},${li},">Add a layer</button></li>`}</ul></article>`;
}
function swapSheet(di, li, id) {
  const l = state.days[di].looks[li], old = byId(id), slot = old ? slotOf(old) : 'layer', list = state.items.filter(i => slotOf(i) === slot && i.id !== id), ids = packedIds();
  const f = sheet(old ? `Swap ${old.name}` : 'Add a layer', list.length ? `<ul class="grid">${list.map(i => `<li><button type="button" class="piece" data-pick="${esc(i.id)}"><span class="pic">${pic(i)}</span><b>${esc(i.name)}</b><span class="small soft">${ids.has(i.id) ? 'Already packed' : 'Adds one piece to the bag'}</span></button></li>`).join('')}</ul>` : '<p>You have nothing else of this kind. Add more clothes in Wardrobe.</p>',
    old && ['layer', 'extra', 'shoes'].includes(slot) ? '<button type="button" class="btn line" data-pick="">Wear without it</button>' : '');
  f.onclick = e => { const b = e.target.closest('[data-pick]'); if (!b) return; l.wear = l.wear.filter(x => x !== id); if (b.dataset.pick) l.wear.unshift(b.dataset.pick); dlg.close(); commit(); };
}

// ---- wardrobe --------------------------------------------------------------------
function wardrobeView() {
  const worn = wornCount(state.days), n = state.days.length;
  return `<div class="in page"><div class="top-row"><div><h1>Wardrobe</h1><p class="soft">${state.sample ? 'Real clothes, photographed on a bed and ironed. Add yours to replace them.' : plural(state.items.length, 'piece')}</p></div><div class="btns"><button class="btn" data-do="${state.sample ? 'mine' : 'add'}">Add clothes</button></div></div>
    <ul class="grid">${state.items.map(i => `<li><button class="piece" data-item="${esc(i.id)}"><span class="pic">${pic(i)}</span><b>${esc(i.name)}</b><span class="small soft">${i.missing ? 'Not photographed yet' : !n ? esc(TYPES[i.type].label) : worn.get(i.id) ? `Worn on ${plural(worn.get(i.id), 'day')}` : 'Staying home'}</span></button></li>`).join('')}</ul>
    ${state.sample ? '' : `<div class="btns">${SEED ? '' : '<button class="btn line" data-do="export">Save a backup</button><button class="btn line" data-do="import">Open a backup</button><button class="btn line" data-do="reset">Clear everything</button>'}</div>`}</div>`;
}

// ---- pack ---------------------------------------------------------------------------
function packView() {
  const ids = packedIds(), worn = wornCount(state.days), clothes = state.items.filter(i => ids.has(i.id)), stay = state.items.filter(i => !ids.has(i.id) && !i.missing);
  if (!clothes.length) return '<div class="in page"><h1>Pack</h1><p>Plan a trip first and the bag fills itself.</p><div class="btns"><button class="btn" data-do="trip">Plan a trip</button></div></div>';
  const inBag = clothes.filter(i => state.ticks[i.id]), total = clothes.length + state.extras.length, done = inBag.length + state.extras.filter(x => state.ticks[x.id]).length, half = Math.ceil(clothes.length / 2);
  const side = list => list.map(i => `<button data-out="${esc(i.id)}" class="${i.id === justIn ? 'new' : ''}" aria-label="Take ${esc(i.name)} out">${pic(i)}</button>`).join('');
  const row = (i, img, small) => `<li><label><input type="checkbox" id="t-${esc(i.id)}" data-tick="${esc(i.id)}" ${state.ticks[i.id] ? 'checked' : ''}>${img}<span>${esc(i.name)}${small ? `<small>${esc(small)}</small>` : ''}</span></label>`;
  return `<div class="in page"><div class="top-row"><div><h1>${done === total ? 'Zip it. You are packed.' : `${done} of ${total} packed`}</h1><p class="soft">Tick a piece and it lands in the case.</p></div></div>
    <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" aria-label="Packed"><i style="width:${done / total * 100}%"></i></div>
    <div class="case"><div class="halves"><div class="half">${side(inBag.slice(0, half)) || '<p>Empty so far</p>'}</div><div class="half">${side(inBag.slice(half)) || '<p>Room for more</p>'}</div></div></div>
    <div class="cols"><section><h2>Clothes</h2><ul class="ticks">${clothes.map(i => row(i, pic(i), (i.missing ? 'From your cupboard. ' : '') + `Worn on ${plural(worn.get(i.id), 'day')}`) + '</li>').join('')}</ul></section>
    <section><h2>Everything else</h2><ul class="ticks">${state.extras.map(x => row(x, '', x.note) .replace('</span></label>', `${x.n > 1 ? ` × ${x.n}` : ''}</span></label>`) + `<button class="x" data-drop="${esc(x.id)}" aria-label="Remove ${esc(x.name)}">×</button></li>`).join('')}</ul>
      <form class="addrow" id="extra"><input type="text" id="extra-name" maxlength="60" placeholder="Add something" aria-label="Add something to the list"><button class="btn">Add</button></form></section></div>
    ${stay.length ? `<section style="display:grid;gap:12px"><h2>Leave at home</h2><ul class="ticks stay cols" style="gap:0 36px">${stay.map(i => `<li>${pic(i)}<span><b>${esc(i.name)}</b><small>${esc(words()?.leave?.[i.id] || leaveReason(i, clothes, state.days))}</small></span></li>`).join('')}</ul></section>` : ''}</div>`;
}

// ---- router ----------------------------------------------------------------------------
const VIEWS = { trip: tripView, wardrobe: wardrobeView, pack: packView };
const route = () => (VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'trip');
let shown = '', justIn = '';
function render() {
  const r = route(), focus = document.activeElement?.id, x = $('.rail')?.scrollLeft;
  main.innerHTML = VIEWS[r]();
  $$('.bar nav a').forEach(a => (a.hash === '#' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (shown === r) { main.classList.add('still'); if (focus) document.getElementById(focus)?.focus({ preventScroll: true }); if (x && $('.rail')) $('.rail').scrollLeft = x; } else { main.classList.remove('still'); if (shown) scrollTo(0, 0); }
  shown = r;
}
addEventListener('hashchange', render);

// ---- trip form ---------------------------------------------------------------------------
function tripSheet() {
  const t = state.trip, draft = new Map(state.days.map(d => [d.date, d]));
  const f = sheet('Your trip', `<div class="row"><label class="f">Where<input type="text" id="place" value="${esc(t.place)}" required maxlength="60" placeholder="City"></label><label class="f">First day<input type="date" id="from" value="${esc(t.from)}" required></label><label class="f">Last day<input type="date" id="to" value="${esc(t.to)}" required></label></div>
    ${SEED ? '' : '<div class="btns"><button type="button" class="btn line" id="wx">Fill in the weather</button><p class="small soft" id="wx-note" role="status"></p></div>'}<div class="days" id="days"></div>`, '<button type="submit" class="btn" value="ok">Plan my outfits</button>');
  const rows = () => {
    keep(); const list = f.from.value && f.to.value ? dateList(f.from.value, f.to.value) : [];
    $('#days', f).innerHTML = list.map(d => { const v = draft.get(d) || {}, acts = v.acts || ['walk']; return `<fieldset data-day="${d}"><legend>${esc(day(d, { weekday: 'long', day: 'numeric', month: 'short' }))}</legend><div class="chips">${Object.entries(ACTS).map(([k, a]) => `<label><input type="checkbox" value="${k}" ${acts.includes(k) ? 'checked' : ''}><span>${a.label}</span></label>`).join('')}</div>
      <div class="row" style="max-width:340px;margin-top:10px"><label class="f">Coldest °C<input type="number" class="lo" min="-40" max="50" value="${Math.round(v.lo ?? 15)}"></label><label class="f">Warmest °C<input type="number" class="hi" min="-40" max="55" value="${Math.round(v.hi ?? 25)}"></label></div></fieldset>`; }).join('') || '<p class="soft">Pick both dates, up to 31 days, and each day appears here.</p>';
  };
  const keep = () => $$('[data-day]', f).forEach(s => { const lo = +$('.lo', s).value, hi = +$('.hi', s).value; draft.set(s.dataset.day, { ...draft.get(s.dataset.day), date: s.dataset.day, lo: Math.min(lo, hi), hi: Math.max(lo, hi), acts: $$('.chips input:checked', s).map(i => i.value) }); });
  f.from.onchange = f.to.onchange = rows; rows();
  $('#wx', f)?.addEventListener('click', async e => {
    const say = m => { $('#wx-note', f).textContent = m; }; if (!f.place.value.trim() || !f.from.value || !f.to.value) return say('Fill in the place and both dates first.');
    e.target.disabled = true; say('Looking it up');
    try { const w = await weather(f.place.value.trim(), dateList(f.from.value, f.to.value)); keep(); for (const d of w.days) draft.set(d.date, { ...draft.get(d.date), ...d }); $('#days', f).innerHTML = ''; rows(); say(w.note); } catch (err) { say(err.message + ' You can type the temperatures yourself.'); }
    e.target.disabled = false;
  });
  f.onsubmit = e => {
    if (e.submitter?.value !== 'ok') return; e.preventDefault(); keep(); const list = dateList(f.from.value, f.to.value);
    if (!list.length) return toast('The last day is before the first day.');
    state.trip = { place: f.place.value.trim(), from: f.from.value, to: f.to.value }; state.days = list.map(d => { const { looks, about, ...v } = draft.get(d); return v; });
    replan(); const own = state.extras.filter(x => x.own); state.extras = [...essentials(state.days), ...own]; dlg.close(); location.hash = '#trip'; commit();
  };
}
async function weather(place, dates) {
  const get = async u => { const r = await fetch(u).catch(() => null); if (!r?.ok) throw new Error('The weather service did not answer.'); return r.json(); };
  const g = (await get('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(place))).results?.[0];
  if (!g) throw new Error(`Could not find ${place}.`);
  const [y, m, d] = dates.at(-1).split('-').map(Number), ahead = (new Date(y, m - 1, d) - Date.now()) / 864e5, live = ahead < 15 && ahead > -60, back = s => `${+s.slice(0, 4) - Math.max(1, y - new Date().getFullYear() + 1)}${s.slice(4).replace('-02-29', '-02-28')}`;
  const a = live ? dates[0] : back(dates[0]), b = live ? dates.at(-1) : back(dates.at(-1)), host = live ? 'https://api.open-meteo.com/v1/forecast' : 'https://archive-api.open-meteo.com/v1/archive';
  const j = await get(`${host}?latitude=${g.latitude}&longitude=${g.longitude}&daily=temperature_2m_max,temperature_2m_min${live ? ',precipitation_probability_max' : ''}&timezone=auto&start_date=${a}&end_date=${b}`);
  return { note: `${g.name}, ${g.country}. ${live ? 'Live forecast.' : 'Too far ahead for a forecast, so this is an earlier year on the same dates.'}`, days: dates.map((date, i) => ({ date, hi: j.daily.temperature_2m_max[i], lo: j.daily.temperature_2m_min[i], rain: j.daily.precipitation_probability_max?.[i] ?? 0 })).filter(x => x.hi != null && x.lo != null) };
}

// ---- adding clothes ---------------------------------------------------------------------------
const FABRICS = { plain: 'Smooth cotton', fleece: 'Fleece', heather: 'Melange', knit: 'Chunky knit', fineknit: 'Fine knit', denim: 'Denim', twill: 'Chino', cord: 'Corduroy', leather: 'Leather', nylon: 'Nylon' };
const USUAL = { tee: 'plain', polo: 'fineknit', shirt: 'twill', dress: 'plain', crew: 'fleece', vneck: 'fineknit', halfzip: 'heather', hoodie: 'fleece', jacket: 'denim', puffer: 'nylon', jeans: 'denim', trousers: 'twill', joggers: 'fleece', shorts: 'twill', shoes: 'plain', cap: 'twill' };
const NAMES = { fit: { straight: 'Straight', slim: 'Slim', baggy: 'Baggy', wide: 'Wide leg' } };
function choosePhotos() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true;
  i.onchange = async () => { const files = [...i.files]; for (let k = 0; k < files.length; k++) { const go = await editSheet(null, files[k], files.length > 1 ? ` (${k + 1} of ${files.length})` : ''); if (go === 'stop') break; } if (state.days.length && !SEED) { replan(); commit(); } };
  i.click();
}
async function photoCanvas(file) {
  const url = URL.createObjectURL(file);
  try { const im = await picture(url), k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(url); }
}
const rgbHex = a => '#' + a.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function sample(c, x, y) { // median of a small patch, so one crease or thread does not decide the colour
  const r = 9, x0 = Math.max(0, Math.min(c.width - 2 * r, x - r)), y0 = Math.max(0, Math.min(c.height - 2 * r, y - r)), d = c.getContext('2d').getImageData(x0, y0, 2 * r, 2 * r).data;
  return [0, 1, 2].map(k => { const v = []; for (let i = k; i < d.length; i += 4) v.push(d[i]); return v.sort((a, b) => a - b)[v.length >> 1]; });
}
function lift(rgb) { // indoor photos come out dim, so pale and mid colours are brightened a little
  const k = Math.min(1.16, 238 / Math.max(...rgb, 1)); return Math.max(...rgb) < 70 ? rgb : rgb.map(v => v * k);
}
function liftPrint(c, [x0, y0, x1, y1], cloth) {
  const w = Math.round(x1 - x0), h = Math.round(y1 - y0), k = Math.min(1, 360 / Math.max(w, h)), o = document.createElement('canvas'); o.width = Math.max(1, Math.round(w * k)); o.height = Math.max(1, Math.round(h * k));
  const g = o.getContext('2d'); g.drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height); const im = g.getImageData(0, 0, o.width, o.height), p = im.data;
  for (let i = 0; i < p.length; i += 4) { const lum = (p[i] + p[i + 1] + p[i + 2] - cloth[0] - cloth[1] - cloth[2]) / 3, hue = Math.hypot(p[i] - cloth[0] - lum, p[i + 1] - cloth[1] - lum, p[i + 2] - cloth[2] - lum); p[i + 3] = 255 * Math.max(0, Math.min(1, (Math.max(Math.abs(lum) * 0.8, hue * 1.5) - 36) / 26)); }
  g.putImageData(im, 0, 0); return o.toDataURL('image/webp', 0.9);
}
// The real photo: cut along the tapped outline, then creases and uneven light taken down.
function cutPhoto(c, pts) {
  const w = c.width, h = c.height, m = document.createElement('canvas'); m.width = w; m.height = h;
  const g = m.getContext('2d', { willReadFrequently: true }); g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fill();
  const hard = g.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h); for (let i = 0; i < mask.length; i++) mask[i] = hard[i * 4 + 3] > 127 ? 1 : 0;
  const im = c.getContext('2d').getImageData(0, 0, w, h), soft = featherMask(mask, w, h, 3); for (let i = 0; i < soft.length; i++) im.data[i * 4 + 3] = soft[i];
  im.data.set(press(im.data, w, h, 1.2)); g.clearRect(0, 0, w, h); g.putImageData(im, 0, 0);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys), W = Math.max(8, Math.max(...xs) - x), H = Math.max(8, Math.max(...ys) - y), k = Math.min(1, 640 / Math.max(W, H)), o = document.createElement('canvas');
  o.width = Math.round(W * k); o.height = Math.round(H * k); o.getContext('2d').drawImage(m, x, y, W, H, 0, 0, o.width, o.height); return o.toDataURL('image/webp', 0.9);
}
async function editSheet(item, file, count = '') {
  let photo = null;
  if (file) try { photo = await photoCanvas(file); } catch { toast(`${file.name} could not be opened. Try a JPG or PNG.`); return 'skip'; }
  const spec = item ? { ...item.spec } : { type: 'tee', color: '#888888', fabric: 'plain' };
  if (photo && !item) { const q = photo.width * 0.3, r = photo.height * 0.3; spec.color = mainColour(photo.getContext('2d').getImageData(q, r, photo.width - 2 * q, photo.height - 2 * r).data).hex; }
  let mode = photo ? 'cut' : 'color', pts = [], box = null, named = !!item, img = item?.img || null, turn = 0;
  const kinds = Object.entries(TYPES).map(([k, t]) => `<label><input type="radio" name="type" value="${k}" ${k === spec.type ? 'checked' : ''}><span>${t.label}</span></label>`).join('');
  const f = sheet(item ? item.name : 'Press this piece' + count, `<div class="edit">${photo ? '<figure><canvas id="photo"></canvas><figcaption id="hint"></figcaption></figure>' : ''}<figure><img class="prev" id="prev" alt="Clean picture of this piece"><figcaption>How it will look</figcaption></figure></div>
    ${photo ? `<fieldset><legend>Use the photo</legend><div class="chips">${[['cut', 'Cut out my photo'], ['color', 'Cloth colour'], ['stripe', 'Stripe colour'], ['print', 'Logo or print']].map(([k, l]) => `<label><input type="radio" name="mode" value="${k}" ${k === mode ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div><button type="button" class="btn line" id="undo" hidden>Undo last point</button></fieldset>` : ''}
    <fieldset><legend>What is it?</legend><div class="chips">${kinds}</div></fieldset>
    <div class="row"><label class="f">Fabric<select id="fabric">${Object.entries(FABRICS).map(([k, l]) => `<option value="${k}" ${k === spec.fabric ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f" id="fitbox">Fit<select id="fit">${Object.entries(NAMES.fit).map(([k, l]) => `<option value="${k}" ${k === spec.fit ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f">Colour<input type="color" id="colour" value="${esc(spec.color)}" style="width:100%;height:46px;border:0;background:none;padding:0"></label><label class="f">Name<input type="text" id="name" maxlength="40" value="${esc(item?.name || '')}"></label></div>`,
    `<button type="submit" class="btn" value="ok">${item ? 'Save' : 'Add to wardrobe'}</button>${item ? '<button type="button" class="btn line" id="del">Remove it</button>' : ''}${spec.stripes || spec.print || photo ? '<button type="button" class="btn line" id="plain">Remove stripes and print</button>' : ''}`);
  const hints = { cut: 'Tap around the edge of the piece, point by point. Skip this for a drawn version.', color: 'Tap the cloth to pick its colour.', stripe: 'Tap the second colour to make it striped.', print: 'Drag a box around the logo or print.' };
  const show = () => { const v = $('#photo', f); if (!v) return; v.width = photo.width; v.height = photo.height; const g = v.getContext('2d'); g.drawImage(photo, 0, 0); if (box) { g.lineWidth = 5; g.strokeStyle = '#ffc93c'; g.strokeRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); } if (pts.length) { g.lineWidth = 4; g.strokeStyle = g.fillStyle = '#ffc93c'; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.stroke(); for (const p of pts) { g.beginPath(); g.arc(...p, 8, 0, 7); g.fill(); } } $('#hint', f).textContent = hints[mode]; $('#undo', f).hidden = !pts.length; };
  const colourWord = () => { const h = spec.color; return colourName([1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))); };
  const refresh = async () => {
    const me = ++turn, bottom = ['jeans', 'trousers'].includes(spec.type); $('#fitbox', f).hidden = !bottom; if (!bottom) delete spec.fit; $('#colour', f).value = spec.color;
    if (!named) { const w = colourWord(), l = TYPES[spec.type].label; $('#name', f).value = w[0].toUpperCase() + w.slice(1) + ' ' + (l === 'T-shirt' ? l : l.toLowerCase()); }
    $('#prev', f).style.opacity = 0.45; await new Promise(r => setTimeout(r, 30)); if (me !== turn) return;
    if (spec.type === 'jacket') spec.collar = spec.fabric === 'leather' ? 'band' : 'point'; if (spec.type === 'puffer') spec.hood = true;
    const out = pts.length > 2 ? cutPhoto(photo, pts) : await draw(spec); if (me !== turn) return; img = out; $('#prev', f).src = out; $('#prev', f).style.opacity = 1;
  };
  show(); if (item && !file) { $('#prev', f).src = img || ''; $('#fitbox', f).hidden = !['jeans', 'trousers'].includes(spec.type); } else refresh();
  const keepOwn = item && !!item.fixed; // hand-made pictures stay unless the look is changed
  f.onchange = e => {
    const t = e.target; if (t.name === 'mode') { mode = t.value; return show(); }
    if (t.id === 'name') { named = !!t.value.trim(); return; }
    if (t.name === 'type') { spec.type = t.value; spec.fabric = USUAL[t.value]; $('#fabric', f).value = spec.fabric; } else if (t.id === 'fabric') spec.fabric = t.value; else if (t.id === 'fit') spec.fit = t.value; else if (t.id === 'colour') { spec.color = t.value; if (spec.stripes) spec.stripes[0] = t.value; }
    refresh();
  };
  const c = $('#photo', f);
  if (c) {
    const at = e => { const r = c.getBoundingClientRect(), k = Math.min(r.width / c.width, r.height / c.height), ox = (r.width - c.width * k) / 2, oy = (r.height - c.height * k) / 2; return [Math.max(0, Math.min(c.width, (e.clientX - r.left - ox) / k)), Math.max(0, Math.min(c.height, (e.clientY - r.top - oy) / k))]; };
    let start = null;
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); start = at(e); if (mode === 'print') return; if (mode === 'cut') { pts.push(start); show(); return refresh(); } const hex = rgbHex(lift(sample(photo, ...start))); if (mode === 'color') { spec.color = hex; if (spec.stripes) spec.stripes[0] = hex; } else spec.stripes = [spec.color, hex]; refresh(); };
    c.onpointermove = e => { if (!start || mode !== 'print') return; const p = at(e); box = [Math.min(start[0], p[0]), Math.min(start[1], p[1]), Math.max(start[0], p[0]), Math.max(start[1], p[1])]; show(); };
    c.onpointerup = () => { start = null; if (mode !== 'print' || !box) return; if (box[2] - box[0] < 12 || box[3] - box[1] < 12) { box = null; return show(); }
      const cloth = [1, 3, 5].map(i => parseInt(spec.color.slice(i, i + 2), 16)), lower = slotOf(spec) === 'bottom', w = lower ? 90 : Math.max(60, Math.min(300, (box[2] - box[0]) / photo.width * 850)); spec.print = liftPrint(photo, box, cloth); spec.printAt = lower ? [610, 300, w] : [500 - w / 2, 320, w]; refresh(); };
  }
  $('#undo', f)?.addEventListener('click', () => { pts.pop(); show(); refresh(); });
  $('#plain', f)?.addEventListener('click', () => { delete spec.stripes; delete spec.print; delete spec.printAt; box = null; show(); refresh(); });
  $('#del', f)?.addEventListener('click', () => { state.items = state.items.filter(i => i.id !== item.id); delete state.ticks[item.id]; for (const d of state.days) for (const l of d.looks) l.wear = l.wear.filter(w => w !== item.id); if (state.days.length && !SEED) replan(); dlg.close('gone'); commit(); toast(`${item.name} removed`); });
  return new Promise(done => {
    let saved = false;
    f.onsubmit = async e => {
      if (e.submitter?.value !== 'ok') return; e.preventDefault(); e.submitter.disabled = true;
      const name = $('#name', f).value.trim() || TYPES[spec.type].label, same = item && JSON.stringify(spec) === JSON.stringify(item.spec);
      const picOut = same ? item.img : (turn++, pts.length > 2 ? cutPhoto(photo, pts) : await draw(spec));
      const next = { ...(item || { id: uid() }), name, type: spec.type, spec, img: picOut, name2: same ? item.name2 : colourWord(), pattern: !!(spec.stripes || spec.print || (same && item.pattern)) };
      if (keepOwn && !same) delete next.fixed; if (pts.length > 2) next.fixed = true; delete next.missing;
      state.items = item ? state.items.map(i => (i.id === item.id ? next : i)) : [...state.items, next]; saved = true; if (item && item.type !== spec.type && state.days.length && !SEED) replan(); dlg.close(); await commit();
    };
    dlg.addEventListener('close', () => done(saved || item ? 'ok' : 'stop'), { once: true });
  });
}

// ---- actions --------------------------------------------------------------------------------------
const DO = {
  mine() { if (state.sample) state = emptyState(); location.hash = '#wardrobe'; commit(); choosePhotos(); },
  add: choosePhotos, trip() { if (!state.items.length) return DO.mine(); if (state.sample) toast('Planning with the clothes shown'); tripSheet(); }, 'go-pack'() { location.hash = '#pack'; },
  export() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })); a.download = 'pressed-wardrobe.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  import() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { state = clean(JSON.parse(await i.files[0].text())); location.hash = '#trip'; await commit(); scrollTo(0, 0); fillPictures(); toast('Wardrobe opened'); } catch (e) { toast(e instanceof SyntaxError ? 'This file is not a Pressed backup.' : e.message); } }; i.click(); },
  reset() { const f = sheet('Clear everything?', '<p>This removes your clothes, trip and list from this device. Save a backup first if you might want them.</p>', '<button type="button" class="btn" id="yes">Clear it</button>'); $('#yes', f).onclick = () => { state = sampleState(); dlg.close(); location.hash = '#trip'; commit(); }; },
};
main.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.do) DO[d.do](); else if (d.swap != null) { const [a, c, id] = d.swap.split(','); swapSheet(+a, +c, id); } else if (d.item) editSheet(byId(d.item)); else if (d.out) { delete state.ticks[d.out]; commit(); } else if (d.drop) { state.extras = state.extras.filter(x => x.id !== d.drop); delete state.ticks[d.drop]; commit(); }
});
main.addEventListener('change', e => { const id = e.target.dataset.tick; if (!id) return; justIn = id; if (e.target.checked) state.ticks[id] = 1; else delete state.ticks[id]; commit(); });
main.addEventListener('submit', e => { e.preventDefault(); const v = $('#extra-name').value.trim(); if (!v) return; $('#extra-name').value = ''; state.extras.push({ id: uid(), name: v, n: 1, own: true }); commit(); $('#extra-name').focus(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

// ---- start -------------------------------------------------------------------------------------------
const fromSeed = () => clean(structuredClone(SEED.state));
const current = s => !SEED || s.rev === SEED.state.rev;
let stored = null; try { stored = await load(KEY); } catch { /* private browsing: the page still works */ }
try { state = stored && !stored.sample && current(stored) ? clean(stored) : null; } catch { state = null; }
state ||= SEED ? { ...fromSeed(), ticks: stored?.ticks || {} } : sampleState();
render(); fillPictures();
if (SEED) push = await sync(remote => {
  const imgs = new Map(state.items.map(i => [i.id, i])), next = clean(remote);
  if (!current(next)) { state.ticks = next.ticks; commit(); return; }
  next.items.forEach(i => { const m = imgs.get(i.id); if (m && !i.img) { i.img = m.img; if (m.spec.print) i.spec.print = m.spec.print; } });
  state = next; if (!dlg.open) render(); save(KEY, state).catch(() => {}); fillPictures();
}, () => toast('Not synced right now. Your ticks are still saved on this device.'));

// Works offline once opened. Not inside the private Claude copy.
if (!SEED && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
