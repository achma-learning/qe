// Rapport S9 (session normale janvier 2027) → docs/rapport-s9/ : 0-S9-TLDR.pdf + un PDF par module
//   node tools/rapport-s9/build.js          (needs Playwright for the PDF; the HTML is written anyway)
// Sources : data/_lessons.js (cours + fréquences QE), data/liste cours/lesson-links.json (cours → fichier + prof),
// tools/rapport-s9/drive-s9-2026-2027.json (crawl du Drive « S9 26-27 », tools/drive/crawl.py),
// infos.json (dates d'examen, consignes des professeurs, liens). Les infos ponctuelles se modifient dans infos.json.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'docs/rapport-s9');

global.window = {};
require(path.join(ROOT, 'data/_lessons.js'));
require(path.join(ROOT, 'assets/modules.js'));
const LESSONS = window.QE_LESSONS;
const MODS = window.QE_MODULES;
const LINKS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/liste cours/lesson-links.json'), 'utf8'));
const DRIVE = JSON.parse(fs.readFileSync(path.join(__dirname, 'drive-s9-2026-2027.json'), 'utf8'));
const INFO = JSON.parse(fs.readFileSync(path.join(__dirname, 'infos.json'), 'utf8'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const folderUrl = (id) => `https://drive.google.com/drive/folders/${id}`;

// ---- Drive 2026-2027 : fichiers des 4 dossiers de cours de l'année + dossiers des professeurs
const CUR_FOLDERS = INFO.modules.map(m => m.driveFolder);
const curHrefs = new Set();
const profFolders = {}; // slug -> [{t, id}]
for (const top of DRIVE) {
  const m = INFO.modules.find(x => x.driveFolder === top.id);
  if (!m) continue;
  (function walk(nodes) {
    for (const n of nodes) {
      if (n.kids) {
        if (/^pr/i.test(n.t)) (profFolders[m.slug] = profFolders[m.slug] || []).push({ t: n.t, id: n.id, files: n.kids.filter(k => !k.kids).length });
        walk(n.kids);
      } else if (n.href) curHrefs.add(n.href);
    }
  })(top.kids || []);
}

// ---- Nom de professeur canonique
const PROF = INFO.profAliases;
function profName(raw) {
  if (!raw) return '';
  const k = fold(raw).replace(/^(pr|prof|dr)\.?\s*/, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [canon, alts] of Object.entries(PROF)) if (alts.some(a => k === a || k.endsWith(' ' + a) || k.startsWith(a + ' '))) return canon;
  return 'Pr ' + raw.replace(/^(pr|prof|dr)\.?\s*/i, '').replace(/_$/, '').trim();
}

// ---- Une ligne par cours
function moduleData(cfg) {
  const L = LESSONS[cfg.slug];
  const cnt = {}, ses = {};
  const sessions = new Set();
  for (const [k, v] of Object.entries(L.qs)) {
    const s = k.split('#')[0]; sessions.add(s);
    for (const i of v) { cnt[i] = (cnt[i] || 0) + 1; (ses[i] = ses[i] || new Set()).add(s); }
  }
  const links = (LINKS[cfg.slug] || {}).cours || {};
  const over = cfg.override || {};
  const rows = L.lessons.map((n, i) => {
    let files = (links[n] || []).slice();
    files.sort((a, b) => (curHrefs.has(b.href) ? 1 : 0) - (curHrefs.has(a.href) ? 1 : 0));
    const o = over[n] || {};
    if (o.file) files.unshift(o.file);
    const profs = [];
    for (const f of files.filter(f => curHrefs.has(f.href) || f === o.file).concat(files)) {
      const p = profName(f.prof); if (p && !profs.includes(p)) profs.push(p);
      if (profs.length >= 2) break;
    }
    return {
      i, n, g: L.groups[L.lessonGroup[i]], q: cnt[i] || 0, s: ses[i] ? ses[i].size : 0,
      prof: o.prof || profs.join(' / ') || '—', note: o.note || '', file: files[0] || null,
    };
  });
  // Paliers de priorité : A = cours qui font les 50 % des questions passées, B = jusqu'à 80 %, C = le reste
  const total = rows.reduce((a, r) => a + r.q, 0);
  let cum = 0;
  rows.slice().sort((a, b) => b.q - a.q || b.s - a.s).forEach(r => {
    if (!r.q) { r.tier = '0'; return; }
    r.tier = cum < total * 0.5 ? 'A' : cum < total * 0.8 ? 'B' : 'C';
    cum += r.q;
  });
  const nA = rows.filter(r => r.tier === 'A').length;
  return { cfg, rows, total, sessions: sessions.size, nA, mod: MODS.find(m => m.slug === cfg.slug) };
}
const DATA = INFO.modules.map(moduleData);

// ---- Seuils (règles FMPM, identiques au mode Examen) : barème officiel, lu dans assets/app.js (`elementGrade`)
const APP = fs.readFileSync(path.join(ROOT, 'assets/app.js'), 'utf8');
const BAREME = Object.fromEntries([50, 40, 30, 20].map(n => [n, JSON.parse(APP.match(new RegExp(`^    ${n}: (\\[[^\\]]*\\])`, 'm'))[1])]));
function need(n, note20) { // bonnes réponses pour atteindre note20 dans un élément de n questions
  const col = BAREME[n] ? n : n < 20 ? 20 : 30;
  for (let c = 0; c <= n; c++) if (BAREME[col][Math.floor(c * col / n + 1e-9)] >= note20) return c;
  return n;
}
function rangeTxt(nq, note20) {
  const [a, b] = (Array.isArray(nq) ? nq : [nq, nq]).map(n => need(n, note20));
  return a === b ? `${a}` : `${a}–${b}`;
}
function thresholds(d) {
  const ex = d.mod.exam || {};
  if (!ex.subs) return [{ name: 'Épreuve unique (50 Q, barème officiel)', nq: '50', val: '30', comp: '22', sign: '≥', bareme: true }];
  return ex.subs.map(s => ({
    name: s.name, nq: Array.isArray(s.nq) ? `${s.nq[0]}–${s.nq[1]}` : `${s.nq}`,
    val: rangeTxt(s.nq, 10), comp: rangeTxt(s.nq, 7), sign: BAREME[s.nq] ? '≥' : '≈',
  }));
}

// ---- Dates
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const dateFr = (iso, withYear = true) => { const d = new Date(iso + 'T00:00:00'); return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`; };

// ---- HTML
const link = (href, txt, cls = '') => `<a href="${esc(href)}"${cls ? ` class="${cls}"` : ''}>${esc(txt)}</a>`;
const short = (s, n = 42) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const tierChip = (t) => t === '0' ? '<span class="tier t0">jamais</span>' : `<span class="tier t${t}">${t}</span>`;

const order = DATA.slice().sort((a, b) => a.cfg.date.localeCompare(b.cfg.date));

function modulePage(d) {
  const groups = [...new Set(d.rows.map(r => r.g))];
  const tables = groups.map(g => {
    const rows = d.rows.filter(r => r.g === g);
    return `<h3 class="sm">${esc(g)} <small>${rows.length} cours</small></h3>
    <table class="tbl cours">
      <thead><tr><th class="num">#</th><th>Cours</th><th>Professeur</th><th class="num">QE</th><th class="num">Prio.</th><th>Support (Drive)</th></tr></thead>
      <tbody>${rows.map((r, k) => `<tr class="${r.tier === 'A' ? 'hot' : ''}">
        <td class="num">${k + 1}</td><td>${esc(r.n)}${r.note ? `<div class="cn">${esc(r.note)}</div>` : ''}</td><td class="pr">${esc(r.prof)}</td>
        <td class="num">${r.q ? `${r.q}<small> · ${r.s}</small>` : '—'}</td><td class="num">${tierChip(r.tier)}</td>
        <td class="lnk">${r.file ? link(r.file.href, short(r.file.t)) : `<span class="miss">pas de fichier → ${link(folderUrl(d.cfg.driveFolder), 'dossier du module')}</span>`}</td></tr>`).join('')}</tbody>
    </table>`;
  }).join('');
  const top = d.rows.filter(r => r.tier === 'A').sort((a, b) => b.q - a.q);
  const seen = new Set();
  const profs = (profFolders[d.cfg.slug] || []).filter(p => { const n = profName(p.t); if (seen.has(n)) return false; seen.add(n); return true; })
    .map(p => link(folderUrl(p.id), profName(p.t))).join(' · ');
  const modProfs = [];
  for (const r of d.rows) for (const p of r.prof.split(' / ')) { const n = p.replace(/\s*\(.*\)$/, ''); if (n.startsWith('Pr') && !modProfs.includes(n)) modProfs.push(n); }
  const pq = modProfs.filter(n => INFO.profQE[n]).map(n => `<b>${esc(n)}</b> ${INFO.profQE[n].map(([t, id]) => link(`https://drive.google.com/file/d/${id}/view`, t)).join(', ')}`);
  const noQE = modProfs.filter(n => !INFO.profQE[n] && !/Mansouri/.test(n));
  const intel = INFO.intel.filter(x => x.slug === d.cfg.slug);
  return `
  <section class="page mod" style="--c:${d.cfg.color}">
    <div class="mod-h">
      <div><div class="kick">${esc(dateFr(d.cfg.date))}</div><h2>${esc(d.cfg.title)}</h2></div>
      <div class="mod-l">${link(folderUrl(d.cfg.driveFolder), 'Cours 2026-27')}${link(d.cfg.qe, 'QE compilés')}${d.cfg.exam2026 ? link(d.cfg.exam2026, 'Épreuve 2026') : ''}${d.cfg.poly ? link(d.cfg.poly, 'Poly 2020-2025') : ''}</div>
    </div>
    <div class="mod-sum">
      <div><b>Format</b> ${esc(d.cfg.format)}</div>
      <div><b>Pour valider</b> ${thresholds(d).map(t => `${esc(t.name.split(' (')[0])} ${t.sign} ${esc(t.val)}/${esc(t.nq)}`).join(' · ')}</div>
      <div><b>Historique</b> ${d.total} questions classées sur ${d.sessions} épreuves (2016 → 2026)</div>
    </div>
    ${intel.length ? `<div class="mod-intel">${intel.map(x => `<b>${esc(x.prof)}</b> : ${x.short}`).join('<br>')}</div>` : ''}
    <div class="top"><b>Cours A (la moitié des questions) :</b> ${top.map(r => `${esc(r.n)} <small>(${r.q})</small>`).join(' · ')}</div>
    ${pq.length ? `<div class="pq"><b class="pq-h">Anciens QE par professeur</b> ${pq.join(' · ')}${noQE.length ? `<span class="pq-no"> · pas de compilation : ${esc(noQE.join(', '))}</span>` : ''}</div>` : ''}
    ${tables}
    <p class="note">Dossiers des professeurs 2026-27 : ${profs || '—'}.</p>
  </section>`;
}

function legend() {
  return `<div class="grid2">
      <div class="box"><h4>Lire les priorités</h4><ul>
        <li><span class="tier tA">A</span> les cours qui, ensemble, ont donné <b>50 %</b> des questions passées : à maîtriser absolument.</li>
        <li><span class="tier tB">B</span> les suivants, jusqu'à <b>80 %</b> des questions.</li>
        <li><span class="tier tC">C</span> les 20 % restants : survol + QE.</li>
        <li><span class="tier t0">jamais</span> aucune question connue : lecture rapide (un cours nouveau peut quand même tomber).</li>
        <li>« QE » = questions passées classées sur ce cours · nombre d'épreuves où il est tombé.</li>
      </ul></div>
      <div class="box"><h4>Méthode pour chaque cours</h4><ol>${INFO.method.slice(0, 4).map(m => `<li>${m}</li>`).join('')}</ol></div>
    </div>`;
}

function ruleBlock(d) {
  const th = thresholds(d);
  return `<div class="rule-mod" style="border-color:${d.cfg.color}">
      <table class="tbl mini">
        <thead><tr><th>${th[0].bareme ? 'Épreuve' : 'Élément'}</th><th class="num">Q</th><th class="num">Valider</th><th class="num">Compensation</th></tr></thead>
        <tbody>${th.map(t => `<tr><td>${esc(t.name)}</td><td class="num">${esc(t.nq)}</td><td class="num"><span class="chip val">${t.sign} ${esc(t.val)}</span></td><td class="num"><span class="chip comp">${t.sign} ${esc(t.comp)}</span></td></tr>`).join('')}</tbody>
      </table>
      ${d.cfg.ruleNote ? `<p class="note">${d.cfg.ruleNote}</p>` : ''}
    </div>`;
}

const RULES_SHORT = `<ul class="rules-short">
  <li><b>Module acquis</b> = note du module ≥ 10/20 <b>et</b> chaque élément ≥ 7/20. Un élément &lt; 7/20 est éliminatoire (rattrapage de cet élément).</li>
  <li>Module &lt; 10/20 : tous ses éléments repassent au rattrapage. Pas de compensation entre éléments d'un même module.</li>
  <li><b>Compensation</b> : module ≥ 7/20 et moyenne de l'année ≥ 10/20, 2 modules au maximum, décidée à la délibération de fin d'année.</li>
  <li>Seuils en bonnes réponses, au barème officiel : 50 Q, 30 = 10/20 et 22 = 7,25/20 ; 40 Q, 22 et 18. « ≈ » : pas de colonne officielle pour cette taille, estimation à 60 % et 50 % (65 % et 55 % sous 20 Q). L'affichage officiel de la faculté fait foi.</li>
</ul>`;

function moduleExtra(d) {
  const intel = INFO.intel.filter(x => x.slug === d.cfg.slug);
  const res = INFO.resources.filter(r => (!r.slug && !/Épreuves Normal|Poly d|QE S9 par module/.test(r.t)) || r.slug === d.cfg.slug);
  return `
  <section class="page" style="--c:${d.cfg.color}">
    <h2 class="h">Valider ce module</h2>
    ${ruleBlock(d)}
    ${RULES_SHORT}
    ${intel.length ? `<h2 class="h">Consignes des professeurs</h2>` + intel.map(x => `
    <div class="intel" style="border-color:${d.cfg.color}">
      <div class="intel-h"><b>${esc(x.prof)}</b> · ${esc(x.module)} <span class="src">message de la promo du ${esc(x.date)} · fiabilité ${esc(x.rel)}</span></div>
      <ul>${x.points.map(p => `<li>${p}</li>`).join('')}</ul>
      ${x.action ? `<div class="act">→ ${x.action}</div>` : ''}
    </div>`).join('') : ''}
    <h2 class="h">Ressources</h2>
    <ul class="res">
      <li>${link(folderUrl(d.cfg.driveFolder), 'Cours 2026-27 du module')} — supports classés par professeur</li>
      <li>${link(d.cfg.qe, 'QE compilés du module')} — compilation d'étudiants</li>
      ${d.cfg.exam2026 ? `<li>${link(d.cfg.exam2026, 'Épreuve Normal 2026')} — à faire chronométrée (60 min) à J-2</li>` : ''}
      ${d.cfg.poly ? `<li>${link(d.cfg.poly, "Poly d'examens 2020-2025")} — annales du module</li>` : ''}
      ${res.map(r => `<li>${link(r.href, r.t)} — ${esc(r.d)}</li>`).join('')}
    </ul>
    <h2 class="h">Mode d'emploi</h2>
    ${legend()}
    <p class="note">Sources : Drive « S9 26-27 » (relevé en ${esc(INFO.snapshot)}), recensement S9 de la promo, ${d.total} questions des épreuves 2016-2026 classées une par une sur leur cours. Une fréquence passée n'est pas une promesse : un nouveau professeur ou un cours nouveau peut changer la donne.</p>
  </section>`;
}

function tldr() {
  const cfold = (raw) => profName(raw);
  const blocks = order.map(d => {
    const th = thresholds(d);
    const intel = INFO.intel.filter(x => x.slug === d.cfg.slug);
    const folders = {};
    for (const p of profFolders[d.cfg.slug] || []) { const n = cfold(p.t); if (!folders[n]) folders[n] = p.id; }
    const groups = [...new Set(d.rows.map(r => r.g))].map(g => {
      const byProf = new Map();
      for (const r of d.rows.filter(r => r.g === g)) {
        const raw = r.prof.split(' / ')[0];
        const pr = r.prof === '—' ? 'Prof non identifié' : raw.replace(/\s*\(.*\)$/, '');
        r.old = /\((\d{4}-\d{2}|ancien)\)/.test(raw);
        if (!byProf.has(pr)) byProf.set(pr, []);
        byProf.get(pr).push(r);
      }
      const lines = [...byProf].map(([pr, rs]) => {
        const lk = [folders[pr] ? link(folderUrl(folders[pr]), 'cours') : '', ...(INFO.profQE[pr] || []).slice(0, 1).map(([, id]) => link(`https://drive.google.com/file/d/${id}/view`, 'QE'))].filter(Boolean).join(' ');
        const cs = rs.map(r => {
          const name = r.file ? link(r.file.href, r.n) : esc(r.n);
          const tag = /annulé/i.test(r.note) ? '<em class="old"> (annulé)</em>' : '';
          return `<span class="c c${r.tier}">${name}${r.tier === 'A' ? `<small> ${r.q}</small>` : ''}${tag}</span>`;
        }).join('<span class="sep"> · </span>');
        const allOld = rs.every(r => r.old);
        return `<div class="pl"><div class="pn">${esc(pr)}${allOld ? '<span class="old"> ancien support</span>' : ''}${lk ? `<span class="plk">${lk}</span>` : ''}</div><div class="pc">${cs}</div></div>`;
      }).join('');
      return `<div class="sg"><div class="sgh">${esc(g)}</div>${lines}</div>`;
    });
    return `<div class="tl-mod" style="--c:${d.cfg.color}"><div class="tl-top">
      <div class="tl-h"><b>${esc(dateFr(d.cfg.date, false))}</b> · <span>${esc(d.cfg.title)}</span>
        <span class="tl-l">${link(folderUrl(d.cfg.driveFolder), 'Cours')}${link(d.cfg.qe, 'QE')}${d.cfg.exam2026 ? link(d.cfg.exam2026, 'Épreuve 2026') : ''}${d.cfg.poly ? link(d.cfg.poly, 'Annales') : ''}</span></div>
      <div class="tl-row"><b class="lb">Format</b> ${esc(d.cfg.format)}</div>
      <div class="tl-row"><b class="lb">Valider</b> ${th.map(t => `${esc(t.name.split(' (')[0])} <b class="v">${t.sign} ${esc(t.val)}/${esc(t.nq)}</b> <span class="pf">(jamais &lt; ${esc(t.comp)})</span>`).join(' · ')}</div>
      ${intel.map(x => `<div class="tl-row tl-i"><b>⚑ ${esc(x.prof)}</b> ${x.short}</div>`).join('')}
      ${groups[0]}</div>
      ${groups.slice(1).join('')}
    </div>`;
  }).join('');
  const gaps = order.slice(1).map((d, k) => `${order[k].cfg.short} → ${d.cfg.short} : <b>${daysBetween(order[k].cfg.date, d.cfg.date) - 1} j</b>`).join(' · ');
  const cal = order.map(d => `<div class="cal-c" style="--c:${d.cfg.color}"><b>${esc(dateFr(d.cfg.date, false))}</b><span>${esc(d.cfg.short)}</span></div>`).join('');
  return `
  <section class="tldr">
    <div class="classif">TL;DR · S9 · FMPM · promo 2022-2023</div>
    <h1>Examens S9 — l'essentiel en un seul fichier</h1>
    <div class="cal-strip">${cal}</div>
    <p class="note">Jours libres entre deux épreuves : ${gaps}. Le piège : Gynéco → Santé mentale, la psychiatrie se révise en parallèle de la gynéco.</p>
    <div class="tl-grid3">
      <div class="box"><h4>Valider un module</h4><ul class="rules-short">
        <li>Module <b>≥ 10/20</b> <b>et</b> chaque élément <b>≥ 7/20</b>.</li>
        <li>Élément &lt; 7/20 = <b>éliminé</b>, jamais compensé.</li>
        <li>Module &lt; 10 : tout le module au rattrapage.</li>
        <li>Compensation : module ≥ 7 et moyenne de l'année ≥ 10, <b>2 modules max</b>.</li></ul></div>
      <div class="box"><h4>Lire ce document</h4><ul class="rules-short">
        <li><span class="c cA"><b>Cours en gras</b> <small>51</small></span> = cours A : avec quelques autres, il a donné <b>50 %</b> des questions passées (nombre de questions en petit).</li>
        <li>Normal = cours B (jusqu'à 80 %) ; <span class="c cC">gris</span> = peu ou jamais tombé.</li>
        <li>Un nom de cours = lien vers son support. « QE » = anciens QE du prof.</li></ul></div>
      <div class="box"><h4>Méthode</h4><ul class="rules-short">
        <li>Cours A d'abord.</li>
        <li>QE du cours à froid → support (rouge, gras) → refaire les QE.</li>
        <li>Une fiche d'erreurs par module.</li>
        <li>J-2 : épreuve 2026 chronométrée. J-1 : fiche d'erreurs.</li></ul></div>
    </div>
    ${blocks}
    <div class="tl-foot"><b>Liens :</b> ${INFO.links.map(l => link(l.href, l.t)).join(' · ')}</div>
    <p class="note">Sources : Drive « S9 26-27 » (relevé en ${esc(INFO.snapshot)}), recensement S9, messages de la promo, ${DATA.reduce((a, d) => a + d.total, 0)} questions 2016-2026 classées par cours. Détail cours par cours : un fichier par module.</p>
  </section>`;
}

