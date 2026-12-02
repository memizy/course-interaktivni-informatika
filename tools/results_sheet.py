# A picture of search results (search_test.mjs): one row per query, its best frames left to
# right, each labelled with episode and time. For checking the search by eye.
# Usage: python tools/results_sheet.py <index dir> <results.json> <out.jpg> [per row]
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

index_dir, results_path, out = sys.argv[1:4]
per_row = int(sys.argv[4]) if len(sys.argv) > 4 else 6
results = json.load(open(results_path, encoding='utf-8'))
TW, TH, LABEL = 192, 144, 26
try:
    font = ImageFont.truetype('arial.ttf', 15)
    small = ImageFont.truetype('arial.ttf', 12)
except OSError:
    font = small = ImageFont.load_default()

sheet = Image.new('RGB', (per_row * (TW + 4) + 4, len(results) * (TH + LABEL + 6) + 4), 'white')
draw = ImageDraw.Draw(sheet)
for r, res in enumerate(results):
    y = 4 + r * (TH + LABEL + 6)
    draw.text((6, y), res['q'], fill='black', font=font)
    for c, t in enumerate(res['top'][:per_row]):
        img = Image.open(os.path.join(index_dir, 'frames', t['ep'], f"{t['s']:04d}.jpg")).resize((TW, TH))
        x = 4 + c * (TW + 4)
        sheet.paste(img, (x, y + LABEL - 6))
        label = f"{t['ep']} {t['s'] // 60:02d}:{t['s'] % 60:02d}"
        draw.rectangle((x, y + LABEL - 6, x + 70, y + LABEL + 10), fill='black')
        draw.text((x + 3, y + LABEL - 5), label, fill='white', font=small)
sheet.save(out, quality=80)
print(out)
