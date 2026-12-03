# Operace 2007 – the detective game of the seminar

Agreed with the owner on 2026-12-02. The game is `game/index.html` (a Memizy game,
`defineGame`, the board on the projector and the players' phones); its story and tasks are
the JSON block `#story` in that file, so they change without touching the rules.

## The story

Praha, 2007. A scientist at MFF UK (invented – no real person) has built a machine that talks
like a human: as people of 2007 would see today's language models, a weapon of immense power
that knows all the knowledge of the internet and writes software worth billions at lightning
speed. Agent Dawn was to carry it across Europe to safety – and vanished, model and all. What
is left are her recordings: the whole series "Where Are the Joneses?" (CC BY-SA 4.0), muted.
The players are the secret services of European countries racing to find her first. At the
end: the weapon was a language model – today everyone has one in their pocket (which leads to
the last part of the seminar).

## Teams

- At the start everyone picks one of 15 countries (flags drawn as SVG – Windows shows no
  flag emoji). Two per country is the advice, not a rule.
- A country of three or more gets ×⅔ of every gain, shown on the board ("×⅔"): three phones
  search and answer faster than two.

## Rounds

1. **The join** – countries fill up; the board also asks the teacher's computer for the AI
   model (the App's consent dialog), so the radar is ready before the first chapter.
2. **The intro** – slides of the story and the characters (the teacher moves them, also back
   to the countries; a late player picks a country in any phase).
3. **Six chapters**, each one place of Dawn's journey, about 5 minutes (a setting):
   - *brief* – the board tells the chapter and shows the task (also on the phones);
   - *hunt* – teams search and answer; the round ends after 5 minutes at most, by the
     teacher's "Další", or 30 s after the teacher's "⏱ Posledních 30 s" – which starts by
     itself when every playing country has the answer (owner, 2026-12-03);
   - *debrief* – the right answer with its scene, the order, the ranking of countries.
   - **The last chapter, the castle**, is a normal round ("Úkryt"), but the board hides the
     clues, the ranking and the place itself (no picture, no word "castle" until the solution)
     and only announces "🇫🇷 Francie pronikla do úkrytu"; after the time the
     countries enter the castle one by one, the fewest clues first, the winner last.
4. **The final** – the winner, the ranking, the ending, and the class's own numbers: how
   many clues were found and how fast, how many questions the radar took (each one through
   every frame), and how long the series would take by hand.

No chapter turns the radar off (owner, 2026-12-02): one episode by hand against the radar over
the whole series would not be a fair comparison; the archive of 96 episodes is always there,
and whoever tries it learns the difference themselves.

## How a team finds things

- **Radar** – search by meaning: a phone sends a text, the board (the teacher's computer) puts
  it in a queue ("před vámi 3"), turns it into a vector with SigLIP 2 base (`ai.embed`, the
  App's model store) and compares it with every frame of the series (a frame every 2 s,
  ~11 000; their vectors computed beforehand by `tools/`). The best frames go back to that
  player only (`playerView`). A tap shows the scene around a frame as a flip-book.
- **Archive** – browsing: the episodes and their frames in order. Always there.

## Scoring – "vodítka"

- **The chapter's task** – typed, compared without case, diacritics and punctuation against
  a list of accepted forms (owner, 2026-12-03: no choices – each task needs a detail of a scene
  the radar cannot tell, so typing "auto" wins nothing). The first team gets the most, then less
  by order (the table `points.task`).
- **A wrong answer jams the team's radar** ("📡 Radar se zasekl!"): no radar and no answering
  until the team gives `points.repair` (3) right answers to the lecture's questions (easy and
  medium, choices). A wrong one shows its explanation for 8 s; progress is kept. Repairs give
  no clues; the archive works meanwhile; a new chapter starts with every radar working. So
  guessing does not pay, and the waiting is revision instead of idling (owner, 2026-12-03).
- **The centre's ciphers – the quiz**: after a team solves the chapter's task, questions about
  the lecture open until the chapter ends (from the course's question set: tags
  `obtiznost-1` / `-2` / `-3`). One question at a time per team (both phones see it; the first
  answer counts). A run of right answers brings harder questions worth more (1 → 2 → 3, the
  cap is 3, so a run never wins the game by itself). A wrong answer ends the run and shows why
  it was wrong (the item's explanation) for 8 s.
- The winner has the most vodítka. The board shows the ranking after every chapter.

## Data

`game/data/frames.json` (episodes, the frame of each row) and `game/data/emb-*.json` (int8
vectors with a scale per row, base64, parts under 5 MB) and `game/frames/<episode>/<s>.webp`
(160×120), built by `tools/build_game_data.py` from the index of `tools/index_frames.py`. They
are loaded from the course's repository at a commit through `gh.memizy.com` (the setting
`dataUrl`): the board loads the vectors (~9 MB), phones only the frames they are shown.