const CSS = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
const doc = (title, body) => `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
const FILES = [{ name: '0-S9-TLDR', title: 'S9 — TL;DR examens janvier 2027', html: doc('S9 — TL;DR', tldr()) }]
  .concat(order.map((d, k) => ({ name: `${k + 1}-${d.cfg.file}`, title: `S9 — ${d.cfg.title}`, html: doc(`S9 — ${d.cfg.title}`, modulePage(d) + moduleExtra(d)) })));
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/\.(pdf|html)$/.test(f)) fs.unlinkSync(path.join(OUT, f));

(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { console.log('Playwright absent : PDF non généré'); return; }
  const b = await pw.chromium.launch();
  const p = await b.newPage();
  for (const f of FILES) {
    await p.setContent(f.html, { waitUntil: 'load' });
    await p.pdf({
      path: path.join(OUT, f.name + '.pdf'), format: 'A4', printBackground: true,
      margin: { top: '12mm', bottom: '14mm', left: '11mm', right: '11mm' },
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: `<div style="font:7.5px Inter,sans-serif;color:#888;width:100%;padding:0 11mm;display:flex;justify-content:space-between"><span>${esc(f.title)}</span><span><span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`,
    });
    console.log('PDF  →', path.join(OUT, f.name + '.pdf'));
  }
  await b.close();
})();
