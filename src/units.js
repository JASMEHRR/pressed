// Temperatures and weights the way the reader counts them.
export const units = { f: false };
const US = /-(US|BS|BZ|KY|LR|PW|FM|MH)$/i;
export const setUnits = (choice, lang = globalThis.navigator?.language || '') => { units.f = choice ? choice === 'f' : US.test(lang); return units.f; };
export const num = t => Math.round(units.f ? t * 9 / 5 + 32 : t);
export const deg = t => `${num(t)}°`, degU = t => `${num(t)}°${units.f ? 'F' : 'C'}`, span = (a, b) => (num(a) === num(b) ? degU(a) : `${num(a)} to ${degU(b)}`);
export const toC = t => (units.f ? (t - 32) * 5 / 9 : t);
export const weight = g => (units.f ? `${(g / 453.6).toFixed(1)} lb` : `${(g / 1000).toFixed(1)} kg`);
