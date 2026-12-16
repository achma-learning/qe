#!/usr/bin/env node
'use strict';
/**
 * High-yield trainer data: qe-analysis/<slug>/hy.json (+ data/<slug>.condensed.js)
 * → data/<slug>.hy.js (window.QE_HY) and data/_hy.js (index for high-yield.html).
 *
 * hy.json is the hand-editable extraction of the module's high-yield PDF
 * (tools/hy/extract.py): lessons in rank order → blocks { h, facts, traps, vu }.
 *
 * Two decks per module, both shown by the Condensé trainer on high-yield.html?m=<slug>:
 *  1. « Questions officielles » — the module's Condensé items (real questions,
 *     official keys) ordered by the PDF's lesson rank; each item is linked to
 *     the fiche block it tests, shown as the correction. Link = the block's
 *     "📋 Vu" references (exact session + question), else text similarity
 *     restricted to the lessons whose cours match the item's.
 *  2. « Quiz fiche » — one card per block: facts = true propositions, traps
 *     written « FAUX : « X » → Y » = false X (correction Y); a trap stated as a
 *     negation ("n'est PAS …") is turned into its false positive form, flagged
 *     `g` (reformulated); other traps stay true ⚠ propositions.
 *
 * Usage: node tools/build-hy.js [slug …]
 */
const fs = require('fs');
const path = require('path');
const { ROOT, loadModules } = require('./parser-bridge');

const DATA = path.join(ROOT, 'data');
const MAX_PROPS = 8;

function loadCondensed(slug) {
  const f = path.join(DATA, slug + '.condensed.js');
  if (!fs.existsSync(f)) return null;
  const w = {};
  new Function('window', fs.readFileSync(f, 'utf8'))(w);
  return w.QE_CONDENSED || null;
}

// ---------- text helpers ----------
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const STOP = new Set(('dans avec pour sans plus moins tous toutes tout toute sont etre peut peuvent doit doivent cette ces leur leurs elle elles '
  + 'entre chez mais donc alors aussi tres apres avant lors depuis selon sous comme dont ainsi plusieurs autre autres faux vrai '
  + 'quelle quelles quel quels lequel lesquels laquelle lesquelles concernant propositions proposition suivantes suivants suivante '
  + 'exacte exactes juste justes fausse fausses reponse reponses parmi cocher indiquez correcte correctes affirmations affirmation '
  + 'patient patiente ans cas').split(' '));
const toks = (s) => strip(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w.length >= 4 && !STOP.has(w));

