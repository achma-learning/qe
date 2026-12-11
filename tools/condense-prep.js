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
const { norm, tokens, jaccard, sameOption, sessionTime } = require('./condense-lib');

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
const byCours = {};
for (const g of groups) (byCours[coursOf(Q[g[0]].key)] ||= []).push(g);
let md = `# Condensé worksheet — ${slug}\n\n${Q.length} questions → ${groups.length} candidate items ` +
  `(${groups.filter(g => g.length > 1).length} multi-session).\n` +
  `Group id = Gn. Each line: key | stem | propositions (✓ = official answer).\n`;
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
    md += `\n### G${gn} ×${g.length}\n`;
    // Fold exact repeats (same stem, same propositions, same answers) into one entry.
    const variants = [];
    for (const k of g) {
      const q = Q[k].q;
      const sig = norm(q.text) + '|' + q.options.map(o => (q.correct.includes(o.letter) ? '+' : '-') + norm(o.text)).sort().join('|');
      const v = variants.find(v => v.sig === sig);
      if (v) v.keys.push(Q[k].key); else variants.push({ sig, keys: [Q[k].key], q });
    }
    for (const v of variants) {
      const q = v.q;
      md += `- **${v.keys.join(', ')}** ${q.text.replace(/\s+/g, ' ')}\n` +
        q.options.map(o => `  ${q.correct.includes(o.letter) ? '✓' : '·'}${o.letter} ${o.text.replace(/\s+/g, ' ')}`).join('\n') + '\n';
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
