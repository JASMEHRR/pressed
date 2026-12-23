// Hour by hour weather from Open-Meteo: live forecast when close, the last three years' average when far away.
const get = async u => { const r = await fetch(u).catch(() => null); if (!r?.ok) throw new Error('The weather service did not answer.'); return r.json(); };
// The place search knows towns, not regions, so well-known regions point at their main town.
const REGIONS = { goa: ['Panaji, India', 15.49, 73.83], ladakh: ['Leh, India', 34.16, 77.58], kashmir: ['Srinagar, India', 34.08, 74.8], kerala: ['Kochi, India', 9.94, 76.26], meghalaya: ['Shillong, India', 25.57, 91.88], sikkim: ['Gangtok, India', 27.33, 88.61], coorg: ['Madikeri, India', 12.42, 75.74], spiti: ['Kaza, India', 32.23, 78.07], andaman: ['Port Blair, India', 11.67, 92.74], rajasthan: ['Jaipur, India', 26.92, 75.79], bali: ['Denpasar, Indonesia', -8.65, 115.22], maldives: ['Malé', 4.18, 73.51], hawaii: ['Honolulu, United States', 21.31, -157.86], iceland: ['Reykjavik', 64.15, -21.94] };
const flat = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
// Gives one place, or a list when the name fits several and none is clearly the one meant.
export async function findPlace(name) {
  const [typed, ...more] = name.split(',').map(s => s.trim()).filter(Boolean), area = REGIONS[flat(typed || '')];
  if (!typed) throw new Error('Enter a place.');
  if (area && more.every(m => flat(area[0]).includes(flat(m)))) return { name: typed, region: area[0], lat: area[1], lon: area[2] };
  const r = (await get('https://geocoding-api.open-meteo.com/v1/search?count=20&name=' + encodeURIComponent(typed))).results || [];
  const all = r.filter(p => more.every(m => [p.country, p.admin1, p.admin2, p.country_code].some(x => x && flat(x).includes(flat(m))))), exact = all.filter(p => flat(p.name) === flat(typed)), seen = new Set();
  const pick = (exact.length ? exact : all).sort((a, b) => (b.population || 0) - (a.population || 0)).filter(p => { const k = flat(p.name) + p.admin1 + p.country; return !seen.has(k) && seen.add(k); }).map(p => ({ name: p.name, region: [p.admin1, p.country].filter(x => x && x !== p.name).join(', '), lat: p.latitude, lon: p.longitude, people: p.population || 0 }));
  if (!pick.length) throw new Error(`Could not find ${name}. Try the nearest big town.`);
  return pick.length === 1 || (exact.length && pick[0].people > 10 * (pick[1].people || 1)) ? pick[0] : { choices: pick.slice(0, 6) };
}
const shift = (iso, years) => `${+iso.slice(0, 4) - years}${iso.slice(4).replace('-02-29', '-02-28')}`;
const cut = (j, n) => Array.from({ length: n }, (_, d) => { const s = k => (j.hourly[k] || []).slice(d * 24, d * 24 + 24); const wet = s('precipitation_probability').map(v => v ?? 0); return { feel: s('apparent_temperature'), temp: s('temperature_2m'), ...(wet.length === 24 ? { wet } : {}), rain: Math.max(0, ...s('precipitation_probability').filter(v => v != null)), mm: s('precipitation').reduce((a, b) => a + (b || 0), 0), wind: Math.max(0, ...s('wind_speed_10m')), uv: Math.max(0, ...s('uv_index').filter(v => v != null)) }; });
export async function weather(p, dates, now = new Date()) {
  const from = dates[0], to = dates.at(-1), ahead = (new Date(to + 'T12:00') - now) / 864e5, at = `latitude=${p.lat}&longitude=${p.lon}&timezone=auto`, base = 'temperature_2m,apparent_temperature,precipitation,wind_speed_10m';
  if (ahead < 15 && ahead > -60) { const j = await get(`https://api.open-meteo.com/v1/forecast?${at}&hourly=${base},precipitation_probability,uv_index&start_date=${from}&end_date=${to}`); return done(dates, cut(j, dates.length), 'Live forecast'); }
  const off = Math.max(1, +to.slice(0, 4) - now.getFullYear() + 1), ys = await Promise.all([0, 1, 2].map(k => get(`https://archive-api.open-meteo.com/v1/archive?${at}&hourly=${base}&start_date=${shift(from, off + k)}&end_date=${shift(to, off + k)}`)));
  const c = ys.map(j => cut(j, dates.length)), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  return done(dates, dates.map((_, d) => { const s = c.map(y => y[d]).filter(x => x.temp.length === 24); if (!s.length) return null; const avg = k => s[0][k].map((_, h) => mean(s.map(x => x[k][h]))); return { feel: avg('feel'), temp: avg('temp'), rain: Math.round(100 * s.filter(x => x.mm > 1).length / s.length), wind: mean(s.map(x => x.wind)), uv: 0 }; }), 'Usual weather, from the last 3 years on these dates');
}
// One trip, one or more places. On the day somebody moves on, the morning is still the old place and the afternoon the new one.
export async function forecast(stops, dates, now) {
  const legs = await Promise.all(stops.map(async (s, k) => { const next = stops[k + 1], ds = dates.filter(d => d >= s.from && (!next || d <= next.from)); if (!ds.length) throw new Error(`Check the date for ${s.place}.`); const w = await weather(s, ds, now); if (w.days.length !== ds.length) throw new Error('There is no weather data for some of these dates.'); return { ...w, s }; }));
  const days = dates.map(date => { const both = legs.map(l => [l.days.find(d => d.date === date), l.s.place]).filter(x => x[0]), [[a, from], b] = both; if (!b) return { ...a, ...(stops.length > 1 ? { at: from } : {}) };
    const mix = k => a[k] && b[0][k] ? [...a[k].slice(0, 13), ...b[0][k].slice(13)] : undefined, temp = mix('temp'), wet = mix('wet'), d = { ...b[0], temp, feel: mix('feel'), wet, rain: wet ? Math.max(...wet) : Math.max(a.rain, b[0].rain), uv: Math.max(a.uv, b[0].uv), hi: Math.max(...temp), lo: Math.min(...temp), via: from, at: b[1] }; if (!wet) delete d.wet; return d; });
  const kinds = [...new Set(legs.map(l => l.source))]; return { days, source: kinds.length === 1 ? kinds[0] : 'Live forecast for the first days, usual weather for the rest' };
}
const done = (dates, list, source) => ({ source, days: dates.map((date, i) => (list[i]?.temp.length === 24 && !list[i].temp.includes(null) ? { date, ...list[i], hi: Math.max(...list[i].temp), lo: Math.min(...list[i].temp) } : null)).filter(Boolean) });
// A plain day curve from a low and a high, for typed temperatures and the example.
export const curve = (lo, hi) => Array.from({ length: 24 }, (_, h) => { const t = h >= 6 && h <= 15 ? (1 - Math.cos((h - 6) / 9 * Math.PI)) / 2 : (1 + Math.cos(((h < 6 ? h + 24 : h) - 15) / 15 * Math.PI)) / 2; return +(lo + (hi - lo) * t).toFixed(1); });
