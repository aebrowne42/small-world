// Packs the game into one file, opens it like a friend would, and says how long that takes: node test-export.mjs
import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { SHOTS, check } from './play.mjs';
const { chromium } = createRequire('file:///C:/spritez/package.json')('playwright-core'), file = path.join(SHOTS, 'game.html');
console.log(execFileSync(process.execPath, ['pack.mjs', '../..', file], { cwd: import.meta.dirname }).toString().trim());
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), log = [];
page.on('console', (m) => log.push(`${m.type()}: ${m.text()}`)); page.on('pageerror', (e) => log.push(`error: ${e.stack}`)); page.setDefaultTimeout(30000);
const t0 = Date.now(); await page.goto(pathToFileURL(file).href); await page.waitForSelector('#ui:not(.loading) .tools'); console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} seconds`);
await page.click('[data-tool=homes]'); await page.mouse.move(520, 130); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.move(760, 230, { steps: 5 }); await page.waitForTimeout(60); await page.mouse.up(); await page.click('[data-speed="2"]'); await page.waitForFunction(() => Number(document.querySelector('[data-n=people]').textContent) > 5);
check(Number(await page.textContent('[data-n=people]')) > 0, `people move in: ${await page.textContent('[data-n=people]')}`); await page.screenshot({ path: path.join(SHOTS, 'export.png') });
const bad = [...new Set(log.filter((l) => /^(error|warning)/.test(l) && !/GPU stall|ReadPixels/.test(l)))]; check(!bad.length, `no errors ${bad.slice(0, 5).join('\n')}`); await browser.close();
