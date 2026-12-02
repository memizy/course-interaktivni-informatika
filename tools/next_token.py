# Real next-token probabilities for the deck "Jak AI píše" (slides 3 and 6): a small open base
# model (Qwen3-1.7B-Base, Apache-2.0, pinned; the owner's choice of 2026-12-02 – the 4B ran the
# computer out of memory beside other work) continues a few Czech sentence starts. For each start
# it writes a tree: every node has the model's top tokens with their probabilities; the most
# likely ones have children, so a phone can draw its own continuation at any temperature
# (p^(1/T), renormalised over the stored tokens) – as the model would, within the tree.
#
# The model predicts pieces of words (" u" + "čí"), so for the class's guess (whole words) each
# start also gets `words`: the model's most likely first pieces, each finished greedily up to
# the end of the word, with the product of the probabilities – the chance of the whole word
# (greedy completion makes it a lower bound; same words are added up).
#
# And `samples`: real continuations the model wrote at each temperature of the deck (25 each;
# one at 0, which always gives the same) – a phone draws one of them for its temperature.
#
# Usage: python tools/next_token.py <out.json> "začátek věty" …   (CPU is fine: a few hundred passes)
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


def ends_word(text):
    return text[:1] in (' ', ',', '.', '!', '?', ';', ':', chr(10))


@torch.no_grad()
def words(ids, first=40, steps=6):
    logits = model(torch.tensor([ids], device=device)).logits[0, -1].float()
    probs = torch.softmax(logits, -1)
    p, i = probs.topk(first)
    found = {}
    for t, q in zip(i.tolist(), p.tolist()):
        piece_ids, prob = [t], q
        text = piece(ids, t)
        if not text.startswith(' ') or not text.strip():
            continue
        for _ in range(steps):
            nxt = top_tokens(ids + piece_ids)[0]
            more = piece(ids + piece_ids, nxt[0])
            if ends_word(more) or not more:
                break
            piece_ids.append(nxt[0])
            prob *= nxt[1]
            text += more
        w = text.strip().lower().strip('.,!?;:"')
        if w:
            found[w] = found.get(w, 0) + prob
    return [{'w': w, 'p': round(q, 4)} for w, q in sorted(found.items(), key=lambda x: -x[1])[:12]]


TEMPS, PER_TEMP, NEW_TOKENS = [0.7, 1.2, 2.0], 25, 14


def cut(text):
    """The continuation up to the end of its first sentence or line, at most ~10 words."""
    text = text.split(chr(10))[0]
    for end in '.!?':
        if end in text:
            text = text[: text.index(end) + 1]
    return ' '.join(text.split(' ')[:11]).rstrip()


@torch.no_grad()
def samples(ids):
    x = torch.tensor([ids], device=device)
    out = {'0': [cut(tok.decode(model.generate(x, do_sample=False, max_new_tokens=NEW_TOKENS)[0, len(ids):]))]}
    for t in TEMPS:
        torch.manual_seed(int(t * 1000))
        gen = model.generate(x.repeat(PER_TEMP, 1), do_sample=True, temperature=t, top_k=0, top_p=1.0, max_new_tokens=NEW_TOKENS)
        out[str(t)] = [cut(tok.decode(g[len(ids):], skip_special_tokens=True)) for g in gen]
    return out


trees = []
for start in sys.argv[2:]:
    ids = tok.encode(start, add_special_tokens=False)
    trees.append({'start': start, 'words': words(ids), 'samples': samples(ids), 'tokens': node(ids, 1)})
    print(start, 'samples ->', {k: v[:3] for k, v in trees[-1]['samples'].items()}, flush=True)
    print(start, 'words ->', [(e['w'], e['p']) for e in trees[-1]['words']], flush=True)
    print(start, '->', [(e['t'], e['p']) for e in trees[-1]['tokens']], flush=True)
    # written after every tree, so a long run keeps what it has
    with open(sys.argv[1], 'w', encoding='utf-8') as f:
        json.dump({'model': MODEL, 'revision': REVISION, 'licence': 'Apache-2.0', 'top': TOP, 'trees': trees}, f, ensure_ascii=False, indent=1)
