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
5. **Proto neumí spočítat písmena.** – *a poll: „Kolik písmen r je v anglickém překladu slova
   jahoda?“*, then the tokens of the word on the presenter's click. After the slide from Opus:
   **the dice** – 1 % at every word gives 63 % over 100 words; the other way round, an "evil plan"
   of 70 % must hold 100× in a row (illustrative numbers). "Poznej teplotu": one sentence, at 2.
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
| Production | the model store goes to memizy.com with the platform's `main` (merged 2026-12-03 on the owner's word, the owner pushes); the course is public on GitHub, its files come through `gh.memizy.com` (the frames at the data commit 2ab8947, the cache warmed on 2026-12-03) |

## Running it on memizy.com

The App cannot yet start a course's own game from the course (CONT-21 in the platform's
backlog), so the seminar runs from the host with addresses. `G` below is
`https://gh.memizy.com/gh/memizy/course-interaktivni-informatika@8abffc4cb598f567f8d32157099a4b85c506fcc7`.

**Before (at home and again in the room):**

1. On the laptop, `memizy.com/app/account` → "Modely AI v tomto zařízení": download both
   models (the text model of SigLIP 2, about 320 MB, and GPT-4o's tokenizer, 10 MB). They run on the
   laptop only; the phones send their texts to it.
2. Open the deck's link (below): the lobby has the deck as the game and the set of questions
   (Šifry centrály) chosen. Join with one phone; go through a few slides (the tokens, the map,
   the radar test) – the first use loads the models.
3. Phone's data as a backup for eduroam: the laptop on the phone's hotspot.

**The run (one room all the time – the phones stay joined):**

| Part | In the host |
|---|---|
| Deck | `memizy.com/app/host?pluginUrl=<G>/pages/ai-pod-kapotou/index.html&setUrl=<G>/sets/sifry/index.json` (URL-encoded below) → start |
| Operace 2007 | the deck's end → "Zpět do lobby" → in "Hra", paste `<G>/game/index.html` into the address field → "Načíst" → start (the set stays) |
| Knight's March | "Zpět do lobby" → "Knight's March / Rytířský pochod" in the list → start |
| Closing deck | "Zpět do lobby" → paste `<G>/pages/zaver/index.html` → "Načíst" → start |

The deck's link, ready to open:
`https://memizy.com/app/host?pluginUrl=https%3A%2F%2Fgh.memizy.com%2Fgh%2Fmemizy%2Fcourse-interaktivni-informatika%408abffc4cb598f567f8d32157099a4b85c506fcc7%2Fpages%2Fai-pod-kapotou%2Findex.html&setUrl=https%3A%2F%2Fgh.memizy.com%2Fgh%2Fmemizy%2Fcourse-interaktivni-informatika%408abffc4cb598f567f8d32157099a4b85c506fcc7%2Fsets%2Fsifry%2Findex.json`

**When something fails:** a phone that drops rejoins with the room's PIN (it gets its seat
back); a frozen board – reload the host page, the saved game comes back; no frames on the
board – check `<G>/game/data/frames.json` opens in the browser (the proxy), otherwise the
laptop's network.

## Run sheet: Gymnázium Christiana Dopplera, 2026-12-18 (75 minutes)

Zborovská 45, Prague; the slot asked for: 10:00 (not confirmed by the school yet). About a class
with phones only, Wi-Fi or data; the owner's laptop on the projector through HDMI (the school has
a spare computer – do not use it: the models are downloaded in the laptop's Chrome profile).
Everything below is at the commit `8abffc4c` (`G` = `https://gh.memizy.com/gh/memizy/course-interaktivni-informatika@8abffc4cb598f567f8d32157099a4b85c506fcc7`).

