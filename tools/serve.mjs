#!/usr/bin/env node
// Play locally: node tools/serve.mjs  ->  http://localhost:8168
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
http.createServer((q, r) => { const f = path.join(R, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(e ? 'not found' : d); }); }).listen(8168, () => console.log('168 is at http://localhost:8168'));
