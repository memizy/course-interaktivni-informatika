# Real next-token probabilities for the deck "Jak AI píše" (slides 3 and 6): a small open base
# model (Qwen3-1.7B-Base, Apache-2.0, pinned; the owner's choice of 2026-12-02 – the 4B ran the
# computer out of memory beside other work) continues a few Czech sentence starts. For each start
# it writes a tree: every node has the model's top tokens with their probabilities; the most
# likely ones have children, so a phone can draw its own continuation at any temperature
# (p^(1/T), renormalised over the stored tokens) – as the model would, within the tree.
#
# Usage: python tools/next_token.py <out.json> "začátek věty" …   (CPU is fine: ~100 forward passes)
import json
import sys

sys.stdout.reconfigure(encoding='utf-8')

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL, REVISION = 'Qwen/Qwen3-1.7B-Base', 'ea980cb0a6c2ae4b936e82123acc929f1cec04c1'
TOP, BRANCH, DEPTH = 8, 4, 4

tok = AutoTokenizer.from_pretrained(MODEL, revision=REVISION)
# the GPU only when the fp16 weights (~3.4 GB) fit with room to spare; else the CPU (~7 GB of RAM)
device = 'cuda' if torch.cuda.is_available() and torch.cuda.mem_get_info()[0] > 5e9 else 'cpu'
# float32 on the CPU: bfloat16 without the CPU's support for it is many times slower.
model = AutoModelForCausalLM.from_pretrained(MODEL, revision=REVISION, dtype=torch.float16 if device == 'cuda' else torch.float32).to(device).eval()


@torch.no_grad()
def top_tokens(ids):
    logits = model(torch.tensor([ids], device=device)).logits[0, -1].float()
    probs = torch.softmax(logits, -1)
    p, i = probs.topk(TOP)
    return [(int(t), float(q)) for t, q in zip(i, p)]


def piece(ids, t):
    """The text a token adds after `ids` (whole characters: a split character joins the next)."""
    return tok.decode(ids + [t])[len(tok.decode(ids)):]


def node(ids, depth):
    out = []
    for rank, (t, p) in enumerate(top_tokens(ids)):
        entry = {'t': piece(ids, t), 'p': round(p, 4)}
        if depth < DEPTH and rank < BRANCH and entry['t'].strip() and '\n' not in entry['t']:
            entry['next'] = node(ids + [t], depth + 1)
        out.append(entry)
    return out


trees = []
for start in sys.argv[2:]:
    ids = tok.encode(start, add_special_tokens=False)
    trees.append({'start': start, 'tokens': node(ids, 1)})
    print(start, '->', [(e['t'], e['p']) for e in trees[-1]['tokens']], flush=True)
    # written after every tree, so a long run keeps what it has
    with open(sys.argv[1], 'w', encoding='utf-8') as f:
        json.dump({'model': MODEL, 'revision': REVISION, 'licence': 'Apache-2.0', 'top': TOP, 'trees': trees}, f, ensure_ascii=False, indent=1)
