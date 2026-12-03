# Course: Interaktivní informatika

Informatics to try on one's own phone: lectures and seminars with polls, simulations and games
for a whole class, one lesson each (owner, 2026-12-03: no chapters yet). The first lesson,
"AI pod kapotou" – a seminar for secondary-school students (Wichterlovo gymnázium Ostrava, at
MFF UK, 2026-12-03): how a language model writes (tokens, the next token, temperature, the context
window, compaction, thinking) and how AI searches (meaning as a vector, similarity, search
in video), then a detective game in teams – "Operace 2007" – that searches a whole TV series
by meaning. Content is in Czech.

## Layout

- `course.json` – the course (OQSEC 1.0): the game for a class, the ciphers to practise alone.
  Add it in Memizy: Kurzy → "Kurz z GitHubu" with this repository's address.
- `game/` – the detective game "Operace 2007" (`index.html`, rules in [GAME.md](GAME.md)) and
  its data: `frames/` (a frame every 2 s of the series, 160×120 WebP) and `data/` (their SigLIP 2
  base vectors), built by `tools/build_game_data.py`.
- `sets/sifry/` – the game's ciphers: 56 questions about the seminar (`tools/make_quiz.py`).
- `tools/` – the scripts (run on the author's computer; the video itself is not in this
  repository): `index_frames.py` (frames and vectors of every episode), `build_game_data.py`,
  `search_test.mjs` + `results_sheet.py` (search as the App does, a picture of the results),
  `e2e/game.e2e.mjs` (the game in a browser: `cd tools && bun install && node e2e/game.e2e.mjs`).

## Third-party material

- **"Where Are the Joneses?"** (2007), Imagination Group and Baby Cow Productions, licensed
  under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), source:
  <https://archive.org/details/where-are-the-joneses>. Changed by us: muted, cut into scenes,
  frames taken from it and set into a new story of our own. Everything made from the series
  (frames, clips, their embeddings) is under CC BY-SA 4.0 as well. The authors of the series
  do not endorse this course.

The licence of the course's own content is not decided yet.
