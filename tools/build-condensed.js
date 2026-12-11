#!/usr/bin/env node
/* Step 3 of the "Condensé" pipeline: bake every reviewed decision file
 * data/condensed/<slug>.json into data/<slug>.condensed.js (window.QE_CONDENSED),
 * read by condensed.html.
 *
 *   node tools/build-condensed.js            # all modules that have a decision file
 *   node tools/build-condensed.js <slug>     # one module
 *   node tools/build-condensed.js <slug> --print   # also print the merged items (review)
 *
 * Item kinds:
 *   q     one question, or several sessions' versions merged into one. Its
 *         propositions are the union of all versions' propositions (same text
 *         counted once), ordered by how many sessions asked them. Each one's
 *         answer is the majority of the official keys that contain it; a tie
 *         goes to the most recent key; any disagreement is kept (`no` list).
 *   case  a clinical case, shown as it is (vignette + follow-up questions).
 *
 * Items are ordered by number of sessions (most frequent first), then by most
 * recent session. Questions without an official key never vote.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { ROOT, loadParser, loadModules } = require('./parser-bridge');
const { qKey, loadClassification } = require('./curriculum');
const { norm, tokens, jaccard, isDated, sessionTime, sessionCodes, optSig, sameOpt } = require('./condense-lib');
// ×N counts real sessions only (undated compilations are shown, not counted).
const countN = (sessions) => Math.max(1, sessions.filter(isDated).length);

const args = process.argv.slice(2);
const only = args.find(a => !a.startsWith('--'));
const PRINT = args.includes('--print');
const DEC_DIR = path.join(ROOT, 'data', 'condensed');

// Wording shown for a merged proposition: the one most sessions used (OCR noise
// is rarely repeated); tie → the most recent.
function bestText(texts) {
  const c = new Map();
  for (const x of texts) { if (!c.has(x.t)) c.set(x.t, { t: x.t, n: 0, exam: x.exam }); c.get(x.t).n++; }
  return [...c.values()].sort((a, b) => b.n - a.n || byRecent(a.exam, b.exam))[0].t;
}
const keyed = (q) => q.hasCorrection !== false && q.correct && q.correct.length > 0;
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const byRecent = (a, b) => sessionTime(b) - sessionTime(a);

function buildModule(mod) {
  const decFile = path.join(DEC_DIR, `${mod.slug}.json`);
  const dec = JSON.parse(fs.readFileSync(decFile, 'utf8'));
  const parsed = loadParser()(fs.readFileSync(path.join(ROOT, mod.file), 'utf8'));
  const byKey = new Map(parsed.questions.map(q => [qKey(q), q]));
  // Index of each question in data/<slug>.data.js (same parser, same order): the
  // app records Condensé answers per question under it, for the statistics.
  const posOf = new Map(parsed.questions.map((q, i) => [qKey(q), i]));
  const qiOf = (keys) => ({ qi: keys.map(k => posOf.get(k)) });
  const cls = loadClassification(mod.slug) || { q: {} };
  const coursOf = (k) => ((cls.q[k] || {}).c || [''])[0];
  // Topic of each question the per-question classification doesn't cover: the
  // Condensé cours filter falls back to it (window.QE_LESSONS[slug].topics),
  // like the Training filter does.
  const topicsOf = (keys) => {
    const tp = {};
    for (const k of keys) if (!((cls.q[k] || {}).c || []).length) tp[k] = clean((byKey.get(k) || {}).topic);
    return Object.keys(tp).length ? { tp } : {};
  };
  const need = (k) => { const q = byKey.get(k); if (!q) throw new Error(`${mod.slug}: unknown key in decision file: ${k}`); return q; };

  const used = new Set();
  const mark = (k) => { if (used.has(k)) throw new Error(`${mod.slug}: ${k} is in two items`); used.add(k); };
  const items = [];
  // Negative stems ("cochez la réponse fausse"): their key is flipped so that it
  // votes on the statement itself, like every other version.
  const inv = new Set(dec.invert || []);

  // ----- merged / single questions -----
  function questionItem(keys) {
    const qs = keys.map(need).sort((a, b) => byRecent(a.exam, b.exam));
    const sessions = [...new Set(qs.map(q => q.exam))].sort(byRecent);
    // Stem: the wording most versions use; tie → the most recent one.
    const stems = new Map();
    const stemPool = qs.some(q => !inv.has(qKey(q))) ? qs.filter(q => !inv.has(qKey(q))) : qs;
    for (const q of stemPool) { const k = norm(q.text); if (!stems.has(k)) stems.set(k, { q, n: 0 }); stems.get(k).n++; }
    const stemQ = [...stems.values()].sort((a, b) => b.n - a.n || byRecent(a.q.exam, b.q.exam))[0].q;
    // Propositions: cluster equal ones across versions.
    const props = [];
    for (const q of qs) {
      const isKeyed = keyed(q);
      // A flipped key only makes sense when the item is shown with a positive stem.
      const flip = inv.has(qKey(q)) && stemPool !== qs;
      for (const o of q.options) {
        const sig = optSig(o.text);
        let p = props.find(p => sameOpt(p.sig, sig));
        if (!p) { p = { sig, texts: [], seen: new Set(), yes: [], no: [] }; props.push(p); }
        p.texts.push({ t: clean(o.text), exam: q.exam });
        p.seen.add(q.exam);
        if (isKeyed) ((q.correct.includes(o.letter) !== flip) ? p.yes : p.no).push(q.exam);
      }
    }
    const out = props.map(p => {
      const yes = [...new Set(p.yes)].sort(byRecent), no = [...new Set(p.no)].sort(byRecent);
      let ok = null;
      if (yes.length || no.length) {
        if (yes.length !== no.length) ok = yes.length > no.length;
        else ok = sessionTime(yes[0]) >= sessionTime(no[0]);   // tie → most recent key
      }
      const seen = [...p.seen].sort(byRecent);
      return { t: bestText(p.texts), ok, s: seen, n: countN(seen),
        ...(yes.length && no.length ? { yes, no } : {}) };
    });
    // Most frequent first; ties keep the most recent first; then original order.
    out.forEach((p, i) => { p._i = i; });
    out.sort((a, b) => b.n - a.n || byRecent(a.s[0], b.s[0]) || a._i - b._i);
    out.forEach(p => { delete p._i; });
    const k0 = qKey(stemQ);
    return {
      id: k0, kind: 'q', n: countN(sessions), sessions, cours: coursOf(k0),
      keys: qs.map(qKey), ...qiOf(qs.map(qKey)), ...topicsOf(qs.map(qKey)), stem: clean(stemQ.text), props: out,
      ...(stemPool !== qs && qs.some(q => inv.has(qKey(q))) ? { inv: qs.filter(q => inv.has(qKey(q))).map(qKey) } : {}),
      keyed: out.some(p => p.ok !== null),
    };
  }
  for (const g of dec.groups || []) { g.forEach(mark); items.push(questionItem(g)); }

  // ----- clinical cases -----
  for (const c of dec.cases || []) {
    [...c.show, ...c.rep].forEach(mark);
    const show = c.show.map(need), rep = (c.rep || []).map(need);
    // Match each repeat to the shown sub-question it repeats (most shared propositions).
    const subs = show.map(q => ({ q, also: [] }));
    for (const r of rep) {
      const rs = r.options.map(o => optSig(o.text));
      let best = null, bestScore = 0;
      for (const s of subs) {
        const ss = s.q.options.map(o => optSig(o.text));
        const score = rs.filter(a => ss.some(b => sameOpt(a, b))).length + jaccard(tokens(r.text), tokens(s.q.text));
        if (score > bestScore) { best = s; bestScore = score; }
      }
      if (best && bestScore >= 2) best.also.push(r);
    }
    const sessions = [...new Set([...show, ...rep].map(q => q.exam))].sort(byRecent);
    items.push({
      id: qKey(show[0]), kind: 'case', n: countN(sessions), sessions, cours: coursOf(qKey(show[0])),
      keys: [...show, ...rep].map(qKey), ...qiOf([...show, ...rep].map(qKey)), ...topicsOf([...show, ...rep].map(qKey)),
      qs: subs.map(({ q, also }) => {
        const opts = q.options.map(o => ({ t: clean(o.text), ok: keyed(q) ? q.correct.includes(o.letter) : null }));
        // Where another session's key for the same sub-question differs, say so.
        const diff = [];
        for (const r of also) {
          if (!keyed(r) || !keyed(q)) continue;
          const rTrue = r.options.filter(o => r.correct.includes(o.letter)).map(o => optSig(o.text));
          const qTrue = q.options.filter(o => q.correct.includes(o.letter)).map(o => optSig(o.text));
          const same = rTrue.length === qTrue.length && rTrue.every(a => qTrue.some(b => sameOpt(a, b)));
          if (!same) diff.push({ exam: r.exam, ok: r.options.filter(o => r.correct.includes(o.letter)).map(o => clean(o.text)) });
        }
        const ss = [...new Set([q.exam, ...also.map(r => r.exam)])].sort(byRecent);
        return { key: qKey(q), stem: clean(q.text), props: opts, s: ss, n: countN(ss), ...(diff.length ? { diff } : {}) };
      }),
    });
  }

  // ----- every other question stays alone -----
  for (const q of parsed.questions) { const k = qKey(q); if (!used.has(k)) { used.add(k); items.push(questionItem([k])); } }

  items.sort((a, b) => b.n - a.n || byRecent(a.sessions[0], b.sessions[0]) || a.cours.localeCompare(b.cours));
  const labels = [...new Set(parsed.questions.map(q => q.exam))].sort(byRecent);
  const data = {
    slug: mod.slug, name: mod.name, sem: mod.sem, status: dec.status || 'draft',
    total: parsed.questions.length, codes: sessionCodes(labels, dec.codes), sessions: labels, items,
  };
  const outFile = path.join(ROOT, 'data', `${mod.slug}.condensed.js`);
  fs.writeFileSync(outFile, '/* auto-generated by tools/build-condensed.js — do not edit */\nwindow.QE_CONDENSED = ' + JSON.stringify(data) + ';\n');
  const hist = {}; items.forEach(it => { hist[it.n] = (hist[it.n] || 0) + 1; });
  console.log(`${path.relative(ROOT, outFile)}: ${parsed.questions.length} q → ${items.length} items ` +
    `(${items.filter(i => i.kind === 'case').length} cases) · by sessions ${JSON.stringify(hist)}`);
  if (PRINT) printItems(data);
}

