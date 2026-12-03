// Checks the game's tasks against the game's own data: searches game/data exactly as the radar
// does (texts encoded by transformers.js with the App's pinned SigLIP 2 base text model, the
// int8 frame vectors, at most one hit per 8 s of an episode) and prints where each chapter's
// answer frame ranks for the given queries – a task is fair when a sensible description finds
// it among the first results. Also writes results.json for tools/results_sheet.py-like checks.
//
// Usage: node tools/check_tasks.mjs "query" [more queries…]   (from the course's folder)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AutoTokenizer, SiglipTextModel } from '@huggingface/transformers';

const SOURCE = 'onnx-community/siglip2-base-patch16-224-ONNX';
const REVISION = 'ba1f3b0843f24bc5417d38e19c37b287d719b2f4';
const dir = 'game/data';
const frames = JSON.parse(readFileSync(join(dir, 'frames.json'), 'utf8'));
const n = frames.rows.length;
const scales = new Float32Array(n);
const data = new Int8Array(n * frames.dim);
for (const name of frames.parts) {
  const part = JSON.parse(readFileSync(join(dir, name), 'utf8'));
  scales.set(new Float32Array(Buffer.from(part.scales, 'base64').buffer.slice(0)), part.start);
  data.set(new Int8Array(Buffer.from(part.data, 'base64')), part.start * frames.dim);
}
const tokenizer = await AutoTokenizer.from_pretrained(SOURCE, { revision: REVISION });
const model = await SiglipTextModel.from_pretrained(SOURCE, { revision: REVISION, dtype: 'q8' });

const out = [];
for (const q of process.argv.slice(2)) {
  // SigLIP was trained on lowercased text (the App's model store lowercases too).
  const v = Float32Array.from((await model(tokenizer(q.toLocaleLowerCase(), { padding: 'max_length', max_length: 64, truncation: true }))).pooler_output.data);
  const norm = Math.hypot(...v);
  const sims = new Float32Array(n);
  for (let r = 0; r < n; r++) {
    let d = 0;
    for (let i = 0; i < frames.dim; i++) d += data[r * frames.dim + i] * v[i];
    sims[r] = (d * scales[r]) / norm;
  }
  const order = [...sims.keys()].sort((a, b) => sims[b] - sims[a]);
  const hits = [];
  for (const r of order) {
    const [e, s] = frames.rows[r];
    if (hits.some((h) => h.e === e && Math.abs(h.s - s) < 8)) continue;
    hits.push({ e, s, ep: frames.episodes[e].id, sim: +sims[r].toFixed(4) });
    if (hits.length === 8) break;
  }
  out.push({ q, top: hits.map((h) => ({ ep: h.ep, s: h.s, sim: h.sim })) });
  console.log(`${q}\n   ${hits.map((h) => `${h.ep} ${Math.floor(h.s / 60)}:${String(h.s % 60).padStart(2, '0')}`).join(' · ')}`);
}
writeFileSync(join(process.env.TEMP ?? '.', 'check_tasks.json'), JSON.stringify(out, null, 1));