| Min | What | In the host |
|---|---|---|
| 0–3 | Joining (the room's QR), the warm-up poll | open the **short deck's link** below → "Spustit hru" |
| 3–14 | **How AI writes**: tokens, the next word "Na Matfyzu se nejvíc…" against the model, "the model does only this", Opus's "nainstaluji", the dice, the temperature and "Poznej teplotu" | arrows / Space; on "Poznej teplotu" press "Ukázat teplotu" after the vote |
| 14–22 | **The context window**: "Pamatuje si AI…?" (bars hidden – "Ukázat výsledky" after the vote), the 25-word chat on the phones, the window has an end, compaction → the nut cake, the bat and the ball (bars hidden until "Ukázat výsledky") → writing on paper | |
| 22–28 | **How AI searches**: a video without words, the cat and six pictures ("Ukázat směry"), the map of the series, one radar test, why not the whole video into a chat → RAG, "Rozdělte se do dvojic" | |
| 28–61 | **Operace 2007**: intro, the new slide "Jak hledat" (the radar, not the archive), 6 chapters of at most **4 minutes** (the default now; the last 30 s start by themselves when every country has the answer, or "⏱ Posledních 30 s") | deck's end → "Ukončit hru" → "Uložit a odejít" → in "Hra" paste `<G>/game/index.html` → "Načíst" → "Spustit hru" (the set stays) |
| 61–67 | **Knight's March**, 6 minutes | "Zpět do lobby" → "Akční a 3D hry" → "Knight's March / Rytířský pochod" → in its settings **"Délka hry (minuty)" = 6** → "Spustit hru" |
| 67–75 | **The closing deck and discussion** (feedback on the phones) | "Zpět do lobby" → paste `<G>/pages/zaver/index.html` → "Načíst" → "Spustit hru" |

The short deck (26 slides), ready to open:
`https://memizy.com/app/host?pluginUrl=https%3A%2F%2Fgh.memizy.com%2Fgh%2Fmemizy%2Fcourse-interaktivni-informatika%408abffc4cb598f567f8d32157099a4b85c506fcc7%2Fpages%2Fai-pod-kapotou-kratka%2Findex.html&setUrl=https%3A%2F%2Fgh.memizy.com%2Fgh%2Fmemizy%2Fcourse-interaktivni-informatika%408abffc4cb598f567f8d32157099a4b85c506fcc7%2Fsets%2Fsifry%2Findex.json`

The long deck (31 slides, for longer lectures – the same fixes):
`https://memizy.com/app/host?pluginUrl=https%3A%2F%2Fgh.memizy.com%2Fgh%2Fmemizy%2Fcourse-interaktivni-informatika%408abffc4cb598f567f8d32157099a4b85c506fcc7%2Fpages%2Fai-pod-kapotou%2Findex.html&setUrl=https%3A%2F%2Fgh.memizy.com%2Fgh%2Fmemizy%2Fcourse-interaktivni-informatika%408abffc4cb598f567f8d32157099a4b85c506fcc7%2Fsets%2Fsifry%2Findex.json`

**At home, the evening before (on the laptop, in the Chrome profile you present from):**
1. `memizy.com/app/account` → "Modely AI v tomto zařízení": both models downloaded.
2. Open the short deck's link, join with your phone, and try: the token slide (type a word), the
   chat, the cat, the map and the radar test (the first use loads the models), then end, load the
   game, pick a country, start a chapter and search on the phone (the radar shows 24 frames and
   how sure it is).
3. Open `<G>/game/data/frames.json` in the browser: it must load (the proxy).

**In the hall, before the class comes:**
1. HDMI to the projector (bring a USB-C adapter if the laptop has no HDMI), the laptop on the
   school's Wi-Fi (the phone's hotspot as a backup), Chrome full screen.
2. Open the short deck's link; on the board "Radar připraven ✓" appears in the game later – if the
   models are not ready, the deck's token slide shows it first.
3. When phones join the game, the board's join screen lists any phone that cannot show the frames
   ("⚠ Záběry neuvidí…": an old iOS, Lockdown Mode or a blocker) – seat it with a partner.

**Teams:** two to a country at most (a full country is greyed out on the phones), 21 countries
(up to 42 players); a lone player plays alone.

## Fixed after the seminar (2026-12-17)

- **Lag on the word and picture slides**: the App allows a plugin 30 service calls a minute (10 at
  once) and refuses the rest; the deck made one call per word or guess. Now one queue batches
  them (16 texts per ai.embed call; words joined by new lines in one ai.tokenize call, split back
  by character positions) and paces the calls under the limit. `tools/service_load.mjs`: 28
  students typing within 20 s – before, 9 of 28 got no answer until something else changed; now
  all within 2.4 s, no call refused. The game's radar is paced the same way.
- **The radar**: 24 hits in a scrolling grid (the scene is among them for 33 of 39 likely queries,
  28 among the first 8 – `tools/radar_test.mjs`), raw text lowercased, and how sure it is (below
  z = 3.0: "zkuste jiná slova nebo anglicky").
- **"Jak hledat"** before chapter 1, and the archive says it is for browsing around a radar hit.
- **Pairs only**, six more countries; **4-minute chapters**; "**růžová**" for the microphones.
- **Polls with a right answer** (memory, the temperature, the bat and the ball) hide their bars
  until the presenter reveals them.
- **Vulgar words** are masked on the board (`tools/clean.js`, the same block in the deck and the
  game, `tools/clean_test.mjs`).
- **The iPhone without frames**: Safari's engine decodes them (`game.e2e.mjs --webkit` passes,
  frames decoded), so the likely cause was an old iOS, Lockdown Mode or a content blocker; each
  phone now checks and says so, and the board lists such phones.
- **Lowercase**: every searched text goes lowercased (checked in both tests).
- **No strawberry**; the short deck (`tools/build_short_deck.mjs` makes it from the long one).

## How it went at Gymnázium Christiana Dopplera (2026-12-18)

