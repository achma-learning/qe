// Rapport de renseignement S9 (session normale janvier 2027) → docs/rapport-s9/rapport-s9.html + .pdf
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

// ---- Seuils (règles FMPM, identiques au mode Examen : élément linéaire ⌈50 %⌉ / ⌈35 %⌉, épreuve unique au barème 50 Q)
const need = (p, n) => Math.ceil(p * n - 1e-9);
function rangeTxt(nq, p) {
  if (Array.isArray(nq)) { const a = need(p, nq[0]), b = need(p, nq[1]); return a === b ? `${a}` : `${a}–${b}`; }
  return `${need(p, nq)}`;
}
function thresholds(d) {
  const ex = d.mod.exam || {};
  if (!ex.subs) return [{ name: 'Épreuve unique (50 Q, barème officiel)', nq: '50', val: '30', comp: '22', bareme: true }];
  return ex.subs.map(s => ({
    name: s.name, nq: Array.isArray(s.nq) ? `${s.nq[0]}–${s.nq[1]}` : `${s.nq}`,
    val: rangeTxt(s.nq, 0.5), comp: rangeTxt(s.nq, 0.35),
  }));
}

// ---- Dates
const TODAY = new Date(INFO.today + 'T00:00:00');
const daysTo = (iso) => Math.round((new Date(iso + 'T00:00:00') - TODAY) / 864e5);
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const dateFr = (iso, withYear = true) => { const d = new Date(iso + 'T00:00:00'); return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`; };

// ---- HTML
const link = (href, txt, cls = '') => `<a href="${esc(href)}"${cls ? ` class="${cls}"` : ''}>${esc(txt)}</a>`;
const short = (s, n = 42) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const tierChip = (t) => t === '0' ? '<span class="tier t0">jamais</span>' : `<span class="tier t${t}">${t}</span>`;

const order = DATA.slice().sort((a, b) => a.cfg.date.localeCompare(b.cfg.date));

function cover() {
  const rows = order.map(d => {
    const j = daysTo(d.cfg.date);
    return `<tr><td class="dd"><b>${esc(dateFr(d.cfg.date, false))}</b></td><td><span class="dot" style="background:${d.cfg.color}"></span>${esc(d.cfg.title)}</td>
      <td class="num"><b>J-${j}</b></td><td class="num">${d.rows.length}</td><td class="num">${d.nA}</td></tr>`;
  }).join('');
  const gaps = order.slice(1).map((d, k) => `${order[k].cfg.short} → ${d.cfg.short} : <b>${daysTo(d.cfg.date) - daysTo(order[k].cfg.date) - 1} j</b>`).join(' · ');
  return `
  <section class="page cover">
    <div class="classif">RAPPORT DE RENSEIGNEMENT · S9 · FMPM · promo 2022-2023</div>
    <h1>Examens S9 — session normale de janvier 2027</h1>
    <p class="sub">Point de situation au ${esc(dateFr(INFO.today))}. Tout ce qui compte avant l'examen : dates, règles de validation, consignes des professeurs, cours avec leur professeur et leur lien Drive, priorités tirées de ${DATA.reduce((a, d) => a + d.sessions, 0)} épreuves passées.</p>

    <div class="bluf">
      <h2>L'essentiel (BLUF)</h2>
      <ol>
        ${INFO.bluf.map(b => `<li>${b}</li>`).join('')}
      </ol>
    </div>

    <h2>Calendrier</h2>
    <table class="tbl cal">
      <thead><tr><th>Date</th><th>Module</th><th class="num">Reste</th><th class="num">Cours</th><th class="num">Cours A*</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="note">Jours libres entre deux épreuves : ${gaps}. *Cours A = le petit groupe de cours qui a fourni la moitié des questions des épreuves passées (voir p. 4).</p>

    <h2>Liens directs</h2>
    <div class="links">
      ${INFO.links.map(l => `<div class="lk"><b>${link(l.href, l.t)}</b><span>${esc(l.d)}</span></div>`).join('')}
    </div>
  </section>`;
}

function rules() {
  const blocks = order.map(d => {
    const th = thresholds(d);
    return `<div class="rule-mod" style="border-color:${d.cfg.color}">
      <h4>${esc(d.cfg.title)} <small>${esc(dateFr(d.cfg.date, false))}</small></h4>
      <table class="tbl mini">
        <thead><tr><th>${th[0].bareme ? 'Épreuve' : 'Élément'}</th><th class="num">Q</th><th class="num">Valider</th><th class="num">${th[0].bareme ? 'Compensable' : 'Plancher'}</th></tr></thead>
        <tbody>${th.map(t => `<tr><td>${esc(t.name)}</td><td class="num">${esc(t.nq)}</td><td class="num"><span class="chip val">≥ ${esc(t.val)}</span></td><td class="num"><span class="chip comp">≥ ${esc(t.comp)}</span></td></tr>`).join('')}</tbody>
      </table>
      ${d.cfg.ruleNote ? `<p class="note">${d.cfg.ruleNote}</p>` : ''}
    </div>`;
  }).join('');
  return `
  <section class="page">
    <h2 class="h">1 · Combien faut-il pour valider ?</h2>
    <div class="grid2">
      <div class="box">
        <h4>Règle du module</h4>
        <ul>
          <li><b>Module acquis</b> = note du module <b>≥ 10/20</b> <i>et</i> chaque élément (sous-module) <b>≥ 7/20</b>.</li>
          <li>Un élément <b>&lt; 7/20 est éliminatoire</b> : jamais compensé, refait au rattrapage même si le module a 10.</li>
          <li>Module &lt; 10 : <b>tous</b> ses éléments repassent au rattrapage (même ceux ≥ 10).</li>
          <li>Pas de compensation entre éléments d'un même module.</li>
        </ul>
      </div>
      <div class="box">
        <h4>Compensation et capitalisation</h4>
        <ul>
          <li>Un module se compense s'il a <b>≥ 7/20</b> et si la <b>moyenne de l'année ≥ 10/20</b>.</li>
          <li><b>2 modules compensés au maximum</b>, décidé à la délibération de fin d'année (jamais au 1<sup>er</sup> partiel).</li>
          <li>En cas de redoublement : module majeur gardé si <b>≥ 12/20</b>, mineur si ≥ 10/20.</li>
          <li>TD/TP (si l'enseignant en compte) : 10 à 20 % de la note du module.</li>
        </ul>
      </div>
    </div>
    <p class="note">Seuils ci-dessous en <b>nombre de bonnes réponses</b>. Élément noté linéairement (bonnes ÷ questions × 20) : valider = ⌈50 %⌉, plancher 7/20 = ⌈35 %⌉. Épreuve unique de 50 Q au barème officiel : 30 = 10,00/20, 22 = 7,25/20. Le nombre de questions par élément varie un peu d'une année à l'autre : comptez sur l'épreuve réelle.</p>
    <div class="grid2">${blocks}</div>
    <p class="note">Source : règles FMPM (« Modalités de validation », barème de correction) telles qu'appliquées par le mode Examen de la banque QE. L'affichage officiel de la faculté fait foi.</p>
  </section>`;
}

function intel() {
  const items = INFO.intel.map(x => `
    <div class="intel" style="border-color:${(INFO.modules.find(m => m.slug === x.slug) || {}).color || '#888'}">
      <div class="intel-h"><b>${esc(x.prof)}</b> · ${esc(x.module)} <span class="src">${esc(x.date)} · fiabilité ${esc(x.rel)}</span></div>
      <ul>${x.points.map(p => `<li>${p}</li>`).join('')}</ul>
      ${x.action ? `<div class="act">→ ${x.action}</div>` : ''}
    </div>`).join('');
  const res = INFO.resources.map(r => `<li>${link(r.href, r.t)} — ${esc(r.d)}</li>`).join('');
  return `
  <section class="page">
    <h2 class="h">2 · Consignes des professeurs (renseignement terrain)</h2>
    <p class="note">Messages transmis au groupe de la promo. « Fiabilité élevée » = propos rapportés directement après le cours. Le reste du module : aucune consigne connue → base = anciens QE.</p>
    ${items}
    <h2 class="h">3 · Documents « or » à ouvrir en premier</h2>
    <ul class="res">${res}</ul>
  </section>`;
}

function plan() {
  return `
  <section class="page">
    <h2 class="h">4 · Plan de bataille (${esc(dateFr(INFO.today, false))} → ${esc(dateFr(order[order.length - 1].cfg.date, false))})</h2>
    <table class="tbl plan">
      <thead><tr><th>Période</th><th>Objectif principal</th><th>En parallèle</th></tr></thead>
      <tbody>${INFO.plan.map(p => `<tr><td class="dd"><b>${esc(p.when)}</b></td><td>${p.main}</td><td>${p.side}</td></tr>`).join('')}</tbody>
    </table>
    <div class="grid2">
      <div class="box"><h4>Méthode pour chaque cours</h4><ol>${INFO.method.map(m => `<li>${m}</li>`).join('')}</ol></div>
      <div class="box"><h4>Lire les priorités</h4><ul>
        <li><span class="tier tA">A</span> les cours qui, ensemble, ont donné <b>50 %</b> des questions passées — à maîtriser absolument.</li>
        <li><span class="tier tB">B</span> les suivants, jusqu'à <b>80 %</b> des questions.</li>
        <li><span class="tier tC">C</span> les 20 % restants : survol + QE.</li>
        <li><span class="tier t0">jamais</span> aucune question connue : lecture rapide (un professeur peut quand même le poser, surtout un cours nouveau).</li>
        <li>« QE » = questions passées classées sur ce cours · nombre d'épreuves où il est tombé.</li>
      </ul></div>
    </div>
    <div class="box pareto"><h4>Loi de Pareto, chiffrée</h4><ul>${DATA.map(d => {
      const pct = Math.round(100 * d.nA / d.rows.length);
      return `<li><b>${esc(d.cfg.short)}</b> : ${d.nA} cours sur ${d.rows.length} (${pct} %) ont fourni la moitié des ${d.total} questions de ${d.sessions} épreuves.</li>`;
    }).join('')}</ul></div>
  </section>`;
}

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
      <div><div class="kick">${esc(dateFr(d.cfg.date))} · J-${daysTo(d.cfg.date)}</div><h2>${esc(d.cfg.title)}</h2></div>
      <div class="mod-l">${link(folderUrl(d.cfg.driveFolder), 'Cours 2026-27')}${link(d.cfg.qe, 'S\'entraîner (QE)')}${d.cfg.exam2026 ? link(d.cfg.exam2026, 'Épreuve 2026') : ''}${d.cfg.poly ? link(d.cfg.poly, 'Poly 2020-2025') : ''}</div>
    </div>
    <div class="mod-sum">
      <div><b>Format</b> ${esc(d.cfg.format)}</div>
      <div><b>Pour valider</b> ${thresholds(d).map(t => `${esc(t.name.split(' (')[0])} ≥ ${esc(t.val)}/${esc(t.nq)}`).join(' · ')}</div>
      <div><b>Historique</b> ${d.total} questions classées sur ${d.sessions} épreuves (2016 → 2026)</div>
    </div>
    ${intel.length ? `<div class="mod-intel">${intel.map(x => `<b>${esc(x.prof)}</b> : ${x.short}`).join('<br>')}</div>` : ''}
    <div class="top"><b>Cours A (la moitié des questions) :</b> ${top.map(r => `${esc(r.n)} <small>(${r.q})</small>`).join(' · ')}</div>
    ${pq.length ? `<div class="pq"><b class="pq-h">Anciens QE par professeur</b> ${pq.join(' · ')}${noQE.length ? `<span class="pq-no"> · pas de compilation : ${esc(noQE.join(', '))}</span>` : ''}</div>` : ''}
    ${tables}
    <p class="note">Dossiers des professeurs 2026-27 : ${profs || '—'}.</p>
  </section>`;
}

function sources() {
  return `
  <section class="page">
    <h2 class="h">5 · Sources, méthode et limites</h2>
    <ul class="src-list">
      <li><b>Cours, professeurs, liens</b> : Drive « S9 26-27 » de la promo (relevé le ${esc(dateFr(INFO.today))}) et rattachement cours ↔ fichier relu à la main dans la banque QE. Le professeur indiqué est celui dont le support est dans le dossier de l'année ; deux noms = deux supports (ou changement d'enseignant).</li>
      <li><b>Priorités</b> : ${DATA.reduce((a, d) => a + d.total, 0)} questions des épreuves 2016-2026 (normales, rattrapages, exceptionnelles) classées une par une sur le cours qu'elles testent. Une fréquence passée n'est pas une promesse : un nouveau professeur, ou un cours nouveau, peut changer la donne.</li>
      <li><b>Dates</b> : répartition finale des modules annoncée au groupe de la promo le 27/11. <b>Consignes</b> : messages du groupe des 14, 17 et 19/12.</li>
      <li><b>Validation</b> : règles FMPM (modalités de validation, barème de correction) ; l'affichage officiel de la faculté fait foi.</li>
      <li><b>Non lu</b> : la page Notion « Recensement S9 » ne s'ouvre qu'avec un navigateur (contenu chargé en JavaScript) ; elle n'a pas pu être intégrée — ouvrez-la via le lien de la page 1.</li>
    </ul>
    <p class="note">Mettre à jour : modifier <code>tools/rapport-s9/infos.json</code> (dates, consignes, liens) puis <code>node tools/rapport-s9/build.js</code>.</p>
  </section>`;
}

const CSS = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Rapport S9 — examens janvier 2027</title><style>${CSS}</style></head><body>
${cover()}${rules()}${intel()}${plan()}${order.map(modulePage).join('')}${sources()}
</body></html>`;
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'rapport-s9.html'), html);
console.log('HTML →', path.join(OUT, 'rapport-s9.html'));

(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { console.log('Playwright absent : PDF non généré'); return; }
  const b = await pw.chromium.launch();
  const p = await b.newPage();
  await p.setContent(html, { waitUntil: 'load' });
  await p.pdf({
    path: path.join(OUT, 'rapport-s9.pdf'), format: 'A4', printBackground: true,
    margin: { top: '12mm', bottom: '14mm', left: '11mm', right: '11mm' },
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font:7.5px Inter,sans-serif;color:#888;width:100%;padding:0 11mm;display:flex;justify-content:space-between"><span>Rapport S9 · janvier 2027 · usage personnel de la promo</span><span><span class="pageNumber"></span>/<span class="totalPages"></span></span></div>',
  });
  await b.close();
  console.log('PDF  →', path.join(OUT, 'rapport-s9.pdf'));
})();
