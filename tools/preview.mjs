// A preview of the seminar on this computer, before anything is pushed: the board and phones
// side by side in one Edge window, everything clickable. The game's frames and vectors come
// from this repository's files (in place of gh.memizy.com), and the real models answer: SigLIP
// 2 base for the radar and the map (ai.embed), GPT-4o's tokenizer (ai.tokenize) – run here in
// Node by transformers.js, the App's version and pinned revisions. The ciphers are the real set.
//
// Run: `cd tools && node preview.mjs game|deck|zaver [phones]`; close the window to end.
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { AutoTokenizer, SiglipTextModel } from '@huggingface/transformers';

const here = dirname(fileURLToPath(import.meta.url));
const course = resolve(here, '..');
const require = createRequire(import.meta.url);
const which = process.argv[2] ?? 'game';
const phones = Number(process.argv[3] ?? 2);
const page = { game: 'game/index.html', deck: 'pages/ai-pod-kapotou/index.html', zaver: 'pages/zaver/index.html' }[which];
if (!page) throw new Error('game | deck | zaver');

console.log('Loading the models (the first time they download, ~330 MB)…');
const siglip = { source: 'onnx-community/siglip2-base-patch16-224-ONNX', revision: 'ba1f3b0843f24bc5417d38e19c37b287d719b2f4' };
const sTok = await AutoTokenizer.from_pretrained(siglip.source, { revision: siglip.revision });
const sModel = await SiglipTextModel.from_pretrained(siglip.source, { revision: siglip.revision, dtype: 'q8' });
const gTok = await AutoTokenizer.from_pretrained('Xenova/gpt-4o', { revision: '7956d98f2a83b2751a98ea7136fdf7fe6cf54e69' });

const out = mkdtempSync(join(tmpdir(), 'preview-'));
const built = spawnSync('bun', ['build', join(here, 'e2e/host-entry.ts'), '--outfile', join(out, 'host.js'), '--target', 'browser', '--define', 'process.env.NODE_ENV="production"'], { encoding: 'utf8', shell: process.platform === 'win32' });
if (built.status !== 0) throw new Error(built.stderr || built.stdout);
const hostJs = readFileSync(join(out, 'host.js'), 'utf8');
const sdk = readFileSync(join(dirname(require.resolve('@memizy/plugin-sdk')), 'bundle/memizy-sdk.bundle.js'), 'utf8');
const html = readFileSync(join(course, page), 'utf8');
const set = JSON.parse(readFileSync(join(course, 'sets/sifry/index.json'), 'utf8'));

const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--start-maximized'] });
const context = await browser.newContext({ viewport: null });
await context.route('https://cdn.jsdelivr.net/npm/@memizy/**', (r) => r.fulfill({ body: sdk, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
await context.route('https://host.test/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Náhled – ${which}</title></head><body style="margin:0;background:#ddd"><div id="app"></div><script>${hostJs.replace(/<\/script/g, '<\\/script')}</script></body></html>` }));
// gh.memizy.com/gh/memizy/course-interaktivni-informatika@<commit>/<path> → this repository's file
await context.route('https://gh.memizy.com/**', (r) => {
  const path = decodeURIComponent(new URL(r.request().url()).pathname).replace(/^\/gh\/[^/]+\/[^/@]+@[0-9a-f]+\//, '');
  const file = join(course, path);
  const cors = { 'access-control-allow-origin': '*' };
  if (!existsSync(file)) return r.fulfill({ status: 404, headers: cors, body: '' });
  const type = file.endsWith('.json') ? 'application/json' : file.endsWith('.webp') ? 'image/webp' : 'application/octet-stream';
  return r.fulfill({ body: readFileSync(file), contentType: type, headers: cors });
});

const tab = await context.newPage();
await tab.exposeFunction('nodeEmbed', async (texts) => {
  const vectors = [];
  for (const t of texts) {
    const v = Array.from((await sModel(sTok(t || ' ', { padding: 'max_length', max_length: 64, truncation: true }))).pooler_output.data);
    const n = Math.hypot(...v) || 1;
    vectors.push(v.map((x) => x / n));
  }
  return vectors;
});
await tab.exposeFunction('nodeTokenize', async (text) => {
  const ids = gTok.encode(text, { add_special_tokens: false });
  const pieces = [];
  let shown = '', start = 0;
  for (let i = 0; i < ids.length; i++) {
    const t = gTok.decode(ids.slice(0, i + 1));
    if (t.endsWith('�') && i < ids.length - 1) continue;
    pieces.push({ text: t.slice(shown.length), count: i + 1 - start });
    shown = t;
    start = i + 1;
  }
  return { count: ids.length, ids, pieces };
});
await tab.goto('https://host.test/');
const names = ['Anna', 'Ben', 'Cyril', 'Dana'];
const players = Array.from({ length: phones }, (_, i) => ({ id: `p${i + 1}`, name: names[i] ?? `Hráč ${i + 1}` }));
await tab.evaluate(([h, o]) => window.runGame(h, o), [html, { players, settings: which === 'game' ? { chapterMinutes: 5 } : {}, set: which === 'game' ? set : undefined, noSet: which !== 'game', boardWidth: 1100, phoneWidth: 360 }]);
console.log(`Preview "${which}" is open: the board on the left, ${phones} phones on the right. Close the window to end.`);
await new Promise((resolve) => browser.on('disconnected', resolve));
