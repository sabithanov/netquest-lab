// A tiny static server for local use:  node tools/serve.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +process.argv[2] || 8123;
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.topo': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = p.endsWith(path.sep) ? p + 'index.html' : p;
  if (!f.startsWith(root) || f.includes(path.sep + '.git')) { r.writeHead(403).end(); return; }
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404).end('not found'); return; } r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); });
}).listen(port, '127.0.0.1', () => console.log(`NetQuest Lab: http://localhost:${port}/`));
