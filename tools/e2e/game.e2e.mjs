// Browser test of "Operace 2007" (game/index.html): the board and four phones in one
// LocalSession (e2e/host-entry.ts), test data served in place of gh.memizy.com, a stand-in for
// ai.embed. Countries (pairs only), the intro, the radar's queue and private results,
// a wrong answer's lock, the order's points, the quiz's run and explanation, the chapter
// without the radar and the archive, the final ranking.
//
// Run: `cd tools && node e2e/game.e2e.mjs [--shots <dir>]` (Microsoft Edge must be installed).
import { chromium, webkit } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });

const out = mkdtempSync(join(tmpdir(), 'operace-e2e-'));
const built = spawnSync('bun', ['build', join(here, 'host-entry.ts'), '--outfile', join(out, 'host.js'), '--target', 'browser', '--define', 'process.env.NODE_ENV="production"'], { encoding: 'utf8', shell: process.platform === 'win32' });
if (built.status !== 0) throw new Error(`bun build failed: ${built.stderr || built.stdout}`);
const hostJs = readFileSync(join(out, 'host.js'), 'utf8');
const sdk = readFileSync(join(dirname(require.resolve('@memizy/plugin-sdk')), 'bundle/memizy-sdk.bundle.js'), 'utf8');
const html = readFileSync(resolve(here, '../../game/index.html'), 'utf8');
const story = JSON.parse(/<script type="application\/json" id="story">([\s\S]*?)<\/script>/.exec(html)[1]);

// Test data: two episodes, four frames; row r is the unit vector e_r (int8 127, scale 1/127).
const DIM = 8;
const rows = [[0, 0], [0, 2], [1, 0], [1, 2]];
const frames = { model: 'test', dim: DIM, step: 2, parts: ['emb-0.json'], episodes: [{ id: '01', title: 'První', seconds: 4, frames: 2 }, { id: '02', title: 'Druhý', seconds: 4, frames: 2 }], rows };
const q = new Int8Array(rows.length * DIM);
rows.forEach((_, r) => (q[r * DIM + r] = 127));
const emb = { start: 0, rows: rows.length, dim: DIM, scales: Buffer.from(new Float32Array(rows.length).fill(1 / 127).buffer).toString('base64'), data: Buffer.from(q.buffer).toString('base64') };

