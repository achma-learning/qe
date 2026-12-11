#!/usr/bin/env node
/* Step 1 of the "Condensé" pipeline: propose which questions of a module are the
 * same question asked in different sessions, and write a review worksheet.
 *
 *   node tools/condense-prep.js <slug> [--out <dir>] [--draft]
 *
 * Output:
 *   <out>/<slug>.worksheet.md  — every question, grouped by cours (from the
 *       classification file), candidate groups listed together with their stems,
 *       propositions and official answers, so a reader can confirm / split /
 *       join them.
 *   --draft also writes data/condensed/<slug>.json (the decision file) from the
 *       automatic groups if it does not exist yet. The decision file is the
 *       reviewed truth; tools/build-condensed.js bakes it.
 *
 * Clustering is deliberately conservative: groups merge pair by pair in order of
 * similarity, and two groups never merge if they already hold a question from the
 * same session (stops chaining through generic stems).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { ROOT, loadParser, loadModules } = require('./parser-bridge');
const { qKey, loadClassification } = require('./curriculum');
const { norm, tokens, jaccard, sameOption, sessionTime, optSig, sameOpt } = require('./condense-lib');

const args = process.argv.slice(2);
const slug = args.find(a => !a.startsWith('--'));
if (!slug) { console.error('usage: condense-prep.js <slug> [--out dir] [--draft]'); process.exit(1); }
const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'data', 'condensed');
const mod = loadModules().find(m => m.slug === slug);
if (!mod) { console.error('unknown module ' + slug); process.exit(1); }

const parsed = loadParser()(fs.readFileSync(path.join(ROOT, mod.file), 'utf8'));
const Q = parsed.questions.map((q, i) => ({
  i, q, key: qKey(q),
  stem: tokens(q.text),
  all: tokens(q.text + ' ' + q.options.map(o => o.text).join(' ')),
  opts: q.options.map(o => ({ n: norm(o.text), t: tokens(o.text) })),
}));
const cls = loadClassification(slug) || { q: {} };
const coursOf = (k) => ((cls.q[k] || {}).c || ['(non classé)'])[0];

function sharedOptions(a, b) {
  let s = 0; for (const x of a.opts) if (b.opts.some(y => sameOption(x, y))) s++;
  return s;
}

// ----- candidate edges ------------------------------------------------------
const edges = [];
for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) {
  const a = Q[i], b = Q[j];
  if (a.q.exam === b.q.exam) continue;
  const so = sharedOptions(a, b), sj = jaccard(a.stem, b.stem), aj = jaccard(a.all, b.all);
  const ok = (so >= 3) || (so >= 2 && sj >= 0.3) || (sj >= 0.75 && a.stem.size >= 4 && so >= 1) || aj >= 0.6;
  if (ok) edges.push({ i, j, s: so + sj + aj });
}
edges.sort((x, y) => y.s - x.s);

// ----- greedy merge, never two questions of one session in a group -----------
const gid = Q.map((_, i) => i), members = Q.map((_, i) => [i]);
for (const e of edges) {
  const A = gid[e.i], B = gid[e.j];
  if (A === B) continue;
  const ea = new Set(members[A].map(k => Q[k].q.exam));
  if (members[B].some(k => ea.has(Q[k].q.exam))) continue;
  for (const k of members[B]) gid[k] = A;
  members[A].push(...members[B]); members[B] = [];
}
const groups = members.filter(g => g.length)
  .map(g => g.sort((x, y) => sessionTime(Q[y].q.exam) - sessionTime(Q[x].q.exam)));

// ----- worksheet ------------------------------------------------------------
// Compact on purpose (every group gets read): one line per version, versions
// that differ only by typos folded together, long propositions shortened.
const keyedQ = (q) => q.hasCorrection !== false && q.correct && q.correct.length > 0;
const short = (t, n = 90) => { t = t.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
function sameVersion(a, b) {
  if (!sameOpt(optSig(a.text), optSig(b.text))) return false;
  if (a.options.length !== b.options.length) return false;
  const ka = keyedQ(a), kb = keyedQ(b);
  return a.options.every(o => {
    const so = optSig(o.text);
    const m = b.options.find(x => sameOpt(so, optSig(x.text)));
    if (!m) return false;
    return !(ka && kb) || a.correct.includes(o.letter) === b.correct.includes(m.letter);
  });
}

// Whole papers repeated under two session names (inflates ×N; reported only).
const byExam = {};
for (const x of Q) (byExam[x.q.exam] ||= {})[x.q.qn] = x.q;
const examNames = Object.keys(byExam);
const dupPapers = [];
for (let a = 0; a < examNames.length; a++) for (let b = a + 1; b < examNames.length; b++) {
  const A = byExam[examNames[a]], B = byExam[examNames[b]];
  let same = 0, n = 0;
  for (const k in A) { n++; if (B[k] && norm(A[k].text) === norm(B[k].text)) same++; }
  if (same >= 10 && same >= n * 0.6) dupPapers.push(`${examNames[a]} ≡ ${examNames[b]} (${same}/${n})`);
}

// Likely clinical-case blocks: a vignette (age / "cas clinique" / long stem)
// followed by questions that lean on it.
const VIGNETTE = /cas clinique|\b\d{1,2}\s*ans\b|\bmme\b|\bmadame\b|\bmonsieur\b|\bmr\b|\bpatient(e)?\b.*\b(consulte|admis|pr[ée]sente)|\benfant\b.*\bans\b/i;
const FOLLOW = /^(quel|quelle|quels|quelles|votre|devant ce|le traitement|la conduite|que faire|que proposez|le bilan|l'examen|la biopsie|le taux|il s'agit|cette|chez (ce|cette)|ce patient|cet enfant)|cette patiente|ce patient|chez lui|chez elle|ce tableau|ce cas|le diagnostic (le plus probable|retenu)/i;
const caseBlocks = [];
for (const ex of examNames) {
  const qs = Object.keys(byExam[ex]).map(Number).sort((a, b) => a - b).map(n => byExam[ex][n]);
  for (let k = 0; k < qs.length; k++) {
    if (!(VIGNETTE.test(qs[k].text) && qs[k].text.length > 90)) continue;
    let e = k + 1;
    while (e < qs.length && FOLLOW.test(qs[e].text.trim()) && !(VIGNETTE.test(qs[e].text) && qs[e].text.length > 140)) e++;
    caseBlocks.push(qs.slice(k, e).map(q => qKey(q)));
  }
}

const byCours = {};
for (const g of groups) (byCours[coursOf(Q[g[0]].key)] ||= []).push(g);
let md = `# Condensé worksheet — ${slug}\n\n${Q.length} questions → ${groups.length} candidate items ` +
  `(${groups.filter(g => g.length > 1).length} multi-session).\n` +
  `Group id = Gn. Per version: keys, stem, then propositions (✓ official answer, · not, ? no key). Typo-only versions folded.\n`;
md += `\n## Duplicate papers\n${dupPapers.length ? dupPapers.map(d => '- ' + d).join('\n') : '- none'}\n`;
md += `\n## Likely clinical cases (vignette + follow-ups)\n` + caseBlocks.map(b => `- ${b.join(', ')} :: ${short(byKeyText(b[0]), 110)}`).join('\n') + '\n';
function byKeyText(k) { return Q.find(x => x.key === k).q.text; }
let gn = 0;
const draft = [];
const gmap = {};
for (const c of Object.keys(byCours).sort()) {
  const gs = byCours[c].sort((a, b) => b.length - a.length);
  md += `\n\n## ${c} (${gs.reduce((s, g) => s + g.length, 0)} q)\n`;
  for (const g of gs) {
    gn++;
    gmap['G' + gn] = g.map(k => Q[k].key);
    if (g.length > 1) draft.push(g.map(k => Q[k].key));
    const variants = [];
    for (const k of g) {
      const q = Q[k].q;
      const v = variants.find(v => sameVersion(v.q, q));
      if (v) { v.keys.push(Q[k].key); if (!keyedQ(v.q) && keyedQ(q)) v.q = q; } else variants.push({ keys: [Q[k].key], q });
    }
    md += `\n### G${gn} ×${g.length}${variants.length > 1 ? ` (${variants.length} versions)` : ''}\n`;
    for (const v of variants) {
      const q = v.q, kq = keyedQ(q);
      md += `- **${v.keys.join(', ')}** ${short(q.text, 400)}\n    ` +
        q.options.map(o => `${!kq ? '?' : q.correct.includes(o.letter) ? '✓' : '·'}${short(o.text)}`).join(' | ') + '\n';
    }
  }
}
fs.mkdirSync(outDir, { recursive: true });
// G id → keys, so a review log written against the worksheet can be applied.
fs.writeFileSync(path.join(outDir, `${slug}.groups.json`), JSON.stringify(gmap, null, 1));
const ws = path.join(outDir, `${slug}.worksheet.md`);
fs.writeFileSync(ws, md);
console.log(`worksheet → ${path.relative(ROOT, ws)}  (${groups.length} items, ${draft.length} multi-session groups)`);

if (args.includes('--draft')) {
  const df = path.join(ROOT, 'data', 'condensed', `${slug}.json`);
  if (fs.existsSync(df)) console.log('decision file exists, not overwritten: ' + path.relative(ROOT, df));
  else {
    fs.mkdirSync(path.dirname(df), { recursive: true });
    fs.writeFileSync(df, JSON.stringify({ module: slug, status: 'draft', groups: draft, cases: [] }, null, 1) + '\n');
    console.log('draft decision file → ' + path.relative(ROOT, df));
  }
}
