// Serves the game to a normal browser, the way the editor's Play button does. For testing only, and it only reads.
//   node serve.mjs          PORT, GAME and ENGINE can be set from outside. The tests start it by themselves.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

const here = import.meta.dirname;
const GAME = path.resolve(here, process.env.GAME ?? '../..'), ENGINE = path.resolve(here, process.env.ENGINE ?? 'C:/spritez/dist/engine');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', glb: 'model/gltf-binary', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', woff2: 'font/woff2' };
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Test</title><link rel="stylesheet" href="/__spritez/page.css">
<script type="importmap">{"imports":{"spritez":"/__spritez/index.js","three":"/__spritez/three.js"}}</script></head>
<body><canvas tabindex="0"></canvas><div id="ui"></div><script type="module" src="/__spritez/play.js"></script></body></html>`;
const SKIP = new Set(['.git', '.spritez', 'node_modules', 'export', '.vscode', '.claude']);

async function walk(dir, base = '') {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...await walk(path.join(dir, e.name), rel)); else out.push(rel);
  }
  return out;
}

const server = http.createServer(async (req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1);
  const send = (status, body, type = 'text/plain') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
  try {
    if (!rel) return send(200, PAGE, 'text/html');
    if (rel === 'favicon.ico') return send(204);
    if (rel === '__spritez/manifest.json') {
      const info = JSON.parse(await fs.readFile(path.join(GAME, 'project.json'), 'utf8'));
      return send(200, JSON.stringify({ name: info.name, startScene: process.env.SCENE ?? info.startScene, files: await walk(GAME) }), 'application/json');
    }
    const engine = rel.startsWith('__spritez/'), root = engine ? ENGINE : GAME, file = path.resolve(root, engine ? rel.slice(10) : rel);
    if (!file.startsWith(root + path.sep)) return send(403, 'No');
    send(200, await fs.readFile(file), TYPES[file.split('.').pop().toLowerCase()] ?? 'text/plain');
  } catch { send(404, 'Not found'); }
});

/** Starts it and returns its address. Port 0 is any that is free. */
export const serve = (port = 0) => new Promise((done) => { server.listen(port, '127.0.0.1', () => done(server.address().port)); });
if (process.argv[1] === import.meta.filename) console.log(`http://127.0.0.1:${await serve(Number(process.env.PORT) || 8322)} serves ${GAME}`);
else server.unref();