// ---------- "📋 Vu" references → exam#qn keys ----------
// Session tokens of the PDFs: month or session type, long or abbreviated
// (Mai2024, Jun/Nov2024, M24, Jn24, Nv24, D24, Norm2025, N25, Ratt2025, R2024, 2024N, 2024Exc…).
const MAIN = /normal|\bmai\b|janv|f[ée]v/, SECOND = /ratt|juin|juil|sept/, EXC = /nov|d[ée]c|oct|exc/;
const MONTHS = [
  [/^(r|rat|ratt|rattrapage)$/, SECOND, /ratt/], [/^(n|norm|normal)$/, MAIN, /normal/], [/^(exc|e)$/, EXC, null],
  [/^(m|mai)$/, /\bmai\b/], [/^(jn|jun|juin)$/, /juin/], [/^(jt|jl|jul|juil|juillet)$/, /juil/], [/^j$/, /juin|juil/],
  [/^(s|sep|sept)$/, /sept/], [/^(o|oct)$/, /oct/], [/^(nv|nov)$/, /nov/], [/^(d|dec|déc)$/, /d[ée]c/],
  [/^(jan|janv)$/, /janv/], [/^(fev|fév|feb|f)$/, /f[ée]v/], [/^mars?$/, /mars/], [/^avr$/, /avr/],
];
function examsFor(tok, year, exams) {
  const t = strip(tok || '');
  const y = year.length === 2 ? '20' + year : year;
  const inYear = exams.filter(e => e.includes(y));
  if (!t) return inYear.length === 1 ? inYear : [];
  const rule = MONTHS.find(([re]) => re.test(t));
  if (!rule) return [];
  if (rule[2]) { const exact = inYear.filter(e => rule[2].test(strip(e))); if (exact.length) return exact; }
  return inYear.filter(e => rule[1].test(strip(e)));
}
function qnums(list) {
  const nums = [];
  const parts = list.replace(/Q\s?/g, '').split(/\s*([-+/,])\s*/);
  for (let i = 0; i < parts.length; i += 2) {
    const n = +parts[i];
    if (!n) continue;
    if (parts[i - 1] === '-' && nums.length) for (let k = nums[nums.length - 1] + 1; k <= n; k++) nums.push(k);
    else nums.push(n);
  }
  return nums;
}
const QLIST = String.raw`(Q\s?\d+(?:\s*[-+/]\s*Q?\s?\d+|\s*,\s*Q\s?\d+)*)`;
function vuKeys(vu, exams) {
  const out = new Set();
  const add = (toksS, year, list) => {
    const nums = qnums(list);
    if (toksS.length > 1 && toksS.length === nums.length) toksS.forEach((t, i) => examsFor(t, year, exams).forEach(e => out.add(e + '#' + nums[i])));
    else toksS.forEach(t => examsFor(t, year, exams).forEach(e => nums.forEach(n => out.add(e + '#' + n))));
  };
  // month/type first: "Ratt2025 Q30", "Jun/Nov2024 Q43/Q42", "M24Q21", "N25Q26"
  for (const m of vu.matchAll(new RegExp(String.raw`(?<![\dA-Za-zÀ-ÿ])([A-Za-zÀ-ÿ]+(?:\/[A-Za-zÀ-ÿ]+)*)\s?((?:20)?\d\d)\s*` + QLIST, 'g'))) add(m[1].split('/'), m[2], m[3]);
  // year first: "2019N Q32", "2024Exc Q10/Q37", "2025 Q10"
  for (const m of vu.matchAll(new RegExp(String.raw`\b(20\d\d)\s?([A-Za-z]{0,4})\s+` + QLIST, 'g'))) add([m[2]], m[1], m[3]);
  return out;
}

