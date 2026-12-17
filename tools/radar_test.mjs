// The radar's quality on the game's own tasks: searches game/data exactly as the game does
// (SigLIP 2 base text, q8, the App's pinned revision; the text lowercased – SigLIP was trained on
// lowercased text; at most one hit per 8 s of an episode) and prints, for 39 queries a class would
// type (Czech and English, raw text), where the task's scene ranks, how many land in the first 8
// and the first 24 hits, and how sure the radar is: z = the best similarity against all frames'
// mean, in their standard deviations – the game's "zkuste jinak nebo anglicky" uses it (SURE_Z).
//
// Usage (from the course folder): node tools/radar_test.mjs [--variant raw|capital|photo] [--extra "q1" "q2" …]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('./package.json', import.meta.url));
const { AutoTokenizer, SiglipTextModel } = await import(pathToFileURL(require.resolve('@huggingface/transformers')).href);

const SOURCE = 'onnx-community/siglip2-base-patch16-224-ONNX', REVISION = 'ba1f3b0843f24bc5417d38e19c37b287d719b2f4';
const fr = JSON.parse(readFileSync('game/data/frames.json', 'utf8'));
const n = fr.rows.length, scales = new Float32Array(n), data = new Int8Array(n * fr.dim);
for (const name of fr.parts) {
  const p = JSON.parse(readFileSync('game/data/' + name, 'utf8'));
  scales.set(new Float32Array(Buffer.from(p.scales, 'base64').buffer.slice(0)), p.start);
  data.set(new Int8Array(Buffer.from(p.data, 'base64')), p.start * fr.dim);
}
const tok = await AutoTokenizer.from_pretrained(SOURCE, { revision: REVISION });
const model = await SiglipTextModel.from_pretrained(SOURCE, { revision: REVISION, dtype: 'q8' });
const epi = Object.fromEntries(fr.episodes.map((e, i) => [e.id, i]));

// task: [episode, from s, to s, queries]
const TASKS = {
  seno: ['54', 30, 120, ['seno na autě', 'auto se senem', 'fialové auto', 'auto', 'car with hay', 'purple car', 'sláma']],
  folie: ['12', 60, 160, ['trajekt', 'přístav', 'zabalený muž', 'muž ve fólii', 'ferry', 'man wrapped in plastic', 'parkoviště']],
  muzeum: ['18', 150, 220, ['tulipán', 'muzeum', 'muzeum s tulipánem', 'tulip', 'museum', 'výloha s tulipánem']],
  mikrofon: ['43', 200, 280, ['rádio', 'mikrofon', 'rozhlasové studio', 'radio studio', 'microphone', 'žena mluví do mikrofonu']],
  jeptiska: ['78', 130, 180, ['hory', 'převlek', 'jeptiška', 'převlek v horách', 'mountains', 'nun', 'louka']],
  hrad: ['82', 0, 200, ['hrad', 'vlajka', 'rakouská vlajka', 'castle', 'flag', 'hrad s vlajkou']],
};
const V = { raw: (q) => q.toLocaleLowerCase(), capital: (q) => q[0].toUpperCase() + q.slice(1), photo: (q) => `a photo of ${q}`.toLocaleLowerCase() };
const vi = process.argv.indexOf('--variant');
const variant = vi > 0 ? process.argv[vi + 1] : 'raw';
const ei = process.argv.indexOf('--extra');
const extra = ei > 0 ? process.argv.slice(ei + 1) : ['lorem ipsum dolor sit amet', 'skibidi toilet sigma', 'ghikbt', 'komunisté', 'nevím'];

async function search(text) {
  const v = Float32Array.from((await model(tok(text, { padding: 'max_length', max_length: 64, truncation: true }))).pooler_output.data);
  const norm = Math.hypot(...v), sims = new Float32Array(n);
  let sum = 0, sq = 0;
  for (let r = 0; r < n; r++) { let d = 0; for (let i = 0; i < fr.dim; i++) d += data[r * fr.dim + i] * v[i]; sims[r] = (d * scales[r]) / norm; sum += sims[r]; sq += sims[r] * sims[r]; }
  const mean = sum / n, sd = Math.sqrt(Math.max(1e-12, sq / n - mean * mean));
  const order = [...sims.keys()].sort((a, b) => sims[b] - sims[a]);
  const hits = [];
  for (const r of order) { const [e, s] = fr.rows[r]; if (hits.some(([he, hs]) => he === e && Math.abs(hs - s) < 8)) continue; hits.push([e, s]); if (hits.length >= 500) break; }
  return { hits, z: (sims[order[0]] - mean) / sd };
}
const rows = [];
for (const [task, [ep, a, b, qs]] of Object.entries(TASKS)) {
  for (const q of qs) {
    const { hits, z } = await search(V[variant](q));
    const i = hits.findIndex(([e, s]) => e === epi[ep] && s >= a && s <= b);
    const rank = i < 0 ? 999 : i + 1;
    rows.push({ task, q, rank, z });
    console.log(`${task.padEnd(9)} ${q.padEnd(26)} rank ${String(rank).padStart(3)}  z ${z.toFixed(2)}`);
  }
}
const s = rows.map((r) => r.rank).sort((x, y) => x - y);
console.log(`\n${variant}: in the first 8: ${rows.filter((r) => r.rank <= 8).length} / ${rows.length}, in the first 24: ${rows.filter((r) => r.rank <= 24).length}, median rank ${s[s.length >> 1]}`);
const zs = (f) => rows.filter(f).map((r) => r.z).sort((x, y) => x - y);
const found = zs((r) => r.rank <= 24), missed = zs((r) => r.rank > 24);
console.log(`z when the scene is in the first 24: min ${found[0]?.toFixed(2)}, median ${found[found.length >> 1]?.toFixed(2)}; when it is not: median ${missed[missed.length >> 1]?.toFixed(2)}, max ${missed.at(-1)?.toFixed(2)}`);
for (const q of extra) { const { z } = await search(V[variant](q)); console.log(`(no task) ${q.padEnd(28)} z ${z.toFixed(2)}`); }
