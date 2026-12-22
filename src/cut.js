// Talks to the two cutting workers. Loaded only when someone adds a photo.
function helper(file, sorry) {
  let w = null, n = 0; const wait = new Map();
  const stop = (why = 'Stopped.') => { w?.terminate(); w = null; const all = [...wait.values()]; wait.clear(); for (const j of all) j.no(new Error(why)); };
  const start = () => { w = new Worker(new URL(file, import.meta.url), { type: 'module' }); w.onerror = () => stop(sorry);
    w.onmessage = ({ data: d }) => { const j = wait.get(d.id); if (!j) return; if (d.p != null) return j.say?.(d.p); wait.delete(d.id); if (d.err) j.no(new Error(d.err)); else j.ok(d.ok); }; };
  return { stop, send: (msg, move = [], say) => { if (!w) start(); return new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no, say }); w.postMessage({ id, ...msg }, move); }); } };
}
const cut = helper('./cut-worker.js', 'The cutting tool could not start in this browser.'), edge = helper('./matte-worker.js', 'The edge tool could not run here.');
const FLAG = 'pressed-edge', WEEK = 7 * 864e5; let last = 0, live = 0, busy = 0, fails = 0, rest = 0;
const flag = v => { try { if (v) localStorage.setItem(FLAG, v); else localStorage.removeItem(FLAG); } catch { /* storage is off: no crash memory, nothing else lost */ } }, flagged = () => { try { return Date.now() - localStorage.getItem(FLAG) < WEEK; } catch { return false; } };
addEventListener('pagehide', () => { if (busy) flag(0); });

// The edge model needs about 2 GB of memory, so only computers run it. If a page died while it was working, that device leaves it alone for a week.
export const strong = () => fails < 2 && (busy > 0 || !flagged()) && self.crossOriginIsolated && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) && (navigator.deviceMemory ?? 8) >= 8 && !navigator.connection?.saveData;
export const skip = () => { fails = 2; edge.stop(); };
// Nothing to do for a while: hand the memory back.
const settle = () => { clearTimeout(rest); rest = setTimeout(() => { if (!busy) edge.stop(); if (!busy && !live) cut.stop(); }, 30000); };

async function outline(canvas, say) {
  busy++; flag(Date.now());
  try { const bitmap = await createImageBitmap(canvas), m = await edge.send({ bitmap }, [bitmap], say); fails = 0; return m; } catch (e) { fails++; throw e; } finally { busy--; if (!busy) flag(0); settle(); }
}
export function photo(canvas) {
  const key = ++last; let open = true, used = false; live++;
  return {
    async look(say) { used = true; const bitmap = await createImageBitmap(canvas); return cut.send({ key, bitmap }, [bitmap], say); },
    find: points => cut.send({ key, points }), // the outline of what was tapped, with the best edge known so far
    async fine(say) { const matte = await outline(canvas, say); if (open) await cut.send({ key, matte }, [matte.buffer]); }, // after this, find() uses the edge model's outline
    close() { if (!open) return; open = false; live--; if (used) { cut.send({ key, close: 1 }).catch(() => {}); settle(); } },
  };
}
