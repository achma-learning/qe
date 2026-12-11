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
// a near-spelling partner in the other one ("unidirectionnel" ~ "unidirectionnelle",
// "fotale" ~ "foetale"). A differing word with no partner ("résorption" vs
// "production") keeps them apart. Numbers and negations must match exactly
// ("10 SA" ≠ "20 SA", "participent" ≠ "ne participent pas").
const NEG = new Set(['ne', 'n', 'pas', 'jamais', 'aucun', 'aucune', 'sans', 'non', 'ni']);
const SOFT = new Set(['le', 'la', 'les', 'l', 'de', 'des', 'du', 'd', 'un', 'une', 'et', 'a', 'au', 'aux', 'en', 'ou',
  'est', 'sont', 'il', 'elle', 'ils', 'elles', 'se', 's', 'qu', 'que', 'y']);
function optSig(text) {
  const n = norm(text), words = n.split(' ').filter(Boolean);
  return {
    n, flat: n.replace(/ /g, ''), t: tokens(text),
    num: (n.match(/\d+(?:[.,]\d+)?/g) || []).join(' '),
    neg: words.filter(w => NEG.has(w)).sort().join(' '),
    w: words.filter(w => !SOFT.has(w) && !NEG.has(w) && !/^\d/.test(w)),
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
const near = (x, y) => lev(x, y) <= Math.max(1, Math.floor(Math.min(x.length, y.length) * 0.2));
function sameOpt(a, b) {
  if (a.flat === b.flat) return true;
  if (a.num !== b.num || a.neg !== b.neg) return false;
  const ua = a.w.filter(x => !b.w.includes(x)), ub = b.w.filter(x => !a.w.includes(x));
  if (a.w.length - ua.length < 1) return false;                    // nothing in common
  if (ua.length > 3 || ub.length > 3) return false;
  return ua.every(x => ub.some(y => near(x, y))) && ub.every(y => ua.some(x => near(x, y)));
}

module.exports = { deaccent, norm, tokens, jaccard, sameOption, parseSession, isDated, sessionTime, sessionCodes, optSig, sameOpt };
