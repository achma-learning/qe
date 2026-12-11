'use strict';
/* Shared helpers for the "Condensé" pipeline (tools/condense-prep.js,
 * tools/build-condensed.js): text normalisation, similarity, session dates and
 * short session codes (26N, 24R-o …). */

const deaccent = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const norm = (s) => deaccent(s).toLowerCase()
  .replace(/[’'`´]/g, ' ').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();

const STOP = new Set(('les des une est sont dans pour par sur avec aux chez qui que quel quelle quels quelles ' +
  'concernant propos parmi suivantes suivants suivant suivante propositions proposition exacte exactes vrai vraie ' +
  'fausse faux cas son ses leur leurs elle ils elles peut peuvent etre ont pas plus').split(' '));
const tokens = (s) => new Set(norm(s).split(' ').filter(w => w.length > 2 && !STOP.has(w))
  .map(w => w.replace(/(es|s|x)$/, '')));

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let i = 0; for (const x of a) if (b.has(x)) i++;
  return i / (a.size + b.size - i);
}

// Two propositions are "the same" when their normalised text is equal, or when
// they share almost all their words (typos, punctuation, "a" vs "à" …).
function sameOption(a, b) {
  if (a.n === b.n) return true;
  if (a.t.size < 2 || b.t.size < 2) return false;
  return jaccard(a.t, b.t) >= 0.8;
}

const MONTHS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8,
  septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
const MONTH_ABBR = { 1: 'jan', 2: 'fev', 3: 'mar', 4: 'avr', 5: 'mai', 6: 'jun', 7: 'jul', 8: 'aou',
  9: 'sep', 10: 'oct', 11: 'nov', 12: 'dec' };

// "Rattrapage Octobre 2024" → { y: 2024, m: 10, kind: 'R' }. kind is only set
// when the label says it (Normal / Rattrapage / ratt / Exceptionnelle); the
// others are decided per module by sessionCodes().
function parseSession(label) {
  const n = norm(label);
  const y = +(n.match(/\b(20\d\d)\b/) || [])[1] || 0;
  let m = 0; for (const k in MONTHS) if (new RegExp('\\b' + k + '\\b').test(n)) m = MONTHS[k];
  let kind = null;
  if (/\b(rattrapage|ratt)\b/.test(n)) kind = 'R';
  else if (/exceptionnel/.test(n)) kind = 'E';
  else if (/\bnormale?\b/.test(n)) kind = 'N';
  return { y, m, kind };
}
// A label with no year ("Qe ophtalmologie regrouper 1") is a compilation, not a
// real session: shown, but not counted in ×N.
const isDated = (label) => parseSession(label).y > 0;
// Sort key: newer sessions first. A label without a month sorts as January;
// undated compilations sort last.
const sessionTime = (label) => { const p = parseSession(label); return p.y * 100 + (p.m || 1); };

// Short codes for every session label of a module: YY + N (normal) / R
// (rattrapage) / E (exceptionnelle). Unlabelled sessions: the first of its
// calendar year is N (unless the year already has an explicit Normal), the
// later ones R. Same code twice → month appended (24R-oct, 24R-nov); undated
// compilations become Rec1, Rec2…
function sessionCodes(labels, overrides) {
  const out = {}, byYear = {}, byCode = {};
  let rec = 0;
  for (const l of labels) {
    const p = parseSession(l);
    if (!p.y) { out[l] = 'Rec' + (++rec); continue; }
    (byYear[p.y] ||= []).push({ l, p });
  }
  for (const y in byYear) {
    const ss = byYear[y].sort((a, b) => (a.p.m || 1) - (b.p.m || 1));
    let hasN = ss.some(s => s.p.kind === 'N');
    for (const s of ss) {
      let k = s.p.kind;
      if (!k) { k = hasN ? 'R' : 'N'; if (k === 'N') hasN = true; }
      (byCode[String(y).slice(2) + k] ||= []).push(s);
    }
  }
  for (const c in byCode) {
    const ss = byCode[c];
    for (const s of ss) out[s.l] = ss.length > 1 && s.p.m ? c + '-' + MONTH_ABBR[s.p.m] : c;
  }
  return Object.assign(out, overrides || {});
}

// Two propositions are the same when they differ only by typos / OCR noise:
// equal once spaces are removed ("Ig A" = "IgA"), or every word that differs has
// a near-spelling partner in the other one ("unidirectionnelle" ~ "unidirectionnele",
// "fotale" ~ "foetale"). A differing word with no partner ("résorption" vs
// "production") keeps them apart. Numbers, comparison signs, +/− markers,
// capital letters ("Stade A" ≠ "Stade D"), negations and word order in long
// sentences must match exactly. Test: no two options of one question may match
// (node tools/condense-lib.js --selftest).
const NEG = new Set(['ne', 'n', 'pas', 'jamais', 'aucun', 'aucune', 'sans', 'non', 'ni']);
const SOFT = new Set(['le', 'la', 'les', 'l', 'de', 'des', 'du', 'd', 'un', 'une', 'et', 'a', 'au', 'aux', 'en', 'ou',
  'est', 'sont', 'il', 'elle', 'ils', 'elles', 'se', 's', 'qu', 'que', 'y']);
const NUMW = new Set(['deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'double', 'triple', 'moitie', 'tiers', 'quart']);
// "aldostérone élevée, rénine normale" ≠ "aldostérone normale, rénine élevée": the
// same words, but each polarity word qualifies a different neighbour.
const POL = /^(positi|negati|eleve|bas|basse|augment|diminu|normal|haut|faible|fort)/;
function polarity(words) {
  const out = [];
  words.forEach((w, i) => { if (POL.test(w) && i > 0 && !SOFT.has(words[i - 1])) out.push(words[i - 1].slice(0, 6) + '>' + w.slice(0, 4)); });
  return out.sort().join(' ');
}
const GREEK = (t) => t.replace(/[βẞß]/g, ' beta ').replace(/α/g, ' alpha ').replace(/γ/g, ' gamma ').replace(/δ/g, ' delta ');
function optSig(text) {
  const raw = GREEK(String(text)), n = norm(raw), words = n.split(' ').filter(Boolean);
  const plain = deaccent(raw);
  return {
    n, flat: n.replace(/ /g, ''), t: tokens(text),
    num: [...(plain.match(/\d+(?:[.,]\d+)?/g) || []).map(x => x.replace(',', '.')),
      ...words.filter(w => NUMW.has(w))].join(' '),
    conj: words.filter(w => w === 'et' || w === 'ou').join(' '),
    pol: polarity(words),
    cmp: (plain.match(/[<>≤≥](?==?\s*-?\d)/g) || []).join(''),   // "T score > 2,5" (not « << la pronosupination >> »)
    // a lone capital letter is a name: "Stade A" ≠ "Stade D", "hépatite B" ≠ "E"
    // (not the preposition "A l'hépatite", not the letters of "A.I.N.S")
    caps: [...plain.replace(/^\s*A\s/, ' ').matchAll(/(?:^|[\s(,;/-])([A-Z])(?=$|[\s),;:/-]|\.(?![A-Za-z]))/g)].map(m => m[1]).join(''),
    neg: words.filter(w => NEG.has(w)).sort().join(' '),
    w: words.filter(w => !SOFT.has(w) && !NEG.has(w) && !/^\d+$/.test(w) && !NUMW.has(w)),
    seq: words.filter(w => !SOFT.has(w)).join(' '),
    // a +/− stuck to a short marker: "IgM+ IgG-", "Rh-", "CD4+" (not "HVG + HAG", "micro- rétrognathie")
    sign: [...raw.matchAll(/(?:^|[\s,;(/])([A-Za-z0-9]{1,4})([+\-−])(?=\s|$|[,;.)/])/g)]
      .filter(m => /[A-Z0-9]/.test(m[1])).map(m => m[2] === '+' ? '+' : '-').join(''),
  };
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
// Short words (≤ 4 letters) carry meaning in one letter: "ige" ≠ "igg", "xxy" ≠ "xxx",
// "kras" ≠ "nras", "lli" ≠ "lle". They match only through one dropped letter
// ("fat" ~ "fait") or an OCR look-alike ("tom" ~ "tdm", "lg" ~ "ig"); Roman
// numerals ("ii" ≠ "iii", "iv" ≠ "v") and single letters must be identical.
const OCR = ['il1', 'od0', 'ao'];
const ocrPair = (a, b) => OCR.some(g => g.includes(a) && g.includes(b));
function nearShort(x, y) {
  if (x === y) return true;
  if (/\d/.test(x) || /\d/.test(y)) return false;                 // codes: "4p16" ≠ "4q16", "2rhe" ≠ "2rhze"
  if (Math.min(x.length, y.length) < 2 || /^[ivxlc]+$/.test(x) || /^[ivxlc]+$/.test(y)) return false;
  if (x.length !== y.length) return lev(x, y) === 1;
  let diff = 0, ok = true;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { diff++; ok = ok && ocrPair(x[i], y[i]); }
  return diff === 1 && ok;
}
// Words one or two letters apart that mean something else: the pair swaps in
// place, the rest of the word is the same ("autogreffe" ≠ "allogreffe").
const CONTRAST = [['mater', 'pater'], ['inter', 'intra'], ['intra', 'extra'], ['hyper', 'hypo'], ['homo', 'hetero'],
  ['endo', 'exo'], ['micro', 'macro'], ['mono', 'poly'], ['sus', 'sous'], ['pre', 'post'], ['ante', 'post'],
  ['auto', 'allo'], ['uni', 'bi'], ['neuro', 'nephro'], ['blast', 'clast'], ['add', 'abd'], ['anter', 'infer'],
  ['anter', 'poster'], ['super', 'infer'], ['qualit', 'quantit'], ['para', 'peri'], ['uretere', 'uretre'],
  ['ureter', 'urethr'], ['hemi', 'hyper'], ['ortho', 'para'], ['dext', 'lev'], ['afferent', 'efferent'],
  ['bi', 'tri'], ['mono', 'bi'], ['mono', 'tri'], ['acc', 'dec'], ['muscul', 'vascul'], ['hypo', 'hyper']];
const PRIVATIVE = ['a', 'an', 'in', 'im', 'il', 'ir', 'non', 'dys', 'de', 'des'];
function contrast(x, y) {
  for (const [p, q] of CONTRAST)
    for (const [u, v] of [[x, y], [y, x]]) if (u.includes(p) && v.includes(q) && u.replace(p, '#') === v.replace(q, '#')) return true;
  return PRIVATIVE.some(p => x === p + y || y === p + x);
}
const near = (x, y) => contrast(x, y) || ((/\d/.test(x) || /\d/.test(y)) && x !== y) ? false : (Math.min(x.length, y.length) <= 4 ? nearShort(x, y)
  : lev(x, y) <= Math.max(1, Math.floor(Math.min(x.length, y.length) * 0.2)));
const sortedEq = (a, b) => a.length === b.length && [...a].sort().join(' ') === [...b].sort().join(' ');
function sameOpt(a, b) {
  if (a.sign !== b.sign || a.cmp !== b.cmp || a.num !== b.num || a.caps !== b.caps) return false;
  if (a.flat === b.flat) return true;
  if (a.neg !== b.neg || a.conj !== b.conj) return false;
  if (a.pol.includes(' ') && b.pol.includes(' ') && a.pol !== b.pol) return false;
  // same words in another order: a list ("HVG + HAG") reads the same; a sentence
  // ("plus larges que hautes", "domicile → faculté") does not
  if (a.seq !== b.seq && a.w.length >= 3 && sortedEq(a.w, b.w)) return false;
  const ua = a.w.filter(x => !b.w.includes(x)), ub = b.w.filter(x => !a.w.includes(x));
  if (a.w.length - ua.length < 1) return false;                    // nothing in common
  if (ua.length > 3 || ub.length > 3) return false;
  return ua.every(x => ub.some(y => near(x, y))) && ub.every(y => ua.some(x => near(x, y)));
}

module.exports = { deaccent, norm, tokens, jaccard, sameOption, parseSession, isDated, sessionTime, sessionCodes, optSig, sameOpt };

// node tools/condense-lib.js --selftest: two options of one question must never match.
if (require.main === module && process.argv.includes('--selftest')) {
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'data');
  let bad = 0;
  for (const f of fs.readdirSync(dir).filter(f => /^s\d+-.*\.data\.js$/.test(f))) {
    global.window = {}; require(path.join(dir, f));
    for (const q of window.QE_DATA.questions) {
      const os = (q.options || []).map(o => (typeof o === 'string' ? o : o.text || ''));
      for (let i = 0; i < os.length; i++) for (let j = i + 1; j < os.length; j++) {
        // same text, or one cut short: a duplicate in the source, not a collision
        const [x, y] = [norm(os[i]).replace(/ /g, ''), norm(os[j]).replace(/ /g, '')];
        if (x !== y && !x.startsWith(y) && !y.startsWith(x) && sameOpt(optSig(os[i]), optSig(os[j]))) { bad++; console.log(`${f} ${q.exam}#${q.qn}: ${os[i]} <> ${os[j]}`); }
      }
    }
  }
  console.log(bad ? `${bad} colliding pairs` : 'ok: no two options of one question match');
  process.exitCode = bad ? 1 : 0;
}
