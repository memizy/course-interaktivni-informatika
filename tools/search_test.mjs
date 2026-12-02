// Searches the frame index (index_frames.py) with texts encoded exactly as Memizy encodes them
// in the browser: transformers.js, SigLIP 2 base text encoder, q8, the pinned revision of the
// App's model store, padding to 64 tokens. Prints the best frames per query and writes a
// picture of them (one row per query) for checking by eye.
//
// Usage (from the platform repository, which has @huggingface/transformers installed):
//   node <this file> <index dir> <out.json> "query 1" "query 2" …
// Then: python tools/results_sheet.py <index dir> <out.json> <sheet.jpg>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AutoTokenizer, SiglipTextModel } from '@huggingface/transformers';

const SOURCE = 'onnx-community/siglip2-base-patch16-224-ONNX';
const REVISION = 'ba1f3b0843f24bc5417d38e19c37b287d719b2f4';
const [dir, out, ...queries] = process.argv.slice(2);
const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
const raw = readFileSync(join(dir, 'embeddings-siglip2-base.f16'));
const rows = index.episodes.reduce((n, e) => n + e.frames, 0);
const dim = index.dim;

// float16 → float32
const f16 = new Uint16Array(raw.buffer, raw.byteOffset, rows * dim);
const vec = new Float32Array(rows * dim);
for (let i = 0; i < f16.length; i++) {
  const h = f16[i], s = h >> 15, e = (h >> 10) & 31, f = h & 1023;
  vec[i] = (s ? -1 : 1) * (e === 0 ? f * 2 ** -24 : e === 31 ? (f ? NaN : Infinity) : (1 + f / 1024) * 2 ** (e - 15));
}
const where = [];
for (const e of index.episodes) for (let s = 0; s < e.frames; s++) where.push({ ep: e.id, title: e.title, s });

const tokenizer = await AutoTokenizer.from_pretrained(SOURCE, { revision: REVISION });
const model = await SiglipTextModel.from_pretrained(SOURCE, { revision: REVISION, dtype: 'q8' });

const results = [];
for (const q of queries) {
  const t0 = performance.now();
  const inputs = tokenizer(q, { padding: 'max_length', max_length: 64, truncation: true });
  const v = Float32Array.from((await model(inputs)).pooler_output.data);
  const n = Math.hypot(...v);
  for (let i = 0; i < dim; i++) v[i] /= n;
  const t1 = performance.now();
  const sims = new Float32Array(rows);
  for (let r = 0; r < rows; r++) {
    let d = 0;
    const o = r * dim;
    for (let i = 0; i < dim; i++) d += vec[o + i] * v[i];
    sims[r] = d;
  }
  const t2 = performance.now();
  // best frames, at most one per 5 s of the same episode
  const order = [...sims.keys()].sort((a, b) => sims[b] - sims[a]);
  const top = [];
  for (const r of order) {
    if (top.some((t) => t.ep === where[r].ep && Math.abs(t.s - where[r].s) < 5)) continue;
    top.push({ ...where[r], sim: +sims[r].toFixed(4) });
    if (top.length === 8) break;
  }
  results.push({ q, encodeMs: Math.round(t1 - t0), searchMs: Math.round(t2 - t1), top });
  console.log(`${q}  (encode ${Math.round(t1 - t0)} ms, search ${Math.round(t2 - t1)} ms over ${rows})`);
  for (const t of top.slice(0, 5)) console.log(`   ${t.ep} ${String(Math.floor(t.s / 60)).padStart(2, '0')}:${String(t.s % 60).padStart(2, '0')}  ${t.sim}  ${t.title}`);
}
writeFileSync(out, JSON.stringify(results, null, 1));
