// Small static server for the checks. import { serve } from './serve.mjs'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const T = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.html': 'text/html', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
export async function serve(root, port = 0) {
  const s = http.createServer((q, r) => { const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/[\\/]$/, '/index.html')); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); r.setHeader('cross-origin-opener-policy', 'same-origin'); r.setHeader('cross-origin-embedder-policy', 'require-corp'); r.end(fs.readFileSync(f)); }).listen(port, '127.0.0.1');
  await new Promise(k => s.once('listening', k)); return { url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() };
}
