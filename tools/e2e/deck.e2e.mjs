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
// --short: the short deck (pages/ai-pod-kapotou-kratka) – every slide once, none of the long-only ones.
const SHORT = args.includes('--short');
const html = readFileSync(resolve(here, SHORT ? '../../pages/ai-pod-kapotou-kratka/index.html' : '../../pages/ai-pod-kapotou/index.html'), 'utf8')
  .replace(/(<script type="application\/json" id="frame-map">)[\s\S]*?(<\/script>)/, (_, a, b) => a + JSON.stringify(testMap) + b);
const nt = JSON.parse(/<script type="application\/json" id="next-token">([\s\S]*?)<\/script>/.exec(html)[1]);

const browser = await chromium.launch({ channel: 'msedge' });
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` – ${detail}` : ''}`); };
// --projector: the board at 1920×1080 and the screenshots of the board alone (what the class sees).
const PROJECTOR = args.includes('--projector');
const shot = async (page, name) => {
  if (!shots) return;
  const clip = PROJECTOR ? await page.locator('#dev-board').boundingBox() : null;
  await page.screenshot({ path: join(shots, name), ...(clip ? { clip } : {}) });
};

const context = await browser.newContext({ viewport: PROJECTOR ? { width: 1920 + 3 * 390 + 40, height: 1080 } : { width: 2440, height: 1120 } });
await context.route('https://cdn.jsdelivr.net/npm/@memizy/**', (r) => r.fulfill({ body: sdk, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
// The game's data for the secret frame and the radar test: the secret (51 3:22) is e0, the three
// radar targets e1…e3. The stand-in ai.embed gives e3 for a text with "auto", e0 otherwise.
const gameFrames = { model: 'test', dim: 8, step: 2, parts: ['emb-0.json'], episodes: [{ id: '51', title: 'A', seconds: 300, frames: 1 }, { id: '69', title: 'B', seconds: 60, frames: 1 }, { id: '16', title: 'C', seconds: 60, frames: 1 }, { id: '47', title: 'D', seconds: 300, frames: 1 }], rows: [[0, 202], [1, 16], [2, 46], [3, 210]] };
const gameEmb = { start: 0, rows: 4, dim: 8, scales: Buffer.from(new Float32Array(4).fill(1 / 127).buffer).toString('base64'),
  data: Buffer.from(Int8Array.from({ length: 32 }, (_, i) => (i % 8 === Math.floor(i / 8) ? 127 : 0)).buffer).toString('base64') };
let framesAsked = 0; // when the board first asked for the radar's data
await context.route('https://gh.memizy.com/**', (r) => {
  const url = r.request().url();
  const cors = { 'access-control-allow-origin': '*' };
  if (url.endsWith('/data/frames.json')) { framesAsked = Date.now(); return r.fulfill({ json: gameFrames, headers: cors }); }
  if (url.endsWith('/data/emb-0.json')) return r.fulfill({ json: gameEmb, headers: cors });
  return r.fulfill({ status: 204, body: '', headers: cors });
});
await context.route('https://host.test/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="cs"><head><meta charset="utf-8"></head><body style="margin:0"><div id="app"></div><script>${hostJs.replace(/<\/script/g, '<\\/script')}</script></body></html>` }));

const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|204/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.goto('https://host.test/');
const players = [{ id: 'p1', name: 'Anna' }, { id: 'p2', name: 'Ben' }, { id: 'p3', name: 'Cyril' }];
await page.evaluate(([h, o]) => window.runGame(h, o), [html, { players, settings: {}, noSet: true, ...(PROJECTOR ? { boardWidth: 1920, phoneWidth: 390 } : {}) }]);
const frame = (address) => page.frameLocator(`#dev-${address} iframe`);
const board = frame('board');
const [p1, p2, p3] = ['p1', 'p2', 'p3'].map(frame);
const next = async () => { await board.locator('.mz-pres-arrow').last().click(); await page.waitForTimeout(350); };
const send = async (p, text, button) => { await p.locator('input[name=w]').fill(text); await p.getByRole('button', { name: button }).click(); await page.waitForTimeout(250); };

