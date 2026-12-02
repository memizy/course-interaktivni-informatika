// Browser test of the seminar's deck (pages/ai-pod-kapotou/index.html): the board and three
// phones (e2e/host-entry.ts, a stand-in ai.tokenize that cuts text into pieces of three
// characters). The class's words against the model, tokens of everybody's words, the
// temperature's sentences, the summary chosen by a poll, no errors on any slide.
//
// Run: `cd tools && node e2e/deck.e2e.mjs [--shots <dir>]` (Microsoft Edge must be installed).
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });

const out = mkdtempSync(join(tmpdir(), 'deck-e2e-'));
const built = spawnSync('bun', ['build', join(here, 'host-entry.ts'), '--outfile', join(out, 'host.js'), '--target', 'browser', '--define', 'process.env.NODE_ENV="production"'], { encoding: 'utf8', shell: process.platform === 'win32' });
if (built.status !== 0) throw new Error(`bun build failed: ${built.stderr || built.stdout}`);
const hostJs = readFileSync(join(out, 'host.js'), 'utf8');
const sdk = readFileSync(join(dirname(require.resolve('@memizy/plugin-sdk')), 'bundle/memizy-sdk.bundle.js'), 'utf8');
// A small map instead of the real one: four frames whose vectors are e0…e3 of the stand-in
// ai.embed (a text with "auto" is e3, anything else e0).
const testMap = { model: 'test', dim: 8, frames: [['01', 0, 0.1, 0.1], ['01', 2, 0.9, 0.1], ['02', 0, 0.1, 0.9], ['02', 2, 0.9, 0.9]],
  scales: Buffer.from(new Float32Array(4).fill(1 / 127).buffer).toString('base64'),
  data: Buffer.from(Int8Array.from({ length: 32 }, (_, i) => (i % 8 === Math.floor(i / 8) ? 127 : 0)).buffer).toString('base64') };
const html = readFileSync(resolve(here, '../../pages/ai-pod-kapotou/index.html'), 'utf8')
  .replace(/(<script type="application\/json" id="frame-map">)[\s\S]*?(<\/script>)/, (_, a, b) => a + JSON.stringify(testMap) + b);
const nt = JSON.parse(/<script type="application\/json" id="next-token">([\s\S]*?)<\/script>/.exec(html)[1]);

const browser = await chromium.launch({ channel: 'msedge' });
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` – ${detail}` : ''}`); };
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, name) }); };

const context = await browser.newContext({ viewport: { width: 2440, height: 1120 } });
await context.route('https://cdn.jsdelivr.net/npm/@memizy/**', (r) => r.fulfill({ body: sdk, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
await context.route('https://gh.memizy.com/**', (r) => r.fulfill({ status: 204, body: '' }));
await context.route('https://host.test/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="cs"><head><meta charset="utf-8"></head><body style="margin:0"><div id="app"></div><script>${hostJs.replace(/<\/script/g, '<\\/script')}</script></body></html>` }));

const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|204/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.goto('https://host.test/');
const players = [{ id: 'p1', name: 'Anna' }, { id: 'p2', name: 'Ben' }, { id: 'p3', name: 'Cyril' }];
await page.evaluate(([h, o]) => window.runGame(h, o), [html, { players, settings: {}, noSet: true }]);
const frame = (address) => page.frameLocator(`#dev-${address} iframe`);
const board = frame('board');
const [p1, p2, p3] = ['p1', 'p2', 'p3'].map(frame);
const next = async () => { await board.locator('.mz-pres-arrow').last().click(); await page.waitForTimeout(350); };
const send = async (p, text, button) => { await p.locator('input[name=w]').fill(text); await p.getByRole('button', { name: button }).click(); await page.waitForTimeout(250); };

