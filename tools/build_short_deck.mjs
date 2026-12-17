// Makes the short deck (pages/ai-pod-kapotou-kratka/index.html) from the long one
// (pages/ai-pod-kapotou/index.html): the same file with SHORT = true, so it leaves out the slides
// marked data-long, and its own manifest ID and name. Edit only the long deck, then run this
// (from the course folder): node tools/build_short_deck.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const LONG = 'pages/ai-pod-kapotou/index.html';
const SHORT = 'pages/ai-pod-kapotou-kratka/index.html';
let html = readFileSync(LONG, 'utf8');
const swap = (from, to) => {
  if (html.split(from).length !== 2) throw new Error(`expected exactly one ${JSON.stringify(from)} in ${LONG}`);
  html = html.replace(from, to);
};
swap('const SHORT = false;', 'const SHORT = true;');
swap('"id": "https://memizy.com/courses/ai-pod-kapotou/prednaska"', '"id": "https://memizy.com/courses/ai-pod-kapotou/prednaska-kratka"');
swap('"appName": "AI pod kapotou"', '"appName": "AI pod kapotou (krátká)"');
swap('<title>AI pod kapotou</title>', '<title>AI pod kapotou (krátká)</title>');
swap('<!doctype html>', '<!doctype html>\n<!-- Generated from ../ai-pod-kapotou/index.html by tools/build_short_deck.mjs – do not edit. -->');
mkdirSync('pages/ai-pod-kapotou-kratka', { recursive: true });
writeFileSync(SHORT, html);
const all = (html.match(/<section data-slide="/g) ?? []).length;
const long = (html.match(/<section data-slide="[^"]+" data-long>/g) ?? []).length;
console.log(`${SHORT}: ${all - long} of ${all} slides`);
