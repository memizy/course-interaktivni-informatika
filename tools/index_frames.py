# Indexes a folder of episodes for search by meaning: one frame per second, a small JPEG of
# each frame, and its SigLIP 2 (base, patch 16, 224) image embedding – the same model whose
# text encoder runs in Memizy (`ai.embed`), so texts and frames land in one vector space.
#
# Usage (Python with torch + transformers, a CUDA GPU if there is one):
#   python tools/index_frames.py <episodes dir> <out dir> [--fps 1]
# Out:
#   <out>/frames/<episode>/<second:04d>.jpg   320 px wide, for phones and for checking
#   <out>/index.json                          episodes and the row of each frame
#   <out>/embeddings-siglip2-base.f16         float16 rows of 768, L2-normalised
# Episodes already indexed are skipped (delete the out dir to start again).
import argparse
import json
import os
import re
import subprocess

import numpy as np
import torch
from PIL import Image
from transformers import AutoModel, AutoProcessor

MODEL = 'google/siglip2-base-patch16-224'
W, H = 320, 240

parser = argparse.ArgumentParser()
parser.add_argument('videos')
parser.add_argument('out')
parser.add_argument('--fps', type=float, default=1.0)
parser.add_argument('--ffmpeg', default='ffmpeg')
args = parser.parse_args()

device = 'cuda' if torch.cuda.is_available() else 'cpu'
dtype = torch.float16 if device == 'cuda' else torch.float32
model = AutoModel.from_pretrained(MODEL, dtype=dtype).to(device).eval()
processor = AutoProcessor.from_pretrained(MODEL)


def episode_id(name):
    m = re.match(r'Where are the Joneses (\d+[A-Za-z]?)', name)
    if m:
        return m.group(1).upper()
    m = re.match(r'Where are the Joneses Out-takes (\d+)', name)
    return f'OT{m.group(1)}' if m else name


def title(name):
    return re.sub(r'^Where are the Joneses\s*\d*[A-Za-z]?\s*-?\s*', '', name[:-4]).strip() or name[:-4]


def frames(path):
    """Raw RGB frames at `fps`, scaled to W×H (the series is 320×240 already)."""
    cmd = [args.ffmpeg, '-v', 'error', '-i', path, '-vf', f'fps={args.fps},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    n = len(raw) // (W * H * 3)
    return np.frombuffer(raw[: n * W * H * 3], dtype=np.uint8).reshape(n, H, W, 3)


@torch.no_grad()
def embed(images):
    out = []
    for i in range(0, len(images), 64):
        batch = processor(images=images[i : i + 64], return_tensors='pt').to(device)
        feats = model.get_image_features(pixel_values=batch['pixel_values'].to(dtype))
        feats = feats.pooler_output if hasattr(feats, 'pooler_output') else feats
        feats = torch.nn.functional.normalize(feats.float(), dim=-1)
        out.append(feats.cpu().numpy().astype(np.float16))
    return np.concatenate(out)


os.makedirs(args.out, exist_ok=True)
index_path = os.path.join(args.out, 'index.json')
emb_path = os.path.join(args.out, 'embeddings-siglip2-base.f16')
index = json.load(open(index_path, encoding='utf-8')) if os.path.exists(index_path) else {'model': MODEL, 'fps': args.fps, 'dim': 768, 'episodes': []}
done = {e['file'] for e in index['episodes']}
rows = sum(e['frames'] for e in index['episodes'])

files = sorted(f for f in os.listdir(args.videos) if f.endswith('.mp4'))
for name in files:
    if name in done:
        continue
    ep = episode_id(name)
    arr = frames(os.path.join(args.videos, name))
    images = [Image.fromarray(a) for a in arr]
    folder = os.path.join(args.out, 'frames', ep)
    os.makedirs(folder, exist_ok=True)
    for s, img in enumerate(images):
        img.save(os.path.join(folder, f'{s:04d}.jpg'), quality=72)
    vectors = embed(images)
    with open(emb_path, 'ab') as f:
        f.write(vectors.tobytes())
    index['episodes'].append({'id': ep, 'file': name, 'title': title(name), 'frames': len(images), 'row': rows})
    rows += len(images)
    with open(index_path, 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print(f'{ep} {len(images)} frames, {rows} rows', flush=True)
print('done', rows, flush=True)
