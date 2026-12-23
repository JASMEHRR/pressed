// The login: the button in the header, its sheets, and when this device is compared with the account. Nobody has to use it.
// `dev` is what this page can do with the wardrobe, `page` is what the login may do to the page, and the rest are the page's own small tools.
import { leave, back, box, recent, remove, forget } from './cloud.js';
import { run } from './sync.js';
import { load, save, drop, wipe, pics } from './store.js';

const LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const FACE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.8-3.700 3.700-5.700 7.500-5.700s6.700 2 7.500 5.700"/></svg>';
// Google does not let anybody sign in from a page that is open inside another app.
const INSIDE = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|; wv\)/.test(navigator.userAgent), ABLE = 'CompressionStream' in window && 'locks' in navigator && !!AbortSignal.timeout;
const RETRY = [15e3, 6e4, 3e5, 9e5], DONE = 'Your account is deleted. What is on this device stays here', GONE = 'Your account was deleted. This device keeps its copy';
// What was on the page when somebody went to Google. Kept for this tab only, and taken out again on the way back, whichever way that is.
const HERE = 'pressed-page', here = { put: v => { try { sessionStorage.setItem(HERE, JSON.stringify(v)); } catch { /* then only what was typed is lost */ } }, take: () => { try { const v = JSON.parse(sessionStorage.getItem(HERE)); sessionStorage.removeItem(HERE); return v; } catch { return null; } } };

