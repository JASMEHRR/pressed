// Talks to the cutting worker. Loaded only when someone adds a photo.
let w = null, n = 0; const wait = new Map();
function send(msg, move, progress) {
  if (!w) { w = new Worker(new URL('./cut-worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: d }) => { const j = wait.get(d.id); if (!j) return; if (d.p != null) return j.progress?.(d.p); wait.delete(d.id); if (d.err) j.no(new Error(d.err)); else j.ok(d.ok); };
    w.onerror = () => { for (const j of wait.values()) j.no(new Error('The cutting tool could not start in this browser.')); wait.clear(); w = null; }; }
  return new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no, progress }); w.postMessage({ id, ...msg }, move); });
}
export const look = async (canvas, progress) => { const bitmap = await createImageBitmap(canvas); return send({ bitmap }, [bitmap], progress); };
export const find = points => send({ points }, []);