try {
  await board.getByText('kapotou').first().waitFor({ timeout: 20000 });
  check('the title is on the board', true);
  await page.waitForTimeout(1500);
  check('the board loads the radar\'s data on the first slide, not at the first guess', framesAsked > 0);
  if (SHORT) {
    const LONG_ONLY = ['reread', 'summary', 'secret', 'radar2', 'radar3'];
    const seen = [];
    for (let i = 0; i < 40; i++) {
      seen.push(await board.locator('section[data-slide]:visible').first().getAttribute('data-slide'));
      await shot(page, `short-${String(seen.length).padStart(2, '0')}-${seen.at(-1)}.png`);
      if (seen.at(-1) === 'game') break;
      await next();
    }
    check('the short deck has 26 slides', (await board.locator('.mz-pres-dot').count()) === 26, String(await board.locator('.mz-pres-dot').count()));
    check('… none of the long-only ones', !seen.some((id) => LONG_ONLY.includes(id)), seen.join(','));
    check('… and no strawberry', !seen.includes('strawberry'));
    check('… and the one radar test does not say "1 / 3"', await board.locator('section[data-slide="radar1"] .kicker .long-only').evaluate((el) => getComputedStyle(el).display === 'none'));
    check('… it ends with the game', seen.at(-1) === 'game', seen.at(-1));
    check('no errors on any slide', errors.length === 0, errors.join(' | ').slice(0, 600));
    throw null;
  }
  await next(); // warmup
  await p1.getByRole('button', { name: 'Pořád' }).click();
  await next(); // tokens
  await page.waitForTimeout(600);
  check('the examples are cut into tokens on the board', (await board.locator('#tok-examples .row').count()) === 3);
  await p1.locator('input[name=w]').fill('abcdefgh');
  await p1.locator('input[name=g]').fill('3');
  await p1.getByRole('button', { name: 'Rozsekat' }).click();
  await page.waitForTimeout(600);
  check('a phone sees its word in tokens and whether its guess hit', (await p1.locator('body').innerText()).includes('3 tokenů – trefili jste se'));
  check('the board ranks the class\'s words by tokens', (await board.locator('#tok-class').innerText()).includes('Anna'));
  await shot(page, 'deck-2-tokens.png');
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
    check('the board names who imitated the model best', (await board.locator('#guess-best').innerText()).includes('Anna'));
    check('a phone learns how likely its word is for the model', /Model by napsal „učí“ s pravděpodobností/.test(await p1.locator('body').innerText()));
  }
  await shot(page, 'deck-1-guess.png');
  await next(); // only
  await next(); // opus
  check('the slide from Opus shows its photo', await board.locator('img.opus').isVisible());
  await next(); // dice
  await board.getByRole('button', { name: 'Hodit 100×' }).click();
  check('the dice draw 100 steps', (await board.locator('#dice-a i').count()) === 100);
  await board.getByRole('button', { name: 'A naopak?' }).click();
  check('… and the other way round shows the evil plan', await board.locator('#dice-back').isVisible() && (await board.locator('#dice-b i').count()) === 100);
  await shot(page, 'deck-dice.png');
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
  await next(); // tguess1
  if (nt) {
    check('"Poznej teplotu" shows a real sentence of the model', (await board.locator('.tg-text[data-tg="0"]').innerText()).includes(nt.trees[1].start));
    await p1.getByRole('button', { name: '2', exact: true }).click();
    await board.getByRole('button', { name: 'Ukázat teplotu' }).first().click();
    await page.waitForTimeout(400);
    check('… and the temperature after the vote', (await board.locator('.tg-answer[data-tg="0"]').innerText()) === 'Teplota 2');
  }
  await next(); // memory
  await p1.getByRole('button', { name: 'Ano, vždycky' }).click();
  await page.waitForTimeout(400);
  await p1.getByRole('button', { name: 'Ne, nikdy' }).click();
  await page.waitForTimeout(400);
  check('a phone cannot flick its answer right after a vote', (await p1.locator('.mz-pres-opt.on').innerText()).includes('Ano, vždycky'));
  await page.waitForTimeout(5000);
  await p1.getByRole('button', { name: 'Ne, nikdy' }).click();
  await page.waitForTimeout(400);
  check('… but may change it after a pause', (await p1.locator('.mz-pres-opt.on').innerText()).includes('Ne, nikdy'));
  check('a poll with a right answer hides its bars until the reveal', await board.locator('[data-veil="memory"]').evaluate((el) => el.classList.contains('veiled')));
  await shot(page, 'deck-veiled.png');
  await board.getByRole('button', { name: 'Ukázat výsledky' }).first().click();
  await page.waitForTimeout(400);
  check('… and shows them when the presenter asks', !(await board.locator('[data-veil="memory"]').evaluate((el) => el.classList.contains('veiled'))));
  await next(); // reread
  await next(); // chat
  const chatSay = async (text) => { await p1.locator('.chat-box input').fill(text); await p1.locator('.chat-box .send').click(); };
  check('the chat starts with a conversation with the player name', (await p1.locator('.chat-box .msgs').innerText()).includes('jmenuju se Anna'));
  await p1.locator('.chat-box .ask').click();
  check('the chat knows the name while it is in the window', (await p1.locator('.chat-box .m.bot').last().innerText()).includes('Jmenuješ se Anna'));
  await p1.locator('.chat-box .ask').click();
  check('… also when the name is only in its own answer', (await p1.locator('.chat-box .m.bot').last().innerText()).includes('Jmenuješ se Anna'));
  for (let i = 0; i < 3; i++) await p1.locator('.chat-box .more').click();
  await p1.locator('.chat-box .ask').click();
  check('… and forgets it when it falls out of the window', (await p1.locator('.chat-box .m.bot').last().innerText()).includes('To nevím'));
  await chatSay('Jmenuju se Ben');
  await p1.locator('.chat-box .ask').click();
  check('… and a typed message still works', (await p1.locator('.chat-box .m.bot').last().innerText()).includes('Jmenuješ se Ben'));
  await shot(page, 'deck-chat.png');
  await next(); // window
  await next(); // compact
  for (const p of [p1, p2]) {
    for (const fact of ['Mám alergii na ořechy.', 'Jmenuju se Petr.', 'Vlak jede v 7:12.']) await p.getByRole('button', { name: fact }).click();
    if (p === p1) {
      await p.getByRole('button', { name: 'Platím kartou.' }).click();
      await page.waitForTimeout(300);
      check('"compact" takes at most three answers on a phone', (await p.locator('.mz-pres-opt.on').count()) === 3);
    }
    const submit = p.locator('button', { hasText: /Odeslat|Hlasovat|Potvrdit/ });
    if (await submit.count()) await submit.first().click();
  }
  await page.waitForTimeout(500);
  await next(); // forgot
  const kept = await board.locator('#facts p.kept').allInnerTexts();
  check('the summary keeps the three facts the class chose', kept.length === 3 && kept.includes('Mám alergii na ořechy.'), kept.join(' | '));
  await shot(page, 'deck-4-forgot.png');
  check('the summary slide does not ask about the cake yet', !(await board.locator('section[data-slide="forgot"]').innerText()).includes('dort'));
  await next(); // cake
  check('the next slide asks, with the summary under it', (await board.locator('section[data-slide="cake"] .facts p.lost').count()) === 5);
  await shot(page, 'deck-cake.png');
  await next(); // summary
  await p1.locator('input[name=t]').fill('Petr, alergie na ořechy');
  await p1.getByRole('button', { name: 'Odeslat' }).click();
  await p2.locator('input[name=t]').fill('Petr jede v pátek vlakem do Prahy a spí u babičky');
  await p2.getByRole('button', { name: 'Odeslat' }).click();
  await page.waitForTimeout(800);
  check('summaries are counted in tokens, too long ones marked', (await board.locator('#summs p.over').count()) === 1 && (await p2.locator('body').innerText()).includes('nevejde se'));
  await board.getByRole('button', { name: 'Zeptat se' }).click();
  await page.waitForTimeout(400);
  check('the question shows which summary kept the allergy', (await board.locator('#summs p.knows').count()) === 1);
  await shot(page, 'deck-summary.png');
  await next(); // think
  await next(); // paper
  check('the last slide of part 1 is shown', await board.getByText('psaní na papír').isVisible());

  await next(); // video
  await next(); // arrows
  await shot(page, 'deck-arrows.png');
  await next(); // angle
  await p1.getByRole('button', { name: 'kočka' }).click();
  await p2.getByRole('button', { name: 'krásná slečna' }).click();
  await page.waitForTimeout(800);
  await p1.getByRole('button', { name: 'auto' }).click();
  await page.waitForTimeout(300);
  check('the cat\'s pick cannot flick right after it either', (await p1.locator('button.on').getAttribute('aria-label')) === 'kočka');
  check('the pictures have no names before the reveal (the query is "kočka")', !(await board.locator('#angle-opts').innerText()).includes('kočka') && !(await p1.locator('.phone-card .opts3').innerText()).includes('kočka'));
  check('the board counts the picks before showing the directions', (await board.locator('#angle-opts .n').allInnerTexts()).filter(Boolean).length === 2 && (await board.locator('#fan text').count()) === 1);
  await board.getByRole('button', { name: 'Ukázat směry' }).click();
  await page.waitForTimeout(400);
  check('… then the six arrows, the nearest first', (await board.locator('#fan text').count()) === 7 && (await board.locator('#angle-opts .opt').first().innerText()).includes('kočka'));
  check('a phone learns the cosine of its pick', (await p2.locator('.phone-card').innerText()).includes('krásná slečna: kosinus 0,61') && (await p1.locator('.phone-card').innerText()).includes('nejblíž'));
  await shot(page, 'deck-5-angle.png');
  await next(); // map
  check('the board lays out the frames of the map', (await board.locator('#map img').count()) === 4);
  await p1.locator('input[name=q]').fill('červené auto');
  await p1.getByRole('button', { name: 'Hledat' }).click();
  await page.waitForTimeout(800);
  const hit = await board.locator('#map img[src$="frames/02/0002.webp"]').getAttribute('class');
  check('the text of a phone marks its nearest frame on the map', (hit ?? '').includes('hit') && (await board.locator('#map .tag').innerText()) === 'červené auto', hit ?? '');
  check('the phone sees its nearest frames', (await p1.locator('.hits img').count()) === 3);
  await p3.locator('input[name=q]').fill('Žena Na Pláži');
  await p3.getByRole('button', { name: 'Hledat' }).click();
  await page.waitForTimeout(800);
  check('the deck sends what phones search in lowercase', (await page.evaluate(() => window.embedTexts)).includes('žena na pláži'));
  await p2.locator('input[name=q]').fill('kurva auto');
  await p2.getByRole('button', { name: 'Hledat' }).click();
  await page.waitForTimeout(800);
  const tags = await board.locator('#map .tag').allInnerTexts();
  check('a vulgar word a phone typed is masked on the board', tags.includes('k•••• auto') && !tags.join(' ').includes('kurva'), tags.join(' | '));
  await shot(page, 'deck-6-map.png');
  await next(); // secret
  await p2.locator('input[name=q]').fill('loď na moři');
  await p2.getByRole('button', { name: 'Zkusit' }).click();
  await p3.locator('input[name=q]').fill('auto');
  await p3.getByRole('button', { name: 'Zkusit' }).click();
  await page.waitForTimeout(1200);
  const hot = await board.locator('#hot p').allInnerTexts();
  check('the secret frame: the guess nearest to it ranks first, the far one lower', hot.length === 2 && hot[0].includes('loď na moři') && hot[0].includes('1.') && hot[1].includes('auto') && !hot[1].includes(' 1.'), hot.join(' | '));
  check('the board lists the hottest words', (await board.locator('#hot').innerText()).includes('loď na moři'));
  await board.getByRole('button', { name: 'Odkrýt' }).click();
  await page.waitForTimeout(300);
  check('… and reveals the frame', (await board.locator('#secret').getAttribute('class')).includes('open'));
  await shot(page, 'deck-secret.png');
  await next(); // radar1
  await p1.locator('input[name=q]').fill('auto na pláži');
  await p1.getByRole('button', { name: 'Hledat' }).click();
  await page.waitForTimeout(1200);
  check('the radar test tells a phone where the target ranks', /cíl na \d+\. místě/.test(await p1.locator('body').innerText()));
  check('the board ranks the best descriptions', (await board.locator('[data-best="0"]').innerText()).includes('Anna'));
  await shot(page, 'deck-radar.png');
  await next(); // radar2
  await next(); // radar3
  await next(); // tokens-cost
  await next(); // rag
  await next(); // pairs
  check('the pairs slide tells the class to make pairs', await board.getByText('dvojic').first().isVisible());
  await next(); // game
  check('the deck ends with the title of the game', await board.getByText('Operace 2007').isVisible());
  check('no errors on any slide', errors.length === 0, errors.join(' | ').slice(0, 600));
} catch (error) {
  if (error === null) error = undefined;
  if (error) {
  check('the test ran to the end', false, error.message.split('\n')[0]);
  await shot(page, 'deck-failure.png');
  }
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `${failed.length} of ${results.length} checks failed` : `all ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