// --webkit: Safari's engine (an iPhone at the seminar of 2026-12-03 showed no frames at all).
const WEBKIT = args.includes('--webkit');
const browser = WEBKIT ? await webkit.launch() : await chromium.launch({ channel: 'msedge' });
// Real WebP frames from the course, with the headers gh.memizy.com sends (image/webp, CORS,
// Cross-Origin-Resource-Policy, nosniff), so the test sees what a phone decodes.
const frameFile = (ep) => { const dir = resolve(here, '../../game/frames', ep); return join(dir, readdirSync(dir).sort()[0]); };
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` – ${detail}` : ''}`); };
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, name) }); };

const context = await browser.newContext({ viewport: { width: 2840, height: 1120 } });
await context.route('https://cdn.jsdelivr.net/npm/@memizy/**', (r) => r.fulfill({ body: sdk, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
await context.route('https://host.test/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="cs"><head><meta charset="utf-8"></head><body style="margin:0"><div id="app"></div><script>${hostJs.replace(/<\/script/g, '<\\/script')}</script></body></html>` }));
await context.route('https://gh.memizy.com/**', (r) => {
  const url = r.request().url();
  const cors = { 'access-control-allow-origin': '*' };
  if (url.endsWith('/data/frames.json')) return r.fulfill({ json: frames, headers: cors });
  if (url.endsWith('/data/emb-0.json')) return r.fulfill({ json: emb, headers: cors });
  const m = /\/frames\/([^/]+)\/\d+\.webp$/.exec(url);
  if (m) return r.fulfill({ body: readFileSync(frameFile(m[1])), contentType: 'image/webp', headers: { ...cors, 'cross-origin-resource-policy': 'cross-origin', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' } });
  return r.fulfill({ status: 204, body: '', headers: cors });
});

// --no-webp: phones that cannot decode WebP (an old iOS, Lockdown Mode): the probe image fails.
if (args.includes('--no-webp')) await context.addInitScript(() => {
  const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...desc, set(v) { desc.set.call(this, String(v).startsWith('data:image/webp') ? 'data:image/png;base64,AAAA' : v); } });
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (process.env.DEBUG) console.log('[console]', m.type(), m.text().slice(0, 300)); if (m.type() === 'error' && !/204|webp|Failed to load resource/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.goto('https://host.test/');
const players = [{ id: 'p1', name: 'Anna' }, { id: 'p2', name: 'Ben' }, { id: 'p3', name: 'Cyril' }, { id: 'p4', name: 'Dana' }];
await page.evaluate(([h, o]) => window.runGame(h, o), [html, { players, settings: { chapterMinutes: 3, dataUrl: 'https://gh.memizy.com/test/game/' } }]);
const frame = (address) => page.frameLocator(`#dev-${address} iframe`);
const board = frame('board');
const [p1, p2, p3, p4] = ['p1', 'p2', 'p3', 'p4'].map(frame);
const next = async (n = 1) => { for (let i = 0; i < n; i++) { await board.getByRole('button', { name: 'Další ›' }).click(); await page.waitForTimeout(120); } };

try {
  const typeAnswer = async (p, text) => { await p.locator('input[name=a]').fill(text); await p.getByRole('button', { name: 'Odeslat' }).click(); await page.waitForTimeout(300); };
  console.log('— the join');
  await p1.getByRole('button', { name: /Česko/ }).waitFor({ timeout: 20000 });
  for (const p of [p1, p2]) await p.getByRole('button', { name: /Česko/ }).click();
  await page.waitForTimeout(400);
  check('a country takes two at most: a third phone sees it full', await p3.getByRole('button', { name: /Česko/ }).isDisabled() && (await p3.getByRole('button', { name: /Česko/ }).innerText()).includes('plno'));
  for (const p of [p3, p4]) await p.getByRole('button', { name: /Francie/ }).click();
  await p1.getByText('Jste Česko.').waitFor({ timeout: 5000 });
  check('a phone shows its country after the pick', await p4.getByText('Jste Francie.').waitFor({ timeout: 8000 }).then(() => true, () => false));
  if (args.includes('--no-webp')) {
    await p1.locator('[data-no-img]').waitFor({ timeout: 8000 });
    check('a phone that cannot show WebP tells its player to search with the partner', (await p1.locator('[data-no-img]').innerText()).includes('parťáka'));
    check('… and the board names it for the teacher', (await board.locator('[data-no-img-board]').innerText()).includes('Anna'));
    await shot(page, '0-no-webp.png');
  } else check('a phone that shows WebP gets no warning', (await p1.locator('[data-no-img]').count()) === 0 && (await board.locator('[data-no-img-board]').count()) === 0);
  check('the board lists who joined which country', (await board.locator('.countries-b').innerText()).includes('Anna, Ben') && (await board.locator('.countries-b').innerText()).includes('Cyril, Dana'));
  await board.getByText('Radar připraven').waitFor({ timeout: 10000 });
  check('the board loads the radar (model status, vectors)', true);
  await shot(page, '1-join.png');

  console.log('— the intro and the first chapter');
  await next(); // intro(0)
  await board.getByRole('button', { name: '‹ Zpět' }).click();
  await page.waitForTimeout(200);
  check('the host goes back from the intro to the countries', await board.getByText('Připojte se a vyberte svou zemi.').isVisible());
  await next(1 + story.intro.length);
  const ch0 = story.chapters[0];
  check('the brief shows the first task on the board', await board.getByText(ch0.question).first().isVisible());
  await board.getByRole('button', { name: '‹ Zpět' }).click();
  await page.waitForTimeout(200);
  check('… and from the first brief back to the intro', await board.getByText(story.intro.at(-1).title).first().isVisible());
  await next();
  await next();
  await p1.locator('input[name=text]').waitFor({ timeout: 5000 });

  await p1.locator('input[name=text]').fill('Auto s Kufrem');
  await p1.getByRole('button', { name: 'Hledat' }).click();
  await p1.locator('.thumb').first().waitFor({ timeout: 10000 });
  const first = await p1.locator('.thumb span').first().innerText();
  const decoded = async (p) => { await page.waitForTimeout(1500); return p.locator('.thumb img').evaluateAll((imgs) => imgs.map((i) => i.complete && i.naturalWidth > 0)); };
  const radarImgs = await decoded(p1);
  check(`the radar's frames are decoded on the phone${WEBKIT ? ' (WebKit)' : ''}`, radarImgs.length > 0 && radarImgs.every(Boolean), radarImgs.join(','));
  check('the game sends the radar the text in lowercase', (await page.evaluate(() => window.embedTexts)).every((t) => t === t.toLocaleLowerCase()));
  check('the radar says how sure it is', (await p1.locator('[data-sure]').count()) === 1, await p1.locator('[data-sure]').count());
  check('the radar finds the frame the text means', first.includes('díl 02') && first.includes('0:02'), first);
  check('the results go to the searching phone only', !(await p4.locator('body').innerText()).includes('Auto s Kufrem') && !(await p2.locator('body').innerText()).includes('Auto s Kufrem'));
  await p1.locator('.thumb').first().click();
  check('a frame opens as a flip-book with its episode and time', await p1.locator('.viewer').getByText('Díl 02').isVisible());
  await p1.getByRole('button', { name: 'Zavřít' }).click();
  await shot(page, '2-radar.png');

  await typeAnswer(p1, 'kočka');
  await p2.getByText('Radar se zasekl!').waitFor({ timeout: 5000 });
  check('a wrong typed answer jams the radar of the whole team and says what was tried', (await p2.locator('body').innerText()).includes('„kočka“ to nebylo'));
  check('… a jammed radar does not search (the archive still works)', (await p1.locator('body').innerText()).includes('Radar je zaseknutý'));

  await typeAnswer(p4, 'Seno!');
  await p4.getByText('Stopa nalezena!').waitFor({ timeout: 5000 });
  const firstText = await p4.locator('p', { hasText: 'Stopa nalezena!' }).innerText();
  check('a typed answer counts without case and punctuation; the first gets the most', firstText.includes('1. místo, +12'), firstText);
  await p4.getByText('🔐 Šifry centrály').waitFor({ timeout: 5000 });
  check('the quiz opens after the task', true);

  await p4.locator('.mz-q-opt', { hasText: 'Ano' }).first().click();
  await page.waitForTimeout(400);
  await p4.getByText('Správně! +1').waitFor({ timeout: 5000 });
  check('a right cipher adds an easy point', (await p4.locator('.pill').nth(1).innerText()).includes('13'));
  await p4.locator('.mz-q-opt', { hasText: 'Ne' }).first().click();
  await p4.getByText('Šifra nesedí').waitFor({ timeout: 5000 });
  check('a wrong cipher ends the run and shows why', (await p4.locator('body').innerText()).includes('Vysvětlení'));
  check('… and locks the next cipher for a while', await p4.getByRole('button', { name: /Další šifra za/ }).isDisabled());
  await shot(page, '3-quiz.png');

  // the pair repairs its radar: one wrong answer (its explanation, 8 s), then three right ones
  await p1.locator('.mz-q-opt', { hasText: 'Ne' }).first().click();
  await p1.getByText('Špatně.').waitFor({ timeout: 5000 });
  check('a wrong repair answer shows why and waits', (await p1.locator('body').innerText()).includes('Vysvětlení') && await p1.getByRole('button', { name: /Další otázka za/ }).isDisabled());
  await page.waitForTimeout(8500);
  await p2.getByRole('button', { name: 'Další otázka' }).click();
  for (let i = 0; i < 3; i++) {
    await p2.locator('.mz-q-opt', { hasText: 'Ano' }).first().waitFor({ timeout: 5000 });
    let on = -1;
    for (let t = 0; t < 25 && on !== i; t++) { on = await p2.locator('.repair-bar span.on').count(); if (on !== i) await page.waitForTimeout(200); }
    check(`repair ${i}/3 shows on the bar`, on === i, String(on));
    await p2.locator('.mz-q-opt', { hasText: 'Ano' }).first().click();
    await page.waitForTimeout(500);
  }
  await p2.locator('input[name=a]').waitFor({ timeout: 5000 });
  check('three right answers fix the radar: the team answers and searches again', !(await p2.locator('body').innerText()).includes('zaseknutý'));
  await typeAnswer(p2, 'sláma');
  await p2.getByText('Stopa nalezena!').waitFor({ timeout: 5000 });
  const trio = await p2.locator('p', { hasText: 'Stopa nalezena!' }).innerText();
  check('another accepted answer (diacritics ignored) gets the second place', trio.includes('2. místo') && trio.includes('+10'), trio);
  check('the board shows who found the clue, in order', (await board.locator('.panel').nth(1).innerText()).match(/1\.\s*Francie[\s\S]*2\.\s*Česko/) !== null);
  check('when every country has it, the last 30 s start by themselves', (await board.locator('h2.last').count()) === 1);
  await shot(page, '4-hunt.png');

  await next();
  check('the debrief shows the right answer', await board.getByText(`✓ ${ch0.answer}`).isVisible());

  console.log('— the archive');
  await next(); // brief(1)
  await next(); // hunt(1)
  await p1.getByRole('button', { name: /Archiv/ }).click();
  await p1.getByRole('button', { name: /Díl 02/ }).click();
  check('the archive lists the episodes, an episode shows its frames in order', (await p1.locator('.thumb span').allInnerTexts()).join(',') === '0:00,0:02');
  const archiveImgs = await decoded(p1);
  check(`the archive's frames are decoded on the phone${WEBKIT ? ' (WebKit)' : ''}`, archiveImgs.length > 0 && archiveImgs.every(Boolean), archiveImgs.join(','));
  await shot(page, '5-archive.png');
  await board.getByRole('button', { name: '⏱ Posledních 30 s' }).click();
  await page.waitForTimeout(300);
  check('the last 30 s of the host show on the board', /Konec za 0:(30|29|28)/.test(await board.locator('h2.last').innerText()));
  await board.getByText('řešení').first().waitFor({ timeout: 35000 });
  check('… and end the round after them', true);

  console.log('— the castle');
  const last = story.chapters.length - 1;
  await next(3 * (last - 1) - 1); // debrief(1) → brief(2) → … → hunt(last)
  await board.locator('.castle').waitFor({ timeout: 5000 });
  check('the final hides the clues and the ranking on the board', !(await board.locator('body').innerText()).includes('Vodítka'));
  check('… and the place: no picture, no castle until the solution', !/hrad/i.test(await board.locator('body').innerText()) && (await board.locator('.castle').evaluate((el) => getComputedStyle(el).backgroundImage)) === 'none');
  await typeAnswer(p1, 'bílá');
  await p1.getByText('Radar se zasekl!').waitFor({ timeout: 5000 });
  check('the final wants the place too: the colour alone is wrong', true);
  await typeAnswer(p4, 'Bílý komín na hradě');
  await board.getByText('pronikla do úkrytu').waitFor({ timeout: 5000 });
  check('the board announces who got into the castle, without numbers', (await board.locator('.inside').innerText()).includes('Francie') && !/\d/.test(await board.locator('.inside').innerText()));
  await shot(page, '6-castle.png');
  await next(); // debrief(last)
  check('the final debrief tells how many got in, not who leads', (await board.locator('body').innerText()).includes('1 z 2 zemí'));
  await next(); // the reveal
  await page.waitForTimeout(3000);
  const entered = await board.locator('.enter').allInnerTexts();
  check('the reveal lets the countries in from the fewest clues, the winner last', entered.length === 2 && entered[1].includes('Francie') && entered[1].includes('našla stroj'), entered.join(' | '));
  check('… each country with its own gender (Česko prohledalo, Francie našla)', entered[0].includes('Česko prohledalo'), entered[0]);
  check('the phones wait for the reveal', (await p4.locator('body').innerText()).includes('Hrad se prohledává'));
  await shot(page, '7-reveal.png');
  await board.getByRole('button', { name: '‹ Zpět' }).click();
  await page.waitForTimeout(200);
  check('the host goes back from the reveal to the last solution', (await board.locator('body').innerText()).includes('1 z 2 zemí'));
  await next(); // the reveal again
  await next(); // the numbers
  check('then the numbers', await board.getByText('Vaše čísla').isVisible());
  check('… and now the phones know their place', (await p4.locator('body').innerText()).includes('Našli jste stroj první'));
  await next(story.ending.length);
  check('the ending credits the series', (await board.locator('body').innerText()).includes('CC BY-SA 4.0'));
  check('… and its button says it ends the game', await board.getByRole('button', { name: 'Ukončit hru ✓' }).isVisible());
  await board.getByRole('button', { name: '‹ Zpět' }).click();
  await page.waitForTimeout(200);
  check('… and the host can still go back', !(await board.locator('body').innerText()).includes('CC BY-SA 4.0'));

  const problems = [...errors, ...(await page.evaluate(() => window.sessionEvents.filter((e) => e.startsWith('pluginError') || e.startsWith('rejected'))))];
  check('no errors in the game', problems.length === 0, problems.join(' | ').slice(0, 600));
} catch (error) {
  check('the test ran to the end', false, error.message.split('\n')[0]);
  await shot(page, 'failure.png');
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `${failed.length} of ${results.length} checks failed` : `all ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
