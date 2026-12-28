// Packs the game into one HTML file, the same way as "Export" in Spritez (app/exporter.mjs), but into the temp folder: node pack.mjs [game folder] [file]
import fs from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const HOME = 'C:/spritez', { build } = createRequire('file:///C:/spritez/package.json')('esbuild'), { fileKind, sceneProblem } = await import('file:///C:/spritez/engine/schema.js'), { mime } = await import('file:///C:/spritez/app/mime.mjs');
const root = path.resolve(import.meta.dirname, process.argv[2] ?? '../..'), out = path.resolve(process.argv[3] ?? path.join(os.tmpdir(), 'small-world', 'game.html')), SKIP = new Set(['.git', '.spritez', 'node_modules', 'export', '.vscode', '.claude']);
const walk = async (dir, base = '') => (await Promise.all((await fs.readdir(dir, { withFileTypes: true })).filter((e) => !SKIP.has(e.name)).map((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${base}${e.name}/`) : [`${base}${e.name}`])))).flat();
const files = await walk(root), json = {}, assets = {}, scripts = new Set(), info = JSON.parse(await fs.readFile(path.join(root, 'project.json'), 'utf8'));
for (const f of files) {
  const kind = fileKind(f), full = path.join(root, f);
  if (kind === 'scene' || kind === 'prefab') { json[f] = JSON.parse(await fs.readFile(full, 'utf8')); const problem = sceneProblem(json[f]); if (problem) throw new Error(`${f}: ${problem}`); for (const o of json[f].objects) for (const s of o.scripts ?? []) scripts.add(s.file); }
  else if (f.endsWith('.js')) { for (const [, s] of (await fs.readFile(full, 'utf8')).matchAll(/['"`](scripts\/[^'"`\n]+\.js)['"`]/g)) if (files.includes(s)) scripts.add(s); }
  else if (['model', 'image', 'audio', 'font'].includes(kind)) assets[f] = `data:${mime(f)};base64,${(await fs.readFile(full)).toString('base64')}`;
}
for (const s of scripts) if (!files.includes(s)) throw new Error(`A scene uses ${s}, which does not exist`);
const entry = `import { start } from ${JSON.stringify(`${HOME}/engine/exported.js`)};\nstart({ ${[...scripts].map((s) => `${JSON.stringify(s)}: () => import(${JSON.stringify(path.join(root, s))})`).join(', ')} });`;
const r = await build({ stdin: { contents: entry, resolveDir: HOME }, bundle: true, write: false, minify: true, format: 'iife', target: 'chrome110', logLevel: 'silent', legalComments: 'none', keepNames: true, alias: { spritez: `${HOME}/engine/index.js` }, nodePaths: [`${HOME}/node_modules`] });
const safe = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
await fs.mkdir(path.dirname(out), { recursive: true });
await fs.writeFile(out, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${info.name}</title>\n<style>${await fs.readFile(`${HOME}/engine/page.css`, 'utf8')}</style></head>\n<body><canvas tabindex="0"></canvas><div id="ui"></div>\n<script>window.SPRITEZ=${safe({ name: info.name, startScene: info.startScene, json, assets })}</script>\n<script>${r.outputFiles[0].text}</script></body></html>`);
console.log(`${out}: ${((await fs.stat(out)).size / 1e6).toFixed(1)} MB, ${Object.keys(assets).length} assets, scripts: ${[...scripts].join(', ')}`);
