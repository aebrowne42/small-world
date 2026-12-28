// Opens the real game in Chrome without a window, with the real graphics card: import { game } from './play.mjs'
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const { chromium } = createRequire('file:///C:/spritez/package.json')('playwright-core');
/** Pictures go here, not into the game. */
export const SHOTS = process.env.SHOTS ?? path.join(os.tmpdir(), 'small-world'); fs.mkdirSync(SHOTS, { recursive: true });
const PORT = Number(process.env.PORT) || await serve();
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// With `steps` the test moves the clock itself: every step() is exactly one frame, however long a screenshot takes.
const CLOCK = `{ let list = [], now = 1000; window.requestAnimationFrame = (f) => { list.push(f); return list.length; }; performance.now = () => now; window.__step = (ms) => { now += ms; const all = list; list = []; for (const f of all) f(now); }; }`;
const DICE = (seed) => `{ let a = ${seed}; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }`;

// Says it out loud when the graphics card does not understand a piece of GLSL. Normally the thing is then simply not drawn.
const SHADERS = `{ const P = WebGL2RenderingContext.prototype, link = P.linkProgram, source = P.shaderSource; const text = new WeakMap(); P.shaderSource = function (s, t) { text.set(s, t); return source.call(this, s, t); };
  P.linkProgram = function (p) { link.call(this, p); if (!this.getProgramParameter(p, this.LINK_STATUS)) { const why = [this.getProgramInfoLog(p)]; for (const s of this.getAttachedShaders(p) ?? []) if (!this.getShaderParameter(s, this.COMPILE_STATUS)) { const info = this.getShaderInfoLog(s), lines = (text.get(s) ?? '').split('\\n'); why.push(info); for (const [, n] of info.matchAll(/ERROR: 0:(\\d+)/g)) why.push(n + ': ' + lines[n - 1]); } console.error('SHADER ' + why.join('\\n').slice(0, 1800)); } }; }`;

export async function game({ seed = Number(process.env.SEED ?? 1), width = 1600, height = 900, steps = true, before, scale = 1, size = 1 } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  page.setDefaultTimeout(4000);
  const log = [];
  page.on('console', (m) => log.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => log.push(`error: ${e.stack}`));
  // `size`: tries the game on a map that is so many times wider and deeper
  if (size > 1) await page.route('**/scripts/map.js', async (route) => { const r = await route.fetch(); route.fulfill({ response: r, body: (await r.text()).replace('COLS = 43, ROWS = 31', `COLS = ${42 * size + 1}, ROWS = ${30 * size + 1}`).replace('MAIN_ROW = 15', `MAIN_ROW = ${15 * size}`) }); });
  if (!process.env.PLAIN) await page.addInitScript(SHADERS);   // PLAIN=1: exactly as a player has it
  if (before) await page.addInitScript(before);
  if (steps) { await page.addInitScript(CLOCK); await page.addInitScript(DICE(seed)); }   // the same random numbers every time, so that a mistake can be found again
  const t0 = Date.now(), problems = () => log.filter((l) => /^(error|warning)/.test(l) && !/GPU stall|ReadPixels/.test(l));
  // Starts the game, or starts it again as if it had been closed: what was saved stays.
  const begin = async () => {
    await page.goto(`http://127.0.0.1:${PORT}/`);
    await page.evaluate(async () => { window.S = await import('/__spritez/index.js'); window.T = await import('three'); });
    const ready = () => page.evaluate(() => !document.querySelector('#ui').classList.contains('loading') && S.time.now > 0.05);
    for (let i = 0; i < 600 && !(await ready()); i++) { if (steps) await page.evaluate(() => __step(16)); await wait(30); }
  };
  await begin();
  // When a test stops half way, say what the game itself printed, and do not leave a browser behind.
  process.stdout.on('error', () => browser.close().catch(() => {}).then(() => process.exit(1)));      // somebody stopped reading, such as `| head`. Without this it would try to report that for ever
  process.on('uncaughtException', async (e) => { console.log(`STOPPED: ${String(e.stack).split('\n').slice(0, 4).join('\n')}`); console.log([...new Set(problems())].slice(0, 6).join('\n').slice(0, 2500)); await browser.close().catch(() => {}); process.exit(1); });
  return {
    browser, page, log, problems, begin, took: Date.now() - t0,
    /** n frames. `quick` leaves out drawing all but the last one, which is a lot faster. */
    step: (n = 1, ms = 1000 / 60) => page.evaluate(([n, ms]) => { for (let i = 0; i < n; i++) __step(ms); }, [n, ms]),
    run: (f, a) => page.evaluate(f, a),
    shot: async (name, options) => { await page.evaluate(() => { for (const a of document.getAnimations()) try { a.finish(); } catch { a.cancel(); } }); return page.screenshot({ path: path.join(SHOTS, `${name}.png`), ...options }); },
    close: async () => { const p = problems(); if (p.length) console.log(`${p.length} problem(s):\n` + [...new Set(p)].slice(0, 12).join('\n').slice(0, 6000)); await browser.close(); return p.length; },
  };
}
export const check = (ok, what) => { console.log(`${ok ? '  ok  ' : 'WRONG '} ${what}`); if (!ok) process.exitCode = 1; };
