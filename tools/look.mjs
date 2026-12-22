// Opens a built copy at three widths, checks for errors and sideways scroll, saves screenshots.
// Usage: node tools/look.mjs <folder> <tag> [photo to add]
import { chromium } from 'playwright-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const [root, tag, photo] = process.argv.slice(2), T = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.html': 'text/html', '.woff2': 'font/woff2' };
const s = http.createServer((q, r) => { const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/[\\/]$/, '/index.html')); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1');
await new Promise(k => s.once('listening', k)); const U = `http://127.0.0.1:${s.address().port}/`, b = await chromium.launch({ channel: 'chrome' }); fs.mkdirSync('out/look', { recursive: true });
for (const [w, h] of [[375, 812], [768, 1024], [1280, 800]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: w === 768 ? 'dark' : 'light' }), p = await c.newPage();
  p.on('pageerror', e => console.log(w, 'ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(w, 'CON', m.text())); p.on('response', r => r.status() >= 400 && console.log(w, r.status(), r.url()));
  for (const v of ['trip', 'wardrobe', 'pack']) {
    await p.goto(U + '#' + v); await p.waitForTimeout(v === 'trip' ? 6500 : 700);
    if (v === 'pack') for (let i = 0; i < 5; i++) await p.locator('.ticks input').nth(i).check();
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), small = await p.evaluate(() => [...document.querySelectorAll('main button,main a,nav a')].filter(e => { const r = e.getBoundingClientRect(); return r.height && r.height < 40; }).length);
    if (over > 0 || small) console.log(w, v, 'overflow', over, 'small targets', small);
    await p.waitForTimeout(500); await p.screenshot({ path: `out/look/${tag}-${v}-${w}.png`, fullPage: true });
  }
  if (photo && w !== 768) {
    await p.goto(U + '#trip'); await p.waitForTimeout(300); await p.reload(); await p.waitForTimeout(600);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('[data-do=mine]').first().click()]); await fc.setFiles(photo.split(','));
    for (let k = 0; k < photo.split(',').length; k++) {
      await p.waitForSelector('#photo'); await p.waitForTimeout(1500); const bb = await p.locator('#photo').boundingBox();
      for (const [a, z] of [[.3, .3], [.7, .3], [.7, .75], [.3, .75]]) await p.mouse.click(bb.x + bb.width * a, bb.y + bb.height * z); await p.waitForTimeout(900); await p.screenshot({ path: `out/look/${tag}-cut${k}-${w}.png` }); if (k) await p.locator('#undo').click(); if (!k) for (let n = 0; n < 4; n++) await p.locator('#undo').click(); await p.locator('.chips label', { hasText: 'Cloth colour' }).click();
      await p.locator('.chips label', { hasText: k ? 'Jeans' : 'Sweatshirt' }).click(); await p.mouse.click(bb.x + bb.width * 0.4, bb.y + bb.height * 0.6); await p.waitForTimeout(1300);
      if (!k) { await p.locator('.chips label', { hasText: 'Logo or print' }).click(); const z = await p.locator('#photo').boundingBox(), W = z.width, off = (W - W * 0.75) / 2; await p.mouse.move(z.x + W * 0.4, z.y + off + W * 0.75 * 0.262); await p.mouse.down(); await p.mouse.move(z.x + W * 0.585, z.y + off + W * 0.75 * 0.368, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(1500); }
      await p.screenshot({ path: `out/look/${tag}-edit${k}-${w}.png` }); await p.locator('.sheet footer .btn').first().click(); await p.waitForTimeout(1500);
    }
    console.log(w, 'items', await p.locator('.grid .piece').count(), await p.locator('.grid .piece b').allTextContents());
    await p.goto(U + '#trip'); await p.locator('[data-do=trip]').first().click(); await p.fill('#place', 'Lisbon'); await p.fill('#from', '2026-12-25'); await p.fill('#to', '2026-12-28'); await p.locator('#to').blur(); await p.waitForTimeout(200); await p.locator('#wx').click(); await p.waitForTimeout(4000);
    console.log(w, await p.locator('#wx-note').textContent(), await p.locator('[data-day] .hi').evaluateAll(e => e.map(x => x.value))); await p.screenshot({ path: `out/look/${tag}-tripform-${w}.png` });
    await p.locator('button[value=ok]').click(); await p.waitForTimeout(800); console.log(w, await p.locator('h1').textContent(), '|', await p.locator('.note p').textContent().catch(() => 'no note'));
    await p.reload(); await p.waitForTimeout(700); console.log(w, 'after reload:', await p.locator('h1').textContent());
  }
  await c.close();
}
await b.close(); s.close(); console.log('done');
