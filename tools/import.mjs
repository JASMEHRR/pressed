// Opens a saved wardrobe file on a running copy of the site and checks it survives a reload and going offline.
// Usage: node tools/import.mjs <url> <file.json> [offline]
import { chromium } from 'playwright-core'; const [url, file, off] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome' });
for (const w of [375, 1280]) {
  const c = await b.newContext({ viewport: { width: w, height: 800 } }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CON', m.text()));
  await p.goto(url); await p.waitForTimeout(1500); await p.screenshot({ path: `out/look/site-${w}.png`, fullPage: true });
  const [f] = await Promise.all([p.waitForEvent('filechooser'), p.locator('[data-do=import]').first().click()]); await f.setFiles(file); await p.waitForTimeout(3500);
  const say = async t => console.log(w, t, await p.locator('h1').textContent(), '| images', await p.locator('main img').evaluateAll(e => e.filter(x => x.complete && x.naturalWidth).length), '| wide', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await say('opened:'); await p.reload(); await p.waitForTimeout(2000); await say('reloaded:'); await p.screenshot({ path: `out/look/mysite-${w}.png` });
  if (off) { await c.setOffline(true); await p.reload(); await p.waitForTimeout(1500); await say('offline:'); }
}
await b.close();
