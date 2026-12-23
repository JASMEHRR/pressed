// Saves the wardrobe on this device. In a private copy with a synced store, also shares it across devices.
const DB = 'pressed', open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }); };
export const load = key => run('readonly', s => s.get(key));
export const save = (key, v) => run('readwrite', s => s.put(v, key));
export const drop = key => run('readwrite', s => s.delete(key));
// Many changes in one step: all of them, or none when something goes wrong. A value can also be worked out from what was there.
export const swap = (set, gone = []) => run('readwrite', s => { for (const [k, v] of set) if (typeof v === 'function') { const r = s.get(k); r.onsuccess = () => { const x = v(r.result); if (x) s.put(x, k); }; } else s.put(v, k); for (const k of gone) s.delete(k); return {}; });
export const wipe = () => run('readwrite', s => s.clear());
// Pictures behind the one on show: the photo as it was taken, its cut-out, and the ironed one. One record per piece, so nothing is ever lost by ironing.
export const pics = { get: id => load('pics:' + id), edit: (id, f) => swap([['pics:' + id, f]]), drop: id => run('readwrite', s => s.delete('pics:' + id)), ids: async () => (await run('readonly', s => s.getAllKeys())).filter(k => String(k).startsWith('pics:')).map(k => k.slice(5)) };

// Photos added by hand stay on the device that added them; only the built-in pictures and the plan are shared.
const slim = s => JSON.parse(JSON.stringify({ ...s, items: s.items.map(({ img, ...i }) => ({ ...i, img: img?.startsWith('data:') ? null : img })) }));
export async function sync(onRemote, onError) {
  const db = await globalThis.claude?.use?.('db').catch(() => null);
  if (!db) return null;
  const ref = db.doc('app/state'); let last = '', ready = false, timer, pending = null, busy = false;
  const push = async () => {
    if (busy || !pending) return;
    busy = true; const s = pending; pending = null; const text = JSON.stringify(slim(s));
    try { if (text !== last) { await ref.set({ json: text }); last = text; } } catch (e) { onError(e); }
    busy = false; if (pending) push();
  };
  ref.onSnapshot(snap => {
    if (snap.metadata?.fromCache) return;
    const text = snap.exists ? snap.data().json : ''; ready = true;
    if (text && text !== last && !pending && !busy) { last = text; try { onRemote(JSON.parse(text)); } catch (e) { onError(e); } }
    if (pending) push();
  }, onError);
  return s => { pending = s; clearTimeout(timer); timer = setTimeout(() => ready && push(), 500); };
}