export async function account(dev, page, { $, sheet, dlg, toast, esc, plural, ago }) {
  let acc = await load('account').catch(() => null) || null, bad = null, note = '', at = -1, seen = 0, misses = 0, busy = null, more = false, waiting = false, timer;
  const lock = f => navigator.locks.request('pressed-account', f), ours = () => dlg.open && !!$('.mine', dlg), leaving = () => (ours() && $('[data-end]', dlg)?.dataset.end) || '', closed = () => new Promise(k => dlg.addEventListener('close', k, { once: true })), saved = () => at === dev.edits();
  const status = () => (busy ? note || 'Checking your account' : bad ? bad.text : waiting ? 'There is something new in your account. It shows up here when you finish what you are doing.' : saved() ? `Everything is saved. Checked ${ago(seen)}.` : 'Your last changes go up in a moment.');
  function show() {
    const b = $('#me'); b.hidden = false; b.className = `me${acc ? ' on' : ''}${bad ? ' alert' : ''}`; b.innerHTML = acc ? `<b>${esc([...(acc.email || '?')][0].toUpperCase())}</b>` : `${FACE}<span>Sign in</span>`; b.setAttribute('aria-label', acc ? `Your account${bad ? `. ${bad.text}` : ''}` : 'Sign in');
    const n = $('#me-now', dlg); if (n && acc) { n.textContent = status(); n.className = bad && !busy ? 'bad' : ''; } page.me(acc);
    if (bad?.kind === 'again' && !busy && dlg.open && $('#check', dlg)) mySheet(); // the open sheet gets the Google button
  }
  const soon = (ms = dev.slow() ? 2e4 : 2500) => { if (!acc) return; clearTimeout(timer); timer = setTimeout(sync, ms); if (ours()) show(); };

  // ---- keeping up ----
  // One comparison at a time, also across tabs. Gives back how it ended, or null when it did not work out.
  function sync() {
    clearTimeout(timer); if (busy) { more = true; return busy; } more = false; busy = lock(async () => {
      const a = await load('account'); if (!a?.uid) { if (acc) location.reload(); return null; } acc = a; let n = dev.edits(); show(); if (a.bye) { await finish(a, GONE); return 'gone'; }
      const end = await run({ acc: a, box: box(a), ask, say: t => { note = t; show(); }, dev: { ...dev, calm: () => dev.calm(ours()), keep: x => save('account', x), put: async x => { n = await dev.put(x); } } });
      if (end === 'no') { await over(); toast('Not signed in. Nothing was changed'); } else if (end === 'gone') await finish(a, GONE); else { bad = null; misses = 0; waiting = end === 'wait'; if (waiting) watch(); else { at = n; seen = Date.now(); } } return end;
    }).catch(async e => {
      if (e.kind === 'gone') { await lock(over); toast(GONE); return null; } const half = acc?.bye, text = half ? 'Your account is not fully deleted yet.' : e.kind ? e.message : e.name === 'QuotaExceededError' ? 'This device has no room left, so your wardrobe could not be updated.' : 'Your account could not be compared with this device.'; if (!e.kind) console.warn('account', e);
      bad = { kind: e.kind, text }; if (half ? misses < 4 : !['again', 'old', 'full'].includes(e.kind)) timer = setTimeout(sync, RETRY[Math.min(misses++, RETRY.length - 1)]); return null;
    }).finally(() => { busy = null; note = ''; if (more) soon(); show(); }); if (ours()) show(); return busy;
  }
  const over = async () => { await drop('account'); forget(); acc = bad = null; clearTimeout(timer); page.post(); };
  // Takes away what is left of an account. When that stops halfway it is remembered, and the next comparison carries on with it.
  const finish = async (a, text) => { await remove(a, () => save('account', acc = { ...a, bye: 1 })); await over(); toast(text); };
  // Something new waits until nobody is in the middle of something. This only looks at the page, so a forgotten tab asks the account nothing.
  const watch = () => { timer = setTimeout(() => { if (!acc) return; if (!document.hidden && !leaving() && dev.calm(ours())) sync(); else watch(); }, 1500); };
  const count = d => { const l = Object.values(d.w), n = l.reduce((k, s) => k + s.items.length, 0), t = l.reduce((k, s) => k + !!s.trip + s.trips.length, 0); return [n && plural(n, 'piece'), t && plural(t, 'trip')].filter(Boolean).join(' and ') || 'a packing list'; };
  async function ask(mine, theirs) {
    for (;;) {
      while (dev.held() || (dlg.open && !ours())) await (dlg.open ? closed() : new Promise(k => setTimeout(k, 300))); const end = leaving(); if (end) return end === 'out' ? false : null; // somebody who is signing out is not asked any more, and nothing is put together. Somebody who is deleting is asked later, if there still is an account
      let yes = false; const f = sheet('Put them together?', `<div class="mine"><p>Your account has ${count(theirs)}. This device has ${count(mine)}.</p><p>Together means all of it, on this device and in your account. Nothing is removed.</p></div>`, '<button type="button" class="btn" id="yes">Put them together</button><button type="button" class="btn line" id="no">Not now</button>');
      $('#yes', f).onclick = () => { yes = true; dlg.close(); }; $('#no', f).onclick = () => dlg.close(); await closed(); if (yes || f.isConnected) return yes; // else something took its place, and it is asked again after that
    }
  }

  // ---- signing in ----
  const button = `<button type="button" class="google" id="google">${LOGO}<span>Continue with Google</span></button>`, google = button + '<p class="small" id="me-say" role="status"></p>';
  const tell = (t, no) => { const n = $('#me-say', dlg); if (n) { n.textContent = t; n.className = no ? 'small bad' : 'small'; } };
  const toGoogle = (f, why) => { const b = $('#google', f); if (b) b.onclick = async () => { b.disabled = true; tell('Opening Google'); try { here.put(page.leave()); await leave(why, acc?.email); } catch (e) { b.disabled = false; tell(e.kind ? e.message : 'This browser does not keep anything, so signing in cannot work here.', true); } }; };
  addEventListener('pageshow', e => { if (!e.persisted) return; here.take(); const b = $('#google', dlg); if (b) { b.disabled = false; tell(''); } }); // somebody came back without choosing an account
  function inSheet() {
    const stop = INSIDE ? 'Google does not allow signing in from inside another app. Open pressed-wardrobe.vercel.app in Chrome or Safari and sign in there.' : ABLE ? '' : 'This browser is too old for signing in. Update it, or use another one.';
    toGoogle(sheet('Your wardrobe on every device', `<div class="mine"><p>Sign in, and your clothes, trips and packing lists are on every phone and laptop you use.</p>${stop ? `<p class="bad">${stop}</p>` : google}<ul class="small"><li><b>Goes into your account:</b> the email address, name and profile picture Google passes on, the cut-out pictures of your clothes, your trips, plans and lists.</li><li><b>Stays on this device:</b> the full photos, with your room in them.</li></ul><p class="small soft">You can use Pressed without signing in. Everything then stays in this browser.</p></div>`), 'in');
  }
  function mySheet() {
    const f = sheet('Your account', `<div class="mine"><p>${esc(acc.email)}</p>${bad?.kind === 'again' ? `<p class="bad">Google wants you to sign in again. Until then, changes stay on this device.</p>${google}` : '<p id="me-now" role="status"></p>'}<p class="small soft">Your clothes, trips and lists are the same on every device you sign in on. The full photos, with your room in them, stay on the device that took them.</p></div>`, `${bad?.kind === 'again' ? '' : '<button type="button" class="btn line" id="check">Check now</button>'}<button type="button" class="btn line" id="out">Sign out</button><button type="button" class="link" id="bye">Delete my account</button>`);
    toGoogle(f, 'in'); const c = $('#check', f); if (c) { c.onclick = sync; sync(); } $('#out', f).onclick = outSheet; $('#bye', f).onclick = byeSheet;
  }

  // ---- signing out ----
  async function outSheet() {
    const f = sheet('Sign out here?', '<div class="mine" data-end="out"><p id="me-now" role="status"></p><p id="what"></p></div>', '<button type="button" class="btn" id="one" disabled>Sign out</button><button type="button" class="btn line" id="two" disabled>Keep a copy here</button>'); show();
    let end = await sync(); if (end && acc && !saved()) end = await sync(); if (!acc && f.isConnected) dlg.close(); if (!acc || !f.isConnected || !dlg.open) return; const safe = ['ok', 'new'].includes(end) && saved(), full = await photos(), [one, two] = [$('#one', f), $('#two', f)];
    $('#what', f).textContent = safe ? `Your wardrobe is taken off this device and is back when you sign in again.${full ? ' The full photos, with the room in them, are only on this device. They go too, unless you keep a copy here.' : ''}` : 'Your last changes are only on this device. Keep a copy here, so nothing is lost.';
    if (!safe) [one.textContent, two.textContent] = ['Sign out, keep a copy here', 'Sign out and clear this device']; one.onclick = () => out(safe); two.onclick = () => out(!safe); one.disabled = two.disabled = false;
  }
  const photos = async () => { try { for (const id of await pics.ids()) if ((await pics.get(id))?.photo) return true; } catch { /* nothing to lose then */ } return false; };
  async function out(clear) { try { await lock(async () => { if (clear) await wipe(); await over(); }); } catch { return toast('That did not work. Try again.'); } dlg.close(); if (clear) page.clear(); show(); toast(clear ? 'Signed out. This device is empty now' : 'Signed out. A copy stays on this device'); }

  // ---- deleting the account ----
  function byeSheet() {
    const f = sheet('Delete your account?', `<div class="mine" data-end="bye"><p>${acc.bye ? 'Everything saved in your account is already deleted. Only your login is left, with the email address, name and profile picture from Google.' : 'This deletes your login and everything saved in it: pictures, trips and lists. It cannot be undone.'}</p><p>What is on this device stays here.</p><p class="small" id="me-say" role="status"></p></div>`, '<button type="button" class="btn" id="yes">Delete my account</button>'), b = $('#yes', f);
    const again = () => { b.outerHTML = button; tell('To be sure it is you, Google asks you to sign in once more. After that you can delete it.'); toGoogle(f, 'delete'); };
    b.onclick = async () => {
      const a = acc; b.disabled = true; tell('Deleting'); clearTimeout(timer);
      try { if (!(await recent(a).catch(e => { if (e.kind === 'gone') return true; throw e; }))) return again(); await lock(() => finish(a, DONE)); if (f.isConnected) dlg.close(); show(); }
      catch (e) { if (acc?.bye) soon(15e3); if (e.kind === 'again') return again(); b.disabled = false; tell(`Not everything is deleted yet. ${e.kind ? e.message : ''} Press it again.`, true); }
    };
  }

  // ---- back from Google ----
  async function returned() {
    const was = here.take(); if (was) page.back(was); let url = null; try { url = sessionStorage.getItem('pressed-back'); sessionStorage.removeItem('pressed-back'); } catch { /* then nobody came back */ } if (!url) return false;
    let r; try { r = await back(url); } catch (e) { toast(`Signing in did not work. ${e.kind ? e.message : 'Try again.'}`); return false; } if (!r) { toast('That took too long. Try signing in again.'); return false; }
    if (r.left) { toast(r.why === 'delete' ? 'Nothing was deleted' : 'Not signed in'); return false; } const { why, ...who } = r, first = !acc;
    if (acc && acc.uid !== who.uid) { forget(); sheet('That is another Google account', `<p>This device is signed in as ${esc(acc.email)}. Sign out first to use ${esc(who.email)} here.</p>`); return false; }
    if (why === 'delete' && !acc) { forget(); return false; } try { await lock(async () => save('account', acc = { ...await load('account'), ...who })); } catch { acc = null; forget(); toast('This browser does not keep anything, so you cannot stay signed in here.'); return false; }
    page.post(); show(); if (why === 'delete') { if (acc.bye) await sync(); else byeSheet(); return true; } if (first) toast('Signed in. Looking into your account'); const end = await sync(); if (acc) toast(end ? (end === 'new' ? 'Signed in. Your wardrobe is here' : 'Signed in') : `Signed in. ${bad?.text || ''}`); return true;
  }

  addEventListener('online', () => soon(500)); document.addEventListener('visibilitychange', () => { if (!acc) return; if (!document.hidden) { if (Date.now() - seen > 15e3) soon(400); } else if (!saved() && !bad) sync(); });
  addEventListener('pointerdown', () => { if (acc && !busy && !bad && Date.now() - seen > 12e4) { seen = Date.now(); soon(1500); } }, { passive: true }); // a page that stayed open catches up when somebody uses it again
  $('#me').onclick = () => (!acc ? inSheet() : acc.bye ? byeSheet() : mySheet()); show(); returned().then(did => { if (!did) soon(600); });
  // Another tab signed in or out.
  const heard = async () => { const a = await load('account').catch(() => null); if (acc && !a) location.reload(); else if (a) { acc = a; show(); } };
  return { soon, heard, open: () => $('#me').click() };
}