// ---------- traps → quiz propositions ----------
const NOTE_RE = /contradiction|cl[ée] (officielle )?discutable|discutable|corrig[ée]|erreur (de cl[ée]|probable)|v[ée]rifier|inter-sessions|selon les sessions/i;
const balance = (x) => { const o = (x.match(/\(/g) || []).length, c = (x.match(/\)/g) || []).length; return o > c ? x + ')'.repeat(o - c) : x; };
const tidyFix = (f) => balance(cap(f.replace(/^[\s→:;,=-]+|\s+$/g, '').replace(/^\((?![^()]*\))/, '').replace(/^(NON|non)\s*[,:]?\s*/, '').replace(/^c['’]est\s+/i, '').trim()));
const unquote = (x) => x.replace(/^[«"\s]+|[»"\s]+$/g, '').trim();
function segProps(seg) {
  const t = seg.trim();
  if (!t) return [];
  // FAUX … : « X » → Y  /  FAUX : X → Y
  let m = t.match(/^(?:pi[èe]ge[^:]*:\s*)?FAUX[^:«]*:\s*(.*)$/i);
  if (m) {
    const parts = m[1].split(/\s*→\s*/);
    const fix = parts.length > 1 ? tidyFix(parts.slice(1).join(' → ')) : '';
    const quoted = [...parts[0].matchAll(/«\s*([^»]+?)\s*»/g)].map(x => x[1]);
    const stmts = quoted.length ? quoted : (parts.length > 1 ? [parts[0]] : []);
    return stmts.map(x => ({ t: cap(unquote(x)), ok: false, ...(fix ? { fix } : {}) }));
  }
  // « X » (/ « Y ») = FAUX (expl.)   or   X = FAUX → Y   or   X FAUX (expl.)
  m = t.match(/^(.+?)\s*(?:=\s*)?\bFAUX\b\s*(.*)$/);
  if (m && m[1].length <= 160) {
    const quoted = [...m[1].matchAll(/«\s*([^»]+?)\s*»/g)].map(x => x[1]);
    const stmts = quoted.length ? quoted : [m[1].replace(/[=:]\s*$/, '')];
    const fix = m[2] ? tidyFix(m[2]) : '';
    return stmts.map(x => ({ t: cap(unquote(x)), ok: false, ...(fix ? { fix } : {}) }));
  }
  // PAS de X (expl.)
  m = t.match(/^PAS\s+(?:de\s+|d['’]\s*)(.+)$/i);
  if (m && (t.match(/(?<!\p{L})pas(?!\p{L})/giu) || []).length === 1 && !/(?<!\p{L})ni(?!\p{L})/iu.test(t)) {
    const x = cutExpl(m[1].replace(/\(([^)]*)\)/g, ' ')).replace(/\s+/g, ' ').trim();
    if (x.length >= 3) return [{ t: cap(x), ok: false, fix: cap(t), g: 1 }];
  }
  const neg = negate(t);
  if (neg) return [{ t: neg, ok: false, fix: cap(t), g: 1 }];
  return [{ t: cap(t), ok: true, w: 1 }];
}
function trapProps(trap) {
  const t = trap.replace(/^(⚠\s*)+/, '').trim();
  if (NOTE_RE.test(t)) return { note: t };
  const plain = t.replace(/^pi[èe]ge( classique)?\s*:\s*/i, '').trim();
  // several statements in one trap: "« A » FAUX • « B » FAUX", "PAS de X ; PAS de Y"
  const segs = plain.split(/\s+•\s+|\s*;\s+(?=(?:PAS\b|«|[A-ZÀ-Ý]))/).filter(x => x.trim().length > 3);
  return { props: segs.flatMap(segProps) };
}
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
// "X ne/n' VERB pas Y" → "X VERB Y" (jamais → toujours); only one clean negation.
// Word boundaries are Unicode-aware: JS \b treats "è" as a non-letter.
const W = (x) => new RegExp(String.raw`(?<!\p{L})` + x + String.raw`(?!\p{L})`, 'giu');
const cutExpl = (o) => o.split(/\s*(?:\s[:;—]\s|\s?:\s)\s*/)[0];
function negate(s) {
  if (s.length > 170 || /→|≠|\bvs\b|,\s*pas\b|\bet non\b|\bmais\b/i.test(s)) return null;
  if (/(?<!\p{L})ne\s+(pas|jamais)(?!\p{L})/iu.test(s)) return null;           // infinitive "(Ne) pas confondre…"
  const body = s.replace(/\(([^)]*)\)/g, ' ');                                 // brackets explain the answer
  const negs = (body.match(W(String.raw`(?:ne|n['’])`)) || []).length + (body.match(/(?<!\p{L})n['’]/giu) || []).length;
  const pas = (body.match(W('pas')) || []).length, jam = (body.match(W('jamais')) || []).length;
  if (negs < 1 || pas + jam !== 1) return null;
  if (/(?<!\p{L})pas\s+(de|d['’])/iu.test(body)) return null;
  if (/(?<!\p{L})(?:ne\s+|n['’])\S+\s+ni(?!\p{L})/iu.test(body)) return null;           // "n'est ni A ni B"                 // "ne donne pas de X" has no clean positive
  let o = body.replace(/(?<!\p{L})(?:ne\s+|n['’]\s*)/iu, '')
    .replace(W(String.raw`pas\s*`), '').replace(W('jamais'), 'toujours').replace(W('ni'), 'et');
  o = cutExpl(o).replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim()
    .replace(/(?<!\p{L})([cCjJqQ]u?e?|[lL]e|[lL]a|[dD]e|[sS]e)\s+(?=[aeiouyéèêhAEIOUYÉÈÊ])/gu, (m0, w) => /^(ce|je|que|qu|le|la|de|se)$/i.test(w) ? w.slice(0, -1).replace(/u$/, '') + "'" : m0)
    .replace(/^c'(?=\p{L})/u, "C'");
  // still negated (NON, sans, aucun…) → it would read as true: no false version
  if (o.length < 12 || o === s || /(?<!\p{L})(non|sans|aucun|aucune|jamais|pas|ni)(?!\p{L})/iu.test(o)) return null;
  return cap(o);
}

// deterministic shuffle so a card's true/false props aren't grouped
function shuffle(arr, seed) {
  let x = 0; for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function build(m) {
  const src = path.join(ROOT, 'qe-analysis', m.slug, 'hy.json');
  if (!fs.existsSync(src)) return null;
  const hy = JSON.parse(fs.readFileSync(src, 'utf8'));
  const D = loadCondensed(m.slug);
  const exams = D ? Object.keys(D.codes || {}) : [];
  const order = D ? D.sessions || exams : exams;
  const lessons = hy.lessons;
  const blocks = [];      // flat: { li, bi, text toks, keys }
  lessons.forEach((L, li) => L.blocks.forEach((B, bi) => {
    const keys = vuKeys(B.vu || '', exams);
    B.sess = order.filter(e => [...keys].some(k => k.startsWith(e + '#')));
    blocks.push({ li, bi, keys, toks: toks([B.h, L.title, ...B.facts, ...B.traps].join(' ')) });
  }));

  // ---- deck 1: link Condensé items to blocks ----
  const link = {};
  let byVu = 0, bySim = 0, byLesson = 0;
  if (D) {
    // idf over blocks
    const df = new Map();
    blocks.forEach(b => new Set(b.toks).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
    const idf = (w) => Math.log(1 + blocks.length / (df.get(w) || 0.5));
    const vec = (ts) => { const v = new Map(); ts.forEach(w => v.set(w, (v.get(w) || 0) + idf(w))); return v; };
    const norm = (v) => Math.sqrt([...v.values()].reduce((a, x) => a + x * x, 0)) || 1;
    const bvec = blocks.map(b => { const v = vec(b.toks); return { v, n: norm(v) }; });
    const cos = (a, an, i) => { let s = 0; a.forEach((x, w) => { const y = bvec[i].v.get(w); if (y) s += x * y; }); return s / (an * bvec[i].n); };
    const itemText = (it) => it.kind === 'case'
      ? it.qs.map(q => [q.stem, ...q.props.map(p => p.t)].join(' ')).join(' ') + ' ' + (it.intro || '')
      : [it.stem, ...it.props.map(p => p.t)].join(' ');
    // pass 1: exact Vu references
    const lessonCours = lessons.map(() => new Map());
    D.items.forEach(it => {
      let best = null, bestN = 0;
      blocks.forEach((b, i) => { const n = it.keys.filter(k => b.keys.has(k)).length; if (n > bestN) { bestN = n; best = i; } });
      if (best != null) {
        link[it.id] = [blocks[best].li, blocks[best].bi, 'v']; byVu++;
        if (it.cours) lessonCours[blocks[best].li].set(it.cours, (lessonCours[blocks[best].li].get(it.cours) || 0) + 1);
      }
    });
    // lesson ↔ cours affinity from the exact links, plus title similarity for lessons without Vu
    const lessonFor = (cours) => {
      const out = [];
      lessonCours.forEach((mp, li) => { if (mp.get(cours)) out.push(li); });
      if (out.length) return out;
      const ct = new Set(toks(cours));
      lessons.forEach((L, li) => { const lt = toks(L.title); if (lt.some(w => ct.has(w))) out.push(li); });
      return out;
    };
    // pass 2: similarity
    D.items.forEach(it => {
      if (link[it.id]) return;
      const v = vec(toks(itemText(it))), vn = norm(v);
      const cand = it.cours ? new Set(lessonFor(it.cours)) : null;
      let best = -1, bs = 0;
      blocks.forEach((b, i) => {
        if (cand && cand.size && !cand.has(b.li)) return;
        const s = cos(v, vn, i);
        if (s > bs) { bs = s; best = i; }
      });
      if (best >= 0 && bs >= 0.10) { link[it.id] = [blocks[best].li, blocks[best].bi, 's']; bySim++; }
      else if (cand && cand.size) { const li = [...cand][0]; link[it.id] = [li, -1, 'l']; byLesson++; }
    });
  }

  // ---- deck 2: quiz cards from the fiche ----
  const quiz = [];
  let gen = 0, falses = 0;
  lessons.forEach((L, li) => L.blocks.forEach((B, bi) => {
    const props = [], notes = [];
    B.facts.forEach(f => props.push({ t: cap(f), ok: true }));
    B.traps.forEach(tr => {
      const r = trapProps(tr);
      if (r.note) notes.push(r.note);
      (r.props || []).forEach(p => { props.push(p); if (!p.ok) falses++; if (p.g) gen++; });
    });
    if (!props.length) return;
    const parts = Math.ceil(props.length / MAX_PROPS);
    // spread false props across parts
    const T = props.filter(p => p.ok), F = props.filter(p => !p.ok);
    const chunks = Array.from({ length: parts }, () => []);
    T.forEach((p, i) => chunks[i % parts].push(p));
    F.forEach((p, i) => chunks[(parts - 1 - (i % parts))].push(p));
    chunks.forEach((ch, k) => {
      const id = `hy${L.r}.${bi + 1}${parts > 1 ? '.' + (k + 1) : ''}`;
      quiz.push({
        id, kind: 'q', li, bi, n: B.sess.length, sessions: B.sess, keys: [],
        stem: (B.h || L.title) + (parts > 1 ? ` (${k + 1}/${parts})` : '') + ' — cochez les propositions justes',
        props: shuffle(ch, id), ...(k === 0 && notes.length ? { notes } : {}),
      });
    });
  }));

  const out = {
    slug: m.slug, name: m.name, sem: m.sem, pdf: hy.pdf, codes: D ? D.codes : {},
    lessons: lessons.map(L => ({ r: L.r, title: L.title, meta: L.meta, src: L.src, blocks: L.blocks.map(B => ({ h: B.h, facts: B.facts, traps: B.traps, vu: B.vu, sess: B.sess })) })),
    link, quiz,
  };
  fs.writeFileSync(path.join(DATA, m.slug + '.hy.js'), `/* auto-generated by tools/build-hy.js — do not edit */\nwindow.QE_HY = ${JSON.stringify(out)};\n`);
  const items = D ? D.items.length : 0;
  const linked = Object.keys(link).length;
  console.log(`${m.slug.padEnd(34)} ${lessons.length} leçons · ${blocks.length} fiches · officielles ${linked}/${items} liées (Vu ${byVu} · texte ${bySim} · leçon ${byLesson}) · quiz ${quiz.length} cartes (${falses} faux dont ${gen} reformulés)`);
  const qpdf = m.slug + '-quiz-fiche.pdf';
  const hasPdf = fs.existsSync(path.join(ROOT, 'qe-analysis', m.slug, 'quiz', qpdf));
  return { lessons: lessons.length, blocks: blocks.length, items, linked, quiz: quiz.length, ...(hasPdf ? { qpdf } : {}) };
}

function main() {
  const only = process.argv.slice(2);
  const index = {};
  loadModules().forEach(m => {
    if (only.length && !only.includes(m.slug)) return;
    const r = build(m);
    if (r) index[m.slug] = r;
  });
  if (!only.length) {
    fs.writeFileSync(path.join(DATA, '_hy.js'), `/* auto-generated by tools/build-hy.js — do not edit */\nwindow.QE_HY_INDEX = ${JSON.stringify(index)};\n`);
    console.log(`data/_hy.js: ${Object.keys(index).length} module(s)`);
  }
}
main();