About 30 students, the short deck (75 minutes), then Operace 2007 (15 countries: 13 pairs, two
alone), Knight's March (set to 10 minutes, ended early) and Pirates of Memizy, the closing deck.
Taking part was good overall (the owner): 22 of 30 did nearly every step of the deck; a few at the
back only tried a little (3 did 3–4 of 11 steps). Usually 14 of 15 countries solved a chapter. Stars: mostly 5 and 4 (about 4.0
on average); most interesting: the detective game, then vectors and search. The class's numbers are
in the owner's private folder (`bussiness/prednaska-2026-12-18-doppler/`).

What worked: the hidden bars (the bat and the ball spread 15 / 4 / 4 / 3 instead of drifting to
the majority); "Pamatuje si AI…?" – this class knew it does not; the radar test answered at once
(the data now loads when the deck starts) and 14 of 21 got the frame in the first two; the game's
chapters were solved by 14 of 16 countries, the radar confident on the final; people liked the big
token counts of long words; with a task on the phone the room goes quiet.

Fixed the same day:
- the pairs slide still said "one trio gets ×⅔" – now "Kdo zbude, hraje sám";
- the final could be guessed (a colour): it asks for the place and the colour ("hrad a bílý
  komín"), listing colours is wrong (`tools/answers_test.mjs`); the other chapters' quick times
  were real (easy, hard to guess – the owner);
- chapter 2 takes English answers (bubblewrap, foil…);
- "Vyberte 3 věci" took any number (4 phones picked all 8): at most 3 now; the cat's pictures pause
  5 s after a pick like the polls;
- the filter masks "goon…" and "prca";
- the radar's and the archive's tiles no longer use `aspect-ratio` (see Open);
- the closing poll asks "Jak se vám to dnes líbilo?" (not "seminář").

Open:
- a phone (the teacher's iPhone?) showed all the radar's or the archive's pictures on top of each
  other – the frames loaded (every phone passed the WebP check), so it was the layout: the tiles
  were sized by `aspect-ratio`, which an older Safari gets wrong in a scrolling grid; now sized by
  padding (works everywhere). Not reproducible here (Playwright's WebKit is new): ask the teacher
  for her iOS version;
- a tablet in landscape (Lenovo, Android): the answer field is not where it looks to be, maybe too
  small – try the game's phone view at tablet sizes;
- saving a game in the host takes a moment with no sign of it (the App, APP-53's neighbour);
- the owner's note "pořád tam zůstal ten max čísla v tom, co to ukazuje" – to clarify.

## How it went (2026-12-03, the owner's notes)

About **30 students** and 2 teachers; the timing held, with **13 minutes left for Knight's March**
at the end.

- **Joining**: everyone joined without trouble, except those whose eduroam did not fully work –
  they were stuck in the games and the searching.
- **Engagement**: most answered; at least 20 marched in Knight's March. The first half (the deck)
  was fine for most, a few were sleepy; once the searching and the team game began the room went
  quiet and everybody worked – even those who had lain down got up. Competition and teams work.
  Noisy at first, then better.
- **The bat and the ball**: the trap worked – 10 Kč and 5 Kč were long even – until the class saw
  the live bars and drifted to 5 Kč (22 of 24 at the end). Hide a trap poll's bars until the
  reveal (PLUG-63; in the deck meanwhile by hand).
- **The deck**: on the single-word slides and the picture guessing it lagged a little and sometimes
  did not respond; later it was fine. Some clicked quickly through the poll options to make them
  jump.
- **iPhone**: on someone's iPhone the frames did not show at all (CONT-22).
- **The game**: the difficulty was about right; the hints helped when needed. It started quickly,
  then slowed down as they tried searching the video. A round could be 2–3 minutes shorter.
  Explain better at the start that the radar is the way (not the archive). Some girls wanted
  "růžová" for the microphones. Team forming: allow only pairs, no trios.
- **Typed texts**: a few typed vulgar words into the search and elsewhere ("kurva", "woman ready
  for sex"); the board shows what players type (CONT-22, PLUG-61). Funny: "komunisté" put a frame
  with a bed in 10th place.
- **Teachers**: liked it very much overall, Knight's March too (counting and questions at once).
  One teacher has no time to build a program like the game but likes that it is ready; another
  does not want ready-made history content – he wants what he teaches himself. One asked whether
  it is freely available and free. A teacher's idea for Knight's March: harder modifiers
  (÷ 0.5, fractions…) so students practise harder maths (PLUG-62); he left the owner his e-mail.
  Someone asked whether it has an end.
- **Results**: the deck's saved state (29 players) is outside git, in the owner's
  `bussiness/seminar-2026-12-03-wichterlovo/` (README: the polls, what they typed, the
  inappropriate texts – 18 of 287 by 9 players). Operace 2007 and Knight's March ended normally
  and were not saved; there is no export in the App yet (APP-53).
