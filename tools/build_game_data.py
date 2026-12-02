# Builds the data of the game "Operace 2007" from the frame index (index_frames.py):
#   game/frames/<episode>/<second:04d>.webp   a frame every `step` seconds, 160×120 (phones show these)
#   game/data/frames.json                     episodes and, per row, [episode index, second]
#   game/data/emb-<n>.json                    the rows' SigLIP 2 base embeddings, int8 with a scale
#                                             per row (base64), in parts under the proxy's 5 MB
# Frames nobody would search for are left out: dark and flat (black between scenes) or light
# and flat (the white credits) – they are close to every text in the model's space and would
# crowd the results.
#
# Usage: python tools/build_game_data.py <index dir> <course dir> [--step 2]
import argparse
import base64
import json
import os
import shutil

import numpy as np
from PIL import Image, ImageStat

parser = argparse.ArgumentParser()
parser.add_argument('index')
parser.add_argument('course')
parser.add_argument('--step', type=int, default=2)
parser.add_argument('--part-rows', type=int, default=4000)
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


def boring(img):
    """Nearly one colour: a black cut, a white credits card, a blank title."""
    stat = ImageStat.Stat(img.convert('L'))
    mean, std = stat.mean[0], stat.stddev[0]
    # Measured on the series: black cuts mean < 10, std < 7; the credits mean 240, std 15;
    # a grey beach (std 19) or a museum against the sky (mean 42, std 8) must stay.
    return (mean < 30 and std < 12) or (mean > 215 and std < 30)


episodes, rows, vectors, skipped = [], [], [], 0
for e_i, ep in enumerate(index['episodes']):
    folder = os.path.join(out_frames, ep['id'])
    os.makedirs(folder, exist_ok=True)
    kept = 0
    for s in range(0, ep['frames'], args.step):
        img = Image.open(os.path.join(args.index, 'frames', ep['id'], f'{s:04d}.jpg'))
        if boring(img):
            skipped += 1
            continue
        img.resize((160, 120), Image.LANCZOS).save(os.path.join(folder, f'{s:04d}.webp'), quality=55, method=6)
        rows.append([e_i, s])
        vectors.append(emb[ep['row'] + s])
        kept += 1
    episodes.append({'id': ep['id'], 'title': ep['title'], 'seconds': ep['frames'], 'frames': kept})
    print(ep['id'], kept, flush=True)

V = np.stack(vectors)
V /= np.linalg.norm(V, axis=1, keepdims=True)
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
