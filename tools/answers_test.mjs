// The chapters' answer check of the game (game/index.html: norm, isRight, COLOURS, rightFor) on
// typed answers: the final wants the place and the chimney's colour, and no other colour.
// Run: node tools/answers_test.mjs
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const pick = (re) => { const m = html.match(re); if (!m) throw new Error(`not found: ${re}`); return m[0]; };
const rightFor = new Function(`${pick(/const norm = [^\n]*\n/)}${pick(/function isRight[\s\S]*?\n}\n/)}${pick(/const COLOURS[\s\S]*?\]\);\n/)}${pick(/function rightFor[\s\S]*?\n}\n/)}return rightFor;`)();
const story = JSON.parse(html.match(/<script type="application\/json" id="story">([\s\S]*?)<\/script>/)[1]);
const final = story.chapters.find((c) => c.final);

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? '✓' : '✗'} ${name}`); if (!ok) failed++; };
for (const t of ['hrad bílý', 'Bílý komín na hradě', 'castle white', 'na zámku, bílou', 'white chimney on the castle', 'zámek bílej']) check(`final right: ${t}`, rightFor(final, t));
for (const t of ['bílá', 'hrad', 'white', 'hrad bílý červený modrý', 'hrad hnědý', 'castle red white blue']) check(`final wrong: ${t}`, !rightFor(final, t));
check('chapter 1 still takes "seno"', rightFor(story.chapters[0], 'seno'));
check('chapter 2 takes "bubble wrap"', rightFor(story.chapters[1], 'bubble wrap'));
console.log(failed ? `${failed} checks failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
