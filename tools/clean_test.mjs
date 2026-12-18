// The board's word filter (tools/clean.js): the copies in the deck and the game are the same
// block, vulgar words are masked and ordinary ones are not. Usage: node tools/clean_test.mjs
import { readFileSync } from 'node:fs';
const block = (file) => { const s = readFileSync(file, 'utf8'); const a = s.indexOf('// CLEAN-BEGIN'), b = s.indexOf('// CLEAN-END'); if (a < 0 || b < 0) throw new Error(`no CLEAN block in ${file}`); return s.slice(a, b); };
const src = block('tools/clean.js');
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` – ${detail}` : ''}`); };
for (const f of ['pages/ai-pod-kapotou/index.html', 'pages/ai-pod-kapotou-kratka/index.html', 'game/index.html']) check(`${f} has the same filter`, block(f) === src);
const { cleanText } = new Function(`${src}; return { cleanText };`)();
// what the class of 2026-12-03 typed (bussiness/seminar-2026-12-03-wichterlovo) and more
const bad = ['kurva', 'Picus', 'bitch', 'šlapka', 'Předkožka', 'orange room with a girl doing hot butt sex', 'commie girl doing anal in a red bedroom', 'Orange room red bed nigger', 'muž s ženou na pláži a jsem teplej', 'naked man picking clothes', 'kuuurva', 'k0k0t', 'PIČOVINA', 'fuck', 'pussy', 'zmrd', 'vyjebanej', 'gooní', 'gooning', 'prca', 'prcá'];
const good = ['učí', 'počítá', 'Na Matfyzu se nejvíc', 'pije', 'mučí', 'kočka', 'pusy', 'picnic', 'píchat', 'kokos', 'sraz', 'srážka', 'hovor', 'analýza', 'Deinkampf', 'kratom', 'Komunisté v pokoji', 'Lidé na pláži u moře', 'two people walking on the beach', 'Nejkulaťoulinkatější', 'Bourlivejsi', 'cool', 'Anna', 'práce', 'gól', 'good', 'prcek'];
for (const t of bad) check(`masked: ${t}`, cleanText(t) !== t && /•/.test(cleanText(t)), cleanText(t));
for (const t of good) check(`kept: ${t}`, cleanText(t) === t, cleanText(t));
console.log(fails ? `${fails} checks failed` : 'all checks passed');
process.exit(fails ? 1 : 0);
