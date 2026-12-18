// CLEAN-BEGIN – the same block in pages/ai-pod-kapotou/index.html and game/index.html
// (tools/clean_test.mjs checks the copies). What players type is shown on the board: a word that
// is vulgar, sexual or a slur (Czech and English) is masked there ("k••••"), the rest stays. Words
// are compared without diacritics, case, doubled letters and digits used as letters ("k0kot").
const CLEAN_RULES = [
  /^kurv/, /^kurev/, /^pic(a|e|i|o|u|us|usi|ovin|ovat|ovy|ovi)$/, /^pic(us|ovin)/, /^kokot/, /^curak/, /^cural/,
  /^prdel/, /^prcat/, /^prcal/, /^prc(a|e|i|ou|y)$/, /^goon/, /^hovn/, /^(po|za|vy|na|o)?sr(at|al|ala|ali|ani|acka|acky|acek|ac|ou|aci)$/, /^sracka/,
  /^z?mrd/, /^(vy|za|o|na|po|u)?jeb/, /^suk(at|al|ala|ej|a)$/, /^kund/, /^buzn/, /^buzer/, /^teplous/, /^teplej$/,
  /^negr/, /^nigg/, /^nigr/, /^cigos/, /^slapk/, /^devk/, /^predkoz/, /^penis/, /^vagin/,
  /^fuck/, /^fck/, /^shit/, /^bitch/, /^dicks?$/, /^cock/, /^puss(y|ies)$/, /^cunt/, /^whore/, /^slut/, /^sex/,
  /^porn/, /^anal$/, /^anus$/, /^fag/, /^retard/, /^nazi/, /^hitler/, /^rap(e|ed|ist)$/, /^cum$/, /^boobs?$/,
  /^tits?$/, /^dildo/, /^horny$/, /^nudes?$/, /^naked$/, /^milf/, /^hentai/, /^onlyfans/,
];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
function cleanWord(w) {
  const n = w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[013457@$!]/g, (c) => LEET[c]);
  const once = n.replace(/(.)\1+/g, '$1'); // "kuuurva" – but compare the word as it is too ("pussy" is not "pusy")
  return CLEAN_RULES.some((r) => r.test(n) || r.test(once));
}
/** The text with every vulgar word masked (first letter, then dots). */
function cleanText(text) {
  return String(text ?? '').replace(/[\p{L}\p{N}@$!]+/gu, (w) => (cleanWord(w) ? w[0] + '•'.repeat(Math.max(2, w.length - 1)) : w));
}
// CLEAN-END
