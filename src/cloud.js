// The login: Google says who somebody is, and a private box in Firestore keeps what they have. Plain requests, no library.
import { CLOUD } from './config.js';

const WHO = 'https://identitytoolkit.googleapis.com/v1/accounts:', ROOT = `projects/${CLOUD.project}/databases/(default)/documents`, DATA = 'https://firestore.googleapis.com/v1/' + ROOT;
const SAY = { offline: 'No internet right now.', busy: 'The account is busy. It is tried again in a moment.', again: 'Please sign in again.', full: 'Your account is full. Remove trips or clothes you no longer need.', no: 'Your account could not be reached.', gone: 'This account no longer exists.' };
const fail = (kind, more) => Object.assign(new Error(SAY[kind]), { kind, ...more });
async function call(url, { body, pass, form } = {}) {
  let r; try { r = await fetch(url, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { ...(body ? { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' } : {}), ...(pass ? { Authorization: 'Bearer ' + pass } : {}) }, body: form ? new URLSearchParams(body).toString() : body && JSON.stringify(body), signal: AbortSignal.timeout(90000) }); } catch { throw fail('offline'); }
  const j = await r.json().catch(() => null); if (r.ok && j) return j; const e = [j].flat()[0]?.error || {}; throw fail(r.status === 429 || r.status >= 500 ? 'busy' : 'no', { status: r.status, code: e.status, word: String(e.message || e.error || '') });
}

// ---- who ----
const WAITING = 'pressed-signin', keep = { get: () => { try { return JSON.parse(localStorage.getItem(WAITING)); } catch { return null; } }, set: v => localStorage.setItem(WAITING, JSON.stringify(v)), drop: () => { try { localStorage.removeItem(WAITING); } catch { /* nothing was kept */ } } };
// Off to Google, in the same window. `why` is remembered, so the page knows what to do when the person comes back.
export async function leave(why, email) {
  const r = await call(`${WHO}createAuthUri?key=${CLOUD.key}`, { body: { providerId: 'google.com', continueUri: CLOUD.home + '/signin.html', authFlowType: 'CODE_FLOW', customParameter: email ? { login_hint: email } : { prompt: 'select_account' } } }), to = new URL(r.authUri), state = to.searchParams.get('state');
  if (to.origin !== 'https://accounts.google.com' || !state || !r.sessionId) throw fail('no'); keep.set({ session: r.sessionId, state, why, at: Date.now() }); location.assign(to.href);
}
// Back from Google. Only an answer to a question this browser asked in the last 20 minutes counts, so nobody can be signed in to somebody else's account by a link.
export async function back(url) {
  const w = keep.get(), u = new URL(url), q = new URLSearchParams(u.search || u.hash.slice(1)); keep.drop(); if (!w || q.get('state') !== w.state || Date.now() - w.at > 12e5 || u.origin !== CLOUD.home) return null; if (q.get('error')) return { why: w.why, left: true };
  const r = await call(`${WHO}signInWithIdp?key=${CLOUD.key}`, { body: { requestUri: url, sessionId: w.session, returnSecureToken: true } }); if (!r.idToken || !r.refreshToken || !r.localId) throw fail('no'); remember(r.localId, r.idToken, r.expiresIn); return { why: w.why, uid: r.localId, email: String(r.email || ''), name: String(r.displayName || ''), refresh: r.refreshToken };
}
// The pass for the next hour. The refresh token that makes a new one stays on the device.
let pass = null; const remember = (uid, id, secs) => { pass = { uid, id, until: Date.now() + (secs - 300) * 1000 }; return id; };
async function show(acc, fresh) {
  if (!fresh && pass?.uid === acc.uid && pass.until > Date.now()) return pass.id;
  try { const r = await call(`https://securetoken.googleapis.com/v1/token?key=${CLOUD.key}`, { form: true, body: { grant_type: 'refresh_token', refresh_token: acc.refresh } }); if (r.user_id !== acc.uid) throw fail('again'); acc.refresh = r.refresh_token || acc.refresh; return remember(acc.uid, r.id_token, r.expires_in); } catch (e) { throw /USER_NOT_FOUND/.test(e.word) ? fail('gone') : e.status === 400 ? fail('again') : e; }
}
// Google wants a login of the last few minutes before an account can be deleted. Both times come from Google, so a wrong clock on this device does not matter.
export async function recent(acc) { const t = await show(acc, true); try { const { iat, auth_time } = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return iat - auth_time < 240; } catch { return false; } }

// ---- what ----
const b64 = async buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); };
export const pack = async o => b64(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
export const unpack = async s => JSON.parse(await new Response(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
// One question with the pass. When Google says it ran out, a new one is fetched once.
const asker = acc => async (path, body) => { const go = async fresh => call(DATA + path, { body, pass: await show(acc, fresh) }); try { return await go(); } catch (e) { if (e.status === 401) return go(true).catch(e => { throw e.status === 401 ? fail('again') : e; }); throw e; } };
export function box(acc) {
  const mine = `/users/${acc.uid}`, name = k => `${ROOT}${mine}/pics/${k.slice(1)}`, ask = asker(acc), write = writes => ask(':commit', { writes });
  return {
    async pull() { const r = (await ask(':batchGet', { documents: [ROOT + mine] }))[0].found; return r ? { time: r.updateTime, doc: { ...(await unpack(r.fields.z.bytesValue)), v: +r.fields.v.integerValue } } : null; },
    async get(ids, say) { const got = new Map(); for (let i = 0; i < ids.length; i += 8) { say(`Getting your clothes: ${i} of ${ids.length}`); for (const { found: f } of await ask(':batchGet', { documents: ids.slice(i, i + 8).map(name) })) if (f) got.set('#' + f.name.split('/').at(-1), `data:${f.fields.t.stringValue};base64,${f.fields.b.bytesValue}`); } return got; },
    async send(list, say) { let k = 0; while (k < list.length) { say(`Saving your clothes: ${k} of ${list.length}`); const some = []; for (let n = 0; k < list.length && some.length < 40 && (!n || n + list[k][1].length < 3e6); k++) { const [id, src] = list[k], [, t, b] = /^data:([\w/]+);base64,(.+)$/.exec(src); n += src.length; some.push({ update: { name: name(id), fields: { t: { stringValue: t }, b: { bytesValue: b } } } }); } await write(some); } },
    // Only when nobody else has saved in between. Gives back null then.
    async commit(doc, time, gone) {
      const z = await pack(doc); if (z.length > 12e5) throw fail('full');
      try { const r = await write([{ update: { name: ROOT + mine, fields: { v: { integerValue: String(doc.v) }, z: { bytesValue: z } } }, currentDocument: time ? { updateTime: time } : { exists: false } }, ...gone.slice(0, 400).map(k => ({ delete: name(k) }))]); for (let i = 400; i < gone.length; i += 400) await write(gone.slice(i, i + 400).map(k => ({ delete: name(k) }))).catch(() => {}); return r.writeResults[0].updateTime || r.commitTime; } catch (e) { if (['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'NOT_FOUND', 'ABORTED'].includes(e.code)) return null; throw e; }
    },
  };
}
// The list goes first, so another device sees at once that the account is gone, and `begun` is told. Safe to start again when it stopped halfway. A login that is gone already counts as done.
export async function remove(acc, begun) {
  const mine = `/users/${acc.uid}`, ask = asker(acc); try { await ask(':commit', { writes: [{ delete: ROOT + mine }] }); await begun();
    for (;;) { const { documents: l } = await ask(`${mine}/pics?pageSize=200&mask.fieldPaths=t`); if (!l?.length) break; await ask(':commit', { writes: l.map(d => ({ delete: d.name })) }); }
    // "Sign in again" is only true when there still is a login. `recent` finds out, because a login that is gone gets no new pass.
    await call(`${WHO}delete?key=${CLOUD.key}`, { body: { idToken: await show(acc) } }).catch(async e => { if (!/CREDENTIAL_TOO_OLD|TOKEN_EXPIRED|INVALID_ID_TOKEN/.test(e.word)) throw e; await recent(acc); throw fail('again'); });
  } catch (e) { if (e.kind !== 'gone' && !/USER_NOT_FOUND/.test(e.word)) throw e; } pass = null;
}
export const forget = () => { pass = null; keep.drop(); };
