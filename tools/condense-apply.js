#!/usr/bin/env node
/* Step 2 of the "Condensé" pipeline: apply a review log, written while reading
 * the worksheet of tools/condense-prep.js, and write the decision file
 * data/condensed/<slug>.json (the reviewed truth that tools/build-condensed.js bakes).
 *
 *   node tools/condense-apply.js <slug> <review.txt> <groups.json>
 *
 * <groups.json> is the G id → question keys map condense-prep.js writes next to
 * its worksheet. Review log lines (applied in order, '#' starts a comment):
 *
 *   join G12 G40 Juin 2023#5 …   merge the groups; a bare key is moved in from wherever it is
 *   split G12: Juin 2023#5, …    take those keys out of G12 as a group of their own
 *   case: k1, k2, k3 | r1, r2    clinical case: k1… shown as they are, in order;
 *                                r1… are the same case in other sessions (counted, not shown)
 *   invert: k1, k2               negative stem ("cochez la réponse fausse", "sauf"): the key is
 *                                inverted before it votes in a merged question
 *
 * Every question ends up in exactly one item: a merged group, a case, or alone.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { ROOT } = require('./parser-bridge');

const [slug, logFile, groupsFile] = process.argv.slice(2);
if (!slug || !logFile || !groupsFile) {
  console.error('usage: condense-apply.js <slug> <review.txt> <groups.json>'); process.exit(1);
}
const G = JSON.parse(fs.readFileSync(groupsFile, 'utf8'));

// Each G id points to a mutable Set; joins make several ids share one Set.
const sets = {}; const home = new Map();          // key → Set holding it
for (const id in G) { const s = new Set(G[id]); sets[id] = s; for (const k of s) home.set(k, s); }
const allKeys = new Set(home.keys());
const cases = [];
const invert = [];
const fail = (ln, msg) => { console.error(`${logFile}:${ln}: ${msg}`); process.exit(1); };
const keyOk = (ln, k) => { if (!allKeys.has(k)) fail(ln, `unknown question key "${k}"`); return k; };
const splitKeys = (s) => s.split(',').map(x => x.trim()).filter(Boolean);
// Tokens of a join line: G ids, or keys like "Rattrapage Juin 2017#35".
function joinTokens(rest) {
  const out = []; let acc = [];
  for (const w of rest.trim().split(/\s+/)) {
    if (!acc.length && /^G\d+$/.test(w)) { out.push(w); continue; }
    acc.push(w);
    if (/#\d+$/.test(w)) { out.push(acc.join(' ')); acc = []; }
  }
  if (acc.length) out.push(acc.join(' '));            // leftover → reported as unknown key
  return out;
}
function moveKey(k, to) { const from = home.get(k); if (from === to) return; if (from) from.delete(k); to.add(k); home.set(k, to); }

fs.readFileSync(logFile, 'utf8').split('\n').forEach((raw, i) => {
  const ln = i + 1, line = raw.replace(/\s+$/, '');
  if (!line.trim() || line.trim().startsWith('#')) return;
  let m;
  if ((m = line.match(/^join\s+(.*)$/))) {
    const toks = joinTokens(m[1]);
    if (!toks.length) fail(ln, 'join with nothing to join');
    let target = null;
    for (const t of toks) {
      if (/^G\d+$/.test(t)) {
        const s = sets[t]; if (!s) fail(ln, `unknown group ${t}`);
        if (!target) { target = s; continue; }
        if (s === target) continue;
        for (const k of [...s]) moveKey(k, target);
        for (const id in sets) if (sets[id] === s) sets[id] = target;
      } else {
        keyOk(ln, t);
        if (!target) target = home.get(t) || new Set();
        moveKey(t, target);
      }
    }
  } else if ((m = line.match(/^split\s+(G\d+):\s*(.*)$/))) {
    const s = sets[m[1]]; if (!s) fail(ln, `unknown group ${m[1]}`);
    const fresh = new Set();
    for (const k of splitKeys(m[2])) { keyOk(ln, k); if (home.get(k) !== s) fail(ln, `${k} is not in ${m[1]}`); moveKey(k, fresh); }
  } else if ((m = line.match(/^case:\s*(.*)$/))) {
    const [show, rep = ''] = m[1].split('|');
    const c = { show: splitKeys(show).map(k => keyOk(ln, k)), rep: splitKeys(rep).map(k => keyOk(ln, k)) };
    for (const k of [...c.show, ...c.rep]) { const from = home.get(k); if (from === null) fail(ln, `${k} already in a case`); if (from) from.delete(k); home.set(k, null); }
    cases.push(c);
  } else if ((m = line.match(/^invert:\s*(.*)$/))) {
    for (const k of splitKeys(m[1])) invert.push(keyOk(ln, k));
  } else fail(ln, `cannot read: ${line}`);
});

const groups = [...new Set([...home.values()].filter(Boolean))].map(s => [...s]).filter(g => g.length > 1);
const out = { module: slug, status: 'reviewed', note: 'Edit by re-running tools/condense-apply.js, or by hand: groups = merged questions, cases = clinical cases (show = displayed as-is, rep = same case in other sessions), invert = negative-stem questions whose key is flipped before voting.', groups, cases, invert };
const df = path.join(ROOT, 'data', 'condensed', `${slug}.json`);
fs.mkdirSync(path.dirname(df), { recursive: true });
fs.writeFileSync(df, JSON.stringify(out, null, 1) + '\n');
const inItems = groups.reduce((s, g) => s + g.length, 0) + cases.reduce((s, c) => s + c.show.length + c.rep.length, 0);
console.log(`${path.relative(ROOT, df)}: ${groups.length} merged groups, ${cases.length} cases, ` +
  `${allKeys.size - inItems} questions alone (of ${allKeys.size})`);
