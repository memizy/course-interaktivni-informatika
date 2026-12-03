# Builds the data of the game "Operace 2007" from the frame index (index_frames.py):
#   game/frames/<episode>/<second:04d>.webp   a frame every `step` seconds, 320×240 – the series' own size,
#                                             so details (a number on a door, a chimney) can be read
#   game/data/frames.json                     episodes and, per row, [episode index, second]
#   game/data/emb-<n>.json                    the rows' SigLIP 2 base embeddings, int8 with a scale
#                                             per row (base64), in parts under the proxy's 5 MB
# Frames nobody would search for are left out: dark and flat (black between scenes) or light
# and flat (the white credits), and "hubs" – frames (dark, blurred, empty) that come up among
# the best results of many unrelated texts. Hubs are found the standard way, by k-occurrence:
# 60 varied probe texts, each one's 30 nearest frames; a frame in the top of `--hub` or more
# probes is left out. The probes go through the same model's text encoder (torch, the same
# weights as the App's ONNX copy).
#
# Usage: python tools/build_game_data.py <index dir> <course dir> [--step 2]
import argparse
import base64
import json
import os
import shutil

import numpy as np
from PIL import Image, ImageFilter, ImageStat

parser = argparse.ArgumentParser()
parser.add_argument('index')
parser.add_argument('course')
parser.add_argument('--step', type=int, default=2)
parser.add_argument('--part-rows', type=int, default=4000)
parser.add_argument('--hub', type=int, default=4)
args = parser.parse_args()

index = json.load(open(os.path.join(args.index, 'index.json'), encoding='utf-8'))
dim = index['dim']
total = sum(e['frames'] for e in index['episodes'])
emb = np.fromfile(os.path.join(args.index, 'embeddings-siglip2-base.f16'), dtype=np.float16).reshape(total, dim).astype(np.float32)

out_frames = os.path.join(args.course, 'game', 'frames')
out_data = os.path.join(args.course, 'game', 'data')
shutil.rmtree(out_frames, ignore_errors=True)
shutil.rmtree(out_data, ignore_errors=True)
os.makedirs(out_data)


# Shots left out for a school audience (episode → [first, last] second): 18 – a "SEXMUSEUM"
# shop sign on an Amsterdam street (the owner's call of 2026-12-02).
EXCLUDE = {'18': [(100, 108)]}


def excluded(ep, s):
    return any(a <= s <= b for a, b in EXCLUDE.get(ep, []))


def boring(img):
    """Nearly one colour: a black cut, a white credits card, a blank title."""
    stat = ImageStat.Stat(img.convert('L'))
    mean, std = stat.mean[0], stat.stddev[0]
    # Measured on the series: black cuts mean < 10, std < 7; the credits mean 240, std 15.
    # Frames without detail (the mean of an edge filter under 2: dark, blurred, empty – they
    # won the results of long texts) go too; real scenes measured 2.7 and more.
    edges = ImageStat.Stat(img.convert('L').filter(ImageFilter.FIND_EDGES)).mean[0]
    return (mean < 30 and std < 12) or (mean > 215 and std < 30) or edges < 2.0


episodes, rows, vectors, skipped = [], [], [], 0
for e_i, ep in enumerate(index['episodes']):
    folder = os.path.join(out_frames, ep['id'])
    os.makedirs(folder, exist_ok=True)
    kept = 0
    for s in range(0, ep['frames'], args.step):
        img = Image.open(os.path.join(args.index, 'frames', ep['id'], f'{s:04d}.jpg'))
        if excluded(ep['id'], s) or boring(img):
            skipped += 1
            continue
        img.save(os.path.join(folder, f'{s:04d}.webp'), quality=70, method=6)
        rows.append([e_i, s])
        vectors.append(emb[ep['row'] + s])
        kept += 1
    episodes.append({'id': ep['id'], 'title': ep['title'], 'seconds': ep['frames'], 'frames': kept})
    print(ep['id'], kept, flush=True)

V = np.stack(vectors)
V /= np.linalg.norm(V, axis=1, keepdims=True)

# --- hubs ---
import torch
from transformers import AutoModel, AutoTokenizer

PROBES = [
    'žena řídí auto', 'muž v obleku', 'pláž a moře', 'kočka', 'pes na procházce', 'hory se sněhem', 'větrný mlýn',
    'lidé v restauraci', 'muž pije pivo', 'žena se směje', 'dítě si hraje', 'vlak na nádraží', 'loď na moři',
    'kostel', 'muzeum', 'obchod s oblečením', 'trh se zeleninou', 'rozhlasové studio', 'hotelový pokoj', 'postel',
    'kuchyň', 'jídlo na talíři', 'kniha', 'telefon', 'počítač', 'policista', 'fotbal', 'jízdní kolo', 'most přes řeku',
    'zahrada s květinami', 'les', 'pole', 'noční město', 'déšť', 'slunečný den', 'tančící lidé', 'koncert',
    'muž v zeleném tričku', 'blondýnka v bílých šatech', 'dva lidé se hádají', 'objímání', 'auto na dálnici',
    'lanovka', 'hrad', 'socha', 'vlajka', 'kancelář', 'schody', 'okno', 'dveře', 'a man in a car', 'a woman on a phone',
    'people at a table', 'a sailing boat', 'a red bus', 'a crowd in a square', 'an old lady', 'a tulip shop', 'a church tower', 'a cup of coffee',
]
tok = AutoTokenizer.from_pretrained(index['model'])
txt = AutoModel.from_pretrained(index['model']).eval()
with torch.no_grad():
    enc = tok(PROBES, padding='max_length', max_length=64, truncation=True, return_tensors='pt')
    T = txt.get_text_features(**enc)
    T = (T.pooler_output if hasattr(T, 'pooler_output') else T).float().numpy()
T /= np.linalg.norm(T, axis=1, keepdims=True)
sims = T @ V.T
count = np.zeros(len(V), int)
for row in sims:
    count[np.argpartition(-row, 30)[:30]] += 1
keep = count < args.hub
print(f'hubs: {int((~keep).sum())} frames in the top 30 of {args.hub}+ of {len(PROBES)} probes', flush=True)
for (e_i, s), k in zip(rows, keep):
    if not k:
        os.remove(os.path.join(out_frames, index['episodes'][e_i]['id'], f'{s:04d}.webp'))
rows = [r for r, k in zip(rows, keep) if k]
V = V[keep]
for ep_i, ep in enumerate(episodes):
    ep['frames'] = sum(1 for r in rows if r[0] == ep_i)
skipped += int((~keep).sum())
scales = np.abs(V).max(axis=1) / 127.0
Q = np.clip(np.round(V / scales[:, None]), -127, 127).astype(np.int8)

parts = []
for p, start in enumerate(range(0, len(rows), args.part_rows)):
    end = min(len(rows), start + args.part_rows)
    name = f'emb-{p}.json'
    with open(os.path.join(out_data, name), 'w', encoding='utf-8') as f:
        json.dump({'start': start, 'rows': end - start, 'dim': dim,
                   'scales': base64.b64encode(scales[start:end].astype('<f4').tobytes()).decode(),
                   'data': base64.b64encode(Q[start:end].tobytes()).decode()}, f)
    parts.append(name)

with open(os.path.join(out_data, 'frames.json'), 'w', encoding='utf-8') as f:
    json.dump({'model': index['model'], 'dim': dim, 'step': args.step, 'parts': parts, 'episodes': episodes, 'rows': rows}, f, ensure_ascii=False, separators=(',', ':'))
print(f'{len(rows)} frames kept, {skipped} left out, {len(parts)} parts', flush=True)
