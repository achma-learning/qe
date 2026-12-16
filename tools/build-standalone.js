#!/usr/bin/env node
/* Builds one self-contained offline page for a semester: Condensé + high-yield
   (official questions by HY rank, quiz fiche, readable fiches, quiz + corrigé).
   It is what the achma-learning/s9-qe-condensed repository serves as index.html:
   two tools per module, 📚 Condensé QE (fiche HY shown after each correction)
   and 📖 High-yield (the fiche, searchable).

     node tools/build-standalone.js s9 ../s9-qe-condensed/index.html [--date YYYY-MM-DD]

   Reads the generated data (data/<slug>.condensed.js, data/<slug>.hy.js,
   data/_lessons.js, data/_hy.js), so run build-condensed.js / build-hy.js first.
   The page = assets/style.css + tools/standalone/extra.css, assets/app.js with
   a few patches (query string from window.SA_QUERY, no hash routing inside a
   set, no service worker) and tools/standalone/router.js (hash routes
   #cd- / #hy- / #quiz- / #fiche- / #corrige-<slug>, menu otherwise).
   Every patch must match exactly once, so a change to app.js that moves one
   fails here instead of shipping a broken page. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const dateAt = args.indexOf('--date');
const built = dateAt >= 0 ? args.splice(dateAt, 2)[1] : new Date().toISOString().slice(0, 10);
const [sem, out] = args;
if (!/^s\d+$/.test(sem || '') || !out) {
  console.error('usage: node tools/build-standalone.js <sem> <out.html> [--date YYYY-MM-DD]');
  process.exit(2);
}

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
// Load a generated `window.X = …` file and return its window.
function load(p, win = {}) {
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return win;
  vm.runInNewContext(fs.readFileSync(f, 'utf8'), { window: win }, { filename: p });
  return win;
}
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const W = load('assets/modules.js');
load('data/_lessons.js', W);
load('data/_hy.js', W);
const MODS = W.QE_MODULES.filter((m) => m.sem === sem);
if (!MODS.length) { console.error('no module for ' + sem); process.exit(1); }

const lessons = {}, hyIndex = {}, index = {}, hasCd = {}, hasHy = {}, blobs = [];
for (const m of MODS) {
  const cd = load(`data/${m.slug}.condensed.js`).QE_CONDENSED;
  const hy = load(`data/${m.slug}.hy.js`).QE_HY;
  if (W.QE_LESSONS && W.QE_LESSONS[m.slug]) lessons[m.slug] = W.QE_LESSONS[m.slug];
  const hi = (W.QE_HY_INDEX || {})[m.slug] || {};
  if (hy) hyIndex[m.slug] = { linked: hi.linked || 0, quiz: hi.quiz || 0 };
  index[m.slug] = {
    items: cd ? cd.items.length : 0,
    total: cd ? cd.total : 0,
    cases: cd ? cd.items.filter((it) => it.kind === 'case').length : 0,
    linked: hi.linked || 0,
    quiz: hi.quiz || 0,
    lessons: hy ? hy.lessons.length : 0,
  };
  if (cd) { hasCd[m.slug] = 1; blobs.push(['cd-' + m.slug, cd]); }
  if (hy) hasHy[m.slug] = 1;
  if (!cd) console.warn(`⚠ ${m.slug}: no Condensé set`);
  if (!hy) console.warn(`⚠ ${m.slug}: no HY data`);
}
// Each HY lesson → the curriculum cours of the exam questions linked to it (most
// frequent first; others kept from 15 % of the lesson's questions, at most 4), so
// the fiche can link each lesson to its course files on Drive (QE_LESSONS links).
function hyCours(hy, cd, info) {
  const at = new Map((info ? info.lessons : []).map((n, i) => [n, i]));
  const cnt = hy.lessons.map(() => new Map());
  for (const it of (cd ? cd.items : [])) {
    const l = hy.link[it.id];
    if (l && l[0] >= 0 && at.has(it.cours)) cnt[l[0]].set(it.cours, (cnt[l[0]].get(it.cours) || 0) + 1);
  }
  // A cours whose name shares a real word with the lesson's title or intro wins;
  // the others need weight (some ≈ text links put a question on the wrong fiche).
  const STOP = new Set('trouble troubles les des de du la le et en au aux une un pour par sur avec chez dans cours pathologie pathologies maladie maladies tumeurs tumeur cancer cancers grossesse grossesses prise charge pec etats etat grave graves aigu aigue aigus aigues'.split(' '));
  const words = (t) => new Set(String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.slice(0, 6)));
  return hy.lessons.map((L, i) => {
    const lw = words(L.title + ' ' + (L.src || ''));
    const arr = [...cnt[i]].map(([n, c]) => [n, c, [...words(n)].some(w => lw.has(w))]);
    const tot = arr.reduce((s, x) => s + x[1], 0);
    arr.sort((a, b) => b[2] - a[2] || b[1] - a[1]);
    const named = arr.some(x => x[2]);
    const keep = arr.filter((x, j) => named ? (x[2] || x[1] >= Math.max(3, tot * 0.25)) : (j === 0 || x[1] >= Math.max(2, tot * 0.15)));
    return { ...L, cours: keep.slice(0, 4).map(([n]) => at.get(n)) };
  });
}
for (const m of MODS) {
  const hy = hasHy[m.slug] && load(`data/${m.slug}.hy.js`).QE_HY;
  const cd = hasCd[m.slug] && load(`data/${m.slug}.condensed.js`).QE_CONDENSED;
  if (hy) blobs.push(['hy-' + m.slug, { ...hy, quiz: [], lessons: hyCours(hy, cd, lessons[m.slug]) }]); // the page has no quiz
}

// app.js patches: [what, from, to]. Each must occur exactly once.
const PATCHES = [
  ['condensed query', 'const urlParams = new URLSearchParams(location.search);',
    'const urlParams = new URLSearchParams(window.SA_QUERY != null ? window.SA_QUERY : location.search);'],
  ['high-yield query', 'const hyParams = new URLSearchParams(location.search);',
    'const hyParams = new URLSearchParams(window.SA_QUERY != null ? window.SA_QUERY : location.search);'],
  ['runCondensed query', 'const params = new URLSearchParams(location.search);',
    'const params = new URLSearchParams(window.SA_QUERY != null ? window.SA_QUERY : location.search);'],
  ['item from hash', "const hash = parseInt((location.hash || '').replace('#', ''), 10);", 'const hash = NaN;'],
  ['hash on save', "LS.set(LSC, idx); history.replaceState(null, '', '#' + (idx + 1));", 'LS.set(LSC, idx); void 0;'],
  ['hash on show', "      history.replaceState(null, '', '#' + (idx + 1));", '      void 0;'],
  ['service worker', "if ('serviceWorker' in navigator) {", 'if (false) {'],
  // window.SA_FREQ: the HY trainer as a plain Condensé — frequency order and
  // tiers, Condensé progress, but with the high-yield fiche after each correction.
  ['freq: no tabs', '      const common = {\n        top, noFilter: quiz,',
    "      const common = window.SA_FREQ ? { top: '', sideTitle: mod.name + ' · Condensé' } : {\n        top, noFilter: quiz,"],
  ['freq: keep order', 'const items = C.items.slice().sort(', 'const items = window.SA_FREQ ? C.items.slice() : C.items.slice().sort('],
  ['freq: condensed ns', "runner = runCondensed(D, root, { ...common, ns: 'hy', group: li, head: (it) => rankHead(li(it)),",
    "runner = runCondensed(D, root, { ...common, ...(window.SA_FREQ ? { ns: 'condensed' } : { ns: 'hy', group: li, head: (it) => rankHead(li(it)) }),"],
];
let app = read('assets/app.js');
for (const [what, from, to] of PATCHES) {
  const n = app.split(from).length - 1;
  if (n !== 1) { console.error(`✗ app.js patch "${what}" matched ${n} times — update PATCHES`); process.exit(1); }
  app = app.replace(from, () => to);
}

const SEM = sem.toUpperCase();
const desc = `Entraînement aux QCM d'examen de médecine du semestre ${SEM} : questions reposées fusionnées et classées par fréquence (Condensé), fiches high-yield par leçon et quiz vrai/faux tirés des fiches. On coche les propositions, on corrige, et la correction montre la fiche du point testé. Banque de QCM, annales corrigées, révision high-yield.`;
const globals = [
  ['QE_MODULES', MODS],
  ['QE_SEMESTERS', W.QE_SEMESTERS],
  ['QE_LESSONS', lessons],
  ['QE_HY_INDEX', hyIndex],
  ['SA_INDEX', index],
  ['SA_HAS_CD', hasCd],
  ['SA_HAS_HY', hasHy],
  ['SA_SEM', sem],
  ['SA_BUILT', built],
];

const html = [
  '<!DOCTYPE html>',
  '<html lang="fr">',
  '<head>',
  '<meta charset="UTF-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  `<title>QE ${SEM} — Condensé + High-yield</title>`,
  `<meta name="claude:search" content="${desc.replace(/"/g, '&quot;')}">`,
  '<style>' + read('assets/style.css') + read('tools/standalone/extra.css') + '</style>',
  '</head>',
  '<body>',
  '<div id="qe-root"></div>',
  '<script>',
  ...globals.map(([k, v]) => `window.${k} = ${json(v)};`),
  '</script>',
  ...blobs.map(([id, o]) => `<script type="application/json" id="${id}">${json(o)}</script>`),
  '<script>',
  app,
  '</script>',
  '<script>',
  read('tools/standalone/router.js') + '</script>',
  '</body>',
  '</html>',
  '',
].join('\n');

fs.writeFileSync(out, html);
console.log(`✓ ${out} — ${SEM}, ${MODS.length} modules, ${(html.length / 1048576).toFixed(2)} MB, data of ${built}`);
for (const m of MODS) {
  const s = index[m.slug];
  console.log(`  ${m.slug}: ${s.total} q → ${s.items} items (${s.cases} cas) · HY ${s.lessons} leçons, ${s.linked} liées, quiz ${s.quiz}`);
}
