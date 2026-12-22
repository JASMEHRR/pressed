// Sends one cut-out garment to a free public Hugging Face Space and brings back an ironed picture.
// The Space runs a sped-up community build of Qwen Image Edit 2511. Qwen's own Space asks for more time per picture than free accounts are given, so it cannot be used here.
// Loaded only when someone taps Iron it. A token goes to huggingface.co and nowhere else: it is swapped for a one-day pass that opens this one Space.
export const SPACE = 'prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast';
export const PROMPT = 'the same garment as a perfectly ironed flat-lay product photo, no wrinkles, white background, soft shadow, keep the exact color, print and logo.';
const HF = 'https://huggingface.co/api/', HOST = `https://${SPACE.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.hf.space`, API = HOST + '/gradio_api', WAIT = 240000;
const BUSY = 'The free ironing tool is not answering right now. Your photo is safe. Try again in a few minutes.', NO = 'Hugging Face did not accept that token. Copy it again, or remove it to go without one.';
const fail = (text, kind) => Object.assign(new Error(text), { kind });

// Hugging Face hands out an anonymous pass even for a wrong token, so the token is checked by itself.
export async function checkToken(token, signal) {
  let r; try { r = await fetch(HF + 'whoami-v2', { headers: { Authorization: `Bearer ${token}` }, signal }); } catch { throw fail('Hugging Face could not be reached.', 'busy'); }
  if (r.status === 401 || r.status === 403) throw fail(NO, 'token'); if (!r.ok) throw fail(BUSY, 'busy');
}
async function pass(token, signal) {
  const [r] = await Promise.all([fetch(`${HF}spaces/${SPACE}/jwt`, { headers: { Authorization: `Bearer ${token}` }, signal }), checkToken(token, signal)]); if (!r.ok) throw fail(BUSY, 'busy');
  const p = await r.json(); if (!p.accessToken || !p.token) throw fail(BUSY, 'busy'); return p;
}
// Turns the Space's own error into one plain sentence.
export function explain(output, token) {
  const m = String(output?.error || ''), t = m.match(/try again in ([\d:]+)/i)?.[1]?.split(':').map(Number), h = t?.at(-3) || 0, min = Math.max(1, t?.at(-2) || 0);
  if (!/quota|gpu limit|runs limit|larger than the maximum/i.test(m)) return fail(BUSY, 'busy');
  return fail(`Today's free ironing is used up. ${t ? `It opens again in about ${h ? `${h} hour${h > 1 ? 's' : ''}` : `${min} minute${min > 1 ? 's' : ''}`}.` : 'Try again tomorrow.'}${token ? '' : ' A free token gives you more each day, see below.'}`, 'quota');
}
async function* events(body) {
  const read = body.getReader(), d = new TextDecoder(); let s = '';
  try { for (;;) { const { done, value } = await read.read(); if (done) return; s += d.decode(value, { stream: true }).replace(/\r/g, ''); let i; while ((i = s.indexOf('\n\n')) >= 0) { const line = s.slice(0, i).split('\n').find(l => l.startsWith('data:')); s = s.slice(i + 2); if (line) { let e = null; try { e = JSON.parse(line.slice(5)); } catch { /* a keep-alive line */ } if (e) yield e; } } } } finally { read.cancel().catch(() => {}); }
}
const dataUrl = async blob => { const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return `data:image/png;base64,${btoa(s)}`; };

// `blob` is a PNG of the cut-out on white. `say` gets short progress lines, `stop` is an AbortSignal.
export async function iron(blob, { token = '', say = () => {}, stop } = {}) {
  const job = new AbortController(), { signal } = job; let late = false; const clock = setTimeout(() => { late = true; job.abort(); }, WAIT); if (stop?.aborted) job.abort(); stop?.addEventListener('abort', () => job.abort(), { once: true });
  try {
    say('Sending the picture'); const p = token ? await pass(token, signal) : null, sign = p ? `__sign=${encodeURIComponent(p.token)}` : '';
    const ask = async (path, init = {}) => { const r = await fetch(path + (sign ? (path.includes('?') ? '&' : '?') + sign : ''), { ...init, credentials: 'omit', headers: { ...(p ? { Authorization: `Bearer ${p.accessToken}` } : {}), ...init.headers }, signal }); if (!r.ok) throw fail(BUSY, 'busy'); return r; };
    const fn = (await (await ask(HOST + '/config')).json()).dependencies?.find(x => x.api_name === 'edit_image'); if (!fn) throw fail(BUSY, 'busy');
    const session_hash = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    // pictures, prompt, style add-on (this one evens out shadows), seed, random seed, guidance, steps
    await ask(API + '/queue/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fn_index: fn.id, session_hash, data: [JSON.stringify([await dataUrl(blob)]), PROMPT, 'Studio-DeLight', 7, false, 1, 4] }) });
    for await (const e of events((await ask(`${API}/queue/data?session_hash=${session_hash}`)).body)) {
      if (e.msg === 'estimation') say(e.rank > 0 ? `Waiting in line, number ${e.rank + 1}` : 'Waiting for a free machine');
      else if (e.msg === 'process_starts') say('Ironing');
      else if (e.msg === 'process_completed') { const got = e.output?.data?.[0]?.image; if (!e.success || typeof got !== 'string' || !/^data:image\/(png|webp|jpeg);base64,/.test(got)) throw explain(e.output, token); return await (await fetch(got)).blob(); }
      else if (e.msg === 'unexpected_error' || e.msg === 'server_stopped') throw explain({ error: e.message }, token);
    }
    throw fail(BUSY, 'busy');
  } catch (e) { if (e.kind) throw e; if (stop?.aborted) throw fail('Stopped. Your photo is as it was.', 'stopped'); throw fail(late ? 'That took too long, so it was stopped. Try again in a few minutes.' : navigator.onLine === false ? 'You are offline. Ironing needs the internet.' : BUSY, 'busy'); } finally { clearTimeout(clock); }
}
