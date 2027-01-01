#!/usr/bin/env node
// Play locally: node tools/serve.mjs  ->  http://localhost:8168
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
http.createServer((q, r) => {
  const f = path.join(R, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'));
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { r.writeHead(404); return r.end('not found'); }
    const h = { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'accept-ranges': 'bytes' }, m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
    let a = 0, b = st.size - 1, code = 200;
    if (m && (m[1] || m[2])) {
      if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, st.size - +m[2]);
      if (a > b) { r.writeHead(416, { 'content-range': `bytes */${st.size}` }); return r.end(); }
      code = 206; h['content-range'] = `bytes ${a}-${b}/${st.size}`;
    }
    h['content-length'] = st.size ? b - a + 1 : 0; r.writeHead(code, h);
    if (q.method === 'HEAD' || !st.size) return r.end();
    fs.createReadStream(f, { start: a, end: b }).on('error', () => r.destroy()).pipe(r);
  });
}).listen(+process.env.PORT || 8168, () => console.log('168 is at http://localhost:' + (process.env.PORT || 8168)));
