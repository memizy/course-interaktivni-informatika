// Browser test of "Operace 2007" (game/index.html): the board and four phones in one
// LocalSession (e2e/host-entry.ts), test data served in place of gh.memizy.com, a stand-in for
// ai.embed. Countries and the ×⅔ of a trio, the intro, the radar's queue and private results,
// a wrong answer's lock, the order's points, the quiz's run and explanation, the chapter
// without the radar and the archive, the final ranking.
//
// Run: `cd tools && node e2e/game.e2e.mjs [--shots <dir>]` (Microsoft Edge must be installed).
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

const out = mkdtempSync(join(tmpdir(), 'operace-e2e-'));
const built = spawnSync('bun', ['build', join(here, 'host-entry.ts'), '--outfile', join(out, 'host.js'), '--target', 'browser', '--define', 'process.env.NODE_ENV="production"'], { encoding: 'utf8', shell: process.platform === 'win32' });
if (built.status !== 0) throw new Error(`bun build failed: ${built.stderr || built.stdout}`);
const hostJs = readFileSync(join(out, 'host.js'), 'utf8');
const sdk = readFileSync(join(dirname(require.resolve('@memizy/plugin-sdk')), 'bundle/memizy-sdk.bundle.js'), 'utf8');
// The chapter without the radar offers one episode of the test data (02).
const html = readFileSync(resolve(here, '../../game/index.html'), 'utf8').replace(/"archive": "\w+"/, '"archive": "02"');
const story = JSON.parse(/<script type="application\/json" id="story">([\s\S]*?)<\/script>/.exec(html)[1]);

// Test data: two episodes, four frames; row r is the unit vector e_r (int8 127, scale 1/127).
const DIM = 8;
const rows = [[0, 0], [0, 2], [1, 0], [1, 2]];
const frames = { model: 'test', dim: DIM, step: 2, parts: ['emb-0.json'], episodes: [{ id: '01', title: 'První', seconds: 4, frames: 2 }, { id: '02', title: 'Druhý', seconds: 4, frames: 2 }], rows };
const q = new Int8Array(rows.length * DIM);
rows.forEach((_, r) => (q[r * DIM + r] = 127));
const emb = { start: 0, rows: rows.length, dim: DIM, scales: Buffer.from(new Float32Array(rows.length).fill(1 / 127).buffer).toString('base64'), data: Buffer.from(q.buffer).toString('base64') };