function printItems(d) {
  const code = (l) => d.codes[l] || l;
  d.items.forEach((it, i) => {
    console.log(`\n#${i + 1} ×${it.n} [${it.cours}] (${it.sessions.map(code).join(', ')})`);
    if (it.kind === 'case') {
      it.qs.forEach(s => { console.log(`  ▸ ${s.stem.slice(0, 140)}`); s.props.forEach(p => console.log(`     ${p.ok === null ? '?' : p.ok ? '✓' : '·'} ${p.t}`)); if (s.diff) console.log('     ⚠ ' + JSON.stringify(s.diff)); });
    } else {
      console.log('  ' + it.stem);
      it.props.forEach(p => console.log(`   ${p.ok === null ? '?' : p.ok ? '✓' : '·'} ${String(p.n).padStart(2)}× ${p.t}${p.yes ? `   ⚠ ✓${p.yes.map(code)} ✗${p.no.map(code)}` : ''}`));
    }
  });
}

const mods = loadModules().filter(m => fs.existsSync(path.join(DEC_DIR, `${m.slug}.json`)) && (!only || m.slug === only));
if (!mods.length) { console.error(only ? `no decision file for ${only}` : 'no decision files in data/condensed/'); process.exit(1); }
mods.forEach(buildModule);

// Index of every baked condensed set, for condensed.html's module list.
const index = {};
for (const f of fs.readdirSync(path.join(ROOT, 'data')).filter(f => f.endsWith('.condensed.js')).sort()) {
  const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'))(w);
  const d = w.QE_CONDENSED;
  index[d.slug] = { name: d.name, sem: d.sem, status: d.status, total: d.total, items: d.items.length,
    cases: d.items.filter(i => i.kind === 'case').length, repeated: d.items.filter(i => i.n > 1).length };
}
fs.writeFileSync(path.join(ROOT, 'data', '_condensed.js'),
  '/* auto-generated by tools/build-condensed.js — do not edit */\nwindow.QE_CONDENSED_INDEX = ' + JSON.stringify(index) + ';\n');
console.log(`data/_condensed.js: ${Object.keys(index).length} module(s)`);
