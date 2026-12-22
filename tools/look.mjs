// Opens the site at three widths, uses it like a visitor, checks errors, sideways scroll and tap sizes, saves screenshots to out/look.
// Usage: node tools/look.mjs [folder] [tag]
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import { serve } from './serve.mjs';
const [root = '.', tag = 'site'] = process.argv.slice(2), s = await serve(root), b = await chromium.launch({ channel: 'chrome' }), priv = fs.existsSync(root + '/seed.js'); fs.mkdirSync('out/look', { recursive: true });
await Promise.all([[375, 812], [768, 1024], [1280, 800]].map(async ([w, h]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: w === 768 ? 'dark' : 'light' }), p = await c.newPage();
  p.on('pageerror', e => console.log(w, 'ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(w, 'CON', m.text())); p.on('response', r => r.status() >= 400 && console.log(w, r.status(), r.url()));
  const shot = async v => { await p.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); }); const bad = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('main button,main a,nav a,dialog[open] button')].filter(e => { const r = e.getBoundingClientRect(); return r.height && r.height < 43; }).map(e => e.textContent.slice(0, 20)), broken: [...document.images].filter(i => !i.naturalWidth).length })); if (bad.over > 0 || bad.small.length || bad.broken) console.log(w, v, JSON.stringify(bad)); await p.screenshot({ path: `out/look/${tag}-${v}-${w}.png`, fullPage: true }); };
  await p.goto(s.url); await p.waitForTimeout(900);
  if (!priv) { await shot('start'); await p.click('[data-do=demo]'); await p.waitForTimeout(500); }
  await shot('trip'); await p.locator('.look [data-swap]').first().click(); await p.waitForTimeout(300); await p.screenshot({ path: `out/look/${tag}-swap-${w}.png` }); await p.locator('dialog .x').click();
  await p.goto(s.url + '#wardrobe'); await p.waitForTimeout(400); await shot('wardrobe'); await p.locator('.piece').nth(1).click(); await p.waitForTimeout(300); await p.screenshot({ path: `out/look/${tag}-item-${w}.png` }); await p.locator('dialog .x').click();
  await p.goto(s.url + '#pack'); await p.waitForTimeout(400); for (let i = 0; i < 5; i++) await p.locator('.ticks input').nth(i).check(); await p.waitForTimeout(500); await shot('pack'); await p.reload(); await p.waitForTimeout(500); console.log(w, await p.locator('h1').textContent()); await c.close();
}));
await b.close(); s.close(); console.log('done');
