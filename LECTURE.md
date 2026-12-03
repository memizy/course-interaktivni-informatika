# The seminar – the run sheet and the slides (draft for the owner's approval)

Wichterlovo gymnázium Ostrava at MFF UK, 2026-12-03, 90 minutes, about 25 students with phones
(no computers), the owner's laptop on the projector, eduroam (the phone's data as a backup).
Every slide is one large sentence or one picture (CONTENT.md); the owner speaks freely from
it. Slide texts are in Czech; what the phones do is in *italics*.

## Timing

| Min | What |
|---|---|
| 0–5 | Joining (the room's QR), the warm-up poll |
| 5–40 | **The deck** – how AI writes and how it searches, most of it done on the phones (below) |
| 40–80 | **Operace 2007** (GAME.md): 6 chapters of ~5 min + intro and debriefs |
| 80–88 | **Knight's March** with the day's questions (the same room; who gets furthest) |
| 88–90 | The closing deck: the feedback poll, thanks |

The deck grew on 2026-12-03 (the owner: too short, the interactivity should be on their phones):
points for imitating the model's next word, a guess of a word's tokens, "Poznej teplotu" (3
real sentences of the model), a chat with a 25-word window on each phone, a summary within 15
tokens (the real tokenizer counts), the secret frame (the class's words ranked against a hidden
frame), the radar test (3 rounds: describe a frame, see where it ranks among all frames), and
"Rozdělte se do dvojic" before the game. Text-to-text similarity of SigLIP is poor ("auto" came
nearest to "pizza"), so the secret is a frame, not a word.

## Deck 1 – Jak AI píše (~20 min)

1. **AI pod kapotou** – the title; *phones join*.
2. **Kolikrát denně použiješ AI?** – *a poll: 0 / 1–2× / 3–10× / pořád*.
3. **Doplňte větu: „Na Matfyzu se nejvíc…“** – *everyone types one word*; the board stacks the
   class's words into bars, then shows **the real model's** bars next to them (probabilities of
   a small open model computed beforehand). Sentence: *Jazykový model dělá jen tohle: odhadne
   další kousek textu.*
4. **Model nevidí slova, ale tokeny.** – *everyone types any word; the board shows it cut into
   coloured tokens* (`ai.tokenize`, GPT-4o's tokenizer, live on the laptop). A contest: whose
   word has the most tokens; Czech against English.
5. **Proto neumí spočítat písmena.** – *a poll: „Kolik r je ve slově strawberry?“*, then the
   tokens of the word.
6. **Teplota = kolik náhody.** – *a slider on each phone*; each phone draws its own continuation
   of the sentence from the real probabilities; the board shows all of them – cold: the same
   boring sentence everywhere, hot: wild ones.
7. **Model si nic nepamatuje. Pokaždé čte všechno znovu.** – *a poll: „Pamatuje si AI, co jsi
   jí psal včera?“*
8. **Kontextové okno má konec.** – an animation: the conversation grows, the window moves;
   200 000 tokenů ≈ 300 stran.
9. **Když se okno plní, konverzace se shrne.** – *the class votes which 3 of 8 facts of a
   conversation go into the summary*; then *a question about a fact that fell out*. Kompaktace
   něco stojí.
10. **Přemýšlení = psaní na papír před odpovědí.** – *a poll: „Pálka a míček stojí 110 Kč,
    pálka je o 100 Kč dražší. Kolik stojí míček?“* (most say 10), then the steps: 5 Kč.

## Deck 2 – Jak AI hledá (~13 min)

11. **Jak najít video, když v něm nejsou slova?**
12. **Význam jde zapsat jako šipku.** – arrows in 2D: kočka, pes, auto.
13. **Podobný význam = podobný směr.** – *a slider turns an arrow*; the cosine changes.
14. **Mapa 11 000 snímků jednoho seriálu.** – the real frames of the game's series laid out by
    meaning (a projection of their vectors); *everyone types a description, the board shows
    where it lands and the nearest frames* (`ai.embed`; the text is projected by the same
    matrix as the frames).
15. **Proč to všechno nedat ChatGPT? 12 000 snímků ≈ miliony tokenů.** – Nejdřív hledat, pak
    číst = RAG.
16. **Operace 2007** – the game starts (the same room; the presenter ends the deck, the
    players stay).

## The ending

17. The game's own ending: *Tu superzbraň dnes nosíte v kapse.*
18. **Tuhle prezentaci i hru jsem udělal s AI. Zkuste si vlastní.** – the QR of
    `/app/presentation` (only with time to spare).
19. **Jak se vám to líbilo?** – *a poll (1–5) and „Co bylo nejzajímavější?“*.

## What the decks need, and what exists

| Need | State |
|---|---|
| Polls and phone parts | `definePresentation` (SDK 1.1), tested with 100 phones |
| Tokens live (4, 5) | `ai.tokenize` in the App's model store – built 2026-12-02 (STU-2), on `dev` |
| Live embedding of a text (14) | `ai.embed` – built 2026-12-02, on `dev`; the frames' vectors from the game's data |
| Real next-token probabilities (3, 6) | **done**: Qwen3-1.7B-Base (Apache-2.0, pinned) – the most likely whole next words of „Na Matfyzu se nejvíc“ (učí 5,9 %, používá, studují…) and real sentences it wrote at 0 / 0,7 / 1,2 / 2 for „Dnes ráno jsem si k snídani dal“ (`tools/next_token.py`) |
| The map of frames (14) | **done**: t-SNE of 500 varied frames of the whole series (`tools/build_map.py`) |
| Production | the model store is on `dev`; **`dev` → `main` needs the owner's word** before the seminar; the course repository must be public and pushed (frames through `gh.memizy.com` at the data commit 1360ebe) |