try {
  await board.getByText('kapotou').first().waitFor({ timeout: 20000 });
  check('the title is on the board', true);
  await next(); // warmup
  await p1.getByRole('button', { name: 'Pořád' }).click();
  await next(); // guess
  await send(p1, 'Učí!', 'Odeslat');
  await send(p2, 'učí', 'Odeslat');
  await send(p3, 'počítá se', 'Odeslat');
  await page.waitForTimeout(400);
  const cls = await board.locator('#class-bars').innerText();
  check('the class\'s words are counted (case, punctuation, one word)', /učí\s*2/.test(cls) && /počítá\s*1/.test(cls), cls.replace(/\s+/g, ' '));
  check('a phone shows what it sent', (await p1.locator('body').innerText()).includes('Poslali jste: učí'));
  if (nt) {
    await board.getByRole('button', { name: 'Ukázat model' }).click();
    await page.waitForTimeout(400);
    check('the model\'s probabilities show after the click', (await board.locator('#model-bars .bar').count()) > 0);
  }
  await shot(page, 'deck-1-guess.png');
  await next(); // only
  await next(); // tokens
  await page.waitForTimeout(600);
  check('the examples are cut into tokens on the board', (await board.locator('#tok-examples .row').count()) === 3);
  await send(p1, 'abcdefgh', 'Rozsekat');
  await page.waitForTimeout(600);
  check('a phone sees its word in tokens', (await p1.locator('body').innerText()).includes('3 tokenů'));
  check('the board ranks the class\'s words by tokens', (await board.locator('#tok-class').innerText()).includes('Anna'));
  await shot(page, 'deck-2-tokens.png');
  await next(); // strawberry
  await p2.getByRole('button', { name: '3' }).click();
  await page.waitForTimeout(500);
  check('strawberry\'s tokens show after the first vote', (await board.locator('#tok-straw .toks span').count()) === 4);
  await next(); // temperature
  if (nt) {
    await p1.getByRole('button', { name: '🧊 0' }).click();
    await p2.getByRole('button', { name: '🔥 2' }).click();
    await page.waitForTimeout(500);
    const cold = await p1.locator('.phone-card').innerText();
    check('at 0 a phone gets the one sentence the model always writes', cold.includes(nt.trees[1].start + nt.trees[1].samples['0'][0].trimEnd()), cold.replace(/\s+/g, ' '));
    const hot = (await p2.locator('.phone-card').innerText()).replace(/\s+/g, ' ');
    check('at 2 a phone gets one of the real hot sentences', nt.trees[1].samples['2'].some((x) => x.trim() && hot.includes(x.trim().replace(/\s+/g, ' '))), hot);
    check('the board shows the sentences by temperature', (await board.locator('#temps p').count()) === 2);
    await shot(page, 'deck-3-temperature.png');
  }
  for (let i = 0; i < 4; i++) await next(); // memory, reread, window, compact
  for (const p of [p1, p2]) {
    for (const fact of ['Mám alergii na ořechy.', 'Jmenuju se Petr.', 'Vlak jede v 7:12.']) await p.getByRole('button', { name: fact }).click();
    const submit = p.locator('button', { hasText: /Odeslat|Hlasovat|Potvrdit/ });
    if (await submit.count()) await submit.first().click();
  }
  await page.waitForTimeout(500);
  await next(); // forgot
  const kept = await board.locator('#facts p.kept').allInnerTexts();
  check('the summary keeps the three facts the class chose', kept.length === 3 && kept.includes('Mám alergii na ořechy.'), kept.join(' | '));
  await shot(page, 'deck-4-forgot.png');
  await next(); // think
  await next(); // paper
  check('the last slide of part 1 is shown', await board.getByText('psaní na papír').isVisible());

  await next(); // video
  await next(); // arrows
  await next(); // angle
  await p1.locator('.angle-box input[type=range]').fill('60');
  await p2.locator('.angle-box input[type=range]').fill('150');
  await page.waitForTimeout(800);
  const cos = await board.locator('#cos-avg').innerText();
  check('the board averages the cosines of the phones to "kočka" (1 and 0 → 0,50)', cos === '0,50', cos);
  check('a phone shows its own cosine', (await p1.locator('.angle-box .c').innerText()) === '1,00');
  await shot(page, 'deck-5-angle.png');
  await next(); // map
  check('the board lays out the frames of the map', (await board.locator('#map img').count()) === 4);
  await p1.locator('input[name=q]').fill('červené auto');
  await p1.getByRole('button', { name: 'Hledat' }).click();
  await page.waitForTimeout(800);
  const hit = await board.locator('#map img[src$="frames/02/0002.webp"]').getAttribute('class');
  check('the text of a phone marks its nearest frame on the map', (hit ?? '').includes('hit') && (await board.locator('#map .tag').innerText()) === 'červené auto', hit ?? '');
  check('the phone sees its nearest frames', (await p1.locator('.hits img').count()) === 3);
  await shot(page, 'deck-6-map.png');
  await next(); // tokens-cost
  await next(); // rag
  await next(); // game
  check('the deck ends with the title of the game', await board.getByText('Operace 2007').isVisible());
  check('no errors on any slide', errors.length === 0, errors.join(' | ').slice(0, 600));
} catch (error) {
  check('the test ran to the end', false, error.message.split('\n')[0]);
  await shot(page, 'deck-failure.png');
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `${failed.length} of ${results.length} checks failed` : `all ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
