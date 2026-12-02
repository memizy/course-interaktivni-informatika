# The map of frames for the deck's slide "Mapa snímků": about 500 varied frames of the series
# laid out in 2D by meaning (t-SNE over their SigLIP 2 base vectors, so similar scenes sit
# together), with their vectors (int8 + a scale) so the board can find the frames nearest to a
# text typed on a phone (`ai.embed`). A text is not placed into the layout itself: texts and
# pictures lie in different parts of the model's space (the "modality gap"); the slide marks
# the nearest frames instead. Writes the deck's JSON block `#frame-map`.
#
# Usage: python tools/build_map.py <index dir> <deck html> [--n 500]
import argparse
import base64
import json
import os
import re

import numpy as np
from PIL import Image, ImageFilter, ImageStat

parser = argparse.ArgumentParser()
parser.add_argument('index')
parser.add_argument('deck')
parser.add_argument('--n', type=int, default=500)
parser.add_argument('--step', type=int, default=2)
args = parser.parse_args()

index = json.load(open(os.path.join(args.index, 'index.json'), encoding='utf-8'))
dim = index['dim']
total = sum(e['frames'] for e in index['episodes'])
emb = np.fromfile(os.path.join(args.index, 'embeddings-siglip2-base.f16'), dtype=np.float16).reshape(total, dim).astype(np.float32)
emb /= np.linalg.norm(emb, axis=1, keepdims=True)


# Shots left out for a school audience (episode → [first, last] second): 18 – a "SEXMUSEUM"
# shop sign on an Amsterdam street (the owner's call of 2026-12-02).
EXCLUDE = {'18': [(100, 108)]}


def excluded(ep, s):
    return any(a <= s <= b for a, b in EXCLUDE.get(ep, []))


def boring(path):
    img = Image.open(path).convert('L')
    stat = ImageStat.Stat(img)
    mean, std = stat.mean[0], stat.stddev[0]
    edges = ImageStat.Stat(img.filter(ImageFilter.FIND_EDGES)).mean[0]
    return (mean < 30 and std < 12) or (mean > 215 and std < 30) or edges < 2.0  # as build_game_data.py


# candidates: the game's frames (every `step` s, not boring)
cand = []
for ep in index['episodes']:
    for s in range(0, ep['frames'], args.step):
        if not excluded(ep['id'], s) and not boring(os.path.join(args.index, 'frames', ep['id'], f'{s:04d}.jpg')):
            cand.append((ep['id'], s, ep['row'] + s))
print(len(cand), 'candidates', flush=True)

# varied frames: walk the series evenly and skip a frame too close to one already taken
rng = np.random.default_rng(7)
order = rng.permutation(len(cand))
chosen = []
taken = np.zeros((0, dim), np.float32)
for i in order:
    v = emb[cand[i][2]]
    if len(taken) and float((taken @ v).max()) > 0.93:
        continue
    chosen.append(cand[i])
    taken = np.vstack([taken, v])
    if len(chosen) >= args.n:
        break
X = emb[[c[2] for c in chosen]]
print(len(chosen), 'chosen', flush=True)


def tsne(X, perplexity=30.0, iters=1000, seed=0):
    """Exact t-SNE (van der Maaten & Hinton 2008) with cosine distances – fine for ~500 points."""
    n = len(X)
    D = np.maximum(0, 1 - X @ X.T)  # cosine distance
    np.fill_diagonal(D, 0)
    P = np.zeros((n, n))
    target = np.log(perplexity)
    for i in range(n):
        lo, hi, beta = 1e-20, 1e20, 1.0
        d = np.delete(D[i], i)
        for _ in range(60):
            p = np.exp(-d * beta)
            sp = p.sum() or 1e-12
            H = np.log(sp) + beta * (d * p).sum() / sp
            if abs(H - target) < 1e-5:
                break
            if H > target:
                lo = beta
                beta = beta * 2 if hi == 1e20 else (beta + hi) / 2
            else:
                hi = beta
                beta = beta / 2 if lo == 1e-20 else (beta + lo) / 2
        P[i, np.arange(n) != i] = p / sp
    P = (P + P.T) / (2 * n)
    P = np.maximum(P, 1e-12)
    r = np.random.default_rng(seed)
    Y = r.normal(0, 1e-4, (n, 2))
    vel = np.zeros_like(Y)
    gains = np.ones_like(Y)
    for it in range(iters):
        exag = 12.0 if it < 250 else 1.0
        sq = (Y * Y).sum(1)
        num = 1 / (1 + sq[:, None] + sq[None, :] - 2 * Y @ Y.T)
        np.fill_diagonal(num, 0)
        Q = np.maximum(num / num.sum(), 1e-12)
        PQ = (exag * P - Q) * num
        grad = 4 * ((np.diag(PQ.sum(1)) - PQ) @ Y)
        mom = 0.5 if it < 250 else 0.8
        gains = (gains + 0.2) * ((grad > 0) != (vel > 0)) + gains * 0.8 * ((grad > 0) == (vel > 0))
        gains = np.maximum(gains, 0.01)
        vel = mom * vel - 200.0 * gains * grad
        Y += vel
        Y -= Y.mean(0)
    return Y


Y = tsne(X)
Y = (Y - Y.min(0)) / (Y.max(0) - Y.min(0))
scales = np.abs(X).max(1) / 127.0
Q = np.clip(np.round(X / scales[:, None]), -127, 127).astype(np.int8)
data = {
    'model': index['model'], 'dim': dim,
    'frames': [[e, s, round(float(x), 4), round(float(y), 4)] for (e, s, _), (x, y) in zip(chosen, Y)],
    'scales': base64.b64encode(scales.astype('<f4').tobytes()).decode(),
    'data': base64.b64encode(Q.tobytes()).decode(),
}
html = open(args.deck, encoding='utf-8').read()
block = re.compile(r'(<script type="application/json" id="frame-map">)([\s\S]*?)(</script>)')
assert block.search(html), 'the deck has no #frame-map block'
html = block.sub(lambda m: m.group(1) + json.dumps(data, separators=(',', ':')) + m.group(3), html)
open(args.deck, 'w', encoding='utf-8').write(html)
print('map written:', len(chosen), 'frames', flush=True)
