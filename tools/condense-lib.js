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

// "Rattrapage Octobre 2024" → { y: 2024, m: 10, kind: 'R' }
function parseSession(label) {
  const n = norm(label);
  const y = +(n.match(/\b(20\d\d)\b/) || [])[1] || 0;
  let m = 0; for (const k in MONTHS) if (new RegExp('\\b' + k + '\\b').test(n)) m = MONTHS[k];
  let kind;
  if (/rattrapage/.test(n)) kind = 'R';
  else if (/exceptionnel/.test(n)) kind = 'E';
  else if (/normal/.test(n)) kind = 'N';
  else kind = (m === 12 || (m >= 1 && m <= 3)) ? 'N' : (m ? 'R' : 'N');
  return { y, m, kind };
}
// Sort key: newer sessions first. A label without a month sorts as January.
const sessionTime = (label) => { const p = parseSession(label); return p.y * 100 + (p.m || 1); };

// Short codes for every session label of a module. Collisions in the same year
// and kind get the month appended: 24R-jul, 24R-oct, 24R-nov.
function sessionCodes(labels, overrides) {
  const out = {}, byCode = {};
  for (const l of labels) {
    const p = parseSession(l);
    const c = String(p.y).slice(2) + p.kind;
    (byCode[c] ||= []).push(l);
  }
  for (const c in byCode) {
    const ls = byCode[c];
    for (const l of ls) {
      const p = parseSession(l);
      out[l] = ls.length > 1 ? c + '-' + (MONTH_ABBR[p.m] || l.replace(/\s+/g, '')) : c;
    }
  }
  return Object.assign(out, overrides || {});
}

module.exports = { deaccent, norm, tokens, jaccard, sameOption, parseSession, sessionTime, sessionCodes };
