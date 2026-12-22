// Saves the wardrobe on this device. In a private copy with a synced store, also shares it across devices.
const DB = 'pressed', open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }); };
export const load = key => run('readonly', s => s.get(key));
export const save = (key, v) => run('readwrite', s => s.put(v, key));

// Pictures are left out of the synced copy: each device redraws them from the description.
const slim = s => JSON.parse(JSON.stringify({ ...s, items: s.items.map(({ img, ...i }) => ({ ...i, img: img?.startsWith('data:') ? null : img, spec: { ...i.spec, print: undefined } })) }));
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
