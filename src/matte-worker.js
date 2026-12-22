// Draws a very clean edge around the main thing in a photo. Runs BiRefNet lite on the visitor's own computer; the photo is never sent anywhere.
// Heavy: a 109 MB download the first time (kept afterwards) and about 2 GB of memory while it works, so cut.js only starts it on computers.
import * as ort from '../vendor/ort/ort.wasm.min.mjs';
const here = new URL('../vendor/', import.meta.url).href, S = 1024, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
const FILE = 'https://huggingface.co/onnx-community/BiRefNet_lite-ONNX/resolve/de15b22ba131738a16dff04aab8bdf8dc32e3ac1/onnx/model_fp16.onnx', SIZE = 114538221, SHA = 'd39b897ceb16ae654c1731f3dba0cf9b368d9cae74b5a57459b455cc8bfec402';
ort.env.wasm.wasmPaths = here + 'ort/'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; ort.env.logLevel = 'error';
let net = null;

// The weights are too big for the site's own host, so they come from the model's page and are kept in this browser.
async function weights(say) {
  const box = await caches.open('birefnet-lite-1').catch(() => null), kept = await box?.match(FILE).catch(() => null);
  if (kept) { const b = new Uint8Array(await kept.arrayBuffer()); if (b.length === SIZE) return b; }
  const r = await fetch(FILE, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('The edge tool could not be downloaded.');
  const out = new Uint8Array(SIZE), read = r.body.getReader(); let n = 0; say(0);
  for (;;) { const { done, value } = await read.read(); if (done) break; if (n + value.length > SIZE) throw new Error('The edge tool did not arrive whole.'); out.set(value, n); n += value.length; say(Math.min(0.999, n / SIZE)); }
  const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', out))].map(v => v.toString(16).padStart(2, '0')).join(''); if (n !== SIZE || sum !== SHA) throw new Error('The edge tool did not arrive whole.');
  await box?.put(FILE, new Response(out)).catch(() => {}); // no room or a private window: it downloads again next time
  return out;
}
const ready = say => (net ||= weights(say).then(data => ort.InferenceSession.create(here + 'birefnet/graph.onnx', { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, externalData: [{ path: 'model_fp16.onnx', data }] })).catch(e => { net = null; throw e; }));

// The photo is squeezed to a square, as the model expects, and so is the answer: 0 to 255 for each pixel.
async function matte(bitmap, say) {
  const s = await ready(say), g = new OffscreenCanvas(S, S).getContext('2d', { willReadFrequently: true }), n = S * S, t = new Float32Array(3 * n), out = new Uint8Array(n); say(1);
  g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data;
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) t[j * n + i] = (d[i * 4 + j] / 255 - MEAN[j]) / STD[j];
  const got = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, S, S]) }), z = got[s.outputNames.at(-1)].data;
  for (let i = 0; i < n; i++) out[i] = 255 / (1 + Math.exp(-z[i])) + 0.5;
  for (const k in got) got[k].dispose?.();
  return out;
}
let queue = Promise.resolve();
self.onmessage = ({ data: { id, bitmap } }) => { queue = queue.then(async () => { try { const m = await matte(bitmap, p => self.postMessage({ id, p })); bitmap.close(); self.postMessage({ id, ok: m }, [m.buffer]); } catch (e) { self.postMessage({ id, err: e.message || String(e) }); } }); };
