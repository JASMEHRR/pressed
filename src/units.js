// Temperatures and weights the way the reader counts them.
export const units = { f: false };
const US = /-(US|PR|GU|VI|AS|MP|BS|BZ|KY|LR|PW|FM|MH)$/i;
// Many phones and laptops outside the US are set to US English, so the clock has to be in a place that counts in °F as well. UTC says nothing about the place.
const THERE = /^$|^(UTC|GMT|Etc\/|US\/|Africa\/Monrovia$)|^America\/(New_York|Detroit|Kentucky|Louisville|Indiana|Fort_Wayne|Knox_IN|Chicago|Menominee|North_Dakota|Denver|Shiprock|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Atka|Puerto_Rico|St_Thomas|Virgin|Nassau|Belize|Cayman)|^Pacific\/(Honolulu|Guam|Saipan|Pago_Pago|Samoa|Midway|Palau|Chuuk|Truk|Yap|Pohnpei|Ponape|Kosrae|Majuro|Kwajalein)$/;
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
export const setUnits = (choice, lang = globalThis.navigator?.language || '', place = zone()) => { units.f = choice ? choice === 'f' : US.test(lang) && THERE.test(place); return units.f; };
export const num = t => Math.round(units.f ? t * 9 / 5 + 32 : t);
export const deg = t => `${num(t)}°`, degU = t => `${num(t)}°${units.f ? 'F' : 'C'}`, span = (a, b) => (num(a) === num(b) ? degU(a) : `${num(a)} to ${degU(b)}`);
export const toC = t => (units.f ? (t - 32) * 5 / 9 : t);
export const weight = g => (units.f ? `${(g / 453.6).toFixed(1)} lb` : `${(g / 1000).toFixed(1)} kg`);