const browser = await chromium.launch({ channel: 'msedge' });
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
  return r.fulfill({ status: 204, body: '', headers: cors });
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
  console.log('— the join');
  await p1.getByRole('button', { name: /Česko/ }).waitFor({ timeout: 20000 });
  for (const p of [p1, p2, p3]) await p.getByRole('button', { name: /Česko/ }).click();
  await p4.getByRole('button', { name: /Francie/ }).click();
  await p1.getByText('Jste Česko.').waitFor({ timeout: 5000 });
  check('a phone shows its country after the pick', await p4.getByText('Jste Francie.').isVisible());
  check('a trio is marked ×⅔ on its phones', (await p1.locator('.pill').first().innerText()).includes('×⅔'));
  check('the board lists who joined which country', (await board.locator('.countries-b').innerText()).includes('Anna, Ben, Cyril'));
  await board.getByText('Radar připraven').waitFor({ timeout: 10000 });
  check('the board loads the radar (model status, vectors)', true);
  await shot(page, '1-join.png');

  console.log('— the intro and the first chapter');
  await next(1 + story.intro.length);
  check('the brief shows the first task on the board', await board.getByText(story.chapters[0].question).first().isVisible());
  await next();
  await p1.locator('input[name=text]').waitFor({ timeout: 5000 });

  await p1.locator('input[name=text]').fill('fialové auto');
  await p1.getByRole('button', { name: 'Hledat' }).click();
  await p1.locator('.thumb').first().waitFor({ timeout: 10000 });
  const first = await p1.locator('.thumb span').first().innerText();
  check('the radar finds the frame the text means', first.includes('díl 02') && first.includes('0:02'), first);
  check('the results go to the searching phone only', !(await p4.locator('body').innerText()).includes('fialové auto') && !(await p2.locator('body').innerText()).includes('fialové auto'));
  await p1.locator('.thumb').first().click();
  check('a frame opens as a flip-book with its episode and time', await p1.locator('.viewer').getByText('Díl 02').isVisible());
  await p1.getByRole('button', { name: 'Zavřít' }).click();
  await shot(page, '2-radar.png');

  const ch0 = story.chapters[0];
  const wrong = ch0.choices.find((c) => c !== ch0.answer);
  await p1.getByRole('button', { name: wrong }).click();
  await p2.getByText('Tahle stopa nikam nevede').waitFor({ timeout: 5000 });
  check('a wrong answer locks the whole team', await p3.getByText('Tahle stopa nikam nevede').isVisible());

  await p4.getByRole('button', { name: ch0.answer, exact: true }).click();
  await p4.getByText('Stopa nalezena!').waitFor({ timeout: 5000 });
  const firstText = await p4.locator('p', { hasText: 'Stopa nalezena!' }).innerText();
  check('the first right answer gets the first place and its points', firstText.includes('1. místo, +12'), firstText);
  await p4.getByText('🔐 Šifry centrály').waitFor({ timeout: 5000 });
  check('the quiz opens after the task', true);

  const rightQuiz = async (p) => { await p.locator('.mz-q-opt', { hasText: 'Ano' }).first().click(); await page.waitForTimeout(400); };
  await rightQuiz(p4);
  await p4.getByText('Správně! +1').waitFor({ timeout: 5000 });
  check('a right cipher adds an easy point', (await p4.locator('.pill').nth(1).innerText()).includes('13'));
  await p4.locator('.mz-q-opt', { hasText: 'Ne' }).first().click();
  await p4.getByText('Šifra nesedí').waitFor({ timeout: 5000 });
  check('a wrong cipher ends the run and shows why', (await p4.locator('body').innerText()).includes('Vysvětlení') && (await p4.locator('.pill').nth(2).innerText().catch(() => '')) !== null);
  check('… and locks the next cipher for a while', await p4.getByRole('button', { name: /Další šifra za/ }).isDisabled());
  await shot(page, '3-quiz.png');

  // the trio waits out its lock, then answers: 10 points (the 2nd place) × ⅔
  await page.waitForTimeout(15500);
  await p2.getByRole('button', { name: ch0.answer, exact: true }).click();
  await p2.getByText('Stopa nalezena!').waitFor({ timeout: 5000 });
  const trio = await p2.locator('p', { hasText: 'Stopa nalezena!' }).innerText();
  check('the second team gets the second place, a trio ×⅔', trio.includes('2. místo') && trio.includes('+6,7'), trio);
  check('the board shows who found the clue, in order', (await board.locator('.panel').nth(1).innerText()).match(/1\.\s*Francie[\s\S]*2\.\s*Česko/) !== null);
  await shot(page, '4-hunt.png');

  await next();
  check('the debrief shows the right answer', await board.getByText(`✓ ${ch0.answer}`).isVisible());

  console.log('— the chapter without the radar');
  const down = story.chapters.findIndex((c) => c.radarDown);
  await next(3 * (down - 1) + 1); // debrief(0) → brief(1) → … → brief(down)
  check('the brief warns that the radar is down', await board.getByText(/RADAR MIMO PROVOZ/).first().isVisible());
  await next();
  await p1.locator('.thumb').first().waitFor({ timeout: 5000 });
  check('without the radar a phone opens the one episode of the chapter at once', (await p1.locator('.card b', { hasText: 'Díl 02' }).count()) === 1 && (await p1.getByRole('button', { name: /Díl 01/ }).count()) === 0);
  await p1.getByRole('button', { name: 'Radar', exact: false }).first().click();
  check('… and its radar says it is jammed', await p1.getByText('Radar mimo provoz.').isVisible());
  await p1.getByRole('button', { name: /Archiv/ }).click();
  check('an episode shows its frames in order', (await p1.locator('.thumb span').allInnerTexts()).join(',') === '0:00,0:02');
  await shot(page, '5-archive.png');

  console.log('— the final');
  await next(1 + 3 * (story.chapters.length - 1 - down) + 1);
  await board.getByText('Dawn nalezena').waitFor({ timeout: 5000 });
  check('the final names the winner', (await board.locator('h1').innerText()).includes('Francie'));
  const cmp = await board.locator('.panel', { hasText: 'Kdo stopu našel' }).innerText();
  check('… and compares success and time with and without the radar (2 finds of 10 chances)', /s radarem: 20 % týmů, průměrně za/.test(cmp) && /bez radaru: 0 % týmů/.test(cmp), cmp.replace(/\s+/g, ' '));
  await shot(page, '6-final.png');
  await next(story.ending.length);
  check('the ending credits the series', (await board.locator('body').innerText()).includes('CC BY-SA 4.0'));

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
