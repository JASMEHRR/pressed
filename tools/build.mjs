// Draws the sample clothes into img/. Needs Chrome. Usage: node tools/build.mjs
import { chromium } from 'playwright-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const s = http.createServer((q, r) => { if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<body>'); } const f = path.join(root, path.normalize(q.url)); if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', 'text/javascript'); r.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1');
await new Promise(k => s.once('listening', k));
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage(); await p.goto(`http://127.0.0.1:${s.address().port}/`);
const out = await p.evaluate(async () => { const { drawGarment } = await import('/src/garment.js'), { SAMPLE_ITEMS } = await import('/src/sample.js'); return SAMPLE_ITEMS.map(i => [i.img, drawGarment(i.spec, 640).toDataURL('image/webp', 0.88)]); });
fs.mkdirSync(path.join(root, 'img'), { recursive: true }); fs.mkdirSync(path.join(root, 'fonts'), { recursive: true });
for (const [f, d] of out) fs.writeFileSync(path.join(root, f), Buffer.from(d.split(',')[1], 'base64'));
for (const [a, c] of [['familjen-grotesk', 'familjen'], ['figtree', 'figtree']]) { const d = path.join(root, 'node_modules/@fontsource-variable', a); fs.copyFileSync(path.join(d, `files/${a}-latin-wght-normal.woff2`), path.join(root, `fonts/${c}.woff2`)); fs.copyFileSync(path.join(d, 'LICENSE'), path.join(root, `fonts/${c}-LICENSE.txt`)); }
await b.close(); s.close(); console.log(out.length, 'sample pictures');
