// How long a class waits for the deck's tokens and vectors under the App's limit on service
// calls (host-sdk: 30 a minute, 10 at once – a token bucket refilling 0.5 a second; more is
// refused with RATE_LIMITED). Compares the deck before 2026-12-17 (one call per word; a refused
// call is retried only when the state changes again) with the queue it has now (texts batched –
// ai.embed takes 16 texts, ai.tokenize one text of up to 2000 characters holding many words –
// and calls paced under the limit).
//
// Usage: node tools/service_load.mjs [--class 28] [--spread 20] [--latency 0.3] [--runs 200]
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : dflt; };
const CLASS = arg('class', 28), SPREAD = arg('spread', 20), LAT = arg('latency', 0.3), RUNS = arg('runs', 200);
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

class Bucket {
  constructor(rate, burst) { this.rate = rate; this.cap = burst; this.tokens = burst; this.at = 0; }
  take(t) { this.tokens = Math.min(this.cap, this.tokens + (t - this.at) * this.rate); this.at = t; if (this.tokens >= 1) { this.tokens -= 1; return true; } return false; }
}

/** The old deck: a call per word when an update arrives; refused ones wait for the next update. */
function oldDeck(times) {
  const bucket = new Bucket(0.5, 10);
  const events = times.map((t, i) => ({ t, kind: 'word', i })).sort((a, b) => a.t - b.t);
  const done = new Array(times.length).fill(null), pending = new Set();
  let calls = 0, refused = 0;
  const q = [...events];
  while (q.length) {
    q.sort((a, b) => a.t - b.t);
    const ev = q.shift();
    if (ev.kind === 'word') pending.add(ev.i);
    if (ev.kind === 'result') { done[ev.i] = ev.t; }
    // every update: ask for every word without a result that is not in flight
    for (const i of [...pending]) {
      calls++;
      if (bucket.take(ev.t)) { pending.delete(i); q.push({ t: ev.t + LAT, kind: 'result', i }); }
      else refused++;
    }
  }
  return { done, calls, refused };
}

/** The deck's queue: batches, paced to stay under the limit, no refusals. */
function newDeck(times) {
  const bucket = new Bucket(0.5, 10);
  const own = { budget: 9, perS: 1 / 2.1, at: 0 };
  const take = (t) => { own.budget = Math.min(9, own.budget + (t - own.at) * own.perS); own.at = t; if (own.budget < 1) return false; own.budget -= 1; return true; };
  const order = times.map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t);
  const done = new Array(times.length).fill(null);
  let queue = [], calls = 0, refused = 0, k = 0, t = 0;
  while (k < order.length || queue.length) {
    const nextWord = k < order.length ? order[k].t : Infinity;
    if (queue.length && take(t)) {
      const batch = queue.splice(0, 60); // one text of many words (2000 characters)
      calls++;
      if (!bucket.take(t)) refused++;
      for (const i of batch) done[i] = t + LAT;
      continue;
    }
    if (queue.length) { t = Math.min(nextWord, t + Math.max(0.01, (1 - own.budget) / own.perS)); }
    else t = nextWord;
    while (k < order.length && order[k].t <= t) queue.push(order[k++].i);
  }
  return { done, calls, refused };
}

const stat = (runs, f) => {
  const waits = [], never = [], calls = [], refused = [];
  for (let r = 0; r < RUNS; r++) {
    const times = Array.from({ length: CLASS }, () => rnd() * SPREAD);
    const res = f(times);
    const w = res.done.map((d, i) => (d === null ? null : d - times[i]));
    never.push(w.filter((x) => x === null).length);
    waits.push(...w.filter((x) => x !== null));
    calls.push(res.calls); refused.push(res.refused);
  }
  waits.sort((a, b) => a - b);
  const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  return { median: waits[Math.floor(waits.length / 2)], p95: waits[Math.floor(waits.length * 0.95)], max: waits.at(-1), never: avg(never), calls: avg(calls), refused: avg(refused) };
};
const fmt = (s) => `wait median ${s.median.toFixed(1)} s, 95 % ${s.p95.toFixed(1)} s, max ${s.max.toFixed(1)} s; never answered ${s.never.toFixed(1)} of ${CLASS}; calls ${s.calls.toFixed(0)}, refused ${s.refused.toFixed(0)}`;
console.log(`${CLASS} students type within ${SPREAD} s, a call takes ${LAT} s (${RUNS} runs):`);
console.log(`  before: ${fmt(stat(RUNS, oldDeck))}`);
console.log(`  now:    ${fmt(stat(RUNS, newDeck))}`);
