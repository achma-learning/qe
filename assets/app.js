/* QE Bank — keyboard-driven MCQ trainer
   ============================================================
   Shortcuts:
     1..5            select option (toggle in multi-select mode)
     Space / Enter   check answer / continue
     ← → ↑ ↓         prev / next question
     N / J           next   |   P / K   prev          (vim-ish)
     R               reset current question
     T / 8           cycle timer loadout (long-press = table)
     Shift+T         show loadout table
     A / Shift+A     toggle auto-advance
     H               toggle sidebar
     F               fullscreen (press twice to exit)
     P               start/pause pomodoro
     M / 9           module switcher
     V               copy question prompt
     Shift+V         AI service menu (ChatGPT/Claude/Gemini/Perplexity)
     Alt+C           copy AI-ready prompt (with correction if revealed)
                     in exam review: ↑↓/JK move across correction cards;
                     Alt+C copies the hovered (or focused) card's prompt
     S / 6           settings panel
     Shift+S         settings panel
     D / 0           dashboard (press 0 twice to confirm on viewer)
     ?               help overlay
     L               toggle light/dark theme
     Esc             close overlay
   ============================================================ */

(() => {
  'use strict';

  // ===== Storage helpers =====
  const LS = {
    get(k, def) {
      try { const v = localStorage.getItem('qe:' + k); return v === null ? def : JSON.parse(v); }
      catch { return def; }
    },
    set(k, v) {
      try { localStorage.setItem('qe:' + k, JSON.stringify(v)); } catch {}
    },
    del(k) { try { localStorage.removeItem('qe:' + k); } catch {} },
    // Iterate over every qe:* key and remove the ones matching the predicate.
    delMatching(pred) {
      try {
        const toDel = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('qe:') && pred(k.slice(3))) toDel.push(k);
        }
        toDel.forEach(k => localStorage.removeItem(k));
        return toDel.length;
      } catch { return 0; }
    },
  };

  // ===== Progress reset helpers =====
  // Wipe every storage entry tied to a module: training answers + per-exam
  // sessions + cursor + cached progress summary.
  function resetModuleProgress(slug) {
    const n = LS.delMatching(key =>
      key === `answers.${slug}` ||
      key === `current.${slug}` ||
      key === `progress.${slug}` ||
      key === `stats.${slug}` ||
      key === `condensed.${slug}` ||
      key === `condensed.cur.${slug}` ||
      key.startsWith(`exam.${slug}.`)
    );
    return n;
  }
  // Wipe just one exam's session (used in the exam picker / review screen),
  // and the exam results it fed into the statistics (questions start..start+count).
  function resetExamProgress(slug, ei, start, count) {
    LS.del(`exam.${slug}.${ei}`);
    if (start != null) forgetResults(slug, (q, v) => v[2] === 'e' && q >= start && q < start + count);
  }
  // Wipe training-mode answers for a specific exam range only. The training
  // 'current' cursor is left alone; the user can keep where they were.
  function resetTrainingExamRange(slug, startIdx, count) {
    const ans = LS.get(`answers.${slug}`, {});
    let removed = 0;
    for (let i = startIdx; i < startIdx + count; i++) {
      if (ans[i] !== undefined) { delete ans[i]; removed++; }
    }
    LS.set(`answers.${slug}`, ans);
    // Recompute progress summary
    const total = LS.get(`progress.${slug}`, { total: 0 }).total || 0;
    const checked = Object.values(ans).filter(a => a.checked).length;
    const correct = Object.values(ans).filter(a => a.checked && a.correct).length;
    LS.set(`progress.${slug}`, { total, answered: checked, correct });
    return removed;
  }

  // ===== Results of every mode (Training, Exam, Condensé) =====
  // qe:stats.<slug> = { "<qIdx>": [score, ts, mode] }: the latest Exam ('e') or
  // Condensé ('c') result of each question; score 1 = correct, 0.5 = partial,
  // 0 = wrong (questions without an official key are never recorded). Training
  // keeps its own qe:answers.<slug>; moduleResults() merges both and the most
  // recent attempt wins. qIdx = index in data/<slug>.data.js (parse order; the
  // viewer's flat questions[] and the Condensé items' `qi` use the same one).
  function recordResults(slug, entries, mode) {        // entries: [[qIdx, score, ts?], …]
    if (!entries || !entries.length) return;
    const st = LS.get(`stats.${slug}`, {}) || {};
    const now = Date.now();
    for (const [q, sc, ts] of entries) {
      const t = ts || now, cur = st[q];
      if (!cur || cur[1] <= t) st[q] = [sc, t, mode];
    }
    LS.set(`stats.${slug}`, st);
  }
  // Drop recorded results matching pred(qIdx, [score, ts, mode]).
  function forgetResults(slug, pred) {
    const st = LS.get(`stats.${slug}`, null);
    if (!st) return;
    let n = 0;
    for (const k of Object.keys(st)) if (pred(+k, st[k])) { delete st[k]; n++; }
    if (n) LS.set(`stats.${slug}`, st);
  }
  // qIdx → { s: score, ts, m: 't' | 'e' | 'c' } — latest graded attempt per question, any mode.
  function moduleResults(slug) {
    const map = new Map();
    const ans = LS.get(`answers.${slug}`, {}) || {};
    for (const [k, rec] of Object.entries(ans)) {
      if (!rec || !rec.checked || rec.unknown) continue;
      map.set(+k, { s: rec.correct ? 1 : rec.partial ? 0.5 : 0, ts: rec.ts || 0, m: 't' });
    }
    const st = LS.get(`stats.${slug}`, {}) || {};
    for (const [k, v] of Object.entries(st)) {
      if (!Array.isArray(v)) continue;
      const cur = map.get(+k);
      if (!cur || v[1] >= cur.ts) map.set(+k, { s: v[0], ts: v[1], m: v[2] });
    }
    return map;
  }
  // Counts for one module: answered (any mode), correct / partial / wrong, and
  // which mode the latest answer came from.
  function moduleResultSummary(slug) {
    const r = { answered: 0, correct: 0, partial: 0, wrong: 0, byMode: { t: 0, e: 0, c: 0 } };
    for (const v of moduleResults(slug).values()) {
      r.answered++;
      if (v.s >= 1) r.correct++; else if (v.s > 0) r.partial++; else r.wrong++;
      r.byMode[v.m] = (r.byMode[v.m] || 0) + 1;
    }
    return r;
  }

  // ===== Global stats =====
  // Aggregates every module's results — Training (qe:answers.*), submitted exams
  // and Condensé (qe:stats.*) — plus the exam sessions into a single summary used
  // by the dashboard and the planner. Cheap enough to recompute on every render
  // (≤22 modules, all keys in localStorage).
  function computeGlobalStats() {
    const mods = window.QE_MODULES || [];
    const counts = window.QE_COUNTS || {};
    let totalQuestions = 0, totalAnswered = 0, totalCorrect = 0;
    let totalPartial = 0, totalWrong = 0;
    let modulesTouched = 0, examSessions = 0, examsSubmitted = 0;
    const byMode = { t: 0, e: 0, c: 0 };
    const perModule = [];
    for (const m of mods) {
      const prog = LS.get(`progress.${m.slug}`, null);
      const cnt = counts[m.slug];
      const total = (prog && prog.total) || (cnt && cnt.questions) || 0;
      totalQuestions += total;
      // Questions without an official correction can't be graded — they are
      // left out of every metric so accuracy stays honest.
      const r = moduleResultSummary(m.slug);
      const { answered, correct, partial, wrong } = r;
      for (const k in byMode) byMode[k] += r.byMode[k] || 0;
      if (answered > 0) modulesTouched++;
      totalAnswered += answered;
      totalCorrect += correct;
      totalPartial += partial;
      totalWrong += wrong;
      perModule.push({
        slug: m.slug, name: m.name, sem: m.sem, total, answered, correct, partial, wrong, byMode: r.byMode,
        accuracy: answered > 0 ? (correct + partial * 0.5) / answered : 0,
      });
    }
    // Exam sessions across all modules
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('qe:exam.')) continue;
        examSessions++;
        try {
          const v = JSON.parse(localStorage.getItem(k));
          if (v && v.submitted) examsSubmitted++;
        } catch {}
      }
    } catch {}
    const accuracy = totalAnswered > 0
      ? Math.round((totalCorrect * 100) / totalAnswered)
      : 0;
    return {
      totalQuestions, totalAnswered, totalCorrect, totalPartial, totalWrong,
      modulesTouched, totalModules: mods.length,
      examSessions, examsSubmitted, accuracy, perModule, byMode,
    };
  }

  // =====================================================================
  // ===== FMPM grading barème (note /20 from # of fully-correct QCM) =====
  // =====================================================================
  // Lookup tables transcribed from the official "Barème de correction des QCM".
  // Index = number of correct answers, value = grade /20. Columns exist for
  // 50 / 40 / 30 / 20-question papers; index 0 maps to 0. Validation = ≥ 10/20
  // (e.g. 30/50 → 10.00, the highlighted threshold on the sheet).
  const BAREME = {
    50: [0,0.10,0.20,0.35,0.55,0.75,0.95,1.15,1.40,1.70,2.00,2.40,2.80,3.15,3.45,3.75,4.25,4.75,5.25,5.75,6.25,6.75,7.25,7.60,7.80,8.00,8.40,8.80,9.20,9.60,10.00,10.40,10.80,11.25,11.75,12.25,12.65,13.05,13.44,13.85,14.25,14.75,15.25,15.80,16.40,17.00,17.60,18.20,18.80,19.40,20.00],
    40: [0,0.14,0.29,0.49,0.77,1.05,1.33,1.61,1.97,2.39,2.81,3.37,3.93,4.42,4.84,5.27,5.97,6.67,7.37,8.07,8.77,9.48,10.18,10.67,10.95,11.23,11.80,12.36,12.92,13.47,14.03,14.60,15.16,15.79,16.49,17.20,17.76,18.31,18.87,19.43,20.00],
    30: [0,0.20,0.41,0.70,1.10,1.50,1.90,2.30,2.80,3.40,4.00,4.80,5.60,6.30,6.90,7.51,8.50,9.50,10.50,11.50,12.50,13.51,14.50,15.21,15.60,16.00,16.81,17.61,18.40,19.20,20.00],
    20: [0,0.32,0.65,1.11,1.76,2.40,3.03,3.67,4.48,5.44,6.40,7.67,8.96,10.08,11.04,12.01,13.60,15.20,16.80,18.40,20.00],
  };
  // Grade /20 for `correct` good answers out of `total` questions. Standard
  // paper sizes use the matching column; any other size is scaled onto the /50
  // curve (so 49/48/40… exams still get a sensible, monotonic note).
  function examGrade(correct, total) {
    if (!total || total <= 0) return 0;
    const c = Math.max(0, Math.min(total, correct | 0));
    const table = BAREME[total];
    if (table) return table[c] || 0;
    const t50 = BAREME[50];
    const c50 = Math.max(0, Math.min(50, Math.round((c / total) * 50)));
    return t50[c50] || 0;
  }

  // Dark banner above a question the faculty annulled (still corrected and
  // scored as a normal question).
  // Banners above a question: annulled by the faculty, or corrected with a
  // rectified key (q.rectified = the original grid's letters, maybe empty).
  // The original grid key is only shown once the answer is revealed, so it
  // never hints at the answer beforehand.
  function annulBannerHtml(q, revealed) {
    if (!q) return '';
    let html = q.annulled
      ? `<div class="annul-banner" title="Question annulée par la faculté — corrigée ici comme une question normale">⊘ Question annulée</div>`
      : '';
    if (q.rectified) {
      const was = revealed && q.rectified.length ? ` — grille initiale : ${q.rectified.join('')}` : '';
      html += `<div class="annul-banner rect-banner" title="La faculté a rectifié la correction de cette question : la clé utilisée ici est la clé rectifiée.">↻ Correction rectifiée${was}</div>`;
    }
    return html;
  }

  // Grade /20 of one élément de module (sous-module) of `n` questions: the same
  // official barème, not a proportion. The sheet only has columns for 20 / 30 /
  // 40 / 50 questions; any other size reads the share of good answers off the
  // 30 column (the 20 column under 20 questions), rounded down. So 10/20 takes
  // 60 % (65 % under 20 questions) and 7/20 takes 50 % (55 %): exactly the rule
  // printed on the « Guide de validation » of the PDFs (poly/outils/validation.py,
  // `seuil`). Keep the two in step.
  function elementGrade(correct, n) {
    if (!n || n <= 0) return 0;
    const c = Math.max(0, Math.min(n, correct | 0));
    const col = BAREME[n] ? n : n < 20 ? 20 : 30;
    return BAREME[col][Math.floor(c * col / n + 1e-9)];
  }

  // Fewest good answers whose note reaches `note20` on a `total`-question paper
  // (`grade` = examGrade) or element (elementGrade).
  function examGradeThreshold(total, note20, grade = examGrade) {
    for (let c = 0; c <= total; c++) if (grade(c, total) >= note20) return c;
    return total;
  }

  // ----- FMPM validation thresholds (docs/validation, validation.html) -----
  // Validation ≥ 10/20, compensation ≥ 7/20 — and 7/20 is also the floor every
  // élément de module must reach (no compensation between elements). Paper and
  // elements are both read on the official barème (50 Q → 30 / 22, 40 → 22 / 18,
  // 25 → ≈ 15 / 13, 10 → ≈ 7 / 6; « ≈ » = no official column for that size).
  const RULE_VAL20 = 10, RULE_ELIM20 = 7;
  const RULE_APPROX = '≈ : estimation, le barème officiel n’a de colonne que pour 20, 30, 40 et 50 questions.';
  const elementNeed = (n, note20) => examGradeThreshold(n, note20, elementGrade);
  // `nq` from assets/modules.js: a number, or [min, max] when it varies by year.
  function ruleNqRange(nq) { return Array.isArray(nq) ? nq : (nq ? [nq, nq] : null); }
  function ruleSpan(a, b) { return a === b ? String(a) : `${a}–${b}`; }
  // One row per element of the module's paper (or a single row for one paper):
  //   { name, nq: '25' | '17–19' | '', val, comp, sign, split }
  // val / comp in good answers; sign = '≥', or '≈' without an official column.
  function moduleRuleRows(m) {
    const ex = (m && m.exam) || {};
    if (ex.subs && ex.subs.length) {
      return ex.subs.map(d => {
        const r = ruleNqRange(d.nq);
        const need = (note20) => r ? ruleSpan(elementNeed(r[0], note20), elementNeed(r[1], note20)) : '—';
        return {
          name: d.name,
          nq: r ? ruleSpan(r[0], r[1]) : '',
          val: need(RULE_VAL20),
          comp: need(RULE_ELIM20),
          sign: r && r.every(n => BAREME[n]) ? '≥' : '≈',
          split: true,
        };
      });
    }
    const n = ex.nq || 50;
    return [{ name: 'Épreuve unique', nq: String(n), val: String(examGradeThreshold(n, RULE_VAL20)),
              comp: String(examGradeThreshold(n, RULE_ELIM20)), sign: '≥', split: false }];
  }

  // Build a bubble-sheet style correction grid that mirrors the FMPM answer
  // sheet ("Élément de réponse" / CORRECTION): rows Q1..Qn, columns A–E, the
  // official answers marked in green and the candidate's wrong picks in red.
  function buildExamAnswerSheet(grp, sess, info) {
    const LETTERS = ['A', 'B', 'C', 'D', 'E'];
    const N = grp.questions.length;
    const mid = Math.ceil(N / 2);
    const picksOf = (j) => new Set((sess.picked && sess.picked[j]) || []);
    const cellFor = (q, j, letter) => {
      const opt = (q.options || []).find(o => o.letter === letter);
      if (!opt) return `<td class="as-cell na"></td>`;
      const hasCorr = (q.correct || []).length > 0;
      const correct = keyFor(q, [...picksOf(j)]).includes(letter);
      const picked = picksOf(j).has(letter);
      let cls = 'as-cell', mark = '';
      if (!hasCorr) { if (picked) { cls += ' picked'; mark = '•'; } }   // no official correction
      else if (correct && picked) { cls += ' got'; mark = '✓'; }
      else if (correct && !picked) { cls += ' missed'; mark = '✓'; }
      else if (!correct && picked) { cls += ' wrong'; mark = '✗'; }
      const tip = `Q${q.qn} ${letter}${correct ? ' — bonne réponse' : ''}${picked ? ' — votre choix' : ''}`;
      return `<td class="${cls}" title="${escapeHtml(tip)}">${mark}</td>`;
    };
    const rowFor = (j) => {
      const q = grp.questions[j];
      const rowCls = [q.annulled ? 'as-annul' : '', q.rectified ? 'as-rect' : ''].filter(Boolean).join(' ');
      const rowTip = [q.annulled ? 'Question annulée (corrigée normalement)' : '', q.rectified ? `Correction rectifiée${q.rectified.length ? ' (grille initiale : ' + q.rectified.join('') + ')' : ''}` : ''].filter(Boolean).join(' · ');
      return `<tr${rowCls ? ` class="${rowCls}" title="${escapeHtml(rowTip)}"` : ''}><td class="as-qn">Q${q.qn}</td>${LETTERS.map(L => cellFor(q, j, L)).join('')}</tr>`;
    };
    const head = `<tr><th class="as-qn"></th>${LETTERS.map(L => `<th>${L}</th>`).join('')}</tr>`;
    const colTable = (from, to) => `
      <table class="as-table">
        <thead>${head}</thead>
        <tbody>${Array.from({ length: Math.max(0, to - from) }, (_, k) => rowFor(from + k)).join('')}</tbody>
      </table>`;
    return `
      <div class="answer-sheet">
        <div class="as-paper">
          <div class="as-head">
            <div class="as-univ">
              <b>Université Cadi Ayyad</b><br>
              Faculté de Médecine et de Pharmacie de Marrakech
            </div>
            <div class="as-fields">
              <div><span>Module :</span> ${escapeHtml(info.module || '')}</div>
              <div><span>Niveau :</span> ${escapeHtml(info.niveau || '')}</div>
              <div><span>Session :</span> ${escapeHtml(info.session || '')}</div>
            </div>
            <div class="as-stamp">CORRECTION</div>
          </div>
          <div class="as-grids">
            <div class="as-col">${colTable(0, mid)}</div>
            ${mid < N ? `<div class="as-col">${colTable(mid, N)}</div>` : ''}
          </div>
          <div class="as-legend">
            <span class="lg got">✓ Bonne réponse cochée</span>
            <span class="lg missed">✓ Bonne réponse (non cochée)</span>
            <span class="lg wrong">✗ Votre choix erroné</span>
          </div>
        </div>
      </div>`;
  }

  // =====================================================================
  // ===== Per-module error report (downloadable .txt) ===================
  // =====================================================================
  // Lazily pull a module's baked data, gather every wrong/partial answer across
  // training + exam sessions, and offer a downloadable error log. Lives at
  // module scope so the dashboard can surface it per card.
  let dashboardRefresh = null;     // set by bootDashboard so report-reset can refresh cards
  const _dataCache = {};
  function loadModuleData(slug, basePath) {
    return new Promise((resolve, reject) => {
      if (_dataCache[slug]) { resolve(_dataCache[slug]); return; }
      if (window.QE_DATA && window.QE_DATA.slug === slug) {
        _dataCache[slug] = window.QE_DATA; resolve(window.QE_DATA); return;
      }
      const s = document.createElement('script');
      s.src = (basePath || '') + 'data/' + slug + '.data.js';
      s.onload = () => {
        if (window.QE_DATA && window.QE_DATA.slug === slug) {
          _dataCache[slug] = window.QE_DATA; resolve(window.QE_DATA);
        } else {
          reject(new Error('Données chargées mais identifiant inattendu.'));
        }
      };
      s.onerror = () => reject(new Error('Échec du chargement de ' + s.src));
      document.head.appendChild(s);
    });
  }

  // Same grading rules as the viewer's evaluate()/evaluateExamLocal().
  // A question may accept several answers: "Correction officielle - X Q8 =
  // B,C,D,E | B,C,D" gives q.correct = [B,C,D,E] and q.alts = [[B,C,D]]. An
  // answer is graded against the accepted key it matches exactly, else
  // against the main key (q.correct).
  function keyFor(q, pickedArr) {
    const main = (q && q.correct) || [];
    if (!q || !q.alts || !q.alts.length || !pickedArr) return main;
    const got = new Set(pickedArr);
    const hit = [main, ...q.alts].find(k => k.length === got.size && k.every(l => got.has(l)));
    return hit || main;
  }
  // "B, C, D, E ou B, C, D" — every accepted answer, for display.
  function keyText(q, sep = ', ') {
    const ks = [(q && q.correct) || [], ...((q && q.alts) || [])].filter(k => k.length);
    return ks.map(k => k.join(sep)).join(' ou ');
  }

  function gradePick(correctArr, pickedArr) {
    const correct = new Set(correctArr || []);
    const got = new Set(pickedArr || []);
    if (correct.size === 0) return got.size ? 'unknown' : 'skipped';
    if (got.size === 0) return 'skipped';
    let allRight = true, anyWrong = false;
    for (const c of correct) if (!got.has(c)) allRight = false;
    for (const g of got) if (!correct.has(g)) { anyWrong = true; allRight = false; }
    if (allRight && !anyWrong) return 'correct';
    if (!anyWrong) return 'partial';
    return 'wrong';
  }

  // Collect every wrong/partial answer for a module across training + exams.
  function collectModuleReport(slug, data) {
    const questions = data.questions || [];
    const exams = data.exams || [];
    const examStarts = [];
    { let acc = 0; for (const g of exams) { examStarts.push(acc); acc += g.questions.length; } }
    const items = [];

    // Training-mode answers (qIdx = flat index into questions[]).
    const ans = LS.get(`answers.${slug}`, {});
    for (const [qIdxStr, rec] of Object.entries(ans)) {
      if (!rec || !rec.checked) continue;
      const qIdx = parseInt(qIdxStr, 10);
      const q = questions[qIdx];
      if (!q) continue;
      const verdict = gradePick(keyFor(q, rec.picked), rec.picked);
      if (verdict === 'wrong' || verdict === 'partial') {
        items.push({
          qIdx, source: 'Entraînement', verdict,
          exam: q.exam, qn: q.qn, topic: q.topic, text: q.text,
          options: q.options || [], correct: keyFor(q, rec.picked), picked: rec.picked || [],
        });
      }
    }
    // Exam sessions (picked keyed by local index within the exam group).
    for (let ei = 0; ei < exams.length; ei++) {
      const sess = LS.get(`exam.${slug}.${ei}`, null);
      if (!sess || !sess.picked) continue;
      const grp = exams[ei];
      for (const [liStr, pickedArr] of Object.entries(sess.picked)) {
        const li = parseInt(liStr, 10);
        const q = grp.questions[li];
        if (!q) continue;
        const verdict = gradePick(keyFor(q, pickedArr), pickedArr);
        if (verdict === 'wrong' || verdict === 'partial') {
          items.push({
            qIdx: (examStarts[ei] || 0) + li,
            source: `Examen : ${grp.name}${sess.submitted ? ' (soumis)' : ' (brouillon)'}`,
            verdict,
            exam: q.exam, qn: q.qn, topic: q.topic, text: q.text,
            options: q.options || [], correct: keyFor(q, pickedArr), picked: pickedArr || [],
          });
        }
      }
    }
    items.sort((a, b) => a.qIdx - b.qIdx || String(a.source).localeCompare(String(b.source)));
    return items;
  }

  // Render the human-readable .txt body: each false question with its full
  // statement, the official correction, and the user's own selection.
  function buildReportText(module, items) {
    const out = [];
    const sep = '═'.repeat(64);
    const sub = '─'.repeat(64);
    const now = new Date();
    const nWrong = items.filter(i => i.verdict === 'wrong').length;
    const nPart = items.filter(i => i.verdict === 'partial').length;
    out.push(sep);
    out.push(`  RAPPORT D'ERREURS — ${module.name}`);
    out.push(`  Module : ${module.slug}  (${(module.sem || '').toUpperCase()})`);
    out.push(`  Date   : ${now.toLocaleString('fr-FR')}`);
    out.push(`  Total  : ${items.length} question(s) à revoir — ${nWrong} fausse(s), ${nPart} partielle(s)`);
    out.push(sep);
    out.push('');
    out.push('Légende :  ✓ = bonne réponse (correction officielle)    ✗ = votre choix erroné');
    out.push('');
    if (items.length === 0) {
      out.push('Aucune erreur enregistrée pour ce module. Bravo ! 🎉');
      out.push('');
      return out.join('\n');
    }
    items.forEach((it, i) => {
      const map = {};
      (it.options || []).forEach(o => { map[o.letter] = o.text; });
      const corr = it.correct || [];
      const pick = it.picked || [];
      const corrSet = new Set(corr), pickSet = new Set(pick);
      const fmt = (arr) => arr.length ? arr.map(l => `${l} — ${map[l] || '?'}`).join('  ;  ') : '(aucune)';
      out.push(sub);
      out.push(`#${i + 1}  ·  Q${it.qn}  ·  ${it.exam}${it.topic ? '  ·  ' + it.topic : ''}`);
      out.push(`Verdict : ${it.verdict === 'partial' ? '~ Réponse partielle' : '✗ Réponse fausse'}    |    Source : ${it.source}`);
      out.push('');
      out.push('Énoncé :');
      out.push('  ' + String(it.text || '').split('\n').join('\n  '));
      out.push('');
      out.push('Propositions :');
      (it.options || []).forEach(o => {
        let g = '    ';
        if (corrSet.has(o.letter)) g = '  ✓ ';
        else if (pickSet.has(o.letter)) g = '  ✗ ';
        out.push(`${g}${o.letter}. ${o.text}`);
      });
      out.push('');
      out.push('  ✓ Correction officielle : ' + fmt(corr));
      out.push('  ✗ Votre sélection        : ' + fmt(pick));
      out.push('');
    });
    out.push(sep);
    out.push(`Fin du rapport — ${items.length} question(s) à revoir.`);
    out.push('');
    return out.join('\n');
  }

  function downloadTextFile(filename, text) {
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    } catch { return false; }
  }

  // Robust clipboard copy. navigator.clipboard is missing/blocked on file:// and
  // other non-secure contexts, so fall back to a hidden textarea + execCommand.
  // Returns a Promise<boolean> (true = copied). Never throws.
  function execCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }
  function copyText(text) {
    return new Promise((resolve) => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => resolve(true), () => resolve(execCopy(text)));
        } else {
          resolve(execCopy(text));
        }
      } catch { resolve(execCopy(text)); }
    });
  }

  // Two-step confirm reset bound to a button inside the report overlay.
  function wireReportReset(module, body) {
    const rs = body.querySelector('#rep-reset');
    if (!rs) return;
    let armed = false, t = null;
    rs.addEventListener('click', () => {
      if (armed) {
        clearTimeout(t); armed = false;
        const n = resetModuleProgress(module.slug);
        toast(`🔄 ${module.name} — progression réinitialisée (${n} entrée${n > 1 ? 's' : ''})`, 'ok');
        closeOverlays();
        if (typeof dashboardRefresh === 'function') dashboardRefresh();
      } else {
        armed = true;
        rs.textContent = '⚠️ Confirmer la réinitialisation';
        rs.classList.add('armed');
        toast('⚠️ Cliquez à nouveau pour tout effacer', 'warn');
        t = setTimeout(() => { armed = false; rs.textContent = '↻ Réinitialiser la progression'; rs.classList.remove('armed'); }, 2500);
      }
    });
  }

  function renderReportBody(module, data, body) {
    const items = collectModuleReport(module.slug, data);
    const nWrong = items.filter(i => i.verdict === 'wrong').length;
    const nPart = items.filter(i => i.verdict === 'partial').length;
    const preview = items.slice(0, 6).map(it => `
      <div class="rp-item ${it.verdict}">
        <span class="rp-qn">Q${it.qn}</span>
        <span class="rp-text">${escapeHtml((it.text || '').slice(0, 90))}${(it.text || '').length > 90 ? '…' : ''}</span>
        <span class="rp-corr" title="Correction officielle">✓ ${escapeHtml(it.correct.join(', ') || '—')}</span>
        <span class="rp-pick" title="Votre sélection">✗ ${escapeHtml(it.picked.join(', ') || '—')}</span>
      </div>`).join('');
    body.innerHTML = `
      <div class="report-summary">
        <div class="rs-stat"><b>${items.length}</b><span>à revoir</span></div>
        <div class="rs-stat bad"><b>${nWrong}</b><span>✗ fausses</span></div>
        <div class="rs-stat mid"><b>${nPart}</b><span>~ partielles</span></div>
      </div>
      ${items.length === 0
        ? `<div class="report-empty">Aucune erreur enregistrée pour ce module. 🎉<br><small>Réponds à des questions en mode Entraînement ou Examen, puis reviens ici.</small></div>`
        : `<div class="report-note">Le fichier <code>.txt</code> liste <b>chaque question fausse</b> avec son énoncé, la <b>correction officielle</b> et <b>ta sélection</b>.</div>
           <div class="report-preview">${preview}${items.length > 6 ? `<div class="rp-more">+ ${items.length - 6} autre(s) question(s) dans le fichier…</div>` : ''}</div>`
      }
      <div class="report-actions">
        <button id="rep-download" class="primary"${items.length === 0 ? ' disabled' : ''}>⬇ Télécharger le rapport (.txt)</button>
        <button id="rep-reset" class="rep-danger">↻ Réinitialiser la progression</button>
      </div>
      <div class="esc-hint">Le rapport se télécharge en fichier texte · Esc pour fermer</div>
    `;
    const dl = body.querySelector('#rep-download');
    if (dl && items.length) {
      dl.addEventListener('click', () => {
        const text = buildReportText(module, items);
        const ok = downloadTextFile(`qe-rapport-erreurs-${module.slug}-${localDayStr()}.txt`, text);
        toast(ok ? `⬇ Rapport téléchargé — ${items.length} question(s)` : '⚠️ Téléchargement impossible', ok ? 'ok' : 'warn');
      });
    }
    wireReportReset(module, body);
  }

  function showModuleReport(module, basePath) {
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    makeOverlay((panel) => {
      panel.classList.add('report-panel');
      panel.innerHTML = `
        <h3>📄 Rapport d'erreurs — ${escapeHtml(module.name)}</h3>
        <div class="report-body"><div class="report-loading">⏳ Chargement des données du module…</div></div>
      `;
      const body = panel.querySelector('.report-body');
      loadModuleData(module.slug, basePath || '').then(data => {
        renderReportBody(module, data, body);
      }).catch(err => {
        body.innerHTML = `<div class="report-error">⚠️ Impossible de charger les données du module.<br><small>${escapeHtml(err.message)}</small></div>
          <div class="report-actions"><button id="rep-reset" class="rep-danger">↻ Réinitialiser la progression</button></div>`;
        wireReportReset(module, body);
      });
    });
  }

  // Prefetch a module's baked data file so navigating to its viewer is instant.
  // Each data file is ~750KB; one hover saves a full network round-trip.
  const _prefetched = new Set();
  function prefetchData(slug, basePath) {
    if (!slug || _prefetched.has(slug)) return;
    _prefetched.add(slug);
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'script';
    link.href = (basePath || '') + 'data/' + slug + '.data.js';
    document.head.appendChild(link);
  }

  // ===== Theme =====
  function applyTheme(t) {
    document.documentElement.classList.toggle('light', t === 'light');
    LS.set('theme', t);
  }
  function toggleTheme() {
    const cur = LS.get('theme', 'dark');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
    toast('🎨 Theme: ' + (LS.get('theme') === 'dark' ? 'dark' : 'light'), 'ok');
  }
  applyTheme(LS.get('theme', 'dark'));

  // ===== Focus mode (distraction-free) =====
  function applyFocus(on) {
    document.documentElement.classList.toggle('focus-mode', !!on);
    LS.set('focusMode', !!on);
  }
  function toggleFocus() {
    const next = !document.documentElement.classList.contains('focus-mode');
    applyFocus(next);
    toast(next ? '🎯 Focus mode ON — just you and the question (Z to exit)' : '🎯 Focus mode OFF', next ? 'ok' : '');
    if (state.viewer) state.viewer.render();
  }
  applyFocus(LS.get('focusMode', false));

  // ===== Touch UI (phones, tablets, the Android app) =====
  // A finger is a wide pointer: buttons that sit side by side get hit by
  // mistake. html.touch-ui switches the viewer to a layout built for that
  // (style.css): big Prev / Check / Next on their own row, secondary actions
  // (🎯 Focus, Reset, Auto, 🏷…) pushed away below.
  // window.QEAndroid is the bridge MainActivity.java injects — only in the app.
  const IN_APP = typeof window.QEAndroid !== 'undefined';
  const TOUCH_UI = IN_APP || !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
  if (TOUCH_UI) document.documentElement.classList.add('touch-ui');
  // Volume-button navigation is an app setting stored on the Java side, so the
  // app can decide synchronously whether a volume press is ours or the system's.
  function appVolumeNav() {
    try { return IN_APP && !!window.QEAndroid.isVolumeNav(); } catch { return false; }
  }
  // In-app update: the app has no INTERNET permission, so it can't download
  // anything itself. The button opens the newest release's APK in the phone's
  // browser (MainActivity sends every http(s) link there); opening the file
  // updates the app in place and keeps progress — releases share one signing
  // key (android/qe-debug.keystore) and a higher versionCode. Relies on the
  // release asset keeping the exact name qe-bank-debug.apk.
  const APP_APK_URL = 'https://github.com/achma-learning/qe/releases/latest/download/qe-bank-debug.apk';
  const APP_RELEASES_URL = 'https://github.com/achma-learning/qe/releases';
  function appVersion() {
    try { return IN_APP ? String(window.QEAndroid.appVersion() || '') : ''; } catch { return ''; }
  }

  // ===== "Rechercher une mise à jour" (Android app, from 1.6) =====
  // QEAndroid.checkUpdate() asks GitHub for the newest release on a background
  // thread (UpdateCheck.java) and answers through window.QEUpdate.done(json):
  //   { ok, tag:'android-v1.7.0', name, published, notes, apk, page } | { ok:false, error }
  // The last answer is kept in LS 'appUpdate' ({ ts, ...answer }) so the
  // dashboard can show "⬆ v1.7 disponible" without asking again. An automatic
  // check runs at most once a day (LS 'appUpdateAuto', default on, Settings).
  const UPDATE_DAY_MS = 24 * 3600 * 1000;
  const CAN_CHECK_UPDATE = IN_APP && typeof window.QEAndroid.checkUpdate === 'function';
  // 'android-v1.7.0' / '1.7' → [1, 7, 0]
  function verParts(s) { return (String(s || '').match(/\d+(?:\.\d+)*/) || [''])[0].split('.').filter(Boolean).map(Number); }
  function verCmp(a, b) {
    const x = verParts(a), y = verParts(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const d = (x[i] || 0) - (y[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }
  const verLabel = (tag) => verParts(tag).join('.').replace(/\.0$/, '');
  let updatePending = null;
  window.QEUpdate = {
    done(json) {
      let r;
      try { r = JSON.parse(json); } catch { r = { ok: false, error: 'réponse illisible' }; }
      // Releases are tagged android-vX.Y.0; an old date-style tag (android-v20260909-…)
      // would read as version 20260909, so anything else counts as "couldn't check".
      if (r && r.ok && !/^android-v\d{1,3}\.\d{1,3}(\.\d{1,3})?$/.test(String(r.tag || ''))) r = { ok: false, error: 'version inattendue : ' + r.tag };
      if (r && r.ok) LS.set('appUpdate', Object.assign({ ts: Date.now() }, r));
      const p = updatePending; updatePending = null;
      if (p) p.resolve(r);
      refreshUpdateBadge();
    },
  };
  function checkAppUpdate() {
    if (!CAN_CHECK_UPDATE) return Promise.resolve({ ok: false, error: 'indisponible' });
    if (updatePending) return updatePending.promise;
    let resolve;
    const promise = new Promise((res) => { resolve = res; });
    updatePending = { promise, resolve };
    setTimeout(() => { if (updatePending && updatePending.promise === promise) { updatePending = null; resolve({ ok: false, error: 'délai dépassé' }); } }, 25000);
    try { window.QEAndroid.checkUpdate(); } catch (e) { updatePending = null; resolve({ ok: false, error: String(e && e.message || e) }); }
    return promise;
  }
  // The last known newest release, if it is newer than what is installed.
  function knownUpdate() {
    const last = LS.get('appUpdate', null);
    return last && last.ok && verCmp(last.tag, appVersion()) > 0 ? last : null;
  }
  function refreshUpdateBadge() {
    const up = knownUpdate();
    document.querySelectorAll('.app-update[data-update-link]').forEach((a) => {
      a.classList.toggle('has-update', !!up);
      a.innerHTML = up
        ? `⬆ Mise à jour : v${escapeHtml(verLabel(up.tag))} disponible <span class="app-ver">installée v${escapeHtml(appVersion())}</span>`
        : `🔄 Mises à jour <span class="app-ver">v${escapeHtml(appVersion())}</span>`;
    });
  }
  function maybeAutoCheckUpdate() {
    if (!CAN_CHECK_UPDATE || !LS.get('appUpdateAuto', true)) return;
    const last = LS.get('appUpdate', null);
    if (last && Date.now() - (last.ts || 0) < UPDATE_DAY_MS) return;
    // Offline or refused: don't ask again on every dashboard visit, wait an hour.
    if (Date.now() - (LS.get('appUpdateTried', 0) || 0) < 3600 * 1000) return;
    LS.set('appUpdateTried', Date.now());
    checkAppUpdate();
  }
  function fmtDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function showUpdatePanel() {
    makeOverlay((panel) => {
      const installed = appVersion() || '?';
      panel.innerHTML = `
        <h3>🔄 Mises à jour de l'app</h3>
        <div style="font-size:14px;margin-bottom:10px;">Version installée : <b>v${escapeHtml(installed)}</b></div>
        <div id="upd-status" class="upd-status">Recherche de la dernière version…</div>
        <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-top:12px;">
          <input type="checkbox" id="upd-auto" ${LS.get('appUpdateAuto', true) ? 'checked' : ''}>
          Vérifier automatiquement (une fois par jour, au démarrage)
        </label>
        <div style="font-size:12px;color:var(--text-dim);margin-top:6px;">La vérification demande seulement à GitHub le numéro de la dernière version ; rien d'autre n'est envoyé.</div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
          <button id="upd-again">Vérifier à nouveau</button>
          <button id="upd-close">Fermer</button>
        </div>`;
      const box = panel.querySelector('#upd-status');
      const run = () => {
        box.className = 'upd-status';
        box.textContent = 'Recherche de la dernière version…';
        checkAppUpdate().then((r) => {
          if (!panel.isConnected) return;
          if (!r || !r.ok) {
            box.className = 'upd-status err';
            box.innerHTML = `⚠ Impossible de vérifier${r && r.error ? ` (${escapeHtml(r.error)})` : ''}.${r && /inattendue/.test(r.error || '') ? '' : ' Êtes-vous connecté à internet ?'}
              <div class="upd-actions"><a class="report-link alt" href="${APP_RELEASES_URL}">Voir les versions sur GitHub</a>
              <a class="report-link app-update" href="${APP_APK_URL}">⬇ Télécharger la dernière quand même</a></div>`;
            return;
          }
          const latest = verLabel(r.tag);
          const cmp = verCmp(r.tag, installed);
          const when = fmtDate(r.published);
          if (cmp > 0) {
            const notes = String(r.notes || '').trim();
            box.className = 'upd-status new';
            box.innerHTML = `⬆ <b>Nouvelle version v${escapeHtml(latest)}</b>${when ? ` · publiée le ${escapeHtml(when)}` : ''}
              ${notes ? `<details class="upd-notes"><summary>Nouveautés</summary><pre>${escapeHtml(notes.slice(0, 3000))}</pre></details>` : ''}
              <div class="upd-actions"><a class="report-link app-update" href="${escapeHtml(r.apk || APP_APK_URL)}">⬇ Télécharger v${escapeHtml(latest)}</a>
              <a class="report-link alt" href="${escapeHtml(r.page || APP_RELEASES_URL)}">Page de la version</a></div>
              <div style="font-size:12px;color:var(--text-dim);margin-top:8px;">Le fichier s'ouvre dans votre navigateur. Ouvrez-le ensuite : la mise à jour remplace l'app et garde vos progrès.</div>`;
          } else {
            box.className = 'upd-status ok';
            box.innerHTML = cmp === 0
              ? `✅ L'app est à jour (v${escapeHtml(installed)}${when ? `, publiée le ${escapeHtml(when)}` : ''}).`
              : `✅ Votre version (v${escapeHtml(installed)}) est plus récente que la dernière publiée (v${escapeHtml(latest)}).`;
          }
        });
      };
      panel.querySelector('#upd-auto').addEventListener('change', (e) => LS.set('appUpdateAuto', e.target.checked));
      panel.querySelector('#upd-again').addEventListener('click', run);
      panel.querySelector('#upd-close').addEventListener('click', closeOverlays);
      run();
    });
  }
  // Any [data-update-link] (dashboard button, Settings) opens the panel above.
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest && e.target.closest('[data-update-link]');
    if (!a) return;
    e.preventDefault();
    showUpdatePanel();
  });

  // ===== Activity log / streaks =====
  // One compact record per calendar day in qe:activity:
  //   { 'YYYY-MM-DD': { answered, correct, ms } }
  // Powers the streak counter, the "today" count and the 14-day trend sparkline.
  // Local-date keyed so streaks line up with the user's own midnight.
  function localDayStr(d) {
    d = d || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function logActivity(correct, ms) {
    const a = LS.get('activity', {});
    const key = localDayStr();
    const d = actRec(a[key]) || { answered: 0, correct: 0, ms: 0 };
    d.answered++;
    if (correct) d.correct++;
    d.ms += Math.max(0, ms || 0);
    a[key] = d;
    // Bound storage: keep the most recent ~400 day-records.
    const keys = Object.keys(a).sort();
    if (keys.length > 400) keys.slice(0, keys.length - 400).forEach(k => delete a[k]);
    LS.set('activity', a);
  }
  // Before 1.6 the Condensé trainer wrote a bare count (UTC day) instead of a record.
  function actRec(v) { return typeof v === 'number' ? { answered: v, correct: 0, ms: 0 } : v; }
  function computeActivity() {
    const a = LS.get('activity', {});
    for (const k of Object.keys(a)) a[k] = actRec(a[k]);
    const today = a[localDayStr()] || { answered: 0, correct: 0, ms: 0 };
    // Current streak: consecutive days with activity, ending today or yesterday
    // (so the streak survives until midnight even before you study today).
    let streak = 0;
    const cursor = new Date();
    if (!a[localDayStr(cursor)]) cursor.setDate(cursor.getDate() - 1);
    while (a[localDayStr(cursor)]) { streak++; cursor.setDate(cursor.getDate() - 1); }
    // Longest streak across the whole log.
    const days = Object.keys(a).sort();
    let longest = 0, run = 0, prev = null;
    for (const k of days) {
      run = (prev && (new Date(k) - new Date(prev)) === 86400000) ? run + 1 : 1;
      if (run > longest) longest = run;
      prev = k;
    }
    // Last 14 days, oldest→newest, for the sparkline.
    const last14 = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const k = localDayStr(dt);
      last14.push({ day: k, answered: (a[k] || {}).answered || 0 });
    }
    let totalMs = 0;
    for (const k of days) totalMs += (a[k].ms || 0);
    return { today, streak, longest, last14, totalMs, activeDays: days.length, raw: a };
  }

  // Exam sessions (qe:exam.<slug>.<index>) submitted on the given local day
  // (defaults to today). Powers the planner's "finish an exam today" goal.
  function examsFinishedOn(dayStr) {
    dayStr = dayStr || localDayStr();
    const mods = window.QE_MODULES || [];
    const bySlug = Object.fromEntries(mods.map(m => [m.slug, m]));
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('qe:exam.')) continue;
        let sess;
        try { sess = JSON.parse(localStorage.getItem(k)); } catch { continue; }
        if (!sess || !sess.submitted || !sess.submittedAt) continue;
        if (localDayStr(new Date(sess.submittedAt)) !== dayStr) continue;
        const rest = k.slice('qe:exam.'.length); // "<slug>.<index>"
        const dot = rest.lastIndexOf('.');
        if (dot < 0) continue;
        const slug = rest.slice(0, dot);
        const ei = parseInt(rest.slice(dot + 1), 10);
        const m = bySlug[slug];
        out.push({ slug, ei, moduleName: m ? m.name : slug, submittedAt: sess.submittedAt });
      }
    } catch {}
    return out.sort((a, b) => a.submittedAt - b.submittedAt);
  }

  // ===== Toast =====
  let toastT = null;
  const raf = (cb) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : setTimeout(cb, 16));
  function toast(msg, kind = '') {
    let el = document.getElementById('qe-toast');
    if (!el) { el = document.createElement('div'); el.id = 'qe-toast'; document.body.appendChild(el); }
    el.className = '';
    if (kind) el.classList.add(kind);
    el.textContent = msg;
    raf(() => el.classList.add('show'));
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ===== Timer Presets =====
  const PRESETS = [
    { id: 'default',  emoji: '⭐', name: 'Default',  q: 24, a: 12, desc: 'Daily training' },
    { id: 'velocity', emoji: '🏎️', name: 'Velocity', q: 15, a: 5,  desc: 'Finals crunch' },
    { id: 'exam',     emoji: '📝', name: 'Exam',     q: 40, a: 20, desc: 'Real exam mode' },
    { id: 'study',    emoji: '📚', name: 'Study',    q: 60, a: 30, desc: 'Slow & thorough' },
    { id: 'lightning',emoji: '⚡', name: 'Lightning',q: 8,  a: 3,  desc: 'Speed drills' },
  ];

  // ===== Config / State =====
  const cfg = {
    presetIndex:    LS.get('presetIndex', 0),
    autoAdvance:    LS.get('autoAdvance', false),
    sidebarHidden:  LS.get('sidebarHidden', false),
    multiSelect:    LS.get('multiSelect', true),
    showCorrectionOnCopy: LS.get('showCorrectionOnCopy', true),
    pomoMinutes:    LS.get('pomoMinutes', 25),
  };

  let preset = PRESETS[cfg.presetIndex] || PRESETS[0];

  // Keep the viewer's loadout button (`#btn-loadout`) showing the active preset.
  // The button is rebuilt on every viewer render, but cycling the preset via the
  // T/8 shortcut or the loadout table does NOT re-render the pane — so patch the
  // element in place whenever the preset changes, from wherever it changed.
  function syncLoadoutButton() {
    const btn = document.getElementById('btn-loadout');
    if (btn) {
      btn.textContent = `${preset.emoji} ${preset.q}/${preset.a}`;
      btn.title = `Loadout: ${preset.name} — ${preset.q}s / ${preset.a}s (T)`;
    }
  }

  function cyclePreset() {
    cfg.presetIndex = (cfg.presetIndex + 1) % PRESETS.length;
    preset = PRESETS[cfg.presetIndex];
    LS.set('presetIndex', cfg.presetIndex);
    toast(`${preset.emoji} ${preset.name} — ${preset.q}s / ${preset.a}s — ${preset.desc}`, 'ok');
    syncLoadoutButton();
    if (state.viewer && cfg.autoAdvance) state.viewer.startTimer();
  }

  // ===== Pomodoro =====
  const pomo = {
    total: () => (cfg.pomoMinutes * 60),
    running: false,
    remaining: 0,
    started: 0,
    handle: null,
  };
  function pomoInit() {
    const total = pomo.total();
    const startedAt = LS.get('pomo.startedAt', 0);
    const wasRunning = LS.get('pomo.running', false);
    const paused = LS.get('pomo.paused', 0);
    if (wasRunning && startedAt > 0) {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const left = Math.max(0, total - elapsed);
      if (left > 0) {
        pomo.remaining = left; pomo.running = true; pomo.started = startedAt; pomoTick();
      } else {
        // The session ran out while the tab was closed. Clear the stale flags and
        // come back ready for a fresh pomodoro — otherwise the topbar shows a
        // stuck "0" with an empty ring on every load until P is pressed.
        pomo.remaining = total;
        LS.set('pomo.running', false);
        LS.set('pomo.startedAt', 0);
        LS.set('pomo.paused', 0);
      }
    } else if (paused > 0) {
      pomo.remaining = paused;
    } else {
      pomo.remaining = total;
    }
    pomoRender();
  }
  function pomoTick() {
    clearInterval(pomo.handle);
    pomo.handle = setInterval(() => {
      pomo.remaining--;
      pomoRender();
      if (pomo.remaining <= 0) { pomoFinish(); }
    }, 1000);
  }
  function pomoToggle() {
    if (pomo.running) {
      pomo.running = false;
      clearInterval(pomo.handle); pomo.handle = null;
      LS.set('pomo.running', false);
      LS.set('pomo.startedAt', 0);
      LS.set('pomo.paused', pomo.remaining);
      pomoRender();
      toast('⏸️ Pomodoro paused', 'warn');
    } else {
      if (pomo.remaining <= 0) pomo.remaining = pomo.total();
      pomo.running = true;
      pomo.started = Date.now() - ((pomo.total() - pomo.remaining) * 1000);
      LS.set('pomo.running', true);
      LS.set('pomo.startedAt', pomo.started);
      LS.set('pomo.paused', 0);
      pomoTick();
      pomoRender();
      toast(`🍅 Pomodoro: ${cfg.pomoMinutes} min started`, 'ok');
    }
  }
  function pomoFinish() {
    clearInterval(pomo.handle); pomo.handle = null;
    pomo.running = false; pomo.remaining = 0;
    LS.set('pomo.running', false);
    LS.set('pomo.startedAt', 0);
    LS.set('pomo.paused', 0);
    pomoRender();
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.value = 660; g.gain.value = 0.0001;
      g.gain.linearRampToValueAtTime(.3, ctx.currentTime + .02);
      o.start();
      g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .6);
      o.stop(ctx.currentTime + .7);
    } catch {}
    toast('🍅 Pomodoro finished! Take a break.', 'ok');
  }
  function pomoRender() {
    const btn = document.getElementById('qe-pomo');
    if (!btn) return;
    const total = pomo.total();
    const pct = total > 0 ? Math.max(0, (pomo.remaining / total) * 100) : 0;
    const mins = Math.ceil(pomo.remaining / 60);
    const display = pomo.running ? String(mins) : (pomo.remaining === total ? String(cfg.pomoMinutes) : String(mins));
    const ring = btn.querySelector('.ring');
    const text = btn.querySelector('.pomo-text');
    if (ring) ring.style.strokeDashoffset = (100 - pct).toFixed(2);
    if (text) text.textContent = display;
    if (ring) ring.style.stroke = pomo.running ? (pct < 20 ? 'var(--warn)' : 'var(--accent)') : 'var(--text-faint)';
    const m = Math.floor(pomo.remaining / 60), s = String(pomo.remaining % 60).padStart(2, '0');
    btn.title = `Pomodoro — ${m}:${s} ${pomo.running ? '(running, P to pause)' : '(paused, P to start)'}`;
  }

  // ===== Mode (training / exam / condensed) =====
  // condensed = the module's Condensé set (merged repeated questions, most asked
  // first) opens instead of the question bank; see runCondensed().
  const MODES = ['training', 'exam', 'condensed'];
  function getMode() { const m = LS.get('mode', 'training'); return MODES.includes(m) ? m : 'training'; }
  function setMode(m) { LS.set('mode', m); LS.set('modePillUsed', true); renderModePill(); }

  // ===== Visible-modules preference (dashboard) =====
  // Which modules show on the dashboard (and therefore which the 1–9 jump keys
  // map to). Absent/non-array key => ALL modules visible, so a newly added
  // module appears automatically until the user narrows the set in Settings.
  // When narrowed, it's stored as an array of the visible module slugs.
  function getVisibleModuleSet() {
    const arr = LS.get('visibleModules', null);
    return Array.isArray(arr) ? new Set(arr) : null;   // null => show all
  }
  function toggleMode() {
    const m = MODES[(MODES.indexOf(getMode()) + 1) % MODES.length];
    setMode(m);
    toast(m === 'exam' ? '📝 Exam mode — full set, correction at the end'
      : m === 'condensed' ? '📚 Mode Condensé — questions reposées fusionnées, les plus fréquentes d\'abord'
      : '🎯 Training mode — instant correction per Q', m === 'exam' ? 'warn' : 'ok');
  }
  function renderModePill() {
    const pill = document.getElementById('qe-mode-pill');
    if (!pill) return;
    const m = getMode();
    pill.classList.toggle('exam', m === 'exam');
    pill.classList.toggle('condensed', m === 'condensed');
    // A soft ring on the dot until the user has switched mode once (any way).
    pill.classList.toggle('nudge', !LS.get('modePillUsed', false));
    pill.querySelector('.label').textContent = m === 'exam' ? 'Exam' : m === 'condensed' ? 'Condensé' : 'Training';
    pill.title = m === 'exam'
      ? 'Mode: Exam (full exam, correction at end). Click to switch to Condensé.'
      : m === 'condensed'
        ? 'Mode: Condensé (questions reposées fusionnées, les plus fréquentes d\'abord). Click to switch to Training.'
        : 'Mode: Training (question-by-question, instant correction). Click to switch to Exam.';
  }

  // ===== Top bar (shared) =====
  function buildTopbar(opts = {}) {
    const top = document.createElement('div');
    top.className = 'topbar';
    const navBase = (opts.indexHref || 'index.html').replace('index.html', '');
    const navLinks = [
      { key: 'planner',    href: navBase + 'planner.html',       label: 'Planner',    title: 'Calendrier d\'activité, carte de chaleur par module et plan du jour' },
      { key: 'report',     href: navBase + 'report.html',        label: 'Report',     title: 'AI report — build a prompt from your mistakes' },
      { key: 'highyield',  href: navBase + 'high-yield.html',    label: 'High-Yield', title: 'Questions à forte rentabilité — analyse par module' },
      { key: 'condensed',  href: navBase + 'condensed.html',     label: 'Condensé',   title: 'Examen condensé — questions reposées fusionnées, les plus fréquentes d\'abord' },
      { key: 'curriculum', href: navBase + 'curriculum.html',    label: 'Curriculum', title: 'Programme officiel FMPM (S1–S10) par semestre' },
      { key: 'playlist',   href: navBase + 'playlist-fmpm.html', label: 'Playlist',   title: 'Playlist FMPM — Cours par semestre YouTube & Teams' },
      { key: 'data',       href: navBase + 'data.html',          label: 'Data',       title: 'Liens utiles — archives, drives et linktrees' },
      { key: 'poly',       href: navBase + 'poly.html',          label: 'Poly d\'exam', title: 'Examens et corrigés à imprimer, par semestre : version texte et version originale' },
      { key: 'validation', href: navBase + 'validation.html',    label: 'Validation', title: 'Règles de validation FMPM, seuils par module et documents officiels' },
    ].filter(n => n.key !== opts.active)
     .map(n => `<a class="topbar-link" href="${n.href}" title="${escapeHtml(n.title)}">${n.label}</a>`).join('');
    top.innerHTML = `
      <a class="brand" href="${opts.indexHref || 'index.html'}" title="Dashboard">
        <span class="logo">QE</span>
        <span>MCQ Bank</span>
      </a>
      <div class="crumb">${opts.crumbHtml || ''}</div>
      ${navLinks}
      <div class="spacer"></div>
      ${opts.search ? `<input type="search" id="qe-search" class="search" placeholder="Search modules…  /" autocomplete="off">` : ''}
      ${opts.modePill !== false ? `
        <button id="qe-mode-pill" class="mode-pill" type="button">
          <span class="dot"></span>
          <span class="label">Training</span>
        </button>
      ` : ''}
      <button id="qe-pomo" title="Pomodoro (P)">
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path fill="none" stroke="rgba(127,127,127,.18)" stroke-width="3.4"
                d="M18 2.08a15.9 15.9 0 010 31.83 15.9 15.9 0 010-31.83"/>
          <path class="ring" fill="none" stroke="var(--text-faint)" stroke-width="3.4" stroke-linecap="round"
                stroke-dasharray="100,100" stroke-dashoffset="0"
                style="transition:stroke-dashoffset .8s linear, stroke .3s;"
                d="M18 2.08a15.9 15.9 0 010 31.83 15.9 15.9 0 010-31.83"/>
          <text class="pomo-text" x="18" y="18" fill="currentColor" font-size="11" font-weight="700"
                text-anchor="middle" dominant-baseline="central"
                style="transform:rotate(90deg);transform-origin:50% 50%;">25</text>
        </svg>
      </button>
      <button id="qe-cmdk" class="cmdk-btn" title="Command palette (Ctrl/Cmd + K)"><kbd>⌘</kbd><kbd>K</kbd></button>
      <button id="qe-theme" title="Toggle theme (L)">🌓</button>
      <button id="qe-help" title="Help (?)">⌨️</button>
      <button id="qe-settings" title="Settings (Shift+S)">⚙️</button>
    `;
    document.body.prepend(top);
    document.getElementById('qe-pomo').addEventListener('click', pomoToggle);
    document.getElementById('qe-cmdk').addEventListener('click', showCommandPalette);
    document.getElementById('qe-theme').addEventListener('click', toggleTheme);
    document.getElementById('qe-help').addEventListener('click', showHelp);
    document.getElementById('qe-settings').addEventListener('click', showSettings);
    // Floating "exit focus" affordance — lives outside the (hidden) top bar.
    if (!document.getElementById('qe-focus-exit')) {
      const fx = document.createElement('button');
      fx.id = 'qe-focus-exit';
      fx.className = 'focus-exit';
      fx.textContent = '✕ Focus';
      fx.title = 'Exit focus mode (Z)';
      fx.addEventListener('click', toggleFocus);
      document.body.appendChild(fx);
    }
    const pillEl = document.getElementById('qe-mode-pill');
    if (pillEl) {
      renderModePill();
      pillEl.addEventListener('click', () => {
        toggleMode();
        // On dashboard the pill is a global toggle, nothing else to do.
        // On viewer pages, reload so the viewer reboots in the new mode.
        if (document.querySelector('.viewer, .exam-picker, .review-head, .cd-missing')) {
          location.href = location.pathname;
        }
      });
    }
    pomoInit();
  }

  // ===== Overlays =====
  function closeOverlays() {
    document.querySelectorAll('.overlay').forEach(o => o.remove());
  }
  function makeOverlay(buildPanel) {
    closeOverlays();
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    const panel = document.createElement('div');
    panel.className = 'panel';
    overlay.appendChild(panel);
    buildPanel(panel, overlay);
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);
    return overlay;
  }

  function showHelp() {
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    const k = (s) => s.split(' ').map(x => `<kbd>${x}</kbd>`).join(' ');
    makeOverlay((panel) => {
      panel.innerHTML = `
        <h3>⌨️ Keyboard Shortcuts</h3>
        <div class="group-title">Navigation</div>
        <div class="help-grid">
          <div class="keys"><kbd>Ctrl/⌘</kbd> <kbd>K</kbd></div><div><b>Command palette</b> — jump to any module or run any command</div>
          <div class="keys">${k('1 2 3 4 5')}</div><div>Select option (toggle in multi-select)</div>
          <div class="keys">${k('Space')} / ${k('Enter')}</div><div>Check answer · continue</div>
          <div class="keys">${k('←')} ${k('→')} ${k('↑')} ${k('↓')}</div><div>Prev / next question</div>
          <div class="keys">${k('N')} ${k('J')} / ${k('K')}</div><div>Next / prev (vim-ish)</div>
          <div class="keys">${k('R')}</div><div>Reset current question</div>
          ${IN_APP ? `<div class="keys">${k('Volume ▼')} / ${k('Volume ▲')}</div><div>📱 App: check the answer, then next question · previous question (Settings to turn off)</div>` : ''}
          <div class="keys">${k('G')}</div><div>Go to question # (prompt)</div>
          <div class="keys">${k('C')} / ${k('Shift+C')}</div><div>🏷 Filter the module by curriculum lesson (multi-select) · clear the filter</div>
          <div class="keys">${k('M')} / ${k('9')}</div><div>Module switcher</div>
          <div class="keys">${k('D')} / ${k('0')}</div><div>Dashboard (press 0 twice on viewer)</div>
          <div class="keys">${k('C')} (dashboard)</div><div>Continue last module where you left off</div>
          <div class="keys">${k('W')} (dashboard)</div><div>📊 Weakness analysis — topic & module accuracy, jump to first wrong</div>
        </div>
        <div class="group-title">Pacing</div>
        <div class="help-grid">
          <div class="keys">${k('T')} / ${k('8')}</div><div>Cycle timer loadout</div>
          <div class="keys">${k('Shift+T')}</div><div>Loadout table</div>
          <div class="keys">${k('A')}</div><div>Toggle auto-advance</div>
          <div class="keys">${k('P')}</div><div>Pomodoro start/pause</div>
        </div>
        <div class="group-title">Tools</div>
        <div class="help-grid">
          <div class="keys">${k('V')}</div><div>Copy question prompt</div>
          <div class="keys">${k('Shift+V')}</div><div>Send to AI (ChatGPT/Claude/Gemini/Perplexity)</div>
          <div class="keys">${k('Alt+C')}</div><div>Copy AI-ready prompt (with correction if revealed)</div>
          <div class="keys">${k('H')}</div><div>Toggle sidebar</div>
          <div class="keys">${k('F')}</div><div>Fullscreen (press F twice to exit)</div>
          <div class="keys">${k('L')}</div><div>Toggle light/dark theme</div>
          <div class="keys">${k('Z')}</div><div>Focus mode (distraction-free)</div>
          <div class="keys">${k('S')} / ${k('Shift+S')} / ${k('6')}</div><div>Settings</div>
          <div class="keys">${k('?')}</div><div>This help</div>
          <div class="keys">${k('Esc')}</div><div>Close overlay · exit exam back to picker</div>
        </div>
        <div class="group-title">Exam mode</div>
        <div class="help-grid">
          <div class="keys"><kbd>Mode pill</kbd></div><div>Toggle Training ↔ Exam (top bar, persisted)</div>
          <div class="keys">${k('1')}–${k('9')} (picker)</div><div>Start that exam</div>
          <div class="keys">${k('Shift+Enter')}</div><div>Submit exam (press twice to confirm)</div>
          <div class="keys">Après soumission</div><div>Note /20 (barème FMPM) · « <i>{examen} validée</i> » si ≥ 10/20 (≥ 30/50) · feuille de correction A–E façon FMPM</div>
          <div class="keys">${k('Esc')} (exam-run)</div><div>Pause and back to picker (progress kept, 60-min clock paused)</div>
          <div class="keys">⏱ 60:00</div><div>Countdown like the printed paper · amber at 10 min, red at 1 min · at 0 the paper is submitted</div>
          <div class="keys">${k('↑↓←→')} (picker)</div><div>Move focus across exam tiles · <kbd>Enter</kbd> starts the focused one</div>
          <div class="keys">${k('1')}–${k('5')} (review)</div><div>Filter: all / correct / partial / wrong / skipped</div>
          <div class="keys">${k('↑↓')} ${k('J')} ${k('K')} (review)</div><div>Move focus across correction cards · <kbd>Enter</kbd> copies the focused one</div>
          <div class="keys">${k('Alt+C')} (review)</div><div>Copy the correction prompt for the card under the mouse (or the focused one)</div>
          <div class="keys">${k('R')} (review)</div><div>Retake same exam (clears stored answers)</div>
          <div class="keys">📋 on a review card</div><div>Copy a correction prompt — énoncé + your answer + official correction — ready to paste into an AI</div>
          <div class="keys">${k('0')} / ${k('D')} ×2</div><div>Back to dashboard (anywhere)</div>
        </div>
        <div class="group-title">Condensé mode</div>
        <div class="help-grid">
          <div class="keys">${k('1')}–${k('9')}</div><div>Toggle a proposition (in a clinical case: of the active sub-question, moved with ${k('↑')} ${k('↓')})</div>
          <div class="keys">${k('Space')} / ${k('Enter')}</div><div>Check · next item</div>
          <div class="keys">${k('←')} ${k('→')}</div><div>Previous / next item (inside the filter when one is on)</div>
          <div class="keys">${k('C')} / ${k('Shift+C')}</div><div>🏷 Filter by sous-module or cours (multi-select) · clear the filter</div>
          <div class="keys">${k('U')}</div><div>Next item not done yet</div>
          <div class="keys">${k('R')} / ${k('H')}</div><div>Clear the answer · show/hide the item list</div>
        </div>
        <div class="group-title">Reports & reset</div>
        <div class="help-grid">
          <div class="keys">📄 on module card</div><div>Download an error report (.txt): every wrong question + official correction + your selection. Has a reset button too.</div>
          <div class="keys">↻ on module card</div><div>Wipe ALL progress for that module (training + every exam). Click ↻ twice to confirm.</div>
          <div class="keys">${k('R')} ×2 (dashboard)</div><div>Same — focus a card with arrows, then press R twice.</div>
          <div class="keys">↻ on exam tile</div><div>Wipe just that exam's session. Click ↻ twice to confirm.</div>
          <div class="keys">${k('R')} (training)</div><div>Reset the CURRENT question only (press R twice).</div>
        </div>
        <div class="esc-hint">Click background or press Esc to close.</div>
      `;
    });
  }

  function showLoadoutTable() {
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    makeOverlay((panel) => {
      panel.innerHTML = `
        <h3>⏱️ Timer Loadouts</h3>
        <table>
          <thead><tr><th>#</th><th>Mode</th><th>Q / A</th><th>Goal</th></tr></thead>
          <tbody>
            ${PRESETS.map((p, i) => `
              <tr data-idx="${i}" class="row ${i === cfg.presetIndex ? 'selected' : ''}" style="cursor:pointer">
                <td><kbd>${i + 1}</kbd></td>
                <td><b>${p.emoji} ${p.name}</b></td>
                <td>${p.q}s / ${p.a}s</td>
                <td>${p.desc}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="esc-hint">Click a row or press 1–${PRESETS.length} · Esc to close</div>
      `;
      panel.querySelectorAll('tbody tr').forEach(tr => {
        tr.addEventListener('click', () => {
          cfg.presetIndex = parseInt(tr.dataset.idx, 10);
          preset = PRESETS[cfg.presetIndex];
          LS.set('presetIndex', cfg.presetIndex);
          toast(`${preset.emoji} ${preset.name} — ${preset.q}s/${preset.a}s`, 'ok');
          syncLoadoutButton();
          if (state.viewer && cfg.autoAdvance) state.viewer.startTimer();
          closeOverlays();
        });
      });
    });
  }

  function showModuleSwitcher() {
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    const mods = window.QE_MODULES || [];
    const sems = window.QE_SEMESTERS || {};
    const cur = (state.viewer && state.viewer.module) ? state.viewer.module.slug : null;
    const indexHref = state.viewer ? '../index.html' : 'index.html';
    const modHref = (m) => state.viewer ? `${m.slug}.html` : `modules/${m.slug}.html`;
    makeOverlay((panel) => {
      const grouped = {};
      mods.forEach(m => { (grouped[m.sem] ||= []).push(m); });
      panel.innerHTML = `
        <h3>📚 Switch Module</h3>
        ${Object.entries(grouped).map(([sem, list]) => `
          <div class="group-title">${sem.toUpperCase()} — ${sems[sem] || ''}</div>
          ${list.map((m, i) => `
            <div class="row ${m.slug === cur ? 'selected' : ''}" data-href="${modHref(m)}">
              <span class="num">${m.sem.replace('s','')}.${i + 1}</span>
              <span class="label">${escapeHtml(m.name)}</span>
              <span class="right">${escapeHtml(m.file.split('/').pop())}</span>
            </div>`).join('')}
        `).join('')}
        <div class="esc-hint">
          <a href="${indexHref}">Back to dashboard</a> · Esc to close
        </div>
      `;
      panel.querySelectorAll('.row[data-href]').forEach(r => {
        r.addEventListener('click', () => { window.location.href = r.dataset.href; });
      });
    });
  }

  function showAIMenu(promptText) {
    if (!promptText) { toast('No question to send', 'warn'); return; }
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    const enc = encodeURIComponent(promptText);
    const svcs = [
      { name: 'ChatGPT',    emoji: '🤖', url: `https://chat.openai.com/?q=${enc}` },
      { name: 'Claude',     emoji: '🧠', url: `https://claude.ai/new?q=${enc}` },
      { name: 'Gemini',     emoji: '💎', url: `https://gemini.google.com/app?q=${enc}` },
      { name: 'Perplexity', emoji: '🔍', url: `https://www.perplexity.ai/?q=${enc}` },
      { name: 'Copy only',  emoji: '📋', url: null },
    ];
    makeOverlay((panel) => {
      panel.innerHTML = `
        <h3>🧠 Ask AI</h3>
        ${svcs.map((s, i) => `
          <div class="row" data-idx="${i}">
            <span class="num">${i + 1}</span>
            <span class="label">${s.emoji} ${s.name}</span>
            <span class="right">${s.url ? 'opens tab' : 'clipboard'}</span>
          </div>`).join('')}
        <div class="esc-hint">Press 1–${svcs.length} · Esc to close</div>
      `;
      const fire = (s) => {
        copyText(promptText);
        if (s.url) window.open(s.url, '_blank');
        else toast('📋 Copied to clipboard', 'ok');
        closeOverlays();
      };
      panel.querySelectorAll('.row[data-idx]').forEach(r => {
        r.addEventListener('click', () => fire(svcs[parseInt(r.dataset.idx, 10)]));
      });
      // 1–9 is handled by handleOverlayKeys, which clicks the matching
      // `.row[data-idx]` above. Do NOT add a document-level key listener here:
      // it would fire *in addition* to that click (two tabs per keypress) and,
      // because it's only unbound after a digit, survive Esc/click-away —
      // hijacking the viewer's 1–5 option keys for the rest of the session.
    });
  }

  function showSettings() {
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    // Visible-modules checklist (dashboard) — grouped by semester, newest first.
    const mods = window.QE_MODULES || [];
    const sems = window.QE_SEMESTERS || {};
    const visSet = getVisibleModuleSet();   // null => all visible
    const grouped = {};
    mods.forEach(m => { (grouped[m.sem] ||= []).push(m); });
    const semNum = (s) => parseInt(String(s).replace(/\D/g, ''), 10) || 0;
    const modsChecklist = Object.keys(grouped).sort((a, b) => semNum(b) - semNum(a)).map(sem => `
      <div>
        <div style="font-family:var(--mono);font-size:11px;font-weight:700;color:var(--text-dim);margin:4px 0 2px;">${sem.toUpperCase()} — ${escapeHtml(sems[sem] || '')}</div>
        ${grouped[sem].map(m => `
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:2px 0;">
            <input type="checkbox" class="set-mod-vis" data-slug="${escapeHtml(m.slug)}" ${(!visSet || visSet.has(m.slug)) ? 'checked' : ''}>
            <span>${escapeHtml(m.name)}</span>
          </label>`).join('')}
      </div>`).join('');
    makeOverlay((panel) => {
      panel.innerHTML = `
        <h3>⚙️ Settings</h3>
        <div style="display:flex;flex-direction:column;gap:14px;font-size:14px;">
          ${IN_APP ? `<div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;background:var(--bg-soft);">
            <div style="font-weight:700;margin-bottom:8px;">📱 App Android — version installée : ${escapeHtml(appVersion() || '?')}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${CAN_CHECK_UPDATE ? `<a class="report-link app-update" href="#" data-update-link>🔄 Rechercher une mise à jour</a>` : ''}
              <a class="report-link ${CAN_CHECK_UPDATE ? 'alt' : 'app-update'}" href="${APP_APK_URL}">⬇ Télécharger la dernière version</a>
              <a class="report-link alt" href="${APP_RELEASES_URL}">Nouveautés</a>
            </div>
            <div style="font-size:12px;color:var(--text-dim);margin-top:8px;">Le téléchargement s'ouvre dans votre navigateur. Ouvrez ensuite le fichier : la mise à jour remplace l'app et garde vos progrès.</div>
          </div>` : ''}
          <div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;background:var(--bg-soft);">
            <div style="font-weight:700;margin-bottom:6px;">Mode</div>
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;margin-bottom:4px;">
              <input type="radio" name="set-mode" value="training" ${getMode() === 'training' ? 'checked' : ''}>
              <span><b>🎯 Training</b> — question by question, instant correction</span>
            </label>
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;margin-bottom:4px;">
              <input type="radio" name="set-mode" value="exam" ${getMode() === 'exam' ? 'checked' : ''}>
              <span><b>📝 Exam</b> — full exam, correction at the end</span>
            </label>
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
              <input type="radio" name="set-mode" value="condensed" ${getMode() === 'condensed' ? 'checked' : ''}>
              <span><b>📚 Condensé</b> — all sessions merged, most-asked questions first</span>
            </label>
          </div>
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
            <input type="checkbox" id="set-auto" ${cfg.autoAdvance ? 'checked' : ''}>
            <span><b>Auto-advance</b> — apply current loadout (Q/A timers) — Training only</span>
          </label>
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
            <input type="checkbox" id="set-focus" ${document.documentElement.classList.contains('focus-mode') ? 'checked' : ''}>
            <span><b>🎯 Focus mode</b> — hide everything but the question (also <kbd>Z</kbd>)</span>
          </label>
          ${IN_APP ? `<label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
            <input type="checkbox" id="set-volnav" ${appVolumeNav() ? 'checked' : ''}>
            <span><b>📱 Volume buttons</b> — <b>▼</b> check the answer, then next question · <b>▲</b> previous question (turn off to use them for volume)</span>
          </label>` : ''}
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
            <input type="checkbox" id="set-multi" ${cfg.multiSelect ? 'checked' : ''}>
            <span><b>Multi-select</b> mode (toggle answers with 1–5)</span>
          </label>
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
            <input type="checkbox" id="set-corr" ${cfg.showCorrectionOnCopy ? 'checked' : ''}>
            <span><b>Include official correction</b> in copied AI prompt (Alt+C) when revealed</span>
          </label>
          <label style="display:flex;align-items:center;gap:10px;">
            <span style="min-width:160px;"><b>Pomodoro</b> duration:</span>
            <input type="number" id="set-pomo" value="${cfg.pomoMinutes}" min="1" max="180" style="width:80px;background:var(--bg-soft);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:4px 8px;">
            <span>minutes</span>
          </label>
          <div>
            <b>Current loadout:</b> ${preset.emoji} ${preset.name} — ${preset.q}s / ${preset.a}s
            <button id="set-cycle" style="margin-left:8px;">Cycle</button>
          </div>
          <div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;background:var(--bg-soft);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
              <span style="font-weight:700;">📋 Visible modules <span style="font-weight:400;color:var(--text-dim);">— shown on the dashboard · keys <kbd>1</kbd>–<kbd>9</kbd> map to these</span></span>
              <span style="display:flex;gap:6px;">
                <button type="button" id="set-mods-all" style="font-size:12px;">Select all</button>
                <button type="button" id="set-mods-none" style="font-size:12px;">Clear</button>
              </span>
            </div>
            <div id="set-mods-list" style="max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding-right:4px;">
              ${modsChecklist}
            </div>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button id="set-save" class="primary">Save</button>
            <button id="set-close">Close</button>
          </div>
        </div>
      `;
      const save = () => {
        cfg.autoAdvance = panel.querySelector('#set-auto').checked;
        cfg.multiSelect = panel.querySelector('#set-multi').checked;
        cfg.showCorrectionOnCopy = panel.querySelector('#set-corr').checked;
        applyFocus(panel.querySelector('#set-focus').checked);
        const vol = panel.querySelector('#set-volnav');
        if (vol) { try { window.QEAndroid.setVolumeNav(vol.checked); } catch {} }
        const m = parseInt(panel.querySelector('#set-pomo').value, 10);
        if (!isNaN(m) && m > 0 && m <= 180) cfg.pomoMinutes = m;
        const oldMode = getMode();
        const newMode = panel.querySelector('input[name="set-mode"]:checked').value;
        LS.set('mode', newMode);
        if (newMode !== oldMode) LS.set('modePillUsed', true);
        LS.set('autoAdvance', cfg.autoAdvance);
        LS.set('multiSelect', cfg.multiSelect);
        LS.set('showCorrectionOnCopy', cfg.showCorrectionOnCopy);
        LS.set('pomoMinutes', cfg.pomoMinutes);
        // Visible modules: store the slug list, or clear the key when ALL are
        // checked so future modules default to visible.
        const boxes = [...panel.querySelectorAll('.set-mod-vis')];
        const checkedSlugs = boxes.filter(b => b.checked).map(b => b.dataset.slug);
        if (boxes.length && checkedSlugs.length === boxes.length) LS.del('visibleModules');
        else LS.set('visibleModules', checkedSlugs);
        if (!pomo.running) { pomo.remaining = pomo.total(); LS.set('pomo.paused', 0); }
        pomoRender();
        renderModePill();
        toast('✓ Settings saved', 'ok');
        closeOverlays();
        if (oldMode !== newMode && document.querySelector('.viewer, .exam-picker, .review-head, .cd-missing')) {
          // Viewer needs a reboot to apply the new mode
          location.href = location.pathname;
          return;
        }
        // Refresh the dashboard grid/stats so a changed visible-modules set
        // (and its 1–9 mapping) takes effect immediately.
        if (typeof dashboardRefresh === 'function') dashboardRefresh();
        if (state.viewer) {
          state.viewer.render();
          if (cfg.autoAdvance) state.viewer.startTimer(); else state.viewer.stopTimer();
        }
      };
      panel.querySelector('#set-save').addEventListener('click', save);
      panel.querySelector('#set-close').addEventListener('click', closeOverlays);
      panel.querySelector('#set-cycle').addEventListener('click', cyclePreset);
      panel.querySelector('#set-mods-all').addEventListener('click', () => {
        panel.querySelectorAll('.set-mod-vis').forEach(b => { b.checked = true; });
      });
      panel.querySelector('#set-mods-none').addEventListener('click', () => {
        panel.querySelectorAll('.set-mod-vis').forEach(b => { b.checked = false; });
      });
    });
  }

  // ===== Weakness Analysis =====
  // Aggregate answers from localStorage joined with the baked qIdx→topic index.
  // Returns slices ready to render: per-(module,topic) rows + per-module rows,
  // each carrying first-wrong qIdx so we can jump straight in via ?q=N.
  function computeWeaknesses(opts) {
    const minAnswered = Math.max(1, (opts && opts.minAnswered) || 3);
    const topics = window.QE_TOPICS || {};
    const mods = window.QE_MODULES || [];
    const modBySlug = Object.fromEntries(mods.map(m => [m.slug, m]));
    const rows = [];
    const modRows = [];
    let touchedQuestions = 0, touchedTopics = 0;
    for (const slug of Object.keys(topics)) {
      const m = modBySlug[slug];
      if (!m) continue;
      const ti = topics[slug];
      const acc = ti.t.map(() => ({ answered: 0, correct: 0, partial: 0, wrong: 0, firstWrongQ: -1, lastTs: 0 }));
      const modAcc = { answered: 0, correct: 0, partial: 0, wrong: 0, firstWrongQ: -1, lastTs: 0 };
      // Latest graded attempt of each question, whatever the mode.
      for (const [qIdx, rec] of moduleResults(slug)) {
        const tIdx = ti.q[qIdx];
        if (tIdx == null) continue;
        const a = acc[tIdx];
        a.answered++;
        modAcc.answered++;
        if (rec.ts) { if (rec.ts > a.lastTs) a.lastTs = rec.ts; if (rec.ts > modAcc.lastTs) modAcc.lastTs = rec.ts; }
        if (rec.s >= 1) { a.correct++; modAcc.correct++; }
        else if (rec.s > 0) { a.partial++; modAcc.partial++; }
        else {
          a.wrong++; modAcc.wrong++;
          if (a.firstWrongQ < 0 || qIdx < a.firstWrongQ) a.firstWrongQ = qIdx;
          if (modAcc.firstWrongQ < 0 || qIdx < modAcc.firstWrongQ) modAcc.firstWrongQ = qIdx;
        }
      }
      touchedQuestions += modAcc.answered;
      for (let i = 0; i < ti.t.length; i++) {
        const a = acc[i];
        if (a.answered === 0) continue;
        touchedTopics++;
        rows.push({
          slug, sem: m.sem, moduleName: m.name, topic: ti.t[i],
          answered: a.answered, correct: a.correct, partial: a.partial, wrong: a.wrong,
          firstWrongQ: a.firstWrongQ, lastTs: a.lastTs,
          accuracy: (a.correct + a.partial * 0.5) / a.answered,
        });
      }
      if (modAcc.answered > 0) {
        modRows.push({
          slug, sem: m.sem, moduleName: m.name,
          answered: modAcc.answered, correct: modAcc.correct, partial: modAcc.partial, wrong: modAcc.wrong,
          firstWrongQ: modAcc.firstWrongQ, lastTs: modAcc.lastTs,
          accuracy: (modAcc.correct + modAcc.partial * 0.5) / modAcc.answered,
        });
      }
    }
    const byAcc = (a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong || b.answered - a.answered;
    const byStrength = (a, b) => b.accuracy - a.accuracy || b.answered - a.answered;
    const eligible = rows.filter(r => r.answered >= minAnswered);
    return {
      meta: { touchedQuestions, touchedTopics, totalTopics: rows.length },
      topics: eligible.slice().sort(byAcc),
      modules: modRows.filter(r => r.answered >= minAnswered).sort(byAcc),
      strengths: eligible.slice().sort(byStrength),
      allTopics: rows.slice().sort(byAcc),
    };
  }

  function showAnalysis() {
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    const state = {
      tab: LS.get('analysis.tab', 'topics'),       // topics | modules
      minAnswered: LS.get('analysis.minAnswered', 3),
      cursor: 0,
    };
    const accClass = (a) => a >= 0.7 ? 'good' : a >= 0.5 ? 'mid' : 'bad';
    const pct = (a) => Math.round(a * 100);

    makeOverlay((panel) => {
      panel.classList.add('analysis-panel');

      function rowsForTab(w) {
        if (state.tab === 'modules') return w.modules;
        if (state.tab === 'strengths') return w.strengths || [];
        return w.topics;
      }
      const recency = (r) => {
        if (!r.lastTs) return '';
        const d = Math.max(0, Math.floor((Date.now() - r.lastTs) / 86400000));
        return d === 0 ? ' · seen today' : ` · seen ${d}d ago`;
      };
      // The panel opens from the dashboard *and* from any module viewer (via the
      // command palette), so every path it emits has to be relative to the page
      // it was opened from — a viewer page is already inside modules/.
      const { onViewer, modHref } = paletteContext();
      const basePath = onViewer ? '../' : '';
      function rowHref(row) {
        // Jump to first wrong question (training mode) if we have one; else module home.
        const q = row.firstWrongQ;
        return modHref(row.slug) + (q >= 0 ? `?q=${q}` : '');
      }

      function renderBody() {
        const w = computeWeaknesses({ minAnswered: state.minAnswered });
        const rows = rowsForTab(w);
        const empty = w.meta.touchedQuestions === 0
          ? `<div class="empty"><div class="ico">📭</div>No answers yet — finish a few questions, then come back.</div>`
          : (rows.length === 0
            ? `<div class="empty"><div class="ico">🎯</div>No ${state.tab} hit the <b>${state.minAnswered}+ answered</b> threshold yet.<br><small>Lower the threshold or keep practising.</small></div>`
            : '');

        state.cursor = Math.max(0, Math.min(state.cursor, rows.length - 1));

        const head = `
          <div class="analysis-head">
            <h3>📊 Weakness Analysis</h3>
            <div class="analysis-sub">${w.meta.touchedQuestions.toLocaleString('fr-FR')} answered · ${w.meta.totalTopics} topics touched · ${w.meta.touchedTopics ? 'sorted lowest accuracy first' : ''}</div>
          </div>
          <div class="analysis-bar">
            <div class="tabs" role="tablist">
              <button class="tab ${state.tab === 'topics' ? 'active' : ''}" data-tab="topics"><kbd>1</kbd> Weak topics</button>
              <button class="tab ${state.tab === 'modules' ? 'active' : ''}" data-tab="modules"><kbd>2</kbd> Modules</button>
              <button class="tab ${state.tab === 'strengths' ? 'active' : ''}" data-tab="strengths"><kbd>3</kbd> Strengths</button>
            </div>
            <div class="filter">
              <label>Min answered <select id="ana-min">
                ${[1,3,5,10,20].map(n => `<option value="${n}" ${n === state.minAnswered ? 'selected' : ''}>${n}+</option>`).join('')}
              </select></label>
              <span class="count">${rows.length} shown</span>
            </div>
          </div>
        `;

        const list = empty || `
          <div class="analysis-list" tabindex="0">
            ${rows.map((r, i) => {
              const ac = accClass(r.accuracy);
              const action = r.firstWrongQ >= 0 ? `↪ first wrong: Q${r.firstWrongQ + 1}` : 'open module';
              return `
                <a class="analysis-row ${i === state.cursor ? 'focused' : ''} ${ac}"
                   data-idx="${i}" href="${rowHref(r)}" data-slug="${r.slug}">
                  <div class="ar-main">
                    ${state.tab === 'modules' ? `
                      <div class="ar-title">${escapeHtml(r.moduleName)}</div>
                      <div class="ar-sub">${r.sem}${recency(r)}</div>
                    ` : `
                      <div class="ar-title">${escapeHtml(r.topic)}</div>
                      <div class="ar-sub">${r.sem} · ${escapeHtml(r.moduleName)}${recency(r)}</div>
                    `}
                  </div>
                  <div class="ar-counts">
                    <span title="correct">${r.correct}✓</span>
                    <span title="partial">${r.partial}◔</span>
                    <span title="wrong">${r.wrong}✗</span>
                    <span class="ar-of">/ ${r.answered}</span>
                  </div>
                  <div class="ar-bar"><span class="${ac}" style="width:${pct(r.accuracy)}%"></span></div>
                  <div class="ar-pct ${ac}">${pct(r.accuracy)}%</div>
                  <div class="ar-action">${action}</div>
                </a>
              `;
            }).join('')}
          </div>
        `;

        const rem = computeReminders(4);
        const remBand = rem.length
          ? `<div class="analysis-reminders">${rem.map(r => `<span class="ana-rem ${r.kind}">${r.icon} ${r.text}</span>`).join('')}</div>`
          : '';
        const foot = `<div class="esc-hint"><kbd>↑↓</kbd>/<kbd>j</kbd><kbd>k</kbd> move · <kbd>Enter</kbd> open · <kbd>1</kbd>/<kbd>2</kbd>/<kbd>3</kbd> tab · <kbd>Esc</kbd> close</div>`;
        panel.innerHTML = head + remBand + list + foot;
        wire();
      }

      function wire() {
        panel.querySelectorAll('.tab').forEach(t => {
          t.addEventListener('click', () => {
            state.tab = t.dataset.tab;
            state.cursor = 0;
            LS.set('analysis.tab', state.tab);
            renderBody();
          });
        });
        const sel = panel.querySelector('#ana-min');
        if (sel) sel.addEventListener('change', () => {
          state.minAnswered = parseInt(sel.value, 10) || 3;
          state.cursor = 0;
          LS.set('analysis.minAnswered', state.minAnswered);
          renderBody();
        });
        panel.querySelectorAll('.analysis-row').forEach(a => {
          a.addEventListener('mouseenter', () => prefetchData(a.dataset.slug, basePath), { once: true });
        });
        // Scroll the focused row into view (after layout)
        const focused = panel.querySelector('.analysis-row.focused');
        if (focused) focused.scrollIntoView({ block: 'nearest' });
      }

      // Key dispatch is owned by handleOverlayKeys so it wins against the
      // dashboard's document listener (which was bound earlier).
      const keyHandler = (e) => {
        const w = computeWeaknesses({ minAnswered: state.minAnswered });
        const rows = rowsForTab(w);
        const k = e.key;
        if (k === '1') { state.tab = 'topics';    LS.set('analysis.tab', 'topics');    state.cursor = 0; renderBody(); return true; }
        if (k === '2') { state.tab = 'modules';   LS.set('analysis.tab', 'modules');   state.cursor = 0; renderBody(); return true; }
        if (k === '3') { state.tab = 'strengths'; LS.set('analysis.tab', 'strengths'); state.cursor = 0; renderBody(); return true; }
        if (k === 'ArrowDown' || k === 'j' || k === 'J') { if (rows.length) { state.cursor = (state.cursor + 1) % rows.length; renderBody(); } return true; }
        if (k === 'ArrowUp'   || k === 'k' || k === 'K') { if (rows.length) { state.cursor = (state.cursor - 1 + rows.length) % rows.length; renderBody(); } return true; }
        if (k === 'Home') { state.cursor = 0; renderBody(); return true; }
        if (k === 'End')  { state.cursor = Math.max(0, rows.length - 1); renderBody(); return true; }
        if (k === 'Enter') {
          const row = rows[state.cursor];
          if (row) window.location.href = rowHref(row);
          return true;
        }
        return false;
      };

      renderBody();
      // Stash on the overlay element so handleOverlayKeys finds it.
      const overlay = panel.closest('.overlay');
      if (overlay) overlay._qeKeyHandler = keyHandler;
    });
  }

  // ===== Study coach — natural-language reminders =====
  // Joins the weakness slices + activity log + topic recency into a short,
  // ranked list of human reminders. Each may carry { slug, q } so the UI can
  // deep-link straight to the relevant module (and first wrong question).
  function computeReminders(max) {
    max = max || 5;
    const w = computeWeaknesses({ minAnswered: 5 });
    const act = computeActivity();
    const now = Date.now();
    const daysAgo = (ts) => ts ? Math.floor((now - ts) / 86400000) : null;
    const out = [];
    // 1) Hardest topics (low accuracy, enough samples).
    w.topics.filter(t => t.accuracy < 0.6).slice(0, 3).forEach(t => out.push({
      icon: '⚠️', kind: 'weak',
      text: `You're struggling with <b>${escapeHtml(t.topic)}</b> (${Math.round(t.accuracy * 100)}% over ${t.answered})`,
      slug: t.slug, q: t.firstWrongQ,
    }));
    // 2) Stale topics — practised before but not seen in a while.
    (w.allTopics || [])
      .map(t => ({ t, days: daysAgo(t.lastTs) }))
      .filter(x => x.days != null && x.days >= 10)
      .sort((a, b) => b.days - a.days)
      .slice(0, 2)
      .forEach(({ t, days }) => out.push({
        icon: '🕓', kind: 'stale',
        text: `You haven't reviewed <b>${escapeHtml(t.topic)}</b> in ${days} days`,
        slug: t.slug, q: t.firstWrongQ,
      }));
    // 3) Weakest module overall.
    if (w.modules.length && w.modules[0].accuracy < 0.65) {
      const m = w.modules[0];
      out.push({
        icon: '📉', kind: 'module',
        text: `<b>${escapeHtml(m.moduleName)}</b> is your weakest module (${Math.round(m.accuracy * 100)}%)`,
        slug: m.slug, q: m.firstWrongQ,
      });
    }
    // 4) Streak / nudges / positive reinforcement.
    if (act.streak >= 2) out.unshift({ icon: '🔥', kind: 'streak', text: `<b>${act.streak}-day streak</b> — keep it going!` });
    else if (act.today.answered === 0) out.push({ icon: '🎯', kind: 'nudge', text: `Nothing yet today — a quick 10 keeps the streak alive.` });
    const best = (w.strengths || [])[0];
    if (best && best.accuracy >= 0.85) out.push({
      icon: '💪', kind: 'strength',
      text: `Strongest area: <b>${escapeHtml(best.topic)}</b> (${Math.round(best.accuracy * 100)}%)`,
    });
    return out.slice(0, max);
  }

  // ===== Command palette (Ctrl/Cmd + K) =====
  // Single fuzzy launcher shared by the dashboard and every viewer page:
  // jump to any module, or run any command, without touching the mouse.
  function paletteContext() {
    const onViewer = !!state.viewer;
    const modHref = (slug) => onViewer ? `${slug}.html` : `modules/${slug}.html`;
    return { onViewer, modHref };
  }
  function buildPaletteItems() {
    const { onViewer, modHref } = paletteContext();
    const mods = window.QE_MODULES || [];
    const counts = window.QE_COUNTS || {};
    const go = (href) => () => { window.location.href = href; };
    const items = [];
    // Commands
    items.push({ icon: '🎨', title: 'Toggle theme', sub: 'light / dark', hint: 'L', run: toggleTheme });
    items.push({ icon: '🎯', title: 'Toggle focus mode', sub: 'distraction-free', hint: 'Z', run: toggleFocus });
    items.push({ icon: '📊', title: 'Open analytics & weakness analysis', sub: 'strengths · weak topics · reminders', hint: 'W', run: showAnalysis });
    items.push({ icon: '🗓️', title: 'Planner', sub: 'calendrier d\'activité, heatmap par module, plan du jour', run: go(onViewer ? '../planner.html' : 'planner.html') });
    items.push({ icon: '📚', title: 'Condensé — high-yield exam', sub: 'questions reposées fusionnées, les plus fréquentes d\'abord', run: go(onViewer ? '../condensed.html' : 'condensed.html') });
    items.push({ icon: '🧠', title: 'AI report — fix my mistakes', sub: 'build a prompt from your wrong answers', run: go(onViewer ? '../report.html' : 'report.html') });
    items.push({ icon: '📈', title: 'High-yield analysis', sub: 'ranked high-yield docs per module', run: go(onViewer ? '../high-yield.html' : 'high-yield.html') });
    items.push({ icon: '🗂️', title: 'Data — liens utiles', sub: 'archives, drives, linktrees', run: go(onViewer ? '../data.html' : 'data.html') });
    items.push({ icon: '🖨️', title: 'Poly d\'exam', sub: 'examens et corrigés à imprimer, version texte ou originale', run: go(onViewer ? '../poly.html' : 'poly.html') });
    items.push({ icon: '📝', title: 'Feuille réponse A4', sub: 'feuille de réponses QCM vierge, à imprimer', run: go(onViewer ? '../feuille.html' : 'feuille.html') });
    items.push({ icon: '⚖️', title: 'Validation des modules', sub: 'règles FMPM, seuils par module, barème, documents à partager', run: go(onViewer ? '../validation.html' : 'validation.html') });
    items.push({ icon: '⚙️', title: 'Settings', hint: 'S', run: showSettings });
    items.push({ icon: '⌨️', title: 'Keyboard shortcuts', hint: '?', run: showHelp });
    items.push({ icon: '🍅', title: (pomo.running ? 'Pause' : 'Start') + ' pomodoro', hint: 'P', run: pomoToggle });
    items.push({ icon: '🔁', title: 'Switch mode — Training → Exam → Condensé', sub: 'currently ' + getMode(), run: () => { toggleMode(); if (onViewer) location.href = location.pathname; } });
    items.push({ icon: '⛶', title: 'Toggle fullscreen', hint: 'F', run: toggleFS });
    if (CAN_CHECK_UPDATE) items.push({ icon: '🔄', title: 'Rechercher une mise à jour', sub: 'installée : v' + appVersion() + (knownUpdate() ? ' · v' + verLabel(knownUpdate().tag) + ' disponible' : ''), run: showUpdatePanel });
    else if (IN_APP) items.push({ icon: '⬇', title: "Mettre à jour l'app", sub: 'installée : v' + appVersion() + ' · télécharge la dernière version', run: go(APP_APK_URL) });
    if (onViewer) {
      items.push({ icon: '#️⃣', title: 'Go to question…', hint: 'G', run: () => { if (state.viewer && state.viewer.gotoPrompt) state.viewer.gotoPrompt(); } });
      items.push({ icon: '🏷', title: 'Filtrer par cours (curriculum)', sub: 'questions d\'un ou plusieurs cours du module', hint: 'C', run: () => { if (state.viewer && state.viewer.lessonFilter) state.viewer.lessonFilter(); } });
      if (state.viewer && state.viewer.openCours) items.push({ icon: '📄', title: 'Ouvrir le cours (Google Drive)', sub: 'fichiers du cours de la question en cours + dossiers du module', run: () => state.viewer.openCours() });
      items.push({ icon: '📚', title: 'Switch module', hint: 'M', run: showModuleSwitcher });
      items.push({ icon: '🏠', title: 'Back to dashboard', hint: '0', run: go('../index.html') });
    }
    const last = LS.get('lastModule', null);
    if (last && mods.find(m => m.slug === last.slug)) {
      items.push({ icon: '▶', title: 'Continue: ' + last.name, sub: 'jump back in', hint: 'C', run: go(modHref(last.slug)) });
    }
    // Modules
    mods.forEach(m => items.push({
      icon: '📕', title: m.name,
      sub: m.sem.toUpperCase() + ((counts[m.slug] || {}).questions ? ' · ' + counts[m.slug].questions + ' Q' : ''),
      kind: 'module', slug: m.slug, run: go(modHref(m.slug)),
    }));
    return items;
  }
  // Lightweight fuzzy scorer: subsequence match with bonuses for word-starts
  // and consecutive hits. Returns -1 for no match. No deps, fast enough for
  // the few dozen palette rows even on every keystroke.
  function fuzzyScore(query, text) {
    if (!query) return 0;
    const q = query.toLowerCase(), t = (text || '').toLowerCase();
    let qi = 0, score = 0, streak = 0, prevIdx = -2;
    for (let ti = 0; ti < t.length && qi < q.length; ti++) {
      if (t[ti] === q[qi]) {
        let s = 1;
        if (ti === prevIdx + 1) { streak++; s += streak * 2; } else streak = 0;
        if (ti === 0 || /[\s\-·/]/.test(t[ti - 1])) s += 3;
        score += s; prevIdx = ti; qi++;
      }
    }
    return qi === q.length ? score : -1;
  }
  function showCommandPalette() {
    if (document.querySelector('.overlay.cmdk')) { closeOverlays(); return; }
    const allItems = buildPaletteItems();
    const st = { q: '', cursor: 0, results: allItems };
    makeOverlay((panel, overlay) => {
      overlay.classList.add('cmdk');
      overlay._qeOwnsTyping = true;
      panel.classList.add('cmdk-panel');
      const filter = () => {
        const q = st.q.trim();
        st.results = !q ? allItems : allItems
          .map(it => ({ it, s: Math.max(fuzzyScore(q, it.title), fuzzyScore(q, it.sub) - 2) }))
          .filter(x => x.s >= 0)
          .sort((a, b) => b.s - a.s)
          .map(x => x.it);
      };
      const run = (i) => {
        const it = st.results[i];
        if (!it) return;
        closeOverlays();
        setTimeout(() => { try { it.run(); } catch {} }, 0);
      };
      const renderList = () => {
        const list = panel.querySelector('.cmdk-list');
        st.cursor = Math.max(0, Math.min(st.cursor, st.results.length - 1));
        list.innerHTML = st.results.length ? st.results.map((it, i) => `
          <div class="cmdk-item ${i === st.cursor ? 'sel' : ''}" data-idx="${i}">
            <span class="ci-ico">${it.icon || '•'}</span>
            <span class="ci-main"><span class="ci-title">${escapeHtml(it.title)}</span>${it.sub ? `<span class="ci-sub">${escapeHtml(it.sub)}</span>` : ''}</span>
            ${it.kind === 'module' ? '<span class="ci-tag">module</span>' : ''}
            ${it.hint ? `<kbd>${it.hint}</kbd>` : ''}
          </div>`).join('') : `<div class="cmdk-empty">No matches for “${escapeHtml(st.q)}”</div>`;
        const sel = list.querySelector('.cmdk-item.sel');
        if (sel) sel.scrollIntoView({ block: 'nearest' });
        list.querySelectorAll('.cmdk-item').forEach(el => {
          el.addEventListener('click', () => run(parseInt(el.dataset.idx, 10)));
          el.addEventListener('mousemove', () => {
            const i = parseInt(el.dataset.idx, 10);
            if (i !== st.cursor) { st.cursor = i; list.querySelectorAll('.cmdk-item').forEach(x => x.classList.toggle('sel', x === el)); }
          });
        });
      };
      panel.innerHTML = `
        <div class="cmdk-input-wrap">
          <span class="cmdk-prompt">⌘K</span>
          <input type="text" class="cmdk-input" aria-label="Command palette" placeholder="Type a command or module…  (↑↓ to move, ↵ to run)" autocomplete="off" spellcheck="false">
        </div>
        <div class="cmdk-list"></div>
        <div class="cmdk-foot"><kbd>↑</kbd><kbd>↓</kbd> move · <kbd>↵</kbd> run · <kbd>Esc</kbd> close</div>
      `;
      const input = panel.querySelector('.cmdk-input');
      renderList();
      input.addEventListener('input', () => { st.q = input.value; st.cursor = 0; filter(); renderList(); });
      setTimeout(() => input.focus(), 0);
      // The overlay owns navigation keys; typing falls through to the input.
      overlay._qeKeyHandler = (e) => {
        const k = e.key;
        if (k === 'ArrowDown' || (k === 'n' && e.ctrlKey)) { if (st.results.length) { st.cursor = (st.cursor + 1) % st.results.length; renderList(); } return true; }
        if (k === 'ArrowUp'   || (k === 'p' && e.ctrlKey)) { if (st.results.length) { st.cursor = (st.cursor - 1 + st.results.length) % st.results.length; renderList(); } return true; }
        if (k === 'Tab') { if (st.results.length) { st.cursor = (st.cursor + (e.shiftKey ? -1 : 1) + st.results.length) % st.results.length; renderList(); } return true; }
        if (k === 'Enter') { run(st.cursor); return true; }
        return false;
      };
    });
  }
  function toggleCommandPalette() {
    if (document.querySelector('.overlay.cmdk')) { closeOverlays(); return; }
    showCommandPalette();
  }

  // ===== Fullscreen =====
  let fsExitPending = false, fsExitT = null;
  function isFS() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function toggleFS() {
    if (!isFS()) {
      const el = document.documentElement;
      const r = el.requestFullscreen || el.webkitRequestFullscreen;
      if (r) r.call(el).catch(() => {});
      toast('⛶ Fullscreen ON', 'ok');
    } else {
      if (fsExitPending) {
        clearTimeout(fsExitT); fsExitPending = false;
        const x = document.exitFullscreen || document.webkitExitFullscreen;
        if (x) x.call(document).catch(() => {});
        toast('⛶ Fullscreen OFF', 'ok');
      } else {
        fsExitPending = true;
        toast('⛶ Press F again to exit fullscreen', 'warn');
        fsExitT = setTimeout(() => { fsExitPending = false; }, 1800);
      }
    }
  }

  // =====================================================================
  // ============================  PARSER  ===============================
  // =====================================================================
  // Format of each .txt:
  //   # <exam name> Q<n> - <topic>
  //   <blank line>
  //   <number>. <question text...>
  //   <blank line>
  //   A] option
  //   B] option ...
  //   <blank>
  //   Correction officielle - <exam> Q<n> = E
  //   Correction officielle - <exam> Q<n> = A,B,D
  //
  // Optional header block before first '#': overview text, ignored.
  // Optional `// ... Correction officielle ... : <url>` lines between groups.

  function parseQuestionsFile(text) {
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const questions = [];
    const exams = new Map(); // examName -> { url }

    const examUrlRe = /^(?:\/\/\s*)?(.+?)\s*\(Correction\s+(?:officielle|collective)\)\s*:\s*(https?:\/\/\S+)/i;
    const headerRe  = /^(?:#\s+)?(.+?)\s+Q\s*(\d+)(?:\s*-\s*(.+))?\s*$/;
    const optRe     = /^([A-E])[\]\.\)]\s*(.+)$/;
    const corrRe    = /^Correction\s+officielle\s*-\s*(.+?)\s+Q\s*(\d+)(?:\s*-\s*.+?)?\s*=\s*(.+)$/i;
    // Best-estimate answer for questions with no official key. Same shape as the
    // official line but labelled "Correction probable"; flagged isProbable so the
    // UI can present it as an estimate rather than the official correction.
    const corrProbRe = /^Correction\s+probable\s*-\s*(.+?)\s+Q\s*(\d+)(?:\s*-\s*.+?)?\s*=\s*(.+)$/i;
    const numRe     = /^(\d+)[\.\)]\s+(.*)$/;
    // A key counts only if it is letters A–E and separators ("A,B,D", "B, C").
    // Anything else ("[pending]", "?") means no key — its letters must not be
    // read as an answer ("[pending]" used to become D,E). "Annulée" marks a
    // question the faculty cancelled (q.annulled): it is still corrected and
    // scored like any other question, with the key written next to the word
    // ("A,C,D,E (Annulée)"), and only flagged by a banner above the question.
    // Several accepted answers are separated by "|" ("B,C,D,E | B,C,D").
    const keyRe     = /^[A-E](?:[\s,;\/+-]*[A-E])*$/i;
    const annulRe   = /annul/i;
    const rectRe    = /\(([^)]*rectifi[^)]*)\)/i;

    let cur = null;
    let prevType = 'none'; // none | option | correction | url | separator | text | header
    let sawSeparator = false;

    const flush = () => {
      if (cur) {
        cur.text = (cur.text || '').trim();
        questions.push(cur);
        cur = null;
      }
    };

    const isLikelyHeader = (line) => {
      if (!line || line.length > 180) return false;
      if (/^\d+[\.\)]/.test(line)) return false;        // numbered list (question body)
      if (/^[A-E][\]\.\)]/.test(line)) return false;     // option line
      if (line.startsWith('Correction')) return false;
      if (line.startsWith('//')) return false;
      if (/[?!]$/.test(line)) return false;             // ends with question/exclamation
      if (/:\s*$/.test(line)) return false;             // ends with colon (intro)
      if (/\(Correction/i.test(line)) return false;     // URL hint w/o //
      return headerRe.test(line);
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].replace(/\s+$/g, '');
      const trimmed = line.trim();

      if (trimmed === '') continue;

      if (/^-{3,}$/.test(trimmed) || /^={3,}$/.test(trimmed)) {
        sawSeparator = true;
        prevType = 'separator';
        continue;
      }

      // URL hint
      const um = trimmed.match(examUrlRe);
      if (um) {
        exams.set(um[1].trim(), { url: um[2].trim() });
        prevType = 'url';
        sawSeparator = true;
        continue;
      }

      // Correction line
      const cm = trimmed.match(corrRe);
      if (cm) {
        const examName = cm[1].trim();
        const qn = parseInt(cm[2], 10);
        const val = cm[3].trim();
        let target = null;
        if (cur && cur.exam === examName && cur.qn === qn) target = cur;
        else for (let j = questions.length - 1; j >= 0; j--) {
          if (questions[j].exam === examName && questions[j].qn === qn) { target = questions[j]; break; }
        }
        let key = val;
        // "E (Rectifiée — grille : A,B,C,D)": the faculty published a rectified
        // key; it is the one used, the original grid's key is kept for display.
        const rm = key.match(rectRe);
        if (rm) {
          if (target) {
            const g = rm[1].match(/grille\s*:?\s*([A-E](?:[\s,;\/+-]*[A-E])*)/i);
            target.rectified = g ? Array.from(new Set(g[1].toUpperCase().match(/[A-E]/g))) : [];
          }
          key = key.replace(rm[0], '').trim();
        }
        if (target && annulRe.test(key)) {
          target.annulled = true;
          key = key.replace(/\(?\s*annul\S*\s*\)?/ig, '').trim();
        }
        // "B,C,D,E | B,C,D": several accepted answers, the first is the main key.
        const keys = key.split('|').map(k => k.trim()).filter(k => keyRe.test(k))
          .map(k => Array.from(new Set(k.toUpperCase().match(/[A-E]/g))));
        if (target && keys.length) {
          target.correct = keys[0];
          if (keys.length > 1) target.alts = keys.slice(1);
          target.hasCorrection = true;
        }
        prevType = 'correction';
        continue;
      }

      // Probable correction line (best estimate, no official key)
      const pm = trimmed.match(corrProbRe);
      if (pm) {
        const examName = pm[1].trim();
        const qn = parseInt(pm[2], 10);
        const pval = pm[3].trim();
        const letters = keyRe.test(pval) ? pval.toUpperCase().match(/[A-E]/g) : [];
        let target = null;
        if (cur && cur.exam === examName && cur.qn === qn) target = cur;
        else for (let j = questions.length - 1; j >= 0; j--) {
          if (questions[j].exam === examName && questions[j].qn === qn) { target = questions[j]; break; }
        }
        if (target && !target.hasCorrection && letters.length) {
          target.correct = Array.from(new Set(letters));
          target.hasCorrection = true;
          target.isProbable = true;
        }
        prevType = 'correction';
        continue;
      }

      // Option line
      const om = trimmed.match(optRe);
      if (om && cur) {
        cur.options.push({ letter: om[1], text: om[2].trim() });
        prevType = 'option';
        continue;
      }

      // Header detection — only after first separator, only when prior was a boundary
      if (sawSeparator && ['option', 'correction', 'url', 'separator', 'none'].includes(prevType) && isLikelyHeader(trimmed)) {
        const hm = trimmed.match(headerRe);
        flush();
        cur = {
          exam: hm[1].trim(),
          qn: parseInt(hm[2], 10),
          topic: (hm[3] || '').trim(),
          text: '',
          options: [],
          correct: [],
          hasCorrection: false,
          isProbable: false,
        };
        prevType = 'header';
        continue;
      }

      // Continuation of last option (wrapped)
      if (cur && prevType === 'option' && cur.options.length > 0) {
        cur.options[cur.options.length - 1].text += ' ' + trimmed;
        continue;
      }

      // Question text accumulation
      if (cur && (prevType === 'header' || prevType === 'text')) {
        const nm = trimmed.match(numRe);
        const t = nm ? nm[2] : trimmed;
        cur.text += (cur.text ? '\n' : '') + t;
        prevType = 'text';
        continue;
      }
    }
    flush();

    const byExam = new Map();
    questions.forEach(q => {
      if (!byExam.has(q.exam)) byExam.set(q.exam, { name: q.exam, url: (exams.get(q.exam) || {}).url || null, count: 0, questions: [] });
      const grp = byExam.get(q.exam);
      grp.count++;
      grp.questions.push(q);
    });

    return { questions, exams: Array.from(byExam.values()) };
  }

  // =====================================================================
  // ============================  STATE  ================================
  // =====================================================================
  const state = {
    viewer: null,
  };

  // =====================================================================
  // ============================  DASHBOARD  ============================
  // =====================================================================
  function bootDashboard() {
    buildTopbar({ search: true, crumbHtml: 'Dashboard' });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const mods = window.QE_MODULES || [];
    const sems = window.QE_SEMESTERS || {};
    const grouped = {};
    mods.forEach(m => { (grouped[m.sem] ||= []).push(m); });

    root.innerHTML = `
      <div class="container">
        <div class="hero">
          <h1>MCQ Question Bank</h1>
          <p>Keyboard-driven question trainer. Pick a module to start practising.</p>
          <div id="qe-stats" class="hero-stats" aria-label="Overall progress"></div>
          <div id="qe-continue"></div>
          <div class="hero-cta">
            <a class="report-link" href="report.html">🧠 Rapport IA — corrige tes erreurs</a>
            <a class="report-link alt" href="high-yield.html">📈 Questions à forte rentabilité</a>
            ${IN_APP ? (CAN_CHECK_UPDATE
              ? `<a class="report-link app-update" href="#" data-update-link title="Rechercher une nouvelle version de l'app">🔄 Mises à jour <span class="app-ver">v${escapeHtml(appVersion())}</span></a>`
              : `<a class="report-link app-update" href="${APP_APK_URL}" title="Télécharge la dernière version dans le navigateur — ouvrez le fichier pour installer, vos progrès sont gardés">⬇ Mettre à jour l'app <span class="app-ver">v${escapeHtml(appVersion())}</span></a>`) : ''}
          </div>
          <div class="hint">
            <kbd>⌘</kbd><kbd>K</kbd> palette · <kbd>1</kbd>–<kbd>9</kbd> jump · <kbd>↑↓←→</kbd> focus · <kbd>Enter</kbd> open ·
            <kbd>/</kbd> search · <kbd>C</kbd> continue · <kbd>W</kbd> analysis ·
            <kbd>R</kbd>×2 reset · <kbd>L</kbd> theme · <kbd>?</kbd> help
            · mode → <span id="qe-mode-inline" style="font-weight:700;color:var(--accent)"></span>
          </div>
        </div>
        <div id="qe-coach"></div>
        <div id="qe-weak"></div>
        <div id="qe-semesters"></div>
      </div>
    `;
    const modeInline = document.getElementById('qe-mode-inline');
    const refreshModeInline = () => {
      const m = getMode();
      modeInline.textContent = m === 'exam' ? '📝 Exam (full set, correction at end)'
        : m === 'condensed' ? '📚 Condensé (questions reposées fusionnées)' : '🎯 Training (instant correction)';
      modeInline.style.color = m === 'exam' ? 'var(--warn)' : m === 'condensed' ? 'var(--bad)' : 'var(--accent)';
    };
    refreshModeInline();
    document.getElementById('qe-mode-pill')?.addEventListener('click', refreshModeInline);
    const semRoot = document.getElementById('qe-semesters');
    // App update: show what the last check found, then (at most once a day) ask again.
    refreshUpdateBadge();
    maybeAutoCheckUpdate();
    const statsRoot = document.getElementById('qe-stats');
    const continueRoot = document.getElementById('qe-continue');
    const weakRoot = document.getElementById('qe-weak');
    const coachRoot = document.getElementById('qe-coach');

    function renderStatsHero() {
      const s = computeGlobalStats();
      const act = computeActivity();
      const fmt = (n) => n.toLocaleString('fr-FR');
      const accClass = s.totalAnswered === 0 ? '' : (s.accuracy >= 70 ? 'good' : s.accuracy >= 50 ? 'mid' : 'bad');
      statsRoot.innerHTML = `
        <div class="stat" title="Tous les modes — dernière réponse : Training ${fmt(s.byMode.t)} · Exam ${fmt(s.byMode.e)} · Condensé ${fmt(s.byMode.c)}"><div class="num">${fmt(s.totalAnswered)}<small>/${fmt(s.totalQuestions)}</small></div><div class="lbl">answered · T ${fmt(s.byMode.t)} · E ${fmt(s.byMode.e)} · C ${fmt(s.byMode.c)}</div></div>
        <div class="stat"><div class="num ${accClass}">${s.totalAnswered ? s.accuracy + '%' : '—'}</div><div class="lbl">accuracy</div></div>
        <div class="stat"><div class="num">${s.totalCorrect}<small> · ${s.totalPartial}◔ · ${s.totalWrong}✗</small></div><div class="lbl">✓ correct / partial / wrong</div></div>
        <div class="stat"><div class="num">${act.streak}<small> 🔥</small></div><div class="lbl">day streak${act.longest > act.streak ? ' · best ' + act.longest : ''}</div></div>
        <div class="stat"><div class="num">${s.modulesTouched}<small>/${s.totalModules}</small></div><div class="lbl">modules touched</div></div>
        <div class="stat"><div class="num">${s.examsSubmitted}<small>${s.examSessions > s.examsSubmitted ? ' +' + (s.examSessions - s.examsSubmitted) + ' draft' : ''}</small></div><div class="lbl">exams completed</div></div>
      `;
      renderCoach();

      // Continue tile — last visited module, jumping to current Q (training)
      const last = LS.get('lastModule', null);
      const lastMod = last && mods.find(m => m.slug === last.slug);
      if (lastMod) {
        const cur = LS.get(`current.${lastMod.slug}`, 0);
        const prog = LS.get(`progress.${lastMod.slug}`, null);
        const total = (prog && prog.total) || ((window.QE_COUNTS || {})[lastMod.slug] || {}).questions || 0;
        const sub = total ? `Q ${cur + 1}<small> / ${total}</small>` : '';
        continueRoot.innerHTML = `
          <a class="continue-tile" href="modules/${lastMod.slug}.html" data-slug="${lastMod.slug}">
            <span class="play">▶</span>
            <span class="ct-label">Continue</span>
            <b class="ct-name">${escapeHtml(lastMod.name)}</b>
            <span class="ct-sub">${sub}</span>
            <span class="ct-key"><kbd>C</kbd></span>
          </a>
        `;
        const ctile = continueRoot.querySelector('.continue-tile');
        const pf = () => prefetchData(lastMod.slug, '');
        ctile.addEventListener('mouseenter', pf, { once: true });
        ctile.addEventListener('focus', pf, { once: true });
      } else {
        continueRoot.innerHTML = '';
      }

      // Weakest 3 modules — only show modules with ≥ 5 answered (sample-size guard)
      const weakest = s.perModule
        .filter(m => m.answered >= 5)
        .sort((a, b) => a.accuracy - b.accuracy)
        .slice(0, 3);
      if (weakest.length === 0) {
        weakRoot.innerHTML = '';
      } else {
        weakRoot.innerHTML = `
          <div class="weak-strip">
            <h4>🎯 Needs work — lowest accuracy modules · <a href="#" id="qe-open-analysis">📊 Full analysis</a> <kbd>W</kbd></h4>
            <div class="weak-list">
              ${weakest.map(m => {
                const pct = Math.round(m.accuracy * 100);
                const cls = pct >= 70 ? 'good' : pct >= 50 ? 'mid' : 'bad';
                return `
                  <a class="weak-item" href="modules/${m.slug}.html" data-slug="${m.slug}">
                    <span class="wi-name">${escapeHtml(m.name)}</span>
                    <span class="wi-meta">${m.sem} · ${m.answered}/${m.total} answered</span>
                    <span class="wi-bar"><span class="${cls}" style="width:${pct}%"></span></span>
                    <span class="wi-pct ${cls}">${pct}%</span>
                  </a>
                `;
              }).join('')}
            </div>
          </div>
        `;
        weakRoot.querySelectorAll('.weak-item').forEach(a => {
          const slug = a.dataset.slug;
          const pf = () => prefetchData(slug, '');
          a.addEventListener('mouseenter', pf, { once: true });
          a.addEventListener('focus', pf, { once: true });
        });
        const openAnalysis = weakRoot.querySelector('#qe-open-analysis');
        if (openAnalysis) openAnalysis.addEventListener('click', (e) => { e.preventDefault(); showAnalysis(); });
      }
    }

    // Study-coach panel: streak + 14-day activity sparkline + ranked reminders.
    function renderCoach() {
      if (!coachRoot) return;
      const act = computeActivity();
      const reminders = computeReminders(5);
      const peak = Math.max(1, ...act.last14.map(d => d.answered));
      const spark = act.last14.map(d => {
        const h = d.answered ? Math.max(10, Math.round((d.answered / peak) * 100)) : 4;
        return `<span class="sp ${d.answered ? '' : 'empty'}" style="height:${h}%" title="${d.day}: ${d.answered} answered"></span>`;
      }).join('');
      const remHtml = reminders.length
        ? reminders.map(r => {
            const href = r.slug ? `modules/${r.slug}.html${r.q >= 0 ? `?q=${r.q}` : ''}` : null;
            const inner = `<span class="rm-ico">${r.icon}</span><span class="rm-text">${r.text}</span>${href ? '<span class="rm-go">↪</span>' : ''}`;
            return href
              ? `<a class="reminder ${r.kind}" href="${href}" data-slug="${r.slug}">${inner}</a>`
              : `<div class="reminder ${r.kind}">${inner}</div>`;
          }).join('')
        : `<div class="reminder nudge"><span class="rm-ico">✨</span><span class="rm-text">Answer a few questions to unlock personalised recommendations.</span></div>`;
      coachRoot.innerHTML = `
        <div class="coach">
          <div class="coach-trend">
            <div class="ct-top"><span class="ct-streak">🔥 ${act.streak}</span><span class="ct-lbl">day streak</span></div>
            <div class="spark" aria-hidden="true">${spark}</div>
            <div class="ct-foot">${act.today.answered} today · 14-day activity</div>
          </div>
          <div class="coach-reminders">
            <h4>📌 Recommended for you <a href="#" id="qe-coach-analysis">full analysis ↗</a></h4>
            <div class="reminders">${remHtml}</div>
          </div>
        </div>
      `;
      coachRoot.querySelectorAll('.reminder[data-slug]').forEach(a => {
        const slug = a.dataset.slug;
        a.addEventListener('mouseenter', () => prefetchData(slug, ''), { once: true });
      });
      const an = coachRoot.querySelector('#qe-coach-analysis');
      if (an) an.addEventListener('click', (e) => { e.preventDefault(); showAnalysis(); });
    }

    function render(filter = '') {
      const f = filter.trim().toLowerCase();
      const visSet = getVisibleModuleSet();   // null => show all
      semRoot.innerHTML = '';
      let globalIdx = 0;
      // Home page order: newest semester first → s10, s9, s8, s7, s6, s5.
      const semNum = (s) => parseInt(String(s).replace(/\D/g, ''), 10) || 0;
      Object.keys(grouped).sort((a, b) => semNum(b) - semNum(a)).forEach(sem => {
        const list = grouped[sem].filter(m =>
          (!visSet || visSet.has(m.slug)) &&                                   // hidden modules are skipped
          (!f || m.name.toLowerCase().includes(f) || m.sem.includes(f)));
        if (list.length === 0) return;
        const block = document.createElement('div');
        block.className = 'semester';
        block.innerHTML = `
          <div class="semester-head">
            <span class="tag">${sem.toUpperCase()}</span>
            <span class="name">${sems[sem] || ''}</span>
          </div>
          <div class="grid"></div>
        `;
        const grid = block.querySelector('.grid');
        list.forEach(m => {
          globalIdx++;
          const a = document.createElement('a');
          a.className = 'card';
          a.href = `modules/${m.slug}.html`;
          a.dataset.idx = String(globalIdx);
          a.dataset.slug = m.slug;
          const prog = LS.get(`progress.${m.slug}`, null);
          const cnt = (window.QE_COUNTS || {})[m.slug];
          const total = (prog && prog.total) || (cnt && cnt.questions) || null;
          // Answered in any mode (Training, submitted exams, Condensé).
          const res = moduleResultSummary(m.slug);
          const pct = total ? Math.min(100, Math.round((res.answered / total) * 100)) : 0;
          const hasProgress = res.answered > 0 || !!(prog && prog.answered > 0);
          // Also count any submitted-or-draft exam sessions for the badge
          let examSessions = 0;
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(`qe:exam.${m.slug}.`)) examSessions++;
          }
          const showReset = hasProgress || examSessions > 0;
          a.innerHTML = `
            <span class="num">${globalIdx <= 9 ? globalIdx : ''}</span>
            ${showReset ? `<button class="card-report" type="button" title="Rapport d'erreurs — télécharger un .txt des questions fausses" aria-label="Rapport d'erreurs">📄</button>` : ''}
            ${showReset ? `<button class="card-reset" type="button" title="Reset all progress for this module (click twice to confirm)" aria-label="Reset progress">↻</button>` : ''}
            <div class="title">${escapeHtml(m.name)}${(window.QE_CONDENSED_INDEX || {})[m.slug] ? `<span class="cd-avail" title="Version condensée : ${(window.QE_CONDENSED_INDEX || {})[m.slug].items} items (mode Condensé)">📚 ${(window.QE_CONDENSED_INDEX || {})[m.slug].items}</span>` : ''}</div>
            <div class="meta">${m.sem}${total ? ' · ' + total + ' Q' : ''}${cnt ? ' · ' + cnt.exams + ' exams' : ''}${examSessions ? ' · ' + examSessions + ' exam' + (examSessions>1?'s':'') + ' taken' : ''}</div>
            ${hasProgress ? `<div class="meta" title="Dernière réponse — Training ${res.byMode.t} · Exam ${res.byMode.e} · Condensé ${res.byMode.c}">${res.answered}/${total || '?'} answered · ${res.correct}✓</div><div class="progress"><span style="width:${pct}%"></span></div>` : ''}
          `;
          // Wire the reset button so it doesn't navigate.
          const resetBtn = a.querySelector('.card-reset');
          if (resetBtn) {
            resetBtn.addEventListener('click', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              tryResetModule(m, resetBtn);
            });
          }
          // Report button — open the per-module error report (loads data lazily).
          const reportBtn = a.querySelector('.card-report');
          if (reportBtn) {
            reportBtn.addEventListener('click', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              showModuleReport(m, '');
            });
          }
          // Prefetch the module's baked data on hover/focus — viewer loads instantly.
          const pf = () => prefetchData(m.slug, '');
          a.addEventListener('mouseenter', pf, { once: true });
          a.addEventListener('focus', pf, { once: true });
          grid.appendChild(a);
        });
        semRoot.appendChild(block);
      });

      // Reapply focus
      focusCardByIdx(focusIdx);
      if (semRoot.querySelector('.card') === null) {
        if (f) {
          semRoot.innerHTML = `<div class="empty"><div class="ico">🔍</div>No modules match "<b>${escapeHtml(filter)}</b>"</div>`;
        } else {
          // No search term but still nothing → every module is hidden in Settings.
          semRoot.innerHTML = `<div class="empty"><div class="ico">🙈</div>All modules are hidden.<br><button id="qe-open-settings-empty" class="primary" style="margin-top:12px;">⚙️ Choose visible modules</button></div>`;
          const b = semRoot.querySelector('#qe-open-settings-empty');
          if (b) b.addEventListener('click', () => showSettings());
        }
      }
    }

    let focusIdx = -1;
    function focusCardByIdx(i) {
      const cards = [...semRoot.querySelectorAll('.card')];
      document.querySelectorAll('.card.focused').forEach(c => c.classList.remove('focused'));
      if (cards.length === 0) { focusIdx = -1; return; }
      focusIdx = Math.max(0, Math.min(i, cards.length - 1));
      const card = cards[focusIdx];
      card.classList.add('focused');
      card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      // Reset confirmation is bound to the focused card; clear pending state on focus change.
      resetPending = null;
      clearTimeout(resetPendingT);
    }

    let resetPending = null; // slug currently armed for confirm
    let resetPendingT = null;
    function tryResetModule(m, srcBtn) {
      if (resetPending === m.slug) {
        clearTimeout(resetPendingT);
        resetPending = null;
        const n = resetModuleProgress(m.slug);
        toast(`🔄 ${m.name} — ${n} progress entries wiped`, 'ok');
        renderStatsHero();
        render(document.getElementById('qe-search')?.value || '');
      } else {
        resetPending = m.slug;
        toast(`⚠️ ${m.name}: click ↻ again (or R) within 2s to wipe ALL progress`, 'warn');
        if (srcBtn) {
          srcBtn.classList.add('armed');
          setTimeout(() => srcBtn.classList.remove('armed'), 2000);
        }
        resetPendingT = setTimeout(() => { resetPending = null; }, 2000);
      }
    }

    const search = document.getElementById('qe-search');
    search.addEventListener('input', () => render(search.value));

    renderStatsHero();
    render();

    // Let the per-module report overlay refresh cards/stats after a reset.
    dashboardRefresh = () => {
      renderStatsHero();
      render(document.getElementById('qe-search')?.value || '');
    };
    // Refresh cards/stats if a reset happened in another tab, or this page is
    // restored from the back/forward cache after resetting a module elsewhere.
    window.addEventListener('pageshow', (e) => { if (e.persisted) dashboardRefresh(); });
    window.addEventListener('storage', (e) => {
      if (!e.key || /^qe:(answers|exam|progress)\./.test(e.key)) dashboardRefresh();
    });

    // Dashboard-specific keyboard
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      const target = e.target;
      const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      const k = e.key;

      if (inField) {
        if (k === 'Escape') { target.blur(); }
        if (k === 'Enter' && target === search) {
          const first = semRoot.querySelector('.card');
          if (first) window.location.href = first.href;
        }
        return;
      }

      if (k === '/') { e.preventDefault(); search.focus(); search.select(); return; }
      if (k === 'w' || k === 'W') { e.preventDefault(); showAnalysis(); return; }
      if (k === 'c' || k === 'C') {
        const last = LS.get('lastModule', null);
        if (last && mods.find(m => m.slug === last.slug)) {
          e.preventDefault();
          window.location.href = `modules/${last.slug}.html`;
          return;
        }
        toast('No module visited yet — pick one first', 'warn');
        return;
      }
      if (handleGlobalKeys(e)) return;

      const cards = [...semRoot.querySelectorAll('.card')];
      if (cards.length === 0) return;

      if (/^[1-9]$/.test(k)) {
        const n = parseInt(k, 10) - 1;
        if (cards[n]) { e.preventDefault(); window.location.href = cards[n].href; return; }
      }
      if (k === 'Enter' && focusIdx >= 0) {
        e.preventDefault();
        window.location.href = cards[focusIdx].href;
        return;
      }
      if (k === 'ArrowRight' || k === 'l') { e.preventDefault(); focusCardByIdx(focusIdx < 0 ? 0 : focusIdx + 1); return; }
      if (k === 'ArrowLeft' || k === 'h') { e.preventDefault(); focusCardByIdx(focusIdx < 0 ? 0 : focusIdx - 1); return; }
      if (k === 'ArrowDown' || k === 'j') {
        e.preventDefault();
        const grid = (cards[focusIdx] || cards[0]).parentElement;
        const cs = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        focusCardByIdx(focusIdx < 0 ? 0 : focusIdx + cs);
        return;
      }
      if (k === 'ArrowUp' || k === 'k') {
        e.preventDefault();
        const grid = (cards[focusIdx] || cards[0]).parentElement;
        const cs = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        focusCardByIdx(focusIdx < 0 ? 0 : focusIdx - cs);
        return;
      }
      if (k === 'r' || k === 'R') {
        if (focusIdx < 0) {
          toast('Focus a module card first (arrows), then press R twice', 'warn');
          return;
        }
        const card = cards[focusIdx];
        const slug = card.dataset.slug;
        const m = mods.find(x => x.slug === slug);
        if (!m) return;
        e.preventDefault();
        tryResetModule(m, card.querySelector('.card-reset'));
        return;
      }
      if (k === '0' || (k === 'd' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey)) {
        e.preventDefault();
        // Already on dashboard — flash a hint instead of navigating.
        toast('🏠 You are on the Dashboard', 'ok');
        return;
      }
    }, true);
  }

  // =====================================================================
  // ============================  VIEWER  ===============================
  // =====================================================================
  async function bootViewer() {
    const root = document.getElementById('qe-root');
    const moduleSlug = root.dataset.module;
    const mods = window.QE_MODULES || [];
    const module = mods.find(m => m.slug === moduleSlug);
    if (!module) {
      document.body.innerHTML = `<div class="empty"><div class="ico">⚠️</div>Unknown module: ${escapeHtml(moduleSlug)}</div>`;
      return;
    }

    buildTopbar({
      search: false,
      indexHref: '../index.html',
      crumbHtml: `<a href="../index.html">Dashboard</a> · <b>${escapeHtml(module.name)}</b> <span style="opacity:.6">(${escapeHtml(module.sem)})</span>`,
    });

    // Remember this module so the dashboard's "Continue" tile can jump back.
    LS.set('lastModule', { slug: module.slug, name: module.name, sem: module.sem, ts: Date.now() });

    // Condensé mode: this module's condensed set replaces the question bank.
    if (getMode() === 'condensed') {
      root.innerHTML = '<div class="cd-landing"><p>Chargement du condensé…</p></div>';
      try {
        const D = await loadCondensed(module.slug, '../');
        state.viewer = runCondensed(D, root);
      } catch (_) {
        root.innerHTML = `<div class="cd-landing cd-missing">
          <h2>📚 Pas encore de version condensée</h2>
          <p class="cd-lead"><b>${escapeHtml(module.name)}</b> n'a pas encore de version condensée (questions reposées fusionnées).
          Passez en mode Training ou Exam pour ce module, ou ouvrez un module condensé.</p>
          <div class="cd-missing-actions">
            <button class="primary" data-mode="training">🎯 Training</button>
            <button data-mode="exam">📝 Exam</button>
            <a class="cd-missing-link" href="../condensed.html">📚 Modules condensés</a>
          </div>
        </div>`;
        root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { setMode(b.dataset.mode); location.href = location.pathname; }));
        condensedKeys();
      }
      return;
    }

    // Island timer host
    const island = document.createElement('div');
    island.id = 'qe-island';
    document.body.appendChild(island);

    // Prefer pre-baked data (offline-friendly), fall back to live parse if absent
    let parsed;
    if (window.QE_DATA && window.QE_DATA.slug === module.slug) {
      parsed = { questions: window.QE_DATA.questions, exams: window.QE_DATA.exams };
    } else {
      try {
        const url = '../' + encodeURI(module.file);
        const res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const text = await res.text();
        parsed = parseQuestionsFile(text);
      } catch (e) {
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        const hint = offline
          ? `You're offline and this module hasn't been saved for offline use yet.<br>Open it once while online, then it'll work offline.`
          : `Couldn't load this module's questions.<br><small>${escapeHtml(e.message)}</small><br>Try reloading, or go back to the <a href="../index.html">dashboard</a>.`;
        root.innerHTML = `<div class="empty"><div class="ico">⚠️</div>${hint}</div>`;
        return;
      }
    }

    if (!parsed.questions || parsed.questions.length === 0) {
      root.innerHTML = `<div class="empty"><div class="ico">📭</div>No questions parsed from this module.</div>`;
      return;
    }

    const viewer = makeViewer(root, module, parsed, island);
    state.viewer = viewer;
    viewer.render();
    // One-time tip in the Android app: the volume buttons move between questions.
    if (appVolumeNav() && !LS.get('hint.volumeNav', false)) {
      LS.set('hint.volumeNav', true);
      setTimeout(() => toast('📱 Volume ▼ = check, then next · ▲ = previous'), 600);
    }

    document.addEventListener('keydown', (e) => viewer.onKey(e), true);
    document.addEventListener('keyup', (e) => viewer.onKeyUp(e), true);
  }

  function makeViewer(root, module, parsed, island) {
    const questions = parsed.questions;
    const exams = parsed.exams;

    // Pre-compute global offset of each exam (start index in flat questions[])
    const examStarts = [];
    {
      let acc = 0;
      for (const grp of exams) { examStarts.push(acc); acc += grp.questions.length; }
    }
    const examIdxOf = (qIdx) => {
      for (let i = exams.length - 1; i >= 0; i--) if (qIdx >= examStarts[i]) return i;
      return 0;
    };

    const progKey = `progress.${module.slug}`;
    const ansKey = `answers.${module.slug}`;
    let answers = LS.get(ansKey, {}); // qIdx -> { picked: [...], correct, partial, checked }
    let idx = LS.get(`current.${module.slug}`, 0);
    if (idx < 0 || idx >= questions.length) idx = 0;

    // Mode wiring
    const globalMode = LS.get('mode', 'training');
    const urlParams = new URLSearchParams(location.search);
    const urlExam = urlParams.get('exam');
    const urlQ = urlParams.get('q');
    // ?q=N deep-link (training only): jump straight to that question. Used by the
    // dashboard's Weakness Analysis to land on the first wrong question of a topic.
    if (urlQ !== null && /^\d+$/.test(urlQ)) {
      const qj = parseInt(urlQ, 10);
      if (qj >= 0 && qj < questions.length) idx = qj;
    }
    let viewMode = 'training';            // training | exam-pick | exam-run | exam-review
    let activeExamIdx = null;             // index into exams[]
    let reviewFilter = 'all';             // all | wrong | partial | correct | skipped
    if (globalMode === 'exam') {
      if (urlExam !== null && /^\d+$/.test(urlExam)) {
        const ei = parseInt(urlExam, 10);
        if (ei >= 0 && ei < exams.length) {
          activeExamIdx = ei;
          const sess = examSession(ei);
          viewMode = sess.submitted ? 'exam-review' : 'exam-run';
          if (!sess.submitted && !sess.startedAt) { sess.startedAt = Date.now(); saveExamSession(ei, sess); }
          const grp = exams[ei];
          const localCur = Math.max(0, Math.min(grp.questions.length - 1, sess.cur || 0));
          idx = examStarts[ei] + localCur;
        } else {
          viewMode = 'exam-pick';
        }
      } else {
        viewMode = 'exam-pick';
      }
    }

    function examSessionKey(ei) { return `exam.${module.slug}.${ei}`; }
    function examSession(ei) {
      return LS.get(examSessionKey(ei), { picked: {}, cur: 0, submitted: false, submittedAt: 0, durationSec: 0 });
    }
    function saveExamSession(ei, sess) { LS.set(examSessionKey(ei), sess); }

    let picked = new Set();
    let checked = false;
    let phase = 'question'; // question | answer
    let shownAt = Date.now();   // when the current question was first shown
    let shownIdx = -1;          // which idx that timestamp belongs to
    let timerH = null;
    let timerStart = 0;
    let timerDur = 0;
    let timerEpoch = 0;
    let timerIdx = -1;          // question idx the auto-advance countdown belongs to
    let timerPhase = null;      // phase the auto-advance countdown belongs to
    let dashboardConfirm = false, dashboardConfirmT = null;
    let resetConfirm = false, resetConfirmT = null;
    let tLong = false, tLongT = null;
    let submitConfirm = false, submitConfirmT = null;
    // ----- Exam clock: 60 minutes, like the printed FMPM paper -----
    // Counts down from EXAM_MS. Time is banked in sess.usedMs (every few
    // seconds, on pause and when the page is hidden), so ⏸ Exit really pauses
    // and a reload resumes where it was. At 0 the paper is collected (submitted).
    const EXAM_MS = 60 * 60 * 1000;
    let runFrom = viewMode === 'exam-run' ? Date.now() : 0;   // start of the running segment
    let examTimerH = null, examTick = 0;
    const examUsedMs = (sess) => (sess.usedMs || 0) + (runFrom ? Date.now() - runFrom : 0);
    function bankExamTime() {
      if (activeExamIdx == null || !runFrom) return;
      const sess = examSession(activeExamIdx);
      if (sess.submitted) return;
      sess.usedMs = examUsedMs(sess);
      runFrom = Date.now();
      saveExamSession(activeExamIdx, sess);
    }
    const clockText = (ms) => {
      const sec = Math.max(0, Math.ceil(ms / 1000));
      return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    };
    const clockCls = (ms) => ms <= 60000 ? 'low' : ms <= 10 * 60000 ? 'warn' : '';
    window.addEventListener('pagehide', bankExamTime);
    document.addEventListener('visibilitychange', () => { if (document.hidden) bankExamTime(); });
    let examPickFocus = -1;     // keyboard focus cursor on the exam-picker tiles
    let reviewFocus = -1;       // keyboard focus cursor on the exam-review correction cards
    let reviewHover = -1;       // data-local of the review card under the mouse (Alt+C copies it)

    function persist() {
      LS.set(ansKey, answers);
      LS.set(`current.${module.slug}`, idx);
      const correctCount = Object.values(answers).filter(a => a.checked && a.correct).length;
      const answered = Object.values(answers).filter(a => a.checked).length;
      LS.set(progKey, { total: questions.length, answered, correct: correctCount });
    }

    function currentQ() { return questions[idx]; }

    function loadCurrentAnswer() {
      const rec = answers[idx];
      picked = new Set(rec && rec.picked ? rec.picked : []);
      checked = !!(rec && rec.checked);
    }

    function evaluate() {
      const q = currentQ();
      const correct = new Set(keyFor(q, [...picked]));
      const got = picked;
      if (correct.size === 0) {
        return { correct: false, partial: false, unknown: true };
      }
      let allRight = true, anyWrong = false;
      for (const c of correct) if (!got.has(c)) allRight = false;
      for (const g of got) if (!correct.has(g)) { anyWrong = true; allRight = false; }
      const partial = !allRight && !anyWrong && got.size > 0;
      return { correct: allRight && got.size > 0, partial, unknown: false };
    }

    // ===== Lesson filter (curriculum "tags") =====
    // Each question's topic is mapped onto the FMPM curriculum lessons by
    // tools/build-lessons.js (window.QE_LESSONS). In training mode the user can
    // restrict the module to one or more lessons / sub-modules (C key, 🏷 button).
    // Keys: 'l<i>' = lesson i, 'g<i>' = sub-module i, 't:<topic>' = a raw topic
    // the curriculum doesn't cover ("Autres thèmes"). Persisted per module.
    const lessonInfo = (window.QE_LESSONS || {})[module.slug] || null;
    const lessonFilterKey = `lessonFilter.${module.slug}`;
    // A question classified one by one (lessonInfo.qs, keyed "<exam>#<qn>")
    // wins over the guess made from its topic.
    const qKeys = questions.map(q => lessonKeysFor(lessonInfo, q.exam + '#' + q.qn, q.topic));
    const keyCounts = new Map();
    qKeys.forEach(ks => ks.forEach(k => keyCounts.set(k, (keyCounts.get(k) || 0) + 1)));
    // Drop stale keys (curriculum/aliases changed since the filter was saved).
    let lessonSel = new Set(LS.get(lessonFilterKey, []).filter(k => keyCounts.has(k)));
    let filterList = null;   // sorted qIdx inside the filter, or null = no filter
    let filterSet = null;
    function rebuildFilter() {
      if (!lessonSel.size) { filterList = filterSet = null; return; }
      filterList = [];
      qKeys.forEach((ks, i) => { if (ks.some(k => lessonSel.has(k))) filterList.push(i); });
      filterSet = new Set(filterList);
    }
    rebuildFilter();
    const filterOn = () => viewMode === 'training' && !!filterList;
    // Reopening a filtered module: resume inside the filter, not on a question
    // the filter hides (the cursor is only saved when an answer is checked).
    if (filterOn() && !filterSet.has(idx)) {
      const firstOpen = filterList.find(i => i > idx && !(answers[i] && answers[i].checked))
        ?? filterList.find(i => !(answers[i] && answers[i].checked));
      idx = firstOpen != null ? firstOpen : filterList[0];
    }
    // First cours of a question, for the "Revoir le cours" button.
    function coursLabel(ks) {
      const l = (ks || []).find(k => /^l\d+$/.test(k));
      return l ? lessonInfo.lessons[+l.slice(1)] : '';
    }
    function lessonKeyLabel(k) {
      if (k.startsWith('t:')) return k.slice(2);
      const i = parseInt(k.slice(1), 10);
      return k[0] === 'g' ? lessonInfo.groups[i] : lessonInfo.lessons[i];
    }
    function setLessonFilter(keys) {
      lessonSel = new Set(keys);
      LS.set(lessonFilterKey, [...lessonSel]);
      rebuildFilter();
      if (filterList && !filterSet.has(idx)) {
        // Land on the first unanswered question of the filter (else its first).
        const firstOpen = filterList.find(i => !(answers[i] && answers[i].checked));
        idx = firstOpen != null ? firstOpen : filterList[0];
        phase = 'question';
      }
      render();
      toast(filterList ? `🏷 Filtre : ${filterList.length} question(s)` : '🏷 Filtre retiré', 'ok');
    }

    // Strip under the question header while a filter is active: position inside
    // the filtered set + the selected lessons, with edit / clear buttons.
    function filterBarHtml() {
      if (!filterOn()) return '';
      const pos = filterList.indexOf(idx);
      const done = filterList.filter(i => answers[i] && answers[i].checked).length;
      const names = [...lessonSel].map(lessonKeyLabel);
      const shown = names.slice(0, 3).map(n => `<span class="lf-tag">${escapeHtml(n)}</span>`).join('');
      const more = names.length > 3 ? `<span class="lf-tag more">+${names.length - 3}</span>` : '';
      return `<div class="lf-bar" title="${escapeHtml(names.join(' · '))}">
        <span class="lf-bar-pos">🏷 ${pos >= 0 ? pos + 1 : '–'} / ${filterList.length} · ${done} faite${done > 1 ? 's' : ''}</span>
        <span class="lf-bar-tags">${shown}${more}</span>
        <button type="button" class="mini lf-bar-edit" title="Modifier le filtre (C)">Modifier</button>
        <button type="button" class="mini lf-bar-clear" title="Retirer le filtre (Shift+C)">✕</button>
      </div>`;
    }

    function showLessonFilter() {
      if (document.querySelector('.overlay')) { closeOverlays(); return; }
      if (viewMode !== 'training') { toast('🏷 Le filtre par cours est disponible en mode Training', 'warn'); return; }
      openLessonPicker({
        info: lessonInfo, selected: [...lessonSel], onApply: setLessonFilter,
        entries: qKeys.map((ks, i) => {
          const rec = answers[i];
          const done = !!(rec && rec.checked && !rec.unknown);
          return { keys: ks, done, ok: done && !!rec.correct, topics: [(questions[i].topic || '').trim()] };
        }),
      });
    }

    // Persistent map of which non-current exam groups the user has manually
    // expanded. The current exam is always open regardless of this map.
    const openKey = `examOpen.${module.slug}`;
    const getOpenExams = () => LS.get(openKey, {});
    const setExamOpen = (ei, open) => {
      const m = getOpenExams();
      if (open) m[ei] = true; else delete m[ei];
      LS.set(openKey, m);
    };

    // Build the per-exam sidebar HTML. Tracks offset directly (no .indexOf scan),
    // distinguishes untouched / picked / correct / partial / wrong chips, and
    // highlights the active exam header.  `chipState(qIdx)` returns one of:
    //   { kind: 'untouched' | 'picked' | 'correct' | 'partial' | 'wrong' | 'unknown' }
    function buildSidebarHtml(opts) {
      opts = opts || {};
      const chipState = opts.chipState || ((qIdx) => {
        const rec = answers[qIdx];
        if (!rec) return { kind: 'untouched' };
        if (rec.checked) {
          if (rec.unknown) return { kind: 'unknown' };
          if (rec.partial) return { kind: 'partial' };
          if (rec.correct) return { kind: 'correct' };
          return { kind: 'wrong' };
        }
        if (rec.picked && rec.picked.length > 0) return { kind: 'picked' };
        return { kind: 'untouched' };
      });
      const interactive = opts.interactive !== false;
      const currentGlobal = opts.currentGlobal != null ? opts.currentGlobal : idx;
      const openMap = getOpenExams();

      let offset = 0;
      return exams.map((grp, ei) => {
        const start = offset;
        const end = offset + grp.questions.length;
        const isCurrentExam = (currentGlobal >= start && currentGlobal < end);
        const isOpen = isCurrentExam || !!openMap[ei];
        let answered = 0, correct = 0, picked = 0;
        const chips = grp.questions.map((qq, j) => {
          const qIdx = start + j;
          const st = chipState(qIdx);
          let cls = 'q-chip';
          if (qIdx === currentGlobal) cls += ' current';
          if (st.kind === 'correct')      { cls += ' correct'; answered++; correct++; }
          else if (st.kind === 'partial') { cls += ' partial'; answered++; }
          else if (st.kind === 'wrong')   { cls += ' wrong';   answered++; }
          else if (st.kind === 'unknown') { cls += ' picked';  answered++; }
          else if (st.kind === 'picked')  { cls += ' picked';  picked++; }
          if (st.flagged) cls += ' flagged';
          if (filterOn() && !filterSet.has(qIdx)) cls += ' out';
          const idAttr = interactive ? `data-idx="${qIdx}"` : '';
          return `<div class="${cls}" ${idAttr} title="${escapeHtml('Q' + qq.qn + (qq.topic ? ' — ' + qq.topic : ''))}">${qq.qn}</div>`;
        }).join('');
        offset = end;
        const examLink = grp.url ? `<a href="${escapeHtml(grp.url)}" target="_blank" rel="noopener" title="Open original on e-qe.online">↗</a>` : '';
        const stats = `<span class="stats">${answered}/${grp.questions.length}${correct ? ' · <b>' + correct + '✓</b>' : ''}${picked ? ' · ' + picked + '◔' : ''} ${examLink}</span>`;
        return `
          <div class="exam-group ${isOpen ? '' : 'collapsed'}" data-exam-idx="${ei}">
            <div class="exam-name ${isCurrentExam ? 'current' : ''}" role="${isCurrentExam ? 'heading' : 'button'}" aria-expanded="${isOpen}" tabindex="${isCurrentExam ? '-1' : '0'}">
              <span class="chev" aria-hidden="true">▾</span>
              <span class="name" title="${escapeHtml(grp.name)}">${escapeHtml(grp.name)}</span>
              ${stats}
            </div>
            <div class="q-list">${chips}</div>
          </div>
        `;
      }).join('');
    }

    // Hook up the exam-name toggle clicks. Call from every render that builds a sidebar.
    function wireSidebarToggles(rootEl) {
      rootEl.querySelectorAll('.exam-group').forEach(grp => {
        const head = grp.querySelector('.exam-name');
        if (!head) return;
        const toggle = (e) => {
          if (e && e.target.closest('a')) return;            // ↗ link → open tab
          if (head.classList.contains('current')) return;     // current is forced open
          if (e) { e.preventDefault(); e.stopPropagation(); }
          const ei = parseInt(grp.dataset.examIdx, 10);
          const collapsing = !grp.classList.contains('collapsed');
          grp.classList.toggle('collapsed');
          head.setAttribute('aria-expanded', String(!collapsing));
          setExamOpen(ei, !collapsing);
        };
        head.addEventListener('click', toggle);
        head.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') toggle(e);
        });
      });
    }

    function render() {
      // Exam mode looks like the printed paper: white page, black text.
      document.documentElement.classList.toggle('exam-paper', viewMode.startsWith('exam'));
      if (viewMode === 'exam-pick')   return renderExamPicker();
      if (viewMode === 'exam-run')    return renderExamRun();
      if (viewMode === 'exam-review') return renderExamReview();
      renderTraining();
    }

    function renderTraining() {
      loadCurrentAnswer();
      // Start the per-question timer the first time a new question is shown
      // (re-renders from toggling options keep the same clock).
      if (shownIdx !== idx) { shownIdx = idx; shownAt = Date.now(); }
      const q = currentQ();
      const total = questions.length;
      const sidebarHtml = buildSidebarHtml();

      const optionsHtml = (q.options || []).map((o) => {
        const isPicked = picked.has(o.letter);
        const isCorrect = keyFor(q, [...picked]).includes(o.letter);
        let cls = 'opt';
        if (!checked && isPicked) cls += ' selected';
        if (checked) {
          if (isCorrect && isPicked) cls += ' correct';
          else if (!isCorrect && isPicked) cls += ' wrong';
          else if (isCorrect && !isPicked) cls += ' missed';
        }
        return `
          <div class="${cls}" data-letter="${o.letter}">
            <div class="letter">${o.letter}</div>
            <div class="text">${escapeHtml(o.text)}</div>
          </div>
        `;
      }).join('');

      const correctCount = Object.values(answers).filter(a => a.checked && a.correct).length;
      const answeredCount = Object.values(answers).filter(a => a.checked).length;
      const pct = total ? (answeredCount / total) * 100 : 0;

      const correctLetters = (q.correct && q.correct.length) ? keyText(q) : '—';
      // Estimate badge for questions with no official key (Correction probable).
      const probTag = (q.isProbable ? ` <span class="prob-tag" title="Réponse estimée — pas de correction officielle">≈ probable</span>` : '');
      let feedback = '';
      if (checked) {
        const ev = evaluate();
        if (ev.unknown) {
          feedback = `<div class="feedback show">No official correction recorded for this question.<small>Choices revealed only · select an answer and try the next one.</small></div>`;
        } else if (ev.correct) {
          feedback = `<div class="feedback show ok">✓ Correct! (${correctLetters})${probTag}<small>${escapeHtml(q.exam)} — Q${q.qn}</small></div>`;
        } else if (ev.partial) {
          feedback = `<div class="feedback show partial">~ Partial. Right answer(s): ${correctLetters}${probTag}<small>${escapeHtml(q.exam)} — Q${q.qn}</small></div>`;
        } else {
          feedback = `<div class="feedback show bad">✗ Incorrect. Right answer(s): ${correctLetters}${probTag}<small>${escapeHtml(q.exam)} — Q${q.qn}</small></div>`;
        }
      }

      root.innerHTML = `
        <div class="viewer ${cfg.sidebarHidden ? 'no-sidebar' : ''}">
          ${cfg.sidebarHidden ? '' : `
            <aside class="sidebar">
              <h3>${escapeHtml(module.name)}</h3>
              ${sidebarHtml}
            </aside>
          `}
          <div class="qpane">
            <div class="qhead">
              <div class="qmeta">Q <b>${idx + 1}</b> / ${total} · ${answeredCount} answered · ${correctCount}✓</div>
              <div class="qexam">${escapeHtml(q.exam)}</div>
              ${q.topic ? `<div class="qtopic">${escapeHtml(q.topic)}</div>` : ''}
            </div>
            ${filterBarHtml()}
            ${annulBannerHtml(q, checked)}
            <div class="qtext">${escapeHtml(q.text)}</div>
            <div class="options">${optionsHtml}</div>
            <div class="controls">
              <div class="ctl-nav">
                <button id="btn-prev" title="Prev (← / P / K)">‹ Prev</button>
                <button id="btn-check" class="primary" title="${checked ? 'Next (Space / Enter)' : 'Check (Space / Enter)'}">${checked ? 'Next ›' : 'Check'}</button>
                <button id="btn-next" class="${checked ? 'is-dup' : ''}" title="Next (→ / N / J)"${checked ? ' aria-hidden="true" tabindex="-1"' : ''}>Next ›</button>
              </div>
              <div class="ctl-more">
                <button id="btn-reset" title="Reset (R)">Reset</button>
                <button id="btn-toggle-side" title="Sidebar (H)">${cfg.sidebarHidden ? '☰ Show' : '☰ Hide'}</button>
                <button id="btn-auto" class="${cfg.autoAdvance ? 'active' : ''}" title="Auto-advance (A)">${cfg.autoAdvance ? '⏸ Auto' : '▶ Auto'}</button>
                ${focusBtnHtml()}
                <button id="btn-loadout" title="Loadout (T)">${preset.emoji} ${preset.q}/${preset.a}</button>
                <button id="btn-mod" title="Module switcher (M)">📚</button>
                <button id="btn-lessons" class="${filterList ? 'active' : ''}" title="Filtrer par cours (C)">🏷${filterList ? ' ' + filterList.length : ''}</button>
                ${hasCoursLinks(lessonInfo) ? '<button id="btn-cours" title="Ouvrir le cours de cette question (Google Drive)">📄 Cours</button>' : ''}
              </div>
              <div class="progress" title="${answeredCount}/${total}"><span style="width:${pct}%"></span></div>
            </div>
            ${feedback}
            ${checked && hasCoursLinks(lessonInfo) ? `<button type="button" class="cp-revise" id="btn-cours-fb">📄 Revoir le cours${coursLabel(qKeys[idx]) ? ' : ' + escapeHtml(coursLabel(qKeys[idx])) : ''}</button>` : ''}
          </div>
        </div>
      `;

      // Wire up controls
      root.querySelectorAll('.opt').forEach(el => {
        el.addEventListener('click', () => toggle(el.dataset.letter));
      });
      root.querySelector('#btn-prev').addEventListener('click', prev);
      root.querySelector('#btn-next').addEventListener('click', next);
      root.querySelector('#btn-check').addEventListener('click', spaceAction);
      root.querySelector('#btn-reset').addEventListener('click', () => resetFromButton('Reset'));
      root.querySelector('#btn-toggle-side').addEventListener('click', toggleSidebar);
      root.querySelector('#btn-focus').addEventListener('click', toggleFocus);
      root.querySelector('#btn-auto').addEventListener('click', toggleAuto);
      root.querySelector('#btn-loadout').addEventListener('click', cyclePreset);
      root.querySelector('#btn-mod').addEventListener('click', showModuleSwitcher);
      root.querySelector('#btn-lessons').addEventListener('click', showLessonFilter);
      const openCours = () => openCoursPanel(lessonInfo, qKeys[idx], module.name);
      root.querySelector('#btn-cours')?.addEventListener('click', openCours);
      root.querySelector('#btn-cours-fb')?.addEventListener('click', openCours);
      const fbar = root.querySelector('.lf-bar');
      if (fbar) {
        fbar.querySelector('.lf-bar-edit').addEventListener('click', showLessonFilter);
        fbar.querySelector('.lf-bar-clear').addEventListener('click', () => setLessonFilter([]));
      }

      root.querySelectorAll('.q-chip').forEach(el => {
        el.addEventListener('click', () => { gotoIdx(parseInt(el.dataset.idx, 10)); });
      });
      wireSidebarToggles(root);

      // Restart the countdown only when the question/phase changed (not on
      // option-toggle re-renders).
      syncTimer();
    }

    // ===== Exam mode helpers =====
    function enterExam(ei) {
      // Make sure any stale training-mode auto-advance timer is invalidated
      // before we switch view modes.
      stopTimer(); hideIsland();
      activeExamIdx = ei;
      const sess = examSession(ei);
      viewMode = sess.submitted ? 'exam-review' : 'exam-run';
      const start = examStarts[ei];
      const localCur = Math.max(0, Math.min(exams[ei].questions.length - 1, sess.cur || 0));
      idx = start + localCur;
      if (!sess.submitted && (!sess.startedAt)) {
        sess.startedAt = Date.now();
        saveExamSession(ei, sess);
      }
      runFrom = sess.submitted ? 0 : Date.now();
      try {
        const u = new URL(location.href);
        u.searchParams.set('exam', String(ei));
        history.replaceState(null, '', u);
      } catch {}
      render();
    }
    function exitExam() {
      bankExamTime(); runFrom = 0;       // ⏸ pause: the clock stops until the exam is reopened
      viewMode = 'exam-pick';
      activeExamIdx = null;
      stopExamTimer();
      try {
        const u = new URL(location.href);
        u.searchParams.delete('exam');
        history.replaceState(null, '', u);
      } catch {}
      render();
    }
    function submitExam(prefix) {
      if (activeExamIdx == null) return;
      const ei = activeExamIdx;
      bankExamTime(); runFrom = 0;
      const sess = examSession(ei);
      sess.submitted = true;
      sess.submittedAt = Date.now();
      sess.durationSec = Math.max(1, Math.round(Math.min(sess.usedMs || 0, EXAM_MS) / 1000));
      saveExamSession(ei, sess);
      // Feed the streak/trend: count each answered (non-skipped) question once.
      const grp = exams[ei];
      const perQMs = Math.round((sess.durationSec * 1000) / Math.max(1, grp.questions.length));
      for (let j = 0; j < grp.questions.length; j++) {
        const ev = evaluateExamLocal(ei, j);
        if (ev.kind === 'skipped') continue;
        logActivity(ev.kind === 'correct', perQMs);
      }
      recordExamResults(ei, sess);
      // FMPM barème: note /20, validation at ≥ 10/20 (e.g. ≥ 30/50 correct).
      const sc = examScore(ei);
      const rv = examRuleVerdict(ei);
      const detail = rv.split ? ' · ' + rv.parts.map(p => `${p.name} ${p.correct}/${p.n}`).join(' · ') : ` (${sc.correct}/${sc.total})`;
      const icon = { val: '✅', elem: '🟠', comp: '🟠', fail: '❌' }[rv.overall];
      toast(`${prefix || ''}${icon} ${grp.name} — ${RULE_LABEL[rv.overall]} — ${rv.note.toFixed(2)}/20${detail}`, rv.overall === 'val' && !prefix ? 'ok' : 'warn');
      viewMode = 'exam-review';
      stopExamTimer();
      reviewFilter = 'all';
      render();
    }
    function restartExam(ei) {
      LS.del(`exam.${module.slug}.${ei}`);
      enterExam(ei);
    }

    // Two-click confirm for the ↻ button on each picker tile. Just wipes that
    // exam's session and re-renders the picker so the status flips back to "Not started".
    let tileResetPendingEi = null, tileResetT = null;
    function tryResetExamTile(ei, srcBtn) {
      if (tileResetPendingEi === ei) {
        clearTimeout(tileResetT);
        tileResetPendingEi = null;
        resetExamProgress(module.slug, ei, examStarts[ei], exams[ei].questions.length);
        toast(`🔄 ${exams[ei].name} — exam progress wiped`, 'ok');
        if (viewMode === 'exam-pick') render();
      } else {
        tileResetPendingEi = ei;
        toast(`⚠️ Click ↻ again to wipe "${exams[ei].name}"`, 'warn');
        if (srcBtn) {
          srcBtn.classList.add('armed');
          setTimeout(() => srcBtn.classList.remove('armed'), 2000);
        }
        tileResetT = setTimeout(() => { tileResetPendingEi = null; }, 2000);
      }
    }
    function evaluateExamLocal(ei, localIdx) {
      const sess = examSession(ei);
      const grp = exams[ei];
      const q = grp.questions[localIdx];
      const got = sess.picked[localIdx] || [];
      const correct = keyFor(q, got);
      if (correct.length === 0) return { kind: got.length ? 'unknown' : 'skipped' };
      if (got.length === 0) return { kind: 'skipped' };
      const setG = new Set(got), setC = new Set(correct);
      let allRight = true, anyWrong = false;
      for (const c of setC) if (!setG.has(c)) allRight = false;
      for (const g of setG) if (!setC.has(g)) { anyWrong = true; allRight = false; }
      if (allRight && !anyWrong) return { kind: 'correct' };
      if (!anyWrong) return { kind: 'partial' };
      return { kind: 'wrong' };
    }
    // Safe percentage helper — guards against empty exam groups (a hand-edited
    // .txt could yield an exam with 0 questions, which would otherwise show NaN%).
    function pctOf(n, d) { return d > 0 ? Math.round((n / d) * 100) : 0; }
    function examScore(ei) {
      const grp = exams[ei];
      let correct = 0, partial = 0, wrong = 0, skipped = 0, unknown = 0;
      for (let j = 0; j < grp.questions.length; j++) {
        const ev = evaluateExamLocal(ei, j);
        if (ev.kind === 'correct') correct++;
        else if (ev.kind === 'partial') partial++;
        else if (ev.kind === 'wrong') wrong++;
        else if (ev.kind === 'skipped') skipped++;
        else if (ev.kind === 'unknown') unknown++;
      }
      return { correct, partial, wrong, skipped, unknown, total: grp.questions.length };
    }

    // ===== FMPM validation rules (docs/validation: "La réforme médicale") =====
    // Élément de module (sous-module) note = the official barème on its own
    // questions (elementGrade). It cannot be acquired below 7/20, and elements
    // never compensate each other.
    // Module note = the official barème for a single paper; for a paper split
    // into elements (assets/modules.js `exam.subs`), the mean of the element
    // notes weighted by their number of questions (règlement FMPM, art. 27).
    //   validé       : module ≥ 10 and every element ≥ 7
    //   élément(s)   : module ≥ 10 but an element < 7 → only it is retaken
    //   compensable  : 7 ≤ module < 10, every element ≥ 7 (needs a yearly
    //                  average ≥ 10, at most 2 modules)
    //   rattrapage   : anything else
    // Each question goes to its element on the real paper (lessonInfo.el), else
    // to the sous-module of its first classified cours; the thresholds of an
    // element are those of the number of questions it has in this paper.
    const VAL20 = RULE_VAL20, ELIM20 = RULE_ELIM20;
    const examRule = module.exam || {};
    const ruleSplit = !!(examRule.subs && lessonInfo);
    function ruleSubOf(qIdx) {
      const q = questions[qIdx];
      const elG = lessonInfo.el && lessonInfo.el[q.exam + '#' + q.qn];   // element on the real paper
      const gk = elG != null ? 'g' + elG : qKeys[qIdx].find(k => k[0] === 'g');
      if (!gk) return -1;
      const gName = lessonInfo.groups[parseInt(gk.slice(1), 10)];
      return examRule.subs.findIndex(s => (s.groups || [s.name]).includes(gName));
    }
    function examRuleVerdict(ei) {
      const grp = exams[ei], start = examStarts[ei];
      const sc = examScore(ei);
      let parts = [], unassigned = 0, note;
      if (ruleSplit) {
        parts = examRule.subs.map(d => ({ name: d.name, n: 0, correct: 0 }));
        for (let j = 0; j < grp.questions.length; j++) {
          const kind = evaluateExamLocal(ei, j).kind;
          const si = ruleSubOf(start + j);
          if (si < 0) { unassigned++; continue; }
          parts[si].n++;
          if (kind === 'correct') parts[si].correct++;
        }
        parts = parts.filter(p => p.n > 0);
        parts.forEach(p => {
          p.note = elementGrade(p.correct, p.n);
          p.needVal = elementNeed(p.n, VAL20);
          p.needComp = elementNeed(p.n, ELIM20);
          p.sign = BAREME[p.n] ? '≥' : '≈';
          p.status = p.note >= VAL20 ? 'val' : p.note >= ELIM20 ? 'comp' : 'fail';
        });
        const nn = parts.reduce((a, p) => a + p.n, 0);
        note = nn ? Math.round(100 * parts.reduce((a, p) => a + p.note * p.n, 0) / nn) / 100 : 0;
      } else {
        note = examGrade(sc.correct, sc.total);
      }
      const elim = parts.filter(p => p.status === 'fail');
      const overall = note >= VAL20 ? (elim.length ? 'elem' : 'val')
        : (note >= ELIM20 && !elim.length ? 'comp' : 'fail');
      return {
        parts, overall, note, unassigned, split: ruleSplit && parts.length > 0, elim,
        needVal: examGradeThreshold(sc.total, VAL20), needComp: examGradeThreshold(sc.total, ELIM20),
      };
    }
    const RULE_LABEL = { val: 'validé', elem: 'élément à repasser', comp: 'compensable', fail: 'rattrapage' };
    const PART_LABEL = { val: '≥ 10', comp: '7 – 10', fail: '< 7 éliminatoire' };

    // One line under the picker title: what this module's paper needs.
    function examRuleInfoHtml() {
      const rows = moduleRuleRows(module);
      const relRoot = /\/modules\//.test(location.pathname) ? '../' : '';
      const link = `<a href="${relRoot}validation.html#${encodeURIComponent(module.slug)}">Règles de validation ›</a>`;
      if (rows[0].split) {
        const parts = rows.map(r => `<b>${escapeHtml(r.name)}</b>${r.nq ? ` (${escapeHtml(r.nq)} Q)` : ''} ${r.sign} ${escapeHtml(r.val)} · non élim. ${r.sign} ${escapeHtml(r.comp)}`).join(' &nbsp;|&nbsp; ');
        return `<div class="exam-rule-info">⚖️ ${rows.length} éléments, chacun noté sur 20 au barème FMPM : ${parts}. Module validé à ≥ 10/20 avec chaque élément ≥ 7/20 ; compensable entre 7 et 10. ${link}</div>`;
      }
      const r = rows[0];
      return `<div class="exam-rule-info">⚖️ Épreuve unique au barème FMPM : <b>validation</b> ≥ 10/20 (${escapeHtml(r.val)}/${escapeHtml(r.nq)}) · <b>compensable</b> ≥ 7/20 (${escapeHtml(r.comp)}/${escapeHtml(r.nq)}, si moyenne annuelle ≥ 10) · en dessous : rattrapage. ${link}</div>`;
    }

    function renderExamPicker() {
      stopTimer(); hideIsland();
      const tiles = exams.map((grp, ei) => {
        const sess = examSession(ei);
        const picks = Object.keys(sess.picked || {}).length;
        let status = '', statusCls = 'fresh';
        if (sess.submitted) {
          const s = examScore(ei);
          const rv = examRuleVerdict(ei);
          status = `✓ ${s.correct}/${s.total} (${pctOf(s.correct, s.total)}%)${rv ? ' · ' + RULE_LABEL[rv.overall] : ''}`;
          statusCls = 'done';
        } else if (picks > 0) {
          status = `… ${picks}/${grp.questions.length} answered (in progress)`;
          statusCls = 'draft';
        } else {
          status = 'Not started';
        }
        const pct = sess.submitted ? pctOf(examScore(ei).correct, grp.questions.length) : pctOf(picks, grp.questions.length);
        const showReset = (picks > 0 || sess.submitted);
        return `
          <div class="exam-tile" data-ei="${ei}" role="button" tabindex="0">
            <span class="num">${ei < 9 ? ei + 1 : ''}</span>
            ${showReset ? `<button class="tile-reset" type="button" data-ei="${ei}" title="Reset this exam's progress (click twice)" aria-label="Reset exam">↻</button>` : ''}
            <div class="name">${escapeHtml(grp.name)}</div>
            <div class="meta">${grp.questions.length} questions${grp.url ? ' · <a class="src-link" href="' + escapeHtml(grp.url) + '" target="_blank" rel="noopener" title="Source">↗</a>' : ''}</div>
            <div class="status ${statusCls}">${status}</div>
            <div class="progress"><span style="width:${pct}%"></span></div>
          </div>
        `;
      }).join('');
      root.innerHTML = `
        <div class="exam-picker">
          <div class="head">
            <h2>📝 Exam Mode — ${escapeHtml(module.name)}</h2>
            <p>Pick an exam to take. You'll answer every question in one sitting, with no feedback. Submit at the end to see the full correction.</p>
            <p>⏱ <b>60 minutes</b>, comme l'épreuve papier : le chrono démarre à l'ouverture, ⏸ Exit le met en pause, et à 0 la copie est ramassée (soumise) automatiquement.</p>
            ${examRuleInfoHtml()}
            <div class="hint">
              <kbd>1</kbd>–<kbd>9</kbd> open · <kbd>↑↓←→</kbd> focus · <kbd>Enter</kbd> start ·
              <kbd>Esc</kbd> / <kbd>0</kbd> dashboard ·
              <button id="btn-mode-switch" style="margin-left:8px;">Switch to Training mode</button>
            </div>
          </div>
          <div class="exam-list" id="exam-list">${tiles}</div>
        </div>
      `;
      const list = root.querySelector('#exam-list');
      list.querySelectorAll('.exam-tile').forEach(t => {
        t.addEventListener('click', (e) => {
          if (e.target.closest('a.src-link')) return;           // ↗ link → open tab, stop here
          if (e.target.closest('.tile-reset')) return;          // ↻ → handled below
          enterExam(parseInt(t.dataset.ei, 10));
        });
        t.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            enterExam(parseInt(t.dataset.ei, 10));
          }
        });
      });
      list.querySelectorAll('.tile-reset').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          tryResetExamTile(parseInt(btn.dataset.ei, 10), btn);
        });
      });
      root.querySelector('#btn-mode-switch').addEventListener('click', () => {
        setMode('training');
        location.href = location.pathname;
      });
      // Reapply the keyboard focus cursor after a re-render (e.g. a tile reset).
      if (examPickFocus >= 0) focusExamTile(examPickFocus);
    }

    // Move the keyboard focus cursor among the exam-picker tiles (mirrors the
    // dashboard's focusCardByIdx). Arrow keys drive this; Enter opens the tile.
    function focusExamTile(i) {
      const tiles = [...root.querySelectorAll('.exam-tile')];
      root.querySelectorAll('.exam-tile.focused').forEach(t => t.classList.remove('focused'));
      if (tiles.length === 0) { examPickFocus = -1; return; }
      examPickFocus = Math.max(0, Math.min(i, tiles.length - 1));
      const tile = tiles[examPickFocus];
      tile.classList.add('focused');
      tile.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function startExamTimer() {
      stopExamTimer();
      examTimerH = setInterval(() => {
        if (viewMode !== 'exam-run' || activeExamIdx == null) return;
        const sess = examSession(activeExamIdx);
        const left = EXAM_MS - examUsedMs(sess);
        if (left <= 0) {
          stopExamTimer();
          submitExam('⏰ 60 min écoulées — copie ramassée · ');
          return;
        }
        if (++examTick % 5 === 0) bankExamTime();
        const banner = document.getElementById('exam-banner-timer');
        if (banner) {
          banner.textContent = clockText(left);
          banner.className = 'timer ' + clockCls(left);
        }
      }, 1000);
    }
    function stopExamTimer() {
      if (examTimerH) { clearInterval(examTimerH); examTimerH = null; }
    }

    function renderExamRun() {
      const ei = activeExamIdx;
      const grp = exams[ei];
      const start = examStarts[ei];
      const total = grp.questions.length;
      const localIdx = idx - start;
      const q = grp.questions[localIdx];
      const sess = examSession(ei);
      const sessPicked = sess.picked[localIdx] || [];
      picked = new Set(sessPicked);
      checked = false;
      phase = 'question';   // exam has no answer phase — the countdown always times the question

      const sidebarHtml = buildSidebarHtml({
        chipState: (qIdx) => {
          if (qIdx < start || qIdx >= start + total) {
            return { kind: 'untouched', dim: true };
          }
          const li = qIdx - start;
          const p = sess.picked[li];
          if (p && p.length > 0) return { kind: 'picked' };
          return { kind: 'untouched' };
        },
        currentGlobal: idx,
      });

      const optionsHtml = (q.options || []).map((o) => {
        const isPicked = picked.has(o.letter);
        let cls = 'opt';
        if (isPicked) cls += ' selected';
        return `
          <div class="${cls}" data-letter="${o.letter}">
            <div class="letter">${o.letter}</div>
            <div class="text">${escapeHtml(o.text)}</div>
          </div>
        `;
      }).join('');

      const answered = Object.keys(sess.picked || {}).filter(k => (sess.picked[k] || []).length > 0).length;
      const pct = total ? (answered / total) * 100 : 0;
      const leftMs = EXAM_MS - examUsedMs(sess);

      root.innerHTML = `
        <div class="viewer ${cfg.sidebarHidden ? 'no-sidebar' : ''}">
          ${cfg.sidebarHidden ? '' : `
            <aside class="sidebar">
              <h3>${escapeHtml(module.name)}</h3>
              ${sidebarHtml}
            </aside>
          `}
          <div class="qpane">
            <div class="exam-banner">
              <span class="dot"></span>
              <span class="label">EXAM</span>
              <span>${escapeHtml(grp.name)} · Q ${localIdx + 1}/${total} · ${answered} answered</span>
              <span class="timer ${clockCls(leftMs)}" id="exam-banner-timer" title="Temps restant — 60 min comme l'épreuve papier ; ⏸ Exit met le chrono en pause">${clockText(leftMs)}</span>
            </div>
            <div class="qhead">
              <div class="qmeta">Q <b>${q.qn}</b> / ${total}</div>
              ${q.topic ? `<div class="qtopic">${escapeHtml(q.topic)}</div>` : ''}
            </div>
            ${annulBannerHtml(q)}
            <div class="qtext">${escapeHtml(q.text)}</div>
            <div class="options">${optionsHtml}</div>
            <div class="controls">
              <div class="ctl-nav">
                <button id="btn-prev" title="Prev (← / K)">‹ Prev</button>
                <button id="btn-next" title="Next (→ / N / J / Space / Enter)">Next ›</button>
              </div>
              <div class="ctl-more">
                <button id="btn-reset" title="Reset (R)">Clear</button>
                <button id="btn-toggle-side" title="Sidebar (H)">${cfg.sidebarHidden ? '☰ Show' : '☰ Hide'}</button>
                ${focusBtnHtml()}
                <button id="btn-exit-exam" title="Pause & exit (Esc)">⏸ Exit</button>
                <button id="btn-submit" class="primary" title="Submit exam (press twice)">Submit ▶</button>
              </div>
              <div class="progress" title="${answered}/${total} answered"><span style="width:${pct}%"></span></div>
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll('.opt').forEach(el => {
        el.addEventListener('click', () => toggle(el.dataset.letter));
      });
      root.querySelector('#btn-prev').addEventListener('click', prev);
      root.querySelector('#btn-next').addEventListener('click', next);
      root.querySelector('#btn-reset').addEventListener('click', () => resetFromButton('Clear'));
      root.querySelector('#btn-toggle-side').addEventListener('click', toggleSidebar);
      root.querySelector('#btn-focus').addEventListener('click', toggleFocus);
      root.querySelector('#btn-exit-exam').addEventListener('click', exitExam);
      root.querySelector('#btn-submit').addEventListener('click', tryConfirmSubmit);
      root.querySelectorAll('.q-chip[data-idx]').forEach(el => {
        el.addEventListener('click', () => { gotoIdx(parseInt(el.dataset.idx, 10)); });
      });
      wireSidebarToggles(root);
      startExamTimer();
      // Per-question auto-advance countdown: resets on every navigation (manual
      // or auto), but not when merely picking an option (same idx → no restart).
      syncTimer();
    }

    function tryConfirmSubmit() {
      if (submitConfirm) {
        clearTimeout(submitConfirmT); submitConfirm = false;
        submitExam();
      } else {
        submitConfirm = true;
        const ei = activeExamIdx;
        const sess = examSession(ei);
        const total = exams[ei].questions.length;
        const answered = Object.keys(sess.picked || {}).filter(k => (sess.picked[k] || []).length > 0).length;
        const left = total - answered;
        toast(`📝 Press Submit again to lock in (${left} unanswered)`, left > 0 ? 'warn' : 'ok');
        submitConfirmT = setTimeout(() => { submitConfirm = false; }, 3000);
      }
    }

    function renderExamReview() {
      stopTimer(); hideIsland(); stopExamTimer();
      const ei = activeExamIdx;
      const grp = exams[ei];
      const start = examStarts[ei];
      const sess = examSession(ei);
      const s = examScore(ei);
      const score100 = pctOf(s.correct, s.total);
      const dur = sess.durationSec || 0;
      const durM = Math.floor(dur / 60), durS = String(dur % 60).padStart(2, '0');
      const scoreCls = score100 >= 70 ? 'good' : score100 >= 50 ? 'mid' : 'bad';
      // FMPM verdict (validé / élément / compensable / rattrapage) + bubble-sheet correction.
      const rv = examRuleVerdict(ei);
      const verdictCls = { val: 'ok', elem: 'comp', comp: 'comp', fail: 'no' }[rv.overall];
      const answerSheetHtml = buildExamAnswerSheet(grp, sess, {
        module: module.name,
        niveau: (module.sem || '').toUpperCase(),
        session: grp.name,
      });
      const f2 = (x) => x.toFixed(2);
      const names = (ps) => ps.map(p => escapeHtml(p.name)).join(', ');
      const why = {
        val: `Note ≥ 10/20${rv.split ? ' et aucun élément sous 7/20' : ''} : module acquis.`,
        elem: `Note du module ≥ 10/20 mais ${names(rv.elim)} &lt; 7/20 (éliminatoire) : seul cet élément se repasse au rattrapage.`,
        comp: `7 ≤ note &lt; 10 : module compensable si la moyenne générale de l’année est ≥ 10/20 (2 modules compensés au maximum). Sinon rattrapage.`,
        fail: rv.note < ELIM20
          ? `Note &lt; 7/20 : pas de compensation possible, module à repasser au rattrapage.`
          : `Note &lt; 10/20 avec ${names(rv.elim)} &lt; 7/20 : pas de compensation, module à repasser au rattrapage.`,
      }[rv.overall];
      const missVal = Math.max(0, rv.needVal - s.correct);
      const scoreLine = rv.split
        ? `${s.correct}/${s.total} bonnes réponses · note du module = moyenne des éléments pondérée par leur nombre de questions`
        : `${s.correct}/${s.total} bonnes réponses · validation ≥ ${rv.needVal}/${s.total} (10/20) · compensation ≥ ${rv.needComp}/${s.total} (7/20)${missVal ? ` · il manque ${missVal} pour valider` : ''}`;
      const ruleRow = (p) => {
        const missV = Math.max(0, p.needVal - p.correct);
        return `<tr class="${p.status}">
            <td class="er-name">${escapeHtml(p.name)}</td>
            <td class="er-num"><b>${p.correct}</b>/${p.n}</td>
            <td class="er-num">${f2(p.note)}</td>
            <td class="er-num">${p.sign} ${p.needVal}</td>
            <td class="er-num">${p.sign} ${p.needComp}</td>
            <td><span class="er-chip ${p.status}">${PART_LABEL[p.status]}</span>${missV ? ` <small>· manque ${missV}</small>` : ''}</td>
          </tr>`;
      };
      const rulesHtml = !rv.split ? '' : `
            <table class="exam-rules">
              <thead><tr><th>Élément</th><th>Bonnes</th><th>/20</th><th>Valid. 10</th><th>Élim. 7</th><th></th></tr></thead>
              <tbody>${rv.parts.map(ruleRow).join('')}</tbody>
            </table>
            <div class="ev-note">Élément de chaque question = sa partie dans l’épreuve (annales), à défaut le sous-module de son cours ; seuils du barème FMPM pour son nombre de questions dans cette épreuve.${rv.parts.some(p => p.sign === '≈') ? ' ' + RULE_APPROX : ''}${rv.unassigned ? ` ${rv.unassigned} question(s) sans élément, non comptée(s).` : ''}</div>`;
      const verdictWord = { val: 'module validé', elem: 'élément à repasser', comp: 'module compensable', fail: 'non validé — rattrapage' }[rv.overall];
      const verdictIcon = { ok: '✅ ', comp: '🟠 ', no: '❌ ' }[verdictCls];
      const relRoot = /\/modules\//.test(location.pathname) ? '../' : '';
      const verdictHtml = `
        <div class="exam-verdict ${verdictCls}">
          <div class="ev-grade">${f2(rv.note)}<small>/20</small></div>
          <div class="ev-main">
            <div class="ev-title">${verdictIcon}${escapeHtml(grp.name)} — ${verdictWord}</div>
            <div class="ev-sub">${scoreLine}</div>
            <div class="ev-why">${why} <a href="${relRoot}validation.html#${encodeURIComponent(module.slug)}">Règles de validation ›</a></div>
            ${rulesHtml}
          </div>
        </div>`;

      const inExam = (idx >= start && idx < start + grp.questions.length);
      const sidebarHtml = buildSidebarHtml({
        chipState: (qIdx) => {
          if (qIdx < start || qIdx >= start + grp.questions.length) return { kind: 'untouched' };
          const li = qIdx - start;
          const ev = evaluateExamLocal(ei, li);
          if (ev.kind === 'skipped') return { kind: 'untouched' };
          return { kind: ev.kind };
        },
        currentGlobal: inExam ? idx : -1,
      });

      const items = grp.questions.map((q, j) => {
        const ev = evaluateExamLocal(ei, j);
        const picks = new Set(sess.picked[j] || []);
        const correctSet = new Set(keyFor(q, [...picks]));
        let verdict = ev.kind;
        const optsHtml = (q.options || []).map(o => {
          let cls = 'ri-opt';
          const isC = correctSet.has(o.letter);
          const isP = picks.has(o.letter);
          if (isC && isP) cls += ' picked-correct';
          else if (!isC && isP) cls += ' picked-wrong';
          else if (isC && !isP) cls += ' correct missed';
          return `<div class="${cls}"><span class="letter">${o.letter}</span><span>${escapeHtml(o.text)}</span></div>`;
        }).join('');
        return `
          <div class="review-item ${verdict}" data-verdict="${verdict}" data-local="${j}">
            <div class="ri-head">
              <span class="qn">Q${q.qn}</span>
              <span class="verdict ${verdict}">${verdictLabel(verdict)}</span>
              <span class="ri-spacer"></span>
              ${q.topic ? `<span class="topic">${escapeHtml(q.topic)}</span>` : ''}
              <button class="ri-copy" type="button" title="Copier le prompt de correction (énoncé + ma réponse + correction officielle)">📋 Copier</button>
              ${hasCoursLinks(lessonInfo) ? '<button class="ri-cours" type="button" title="Ouvrir le cours de cette question (Google Drive)">📄 Cours</button>' : ''}
            </div>
            ${annulBannerHtml(q, true)}
            <div class="ri-q">${escapeHtml(q.text)}</div>
            <div class="ri-opts">${optsHtml}</div>
          </div>
        `;
      }).join('');

      // Footer nav — jump straight from this correction to the previous / next
      // exam (mirrors clicking its picker tile: shows that exam's correction if
      // already taken, otherwise starts it). Only shown when there's more than
      // one exam to move between. This footer is exclusive to exam-review.
      const prevEi = ei - 1, nextEi = ei + 1;
      const hasPrev = prevEi >= 0, hasNext = nextEi < exams.length;
      const navHtml = exams.length <= 1 ? '' : `
        <div class="review-nav">
          <button id="btn-prev-exam" class="rn-btn rn-prev" type="button" ${hasPrev ? '' : 'disabled'}
            title="${hasPrev ? 'Previous exam: ' + escapeHtml(exams[prevEi].name) : 'This is the first exam'}">
            <span class="rn-dir">‹ Previous exam <kbd>[</kbd></span>
            <span class="rn-name">${hasPrev ? escapeHtml(exams[prevEi].name) : '—'}</span>
          </button>
          <span class="rn-pos">Exam ${ei + 1} / ${exams.length}</span>
          <button id="btn-next-exam" class="rn-btn rn-next" type="button" ${hasNext ? '' : 'disabled'}
            title="${hasNext ? 'Next exam: ' + escapeHtml(exams[nextEi].name) : 'This is the last exam'}">
            <span class="rn-dir"><kbd>]</kbd> Next exam ›</span>
            <span class="rn-name">${hasNext ? escapeHtml(exams[nextEi].name) : '—'}</span>
          </button>
        </div>
      `;

      root.innerHTML = `
        <div class="viewer ${cfg.sidebarHidden ? 'no-sidebar' : ''}">
          ${cfg.sidebarHidden ? '' : `
            <aside class="sidebar">
              <h3>${escapeHtml(module.name)}</h3>
              ${sidebarHtml}
            </aside>
          `}
          <div class="qpane">
            <div class="review-head">
              <div>
                <h2>📊 ${escapeHtml(grp.name)} — Results</h2>
                <div class="sub">${s.correct} correct · ${s.partial} partial · ${s.wrong} wrong · ${s.skipped} skipped${s.unknown ? ' · ' + s.unknown + ' no-correction' : ''}${dur ? ' · ' + durM + ':' + durS + ' taken' : ''} · Note ${rv.note.toFixed(2)}/20</div>
                <div class="review-actions">
                  <button id="btn-exit-exam">‹ Pick another exam</button>
                  <button id="btn-restart-exam">↻ Retake this exam</button>
                  ${grp.url ? `<a class="btn" href="${escapeHtml(grp.url)}" target="_blank" rel="noopener">↗ Original source</a>` : ''}
                </div>
              </div>
              <div class="score ${scoreCls}">${score100}%<small>${s.correct}/${s.total}</small></div>
            </div>
            ${verdictHtml}
            ${answerSheetHtml}
            <div class="review-filters">
              <span class="chip ${reviewFilter==='all'?'active':''}"     data-f="all">All ${s.total}</span>
              <span class="chip ${reviewFilter==='correct'?'active':''}" data-f="correct">Correct ${s.correct}</span>
              <span class="chip ${reviewFilter==='partial'?'active':''}" data-f="partial">Partial ${s.partial}</span>
              <span class="chip ${reviewFilter==='wrong'?'active':''}"   data-f="wrong">Wrong ${s.wrong}</span>
              <span class="chip ${reviewFilter==='skipped'?'active':''}" data-f="skipped">Skipped ${s.skipped}</span>
            </div>
            <div id="review-items">${items}</div>
            ${navHtml}
          </div>
        </div>
      `;

      function applyFilter() {
        root.querySelectorAll('.review-item').forEach(el => {
          if (reviewFilter === 'all' || el.dataset.verdict === reviewFilter) el.style.display = '';
          else el.style.display = 'none';
        });
        // Filtering changes which cards are visible — drop the keyboard cursor so
        // the next ↑/↓ restarts cleanly from the top of the new visible set.
        root.querySelectorAll('.review-item.focused').forEach(el => el.classList.remove('focused'));
        reviewFocus = -1;
      }
      applyFilter();

      root.querySelectorAll('.review-filters .chip').forEach(c => {
        c.addEventListener('click', () => {
          reviewFilter = c.dataset.f;
          root.querySelectorAll('.review-filters .chip').forEach(x => x.classList.toggle('active', x.dataset.f === reviewFilter));
          applyFilter();
        });
      });
      root.querySelector('#btn-exit-exam').addEventListener('click', exitExam);
      root.querySelector('#btn-restart-exam').addEventListener('click', () => restartExam(activeExamIdx));
      // Footer prev/next-exam buttons (no-ops at the ends — they render disabled).
      const prevExamBtn = root.querySelector('#btn-prev-exam');
      if (prevExamBtn && !prevExamBtn.disabled) prevExamBtn.addEventListener('click', () => enterExam(activeExamIdx - 1));
      const nextExamBtn = root.querySelector('#btn-next-exam');
      if (nextExamBtn && !nextExamBtn.disabled) nextExamBtn.addEventListener('click', () => enterExam(activeExamIdx + 1));
      // Fresh list — clear the keyboard/hover cursors from any previous render.
      reviewFocus = -1; reviewHover = -1;
      // Per-card wiring: the 📋 button copies a ready-to-paste correction prompt,
      // and mouseenter/leave track which card is hovered so Alt+C copies that one.
      root.querySelectorAll('.review-item').forEach(item => {
        const j = parseInt(item.dataset.local, 10);
        item.addEventListener('mouseenter', () => { reviewHover = j; });
        item.addEventListener('mouseleave', () => { if (reviewHover === j) reviewHover = -1; });
        const btn = item.querySelector('.ri-copy');
        if (btn) btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          copyReviewItemEl(item);
        });
        const cb = item.querySelector('.ri-cours');
        if (cb) cb.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          openCoursPanel(lessonInfo, qKeys[examStarts[activeExamIdx] + j], module.name);
        });
      });
      root.querySelectorAll('.q-chip[data-idx]').forEach(el => {
        el.addEventListener('click', () => {
          const qi = parseInt(el.dataset.idx, 10);
          const li = qi - start;
          if (li < 0 || li >= grp.questions.length) return;
          idx = qi; // focus this question so Alt+C / Shift+V copy the right one
          // Incremental highlight — avoid wiping the long review list.
          root.querySelectorAll('.q-chip.current').forEach(c => c.classList.remove('current'));
          el.classList.add('current');
          const target = root.querySelector(`.review-item[data-local="${li}"]`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
      wireSidebarToggles(root);
    }

    // Copy the ready-to-paste correction prompt (énoncé + ma réponse + correction
    // officielle, "Professeur agrégé" format) for one review card, with the same
    // toast + ✓ button feedback whether triggered by the 📋 button or by Alt+C.
    function copyReviewItemEl(item) {
      if (!item) return;
      const grp = exams[activeExamIdx];
      const j = parseInt(item.dataset.local, 10);
      if (!grp || isNaN(j)) return;
      const text = buildExamReviewPrompt(activeExamIdx, j);
      if (!text) { toast('Rien à copier', 'warn'); return; }
      copyText(text).then(ok => {
        if (ok) {
          toast(`📋 Prompt copié — Q${grp.questions[j].qn} (${text.length} car.)`, 'ok');
          const btn = item.querySelector('.ri-copy');
          if (btn) {
            const prev = btn.textContent;
            btn.textContent = '✓ Copié';
            btn.classList.add('copied');
            setTimeout(() => { btn.textContent = prev; btn.classList.remove('copied'); }, 1300);
          }
        } else {
          toast('⚠️ Copie impossible — sélectionnez et copiez manuellement', 'warn');
        }
      });
    }

    // Move the keyboard focus cursor among the *visible* review cards (mirrors the
    // dashboard's focusCardByIdx / the picker's focusExamTile). Also syncs `idx`
    // and the sidebar's "current" chip so Alt+C / Shift+V stay on the same Q.
    function focusReviewItem(i) {
      const vis = [...root.querySelectorAll('.review-item')].filter(el => el.style.display !== 'none');
      root.querySelectorAll('.review-item.focused').forEach(el => el.classList.remove('focused'));
      if (vis.length === 0) { reviewFocus = -1; return; }
      reviewFocus = Math.max(0, Math.min(i, vis.length - 1));
      const el = vis[reviewFocus];
      el.classList.add('focused');
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const li = parseInt(el.dataset.local, 10);
      const gi = examStarts[activeExamIdx] + li;
      if (!isNaN(gi)) {
        idx = gi;
        root.querySelectorAll('.q-chip.current').forEach(c => c.classList.remove('current'));
        const chip = root.querySelector(`.q-chip[data-idx="${gi}"]`);
        if (chip) chip.classList.add('current');
      }
    }

    // Alt+C / Enter on the review screen: copy the prompt for whichever card the
    // mouse is hovering, else the keyboard-focused card. Nudge the user otherwise.
    function copyReviewActive() {
      let el = null;
      if (reviewHover >= 0) {
        const h = root.querySelector(`.review-item[data-local="${reviewHover}"]`);
        if (h && h.style.display !== 'none') el = h;
      }
      if (!el) el = root.querySelector('.review-item.focused');
      if (!el) { toast('Survolez une question (ou ↑/↓) puis Alt+C', 'warn'); return; }
      copyReviewItemEl(el);
    }

    function verdictLabel(k) {
      return ({
        correct: '✓ Correct',
        partial: '~ Partial',
        wrong:   '✗ Wrong',
        skipped: '— Skipped',
        unknown: '? No official correction',
      })[k] || k;
    }

    function examLocalIdx() { return idx - examStarts[activeExamIdx]; }

    function toggle(letter) {
      if (viewMode === 'exam-review') return;
      if (viewMode === 'exam-run') {
        const ei = activeExamIdx;
        const li = examLocalIdx();
        const sess = examSession(ei);
        const cur = new Set(sess.picked[li] || []);
        if (!cfg.multiSelect) cur.clear();
        if (cur.has(letter)) cur.delete(letter); else cur.add(letter);
        sess.picked[li] = [...cur];
        sess.cur = li;
        saveExamSession(ei, sess);
        picked = cur;
        // re-render just the option states without rebuilding the whole pane
        renderExamRun();
        return;
      }
      // training
      if (checked) return;
      if (!cfg.multiSelect) picked.clear();
      if (picked.has(letter)) picked.delete(letter); else picked.add(letter);
      answers[idx] = { ...(answers[idx] || {}), picked: [...picked], checked: false };
      persist();
      render();
    }

    function check() {
      if (viewMode !== 'training') return;
      checked = true;
      const ev = evaluate();
      const prev = answers[idx] || {};
      const dt = Math.min(600000, Math.max(0, Date.now() - shownAt)); // clamp idle skew
      answers[idx] = {
        picked: [...picked],
        checked: true,
        correct: ev.correct,
        partial: ev.partial,
        unknown: ev.unknown,
        ts: Date.now(),                       // last-seen, powers recency reminders
        tMs: prev.tMs ? prev.tMs : dt,        // time to first answer
        n: (prev.n || 0) + 1,                 // review frequency
      };
      // Count a day's activity only the first time a question is checked, so
      // re-checking the same one doesn't inflate the streak/trend.
      if (!prev.checked) logActivity(!ev.unknown && ev.correct, dt);
      persist();
      phase = 'answer';
      render();
    }

    function navWithin(direction) {
      if (viewMode === 'exam-run') {
        const ei = activeExamIdx;
        const grp = exams[ei];
        const start = examStarts[ei];
        const end = start + grp.questions.length;
        const ni = idx + direction;
        if (ni < start || ni >= end) return false;
        idx = ni;
        const sess = examSession(ei);
        sess.cur = ni - start;
        saveExamSession(ei, sess);
        render();
        return true;
      }
      if (filterOn()) {
        // Step to the previous / next question inside the lesson filter.
        let ni = -1;
        if (direction > 0) ni = filterList.find(i => i > idx);
        else for (let j = filterList.length - 1; j >= 0; j--) if (filterList[j] < idx) { ni = filterList[j]; break; }
        if (ni == null || ni < 0) return false;
        idx = ni; phase = 'question'; render(); return true;
      }
      if (direction > 0 && idx < questions.length - 1) { idx++; phase = 'question'; render(); return true; }
      if (direction < 0 && idx > 0) { idx--; phase = 'question'; render(); return true; }
      return false;
    }

    function next() {
      if (viewMode === 'exam-review') return;
      const moved = navWithin(+1);
      if (!moved && viewMode !== 'exam-run') toast(filterOn() ? '🏁 Fin du filtre — C pour changer de cours' : '🏁 End of module. Great work!', 'ok');
      else if (!moved && viewMode === 'exam-run') toast('Last question — press Submit when ready', 'warn');
    }
    function prev() {
      if (viewMode === 'exam-review') return;
      navWithin(-1);
    }
    function gotoIdx(i) {
      if (viewMode === 'exam-run') {
        const ei = activeExamIdx;
        const start = examStarts[ei];
        const end = start + exams[ei].questions.length;
        if (i < start || i >= end) return;
        idx = i;
        const sess = examSession(ei);
        sess.cur = i - start;
        saveExamSession(ei, sess);
        render();
        return;
      }
      if (viewMode === 'exam-review') return;
      if (i < 0 || i >= questions.length) return;
      idx = i;
      phase = 'question';
      render();
    }
    function gotoQuestionPrompt() {
      const max = (viewMode === 'exam-run') ? exams[activeExamIdx].questions.length : questions.length;
      const curDisplay = (viewMode === 'exam-run') ? (examLocalIdx() + 1) : (idx + 1);
      const v = window.prompt(`Go to question (1–${max}):`, String(curDisplay));
      if (!v) return;
      const n = parseInt(v, 10);
      if (isNaN(n) || n < 1 || n > max) return;
      if (viewMode === 'exam-run') gotoIdx(examStarts[activeExamIdx] + n - 1);
      else gotoIdx(n - 1);
    }

    function resetCurrent() {
      if (viewMode === 'exam-run') {
        const ei = activeExamIdx;
        const li = examLocalIdx();
        const sess = examSession(ei);
        delete sess.picked[li];
        saveExamSession(ei, sess);
        picked.clear();
        render();
        toast('🔄 Cleared', 'warn');
        return;
      }
      if (viewMode === 'exam-review') return;
      delete answers[idx];
      picked.clear();
      checked = false;
      phase = 'question';
      shownAt = Date.now();   // restart the per-question clock
      persist();
      render();
      toast('🔄 Question reset', 'warn');
    }

    function spaceAction() {
      if (viewMode === 'exam-run') { next(); return; }
      if (viewMode === 'exam-review') return;
      if (!checked) {
        if (picked.size === 0) {
          const q = currentQ();
          if (!q.options.length) return;
          const r = q.options[Math.floor(Math.random() * q.options.length)];
          picked.add(r.letter);
          toast(`Random pick: ${r.letter}`, 'warn');
          answers[idx] = { ...(answers[idx] || {}), picked: [...picked], checked: false };
          persist();
        }
        check();
      } else {
        next();
      }
    }

    // Focus-mode toggle in the controls row (also Z). On touch screens it lives
    // in the lower .ctl-more row, away from Next: right under Next (1.3) it got
    // hit by mistake while moving on.
    function focusBtnHtml() {
      const on = document.documentElement.classList.contains('focus-mode');
      return `<button id="btn-focus" class="${on ? 'active' : ''}" title="Focus mode (Z)">🎯 ${on ? 'Quitter focus' : 'Focus'}</button>`;
    }

    // On a touch screen Reset/Clear sits just below Next: a single mis-tap would
    // wipe the answer, so it needs a second tap within 1.5 s (like the R key).
    function resetFromButton(label) {
      if (!TOUCH_UI || resetConfirm) {
        clearTimeout(resetConfirmT); resetConfirm = false;
        resetCurrent();
        return;
      }
      resetConfirm = true;
      toast(`⚠️ Tap ${label} again to clear this answer`, 'warn');
      resetConfirmT = setTimeout(() => { resetConfirm = false; }, 1500);
    }

    // Hardware buttons (the Android app's volume keys, via QE.hwNav): +1 = ▼,
    // -1 = ▲. Forward first reveals the correction of an answered question,
    // then moves on — so tap the options, and never touch Check/Next at all.
    function hwNav(dir) {
      if (document.querySelector('.overlay')) return;     // a panel owns the screen
      if (viewMode === 'training') {
        if (dir > 0 && !checked && picked.size > 0) { check(); return; }
        if (dir > 0) next(); else prev();
        return;
      }
      if (viewMode === 'exam-run') { if (dir > 0) next(); else prev(); return; }
      if (viewMode === 'exam-review') focusReviewItem(reviewFocus < 0 ? 0 : reviewFocus + dir);
    }

    function toggleSidebar() {
      cfg.sidebarHidden = !cfg.sidebarHidden;
      LS.set('sidebarHidden', cfg.sidebarHidden);
      render();
    }

    function toggleAuto() {
      cfg.autoAdvance = !cfg.autoAdvance;
      LS.set('autoAdvance', cfg.autoAdvance);
      toast(cfg.autoAdvance ? '▶ Auto-advance ON' : '⏸ Auto-advance OFF', 'ok');
      // render() → syncTimer() starts the countdown when turning on; stop it
      // explicitly when turning off (covers modes whose render skips syncTimer).
      if (!cfg.autoAdvance) { stopTimer(); hideIsland(); timerIdx = -1; timerPhase = null; }
      render();
    }

    // ===== Timer / dynamic island =====
    function showIsland() { island.classList.add('show'); }
    function hideIsland() { island.classList.remove('show', 'low', 'pulse'); }
    function renderIsland(remaining, total, kind) {
      const low = remaining <= 3 && remaining > 0;
      island.classList.toggle('low', low);
      island.classList.toggle('pulse', low);
      const label = kind === 'question' ? '❓ Question' : '✅ Answer';
      island.innerHTML = `<span style="font-size:14px;opacity:.9">${label}</span><span class="num">${remaining}s</span>`;
      showIsland();
    }

    function startTimer() {
      stopTimer();
      if (!cfg.autoAdvance) { hideIsland(); return; }
      timerEpoch++;
      const epoch = timerEpoch;
      const dur = phase === 'question' ? preset.q : preset.a;
      timerDur = dur;
      timerStart = Date.now();
      const tick = () => {
        if (epoch !== timerEpoch) return;
        const elapsed = Math.floor((Date.now() - timerStart) / 1000);
        const remaining = Math.max(0, dur - elapsed);
        renderIsland(remaining, dur, phase);
        if (remaining <= 0) {
          if (phase === 'question' && !checked) {
            spaceAction(); // auto-check (random if no pick)
          } else {
            next();
          }
          return;
        }
        timerH = setTimeout(tick, 250);
      };
      tick();
    }
    function stopTimer() {
      if (timerH) { clearTimeout(timerH); timerH = null; }
      timerEpoch++;
    }
    // Called on every render. Restarts the per-question countdown only when the
    // question (or phase) actually changes — so navigating to another question
    // resets the timer, while re-renders from picking an option keep the clock.
    function syncTimer() {
      if (!cfg.autoAdvance) { stopTimer(); hideIsland(); timerIdx = -1; timerPhase = null; return; }
      if (idx !== timerIdx || phase !== timerPhase || !timerH) {
        timerIdx = idx;
        timerPhase = phase;
        startTimer();
      }
    }

    // ===== Copy prompts =====
    function buildSimplePrompt() {
      if (viewMode === 'exam-pick' || viewMode === 'exam-review') return null;
      const q = currentQ();
      if (!q) return null;
      const opts = q.options.map(o => `${o.letter}. ${o.text}`).join('\n');
      return `Question médicale :\n${q.text}\n\nPropositions :\n${opts}\n\nPour chaque proposition, indique si elle est VRAIE ou FAUSSE avec une explication courte et précise.`;
    }
    function buildAIPrompt() {
      if (viewMode === 'exam-pick') return null;
      const q = currentQ();
      if (!q) return null;
      const opts = q.options.map(o => `${o.letter}. ${o.text}`).join('\n');
      let p = `Rôle : Agis en tant que Professeur agrégé de médecine et expert en pédagogie médicale. Corrige ce QCM avec rigueur et clarté.\n\n`;
      p += `### Contexte\n* Module : ${module.name}\n* Examen : ${q.exam}\n* Question : Q${q.qn}${q.topic ? ' — ' + q.topic : ''}\n\n`;
      p += `### Question\n${q.text}\n\n`;
      p += `### Propositions\n${opts}\n\n`;
      // Show correction only when it's already been revealed to the user
      // (training-mode checked, or exam-review). Never leak during exam-run.
      const correctionVisible = (viewMode === 'training' && checked) || viewMode === 'exam-review';
      if (cfg.showCorrectionOnCopy && correctionVisible && q.correct && q.correct.length) {
        p += `### Correction officielle\n${keyText(q)}\n\n`;
      }
      p += `### Ta mission (Markdown)\n`;
      p += `1. **Verdict** : la (ou les) bonne(s) réponse(s) en gras.\n`;
      p += `2. **Diagnostic / cadre** : identifie la pathologie ou le mécanisme central.\n`;
      p += `3. **Mots-clés** : puces des éléments décisifs de l'énoncé.\n`;
      p += `4. **Justification** : pourquoi la (les) bonne(s) réponse(s).\n`;
      p += `5. **Distracteurs** : pourquoi chaque mauvaise proposition est fausse, et à quoi elle ferait référence sinon.\n`;
      p += `6. **Perle 💎** : piège classique, recommandation ou astuce mnémotechnique.`;
      return p;
    }
    // Self-contained correction prompt for ONE exam-review question: énoncé +
    // the user's selection + the official correction, in the same "Professeur
    // agrégé" format. Used by the 📋 button on each review card so any question
    // can be handed to an AI without leaving the results screen.
    function buildExamReviewPrompt(ei, j) {
      const grp = exams[ei];
      if (!grp) return null;
      const q = grp.questions[j];
      if (!q) return null;
      const sess = examSession(ei);
      const picks = sess.picked[j] || [];
      const map = {};
      (q.options || []).forEach(o => { map[o.letter] = o.text; });
      const optsList = (q.options || []).map(o => `${o.letter}. ${o.text}`).join('\n');
      const fmtLetters = (arr) => (arr && arr.length)
        ? arr.map(l => `${l}. ${map[l] || '?'}`).join('\n')
        : '(aucune réponse cochée)';
      let p = `Rôle : Agis en tant que Professeur agrégé de médecine et expert en pédagogie médicale. Corrige ce QCM avec rigueur et clarté.\n\n`;
      p += `### Contexte\n* Module : ${module.name}\n* Examen : ${q.exam || grp.name}\n* Question : Q${q.qn}${q.topic ? ' — ' + q.topic : ''}\n\n`;
      p += `### Question\n${q.text}\n\n`;
      p += `### Propositions\n${optsList}\n\n`;
      p += `### Ma réponse\n${fmtLetters(picks)}\n\n`;
      p += `### Correction officielle\n${(q.correct && q.correct.length) ? [q.correct, ...(q.alts || [])].map(fmtLetters).join(' ou ') : '(non disponible)'}\n\n`;
      p += `### Ta mission (Markdown)\n`;
      p += `1. **Verdict** : la (ou les) bonne(s) réponse(s) en gras.\n`;
      p += `2. **Diagnostic / cadre** : identifie la pathologie ou le mécanisme central.\n`;
      p += `3. **Mots-clés** : puces des éléments décisifs de l'énoncé.\n`;
      p += `4. **Justification** : pourquoi la (les) bonne(s) réponse(s).\n`;
      p += `5. **Distracteurs** : pourquoi chaque mauvaise proposition est fausse, et à quoi elle ferait référence sinon.\n`;
      p += `6. **Perle 💎** : piège classique, recommandation ou astuce mnémotechnique.`;
      return p;
    }
    function copyPrompt(builder, label) {
      const text = builder();
      if (!text) { toast('Open a question first to copy', 'warn'); return; }
      copyText(text).then(ok => toast(
        ok ? `📋 ${label} copied (${text.length} chars)` : '⚠️ Copy failed — select & copy manually',
        ok ? 'ok' : 'warn'));
    }

    // ===== Keyboard =====
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      const target = e.target;
      const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inField) {
        if (e.key === 'Escape') target.blur();
        return;
      }

      const k = e.key;

      // Esc exits exam-run/review back to picker; from picker, goes to dashboard.
      if (k === 'Escape' && !document.querySelector('.overlay')) {
        if (viewMode === 'exam-run' || viewMode === 'exam-review') {
          e.preventDefault(); exitExam(); return;
        }
        if (viewMode === 'exam-pick') {
          e.preventDefault(); window.location.href = '../index.html'; return;
        }
      }

      // Exam picker: digit jump + arrow focus + dashboard
      if (viewMode === 'exam-pick') {
        if (handleGlobalKeys(e)) return;
        if (/^[1-9]$/.test(k)) {
          const ei = parseInt(k, 10) - 1;
          if (ei < exams.length) { e.preventDefault(); enterExam(ei); }
          return;
        }
        // Arrow keys move a focus cursor across the exam tiles; Enter opens it.
        if (k === 'ArrowRight') { e.preventDefault(); focusExamTile(examPickFocus < 0 ? 0 : examPickFocus + 1); return; }
        if (k === 'ArrowLeft')  { e.preventDefault(); focusExamTile(examPickFocus < 0 ? 0 : examPickFocus - 1); return; }
        if (k === 'ArrowDown' || k === 'ArrowUp') {
          e.preventDefault();
          const list = root.querySelector('#exam-list');
          const cols = list ? getComputedStyle(list).gridTemplateColumns.split(' ').length : 1;
          const step = (k === 'ArrowDown' ? cols : -cols);
          focusExamTile(examPickFocus < 0 ? 0 : examPickFocus + step);
          return;
        }
        if (k === 'Enter' && examPickFocus >= 0 && examPickFocus < exams.length) {
          e.preventDefault(); enterExam(examPickFocus); return;
        }
        if (k === '0' || (k === 'd' && !e.ctrlKey && !e.metaKey)) {
          e.preventDefault();
          if (dashboardConfirm) { clearTimeout(dashboardConfirmT); window.location.href = '../index.html'; }
          else { dashboardConfirm = true; toast('🏠 Press 0/D again for Dashboard', 'warn');
                 dashboardConfirmT = setTimeout(() => { dashboardConfirm = false; }, 1500); }
          return;
        }
        if (k === 'h' || k === 'H') { e.preventDefault(); toggleSidebar(); return; }
        return;
      }

      // Exam review: Alt+C copy hovered/focused card, ↑↓/JK navigate cards,
      // digit filter chips, R retake, H sidebar, 0/D dashboard
      if (viewMode === 'exam-review') {
        if (handleGlobalKeys(e)) return;
        // Alt+C — copy the correction prompt for the hovered (or focused) card.
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && k.toLowerCase() === 'c') {
          e.preventDefault(); copyReviewActive(); return;
        }
        if (/^[1-5]$/.test(k)) {
          e.preventDefault();
          reviewFilter = ['all','correct','partial','wrong','skipped'][parseInt(k, 10) - 1];
          render();
          return;
        }
        // Navigate between correction cards (mirrors dashboard / exam-picker focus).
        if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'n' || k === 'N' || k === 'j' || k === 'J') {
          e.preventDefault(); focusReviewItem(reviewFocus < 0 ? 0 : reviewFocus + 1); return;
        }
        if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'k' || k === 'K') {
          e.preventDefault(); focusReviewItem(reviewFocus < 0 ? 0 : reviewFocus - 1); return;
        }
        // Enter activates the focused/hovered card = copy its prompt.
        if (k === 'Enter') { e.preventDefault(); copyReviewActive(); return; }
        // [ / ] — jump to the previous / next exam (same as the footer buttons).
        if (k === '[') {
          e.preventDefault();
          if (activeExamIdx > 0) enterExam(activeExamIdx - 1); else toast('Already at the first exam', 'warn');
          return;
        }
        if (k === ']') {
          e.preventDefault();
          if (activeExamIdx < exams.length - 1) enterExam(activeExamIdx + 1); else toast('Already at the last exam', 'warn');
          return;
        }
        if (k === 'r' || k === 'R') { e.preventDefault(); restartExam(activeExamIdx); return; }
        if (k === 'h' || k === 'H') { e.preventDefault(); toggleSidebar(); return; }
        if (k === '0' || (k === 'd' && !e.ctrlKey && !e.metaKey && !e.altKey)) {
          e.preventDefault();
          if (dashboardConfirm) { clearTimeout(dashboardConfirmT); window.location.href = '../index.html'; }
          else {
            dashboardConfirm = true;
            toast('🏠 Press 0/D again for Dashboard', 'warn');
            dashboardConfirmT = setTimeout(() => { dashboardConfirm = false; }, 1500);
          }
          return;
        }
        return;
      }

      // Always-on shortcuts (training / exam-run share these)
      if (handleGlobalKeys(e)) return;

      // Submit exam shortcut: Shift+Enter
      if (viewMode === 'exam-run' && e.shiftKey && k === 'Enter') {
        e.preventDefault(); tryConfirmSubmit(); return;
      }

      // Module page-specific
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && k.toLowerCase() === 'c') {
        e.preventDefault(); copyPrompt(buildAIPrompt, 'AI prompt'); return;
      }
      if (k === 'v' || k === 'V') {
        e.preventDefault();
        if (e.shiftKey) showAIMenu(buildSimplePrompt());
        else copyPrompt(buildSimplePrompt, 'Question prompt');
        return;
      }

      if (k === 't' || k === 'T') {
        if (e.shiftKey) { e.preventDefault(); showLoadoutTable(); return; }
        if (!tLongT) {
          tLongT = setTimeout(() => { showLoadoutTable(); tLong = true; }, 600);
        }
        return;
      }

      if (k === 'a' || k === 'A') { e.preventDefault(); toggleAuto(); return; }
      if (k === 'r' || k === 'R') {
        e.preventDefault();
        if (resetConfirm) {
          clearTimeout(resetConfirmT); resetConfirm = false;
          resetCurrent();
        } else {
          resetConfirm = true;
          toast('⚠️ Press R again to reset this question', 'warn');
          resetConfirmT = setTimeout(() => { resetConfirm = false; }, 1500);
        }
        return;
      }
      if (k === 'g' || k === 'G') { e.preventDefault(); gotoQuestionPrompt(); return; }
      if (k === 'h' || k === 'H') { e.preventDefault(); toggleSidebar(); return; }
      if ((k === 'c' || k === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey && viewMode === 'training') {
        e.preventDefault();
        if (e.shiftKey) { if (filterList) setLessonFilter([]); } else showLessonFilter();
        return;
      }

      // Digit shortcuts: 1-5 select option, 6 settings, 7 auto, 8 loadout cycle, 9 module switcher, 0 dashboard
      if (/^[1-5]$/.test(k)) {
        e.preventDefault();
        const q = currentQ();
        const letter = String.fromCharCode(64 + parseInt(k, 10)); // 1 -> 'A'
        const exists = q.options.find(o => o.letter === letter);
        if (exists) toggle(letter);
        return;
      }
      if (k === '6') { e.preventDefault(); showSettings(); return; }
      if (k === '7') { e.preventDefault(); toggleAuto(); return; }
      if (k === '8') { e.preventDefault(); cyclePreset(); return; }
      if (k === '9') { e.preventDefault(); showModuleSwitcher(); return; }

      if (k === '0' || (k === 'd' && !e.ctrlKey && !e.metaKey)) {
        e.preventDefault();
        if (dashboardConfirm) {
          clearTimeout(dashboardConfirmT);
          window.location.href = '../index.html';
        } else {
          dashboardConfirm = true;
          toast('🏠 Press 0/D again to go to Dashboard', 'warn');
          dashboardConfirmT = setTimeout(() => { dashboardConfirm = false; }, 1500);
        }
        return;
      }

      if (k === ' ' || k === 'Enter') { e.preventDefault(); spaceAction(); return; }
      if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'n' || k === 'N' || k === 'j' || k === 'J') {
        e.preventDefault(); next(); return;
      }
      if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'k' || k === 'K') {
        e.preventDefault(); prev(); return;
      }
    }
    function onKeyUp(e) {
      if ((e.key === 't' || e.key === 'T') && tLongT) {
        clearTimeout(tLongT); tLongT = null;
        if (!tLong && !e.shiftKey) cyclePreset();
        tLong = false;
      }
    }


    // Submitted exams feed the statistics (qe:stats.<slug>, mode 'e'): each
    // graded question once, at its submission time. Sessions submitted before
    // this existed are added the first time the module opens (sess.st marks it).
    function recordExamResults(ei, sess) {
      const SC = { correct: 1, partial: 0.5, wrong: 0 };
      const out = [];
      for (let j = 0; j < exams[ei].questions.length; j++) {
        const sc = SC[evaluateExamLocal(ei, j).kind];
        if (sc != null) out.push([examStarts[ei] + j, sc, sess.submittedAt || Date.now()]);
      }
      recordResults(module.slug, out, 'e');
      sess.st = 1; saveExamSession(ei, sess);
    }
    exams.forEach((_, ei) => {
      const sess = LS.get(examSessionKey(ei), null);
      if (sess && sess.submitted && !sess.st) { try { recordExamResults(ei, sess); } catch (_) {} }
    });
    return {
      module,
      render,
      onKey,
      onKeyUp,
      startTimer,
      stopTimer,
      gotoPrompt: gotoQuestionPrompt,
      lessonFilter: showLessonFilter,
      openCours: hasCoursLinks(lessonInfo) ? () => { if (viewMode !== 'exam-run') openCoursPanel(lessonInfo, qKeys[idx], module.name); } : null,
      hwNav,
    };
  }

  // ===== Global key handlers (shared) =====
  function handleOverlayKeys(e) {
    const overlay = document.querySelector('.overlay');
    if (!overlay) return false;
    if (e.key === 'Escape') { e.preventDefault(); closeOverlays(); return true; }
    // Overlay-owned keyboard dispatch (e.g. analysis panel) takes priority so
    // its 1/2/arrows aren't grabbed by the dashboard's underlying handler.
    if (typeof overlay._qeKeyHandler === 'function') {
      if (overlay._qeKeyHandler(e)) { e.preventDefault(); return true; }
      // Search-style overlays (command palette) own their text input: let
      // unhandled keys type normally instead of triggering digit shortcuts.
      if (overlay._qeOwnsTyping) return false;
    }
    // 1-9 number selection forwarded to module switcher list
    if (/^[1-9]$/.test(e.key)) {
      const rows = overlay.querySelectorAll('.row[data-href], .row[data-idx]');
      const i = parseInt(e.key, 10) - 1;
      if (rows[i]) { e.preventDefault(); rows[i].click(); return true; }
    }
    return false;
  }
  function handleGlobalKeys(e) {
    const k = e.key;
    if (k === 'Escape') { closeOverlays(); return true; }
    if (k === '?' || (k === '/' && e.shiftKey)) { e.preventDefault(); showHelp(); return true; }
    if (k === 'l' || k === 'L') { e.preventDefault(); toggleTheme(); return true; }
    if (k === 'z' || k === 'Z') { e.preventDefault(); toggleFocus(); return true; }
    if (k === 'f' || k === 'F') { e.preventDefault(); toggleFS(); return true; }
    if (k === 'p' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); pomoToggle(); return true; }
    if (k === 'P' && e.shiftKey) { e.preventDefault(); pomoToggle(); return true; }
    if (k === 'm' || k === 'M') { e.preventDefault(); showModuleSwitcher(); return true; }
    if ((k === 's' || k === 'S') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); showSettings(); return true; }
    return false;
  }

  // =====================================================================
  // ====================  AI REPORT PAGE (report.html)  =================
  // =====================================================================
  // A standalone "prompt engineer" page: pick any modules, collect every
  // wrong/partial answer (with the official correction when present), and build
  // one clean Markdown prompt you can hand to an AI to explain & fix your errors.
  // Reuses collectModuleReport()/gradePick()/loadModuleData() so grading matches
  // the viewer exactly.

  // Turn the collected error items of one module into a Markdown block.
  function reportItemsToMarkdown(moduleName, items) {
    const out = [];
    out.push(`## ${moduleName}  (${items.length} question${items.length > 1 ? 's' : ''} à revoir)`);
    out.push('');
    items.forEach((it, i) => {
      const map = {};
      (it.options || []).forEach(o => { map[o.letter] = o.text; });
      const fmt = (arr) => (arr && arr.length) ? arr.map(l => `${l}) ${map[l] || '?'}`).join(' ; ') : '(aucune)';
      out.push(`### ${i + 1}. ${it.exam} · Q${it.qn}${it.topic ? ' · ' + it.topic : ''}  — ${it.verdict === 'partial' ? 'réponse partielle' : 'réponse fausse'}`);
      out.push('');
      out.push(`**Énoncé :** ${String(it.text || '').replace(/\n+/g, ' ').trim()}`);
      out.push('');
      out.push('**Propositions :**');
      (it.options || []).forEach(o => { out.push(`- ${o.letter}) ${o.text}`); });
      out.push('');
      const hasCorr = it.correct && it.correct.length;
      out.push(`- ✅ Correction officielle : ${hasCorr ? fmt(it.correct) : '_(non disponible — propose la réponse la plus probable)_'}`);
      out.push(`- ❌ Ma réponse : ${fmt(it.picked)}`);
      out.push('');
    });
    return out.join('\n');
  }

  // Compute a statistical analysis of the errors (app-side, deterministic):
  // totals, wrong-vs-partial split, per-module breakdown, and a per-topic
  // frequency ranking — the raw material for "notions à forte rentabilité".
  function reportStats(allItems) {
    const total = allItems.length;
    const wrong = allItems.filter(i => i.verdict === 'wrong').length;
    const partial = total - wrong;
    const pct = (n) => total ? Math.round((n / total) * 100) : 0;

    const byMod = new Map();
    allItems.forEach(i => byMod.set(i.module, (byMod.get(i.module) || 0) + 1));
    const modRows = [...byMod.entries()].sort((a, b) => b[1] - a[1]);

    const byTopic = new Map();
    allItems.forEach(i => {
      const t = ((i.topic || '').trim()) || '(sans thème)';
      const r = byTopic.get(t) || { count: 0, wrong: 0, partial: 0, mods: new Set() };
      r.count++; if (i.verdict === 'wrong') r.wrong++; else r.partial++; r.mods.add(i.module);
      byTopic.set(t, r);
    });
    const topicRows = [...byTopic.entries()].map(([topic, r]) => ({ topic, ...r }))
      .sort((a, b) => b.count - a.count || b.wrong - a.wrong);

    return { total, wrong, partial, pct, modRows, topicRows };
  }

  // Render the stats as a Markdown section for the AI prompt / .txt.
  function reportStatsToMarkdown(s) {
    const out = [];
    out.push(`## 📊 Analyse statistique de mes erreurs`);
    out.push('');
    out.push(`- **Total :** ${s.total} question(s) à revoir — ${s.wrong} fausse(s) (${s.pct(s.wrong)} %) · ${s.partial} partielle(s) (${s.pct(s.partial)} %)`);
    out.push(`- **Modules concernés :** ${s.modRows.length}`);
    out.push('');
    out.push(`**Erreurs par module :**`);
    s.modRows.forEach(([name, n]) => out.push(`- ${name} : ${n}`));
    out.push('');
    out.push(`**Thèmes les plus ratés** (fréquence — base des notions à forte rentabilité) :`);
    s.topicRows.slice(0, 15).forEach((r, i) => {
      out.push(`${i + 1}. ${r.topic} — ${r.count} erreur(s) (${r.wrong} fausse(s), ${r.partial} partielle(s))${r.mods.size > 1 ? ` · ${r.mods.size} modules` : ''}`);
    });
    out.push('');
    return out.join('\n');
  }

  // Assemble the full AI prompt: role + computed stats + mission + per-module
  // question blocks. The mission asks the AI for the qualitative work the app
  // can't do: classify each error (knowledge / reasoning / QCM-trap) and turn
  // the topic-frequency ranking into high-yield study priorities.
  function buildAIReportPrompt(statsMd, sections, totals) {
    const p = [];
    p.push(`Rôle : Agis comme un Professeur agrégé de médecine et un tuteur pédagogique exigeant et bienveillant, spécialiste de la préparation aux QCM.`);
    p.push('');
    p.push(`Voici mes erreurs de QCM (${totals.items} question(s) sur ${totals.modules} module(s)), précédées d'une analyse statistique. Pour chaque question : l'énoncé, les propositions, la correction officielle si elle existe, et la réponse que j'ai donnée.`);
    p.push('');
    p.push(`### Ta mission`);
    p.push(`1. **Correction ciblée** — pour chaque question, explique pourquoi la bonne réponse est correcte et pourquoi chaque proposition que j'ai choisie est fausse. Si la correction officielle manque, donne la réponse la plus probable en le signalant.`);
    p.push(`2. **Typologie de l'erreur** — classe chaque question dans **une** catégorie, avec une justification en une ligne :`);
    p.push(`   - 🧠 **Connaissance** — il me manquait un fait / une notion.`);
    p.push(`   - 🔗 **Raisonnement** — je connaissais les notions mais j'ai mal relié/déduit les données.`);
    p.push(`   - 🪤 **Piège QCM** — erreur de lecture/formulation : négation, « toujours/jamais », unités, proposition la plus complète, etc.`);
    p.push(`3. **Bilan statistique** — donne la répartition de mes erreurs **par catégorie** (nombre et %) et **par thème**, et commente le tableau statistique fourni (tendances, points faibles dominants).`);
    p.push(`4. **Notions à forte rentabilité pédagogique** — identifie les 3 à 6 notions qui me feront gagner le plus de points, en croisant : fréquence dans mes erreurs × importance clinique × probabilité de tomber. Pour chacune : pourquoi elle est rentable + l'essentiel à retenir (format fiche).`);
    p.push(`5. **Plan de révision priorisé** — court et concret : quoi réviser d'abord, et comment neutraliser mes pièges récurrents.`);
    p.push(`6. Reste concis, structuré en Markdown, et va à l'essentiel clinique.`);
    p.push('');
    p.push('---');
    p.push('');
    p.push(statsMd);
    p.push('---');
    p.push('');
    p.push(`# 📚 Détail de mes erreurs`);
    p.push('');
    p.push(sections.join('\n---\n\n'));
    return p.join('\n');
  }

  function bootReport() {
    buildTopbar({ search: false, active: 'report', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Rapport IA</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const mods = window.QE_MODULES || [];
    const sems = window.QE_SEMESTERS || {};
    const counts = window.QE_COUNTS || {};

    // Persist the selection so it survives reloads. Default: the last-visited module.
    let selected = new Set(LS.get('report.selected', null) || []);
    if (selected.size === 0) {
      const last = LS.get('lastModule', null);
      if (last && mods.find(m => m.slug === last.slug)) selected.add(last.slug);
    }
    const saveSel = () => LS.set('report.selected', [...selected]);

    // Quick per-module error counts from training answers only (cheap, no data
    // file needed) so the checkboxes can show a hint without loading 16 MB.
    function quickWrongCount(slug) {
      const ans = LS.get(`answers.${slug}`, {});
      let n = 0;
      for (const rec of Object.values(ans)) {
        if (rec && rec.checked && !rec.unknown && !rec.correct) n++;
      }
      return n;
    }

    const grouped = {};
    mods.forEach(m => { (grouped[m.sem] ||= []).push(m); });
    const semNum = (s) => parseInt(String(s).replace(/\D/g, ''), 10) || 0;

    root.innerHTML = `
      <div class="container report-page">
        <div class="hero report-hero">
          <h1>🧠 Rapport IA — corrige tes erreurs</h1>
          <p>Sélectionne un ou plusieurs modules. On rassemble chaque question <b>fausse</b> ou <b>partielle</b> (avec la correction officielle quand elle existe) et on construit un prompt prêt à coller dans une IA pour t'expliquer et t'aider à progresser.</p>
        </div>

        <div class="report-grid">
          <aside class="report-pick">
            <div class="rp-head">
              <h3>Modules</h3>
              <div class="rp-bulk">
                <button id="rp-all" class="mini">Tout</button>
                <button id="rp-none" class="mini">Aucun</button>
                <button id="rp-wrong" class="mini" title="Sélectionner les modules où tu as des erreurs">Avec erreurs</button>
              </div>
            </div>
            <div class="rp-modules">
              ${Object.keys(grouped).sort((a, b) => semNum(b) - semNum(a)).map(sem => `
                <div class="rp-sem">
                  <div class="rp-sem-head">${sem.toUpperCase()} · ${sems[sem] || ''}</div>
                  ${grouped[sem].map(m => {
                    const wc = quickWrongCount(m.slug);
                    return `
                      <label class="rp-mod" data-slug="${m.slug}">
                        <input type="checkbox" data-slug="${m.slug}" ${selected.has(m.slug) ? 'checked' : ''}>
                        <span class="rp-mod-name">${escapeHtml(m.name)}</span>
                        <span class="rp-mod-meta ${wc ? 'has' : ''}">${wc ? wc + ' ✗' : ''}</span>
                      </label>`;
                  }).join('')}
                </div>
              `).join('')}
            </div>
          </aside>

          <section class="report-main">
            <div class="report-toolbar">
              <div class="rt-summary" id="rt-summary">Sélectionne des modules pour générer le rapport.</div>
              <div class="rt-actions">
                <button id="rp-copy" class="primary" disabled>📋 Copier le prompt</button>
                <button id="rp-download" disabled>⬇ .txt</button>
              </div>
            </div>
            <div class="report-output" id="report-output">
              <div class="report-empty"><div class="ico">📋</div>Aucun module sélectionné.<br><small>Coche un module à gauche.</small></div>
            </div>
          </section>
        </div>
      </div>
    `;

    const out = root.querySelector('#report-output');
    const summary = root.querySelector('#rt-summary');
    const copyBtn = root.querySelector('#rp-copy');
    const dlBtn = root.querySelector('#rp-download');
    let currentPrompt = '';

    // Build the report from the current selection (loads each module's data lazily).
    async function regenerate() {
      saveSel();
      const slugs = [...selected];
      if (slugs.length === 0) {
        currentPrompt = '';
        copyBtn.disabled = dlBtn.disabled = true;
        summary.textContent = 'Sélectionne des modules pour générer le rapport.';
        out.innerHTML = `<div class="report-empty"><div class="ico">📋</div>Aucun module sélectionné.<br><small>Coche un module à gauche.</small></div>`;
        return;
      }
      summary.textContent = 'Chargement des données…';
      out.innerHTML = `<div class="report-loading">⏳ Lecture de ${slugs.length} module(s)…</div>`;

      const sections = [];
      const allItems = [];
      let totalItems = 0, modulesWithErrors = 0;
      const previewBlocks = [];
      for (const slug of slugs) {
        const m = mods.find(x => x.slug === slug);
        if (!m) continue;
        let data;
        try { data = await loadModuleData(slug, ''); }
        catch { previewBlocks.push(`<div class="ro-mod error">⚠️ ${escapeHtml(m.name)} — données indisponibles</div>`); continue; }
        const items = collectModuleReport(slug, data);
        if (items.length === 0) {
          previewBlocks.push(`<div class="ro-mod empty">✓ ${escapeHtml(m.name)} — aucune erreur enregistrée</div>`);
          continue;
        }
        modulesWithErrors++;
        totalItems += items.length;
        items.forEach(it => allItems.push({ module: m.name, ...it }));   // for the statistical analysis
        sections.push(reportItemsToMarkdown(m.name, items));
        previewBlocks.push(`
          <div class="ro-mod">
            <div class="ro-mod-head"><b>${escapeHtml(m.name)}</b><span>${items.length} à revoir</span></div>
            ${items.slice(0, 5).map(it => `
              <div class="ro-item ${it.verdict}">
                <span class="ro-qn">Q${it.qn}</span>
                <span class="ro-text">${escapeHtml((it.text || '').replace(/\n+/g, ' ').slice(0, 120))}${(it.text || '').length > 120 ? '…' : ''}</span>
                <span class="ro-corr" title="Correction officielle">✓ ${escapeHtml((it.correct || []).join(', ') || '—')}</span>
              </div>`).join('')}
            ${items.length > 5 ? `<div class="ro-more">+ ${items.length - 5} autre(s) dans le prompt…</div>` : ''}
          </div>`);
      }

      if (totalItems === 0) {
        currentPrompt = '';
        copyBtn.disabled = dlBtn.disabled = true;
        summary.textContent = 'Aucune erreur sur les modules choisis. 🎉';
        out.innerHTML = previewBlocks.join('') ||
          `<div class="report-empty"><div class="ico">🎉</div>Aucune erreur enregistrée.<br><small>Réponds à des questions en Entraînement ou Examen, puis reviens.</small></div>`;
        return;
      }

      const s = reportStats(allItems);
      currentPrompt = buildAIReportPrompt(reportStatsToMarkdown(s), sections, { items: totalItems, modules: modulesWithErrors });
      copyBtn.disabled = dlBtn.disabled = false;
      summary.innerHTML = `<b>${totalItems}</b> question(s) à revoir · ${modulesWithErrors} module(s) · <span class="rt-chars">${currentPrompt.length.toLocaleString('fr-FR')} caractères</span>`;
      // The Personalized Revision Plan is shown ON THE PAGE ONLY — it is built
      // from `s` here and deliberately NOT part of `currentPrompt`, so it is
      // never copied to the clipboard nor written to the downloaded .txt.
      out.innerHTML = revisionPlanHtml(s) + statsPanelHtml(s) + previewBlocks.join('');
    }

    // App-computed study plan (on-screen only). Splits mostly-wrong topics
    // (real knowledge gaps → deep work) from mostly-partial ones (nearly there
    // → quick wins), and orders them by how often they cost you points.
    function revisionPlanHtml(s) {
      const top = s.topicRows.slice(0, 6);
      const gaps  = s.topicRows.filter(r => r.wrong >  r.partial).slice(0, 6).map(r => r.topic);
      const close = s.topicRows.filter(r => r.partial >= r.wrong).slice(0, 6).map(r => r.topic);
      const item = (r, i) => {
        const isGap = r.wrong > r.partial;
        const action = isGap
          ? 'Lacune de connaissances — reprends les bases de ce thème.'
          : 'Tu y es presque — affine les détails, les exceptions et les pièges.';
        return `<li class="pi ${isGap ? 'gap' : 'close'}">
          <span class="pi-rank">${i + 1}</span>
          <span class="pi-body">
            <span class="pi-top"><b>${escapeHtml(r.topic)}</b><span class="pi-count">${r.count} erreur(s) · ${r.wrong}✗ ${r.partial}◔</span></span>
            <span class="pi-action">${action}</span>
          </span>
        </li>`;
      };
      return `
        <div class="ro-plan">
          <div class="ro-plan-head">
            <h3>🗺️ Personalized Revision Plan</h3>
            <span class="ro-plan-badge" title="Cette section reste sur la page — elle n'est ni copiée ni incluse dans le .txt">👁 affiché ici · pas dans le prompt</span>
          </div>
          <p class="ro-plan-sub">D'après tes <b>${s.total}</b> erreur(s), commence dans cet ordre :</p>
          <ol class="ro-plan-list">${top.map(item).join('')}</ol>
          <div class="ro-plan-tips">
            ${gaps.length  ? `<div>📚 <b>À reprendre à fond</b> (lacunes réelles) : ${gaps.map(escapeHtml).join(' · ')}</div>` : ''}
            ${close.length ? `<div>⚡ <b>Quick wins</b> (tu y es presque) : ${close.map(escapeHtml).join(' · ')}</div>` : ''}
            <div>✅ <b>Ensuite</b> : reteste ces thèmes en mode Examen pour valider tes progrès.</div>
          </div>
        </div>`;
    }

    // A compact on-page version of the statistical analysis (mirrors the .txt).
    function statsPanelHtml(s) {
      const top = s.topicRows.slice(0, 8);
      const maxc = top.length ? top[0].count : 1;
      return `
        <div class="ro-stats">
          <div class="ro-stats-row">
            <div class="ro-stat"><b>${s.total}</b><span>à revoir</span></div>
            <div class="ro-stat bad"><b>${s.wrong}</b><span>✗ fausses (${s.pct(s.wrong)}%)</span></div>
            <div class="ro-stat mid"><b>${s.partial}</b><span>◔ partielles (${s.pct(s.partial)}%)</span></div>
            <div class="ro-stat"><b>${s.modRows.length}</b><span>modules</span></div>
          </div>
          <div class="ro-stats-topics">
            <div class="ro-stats-lbl">🎯 Thèmes les plus ratés — forte rentabilité, à réviser d'abord</div>
            ${top.map(r => `
              <div class="ro-topic">
                <span class="rt-name">${escapeHtml(r.topic)}</span>
                <span class="rt-bar"><span style="width:${Math.round((r.count / maxc) * 100)}%"></span></span>
                <span class="rt-n">${r.count}</span>
              </div>`).join('')}
          </div>
          <div class="ro-stats-foot">La classification (connaissance · raisonnement · piège) et les notions prioritaires sont demandées à l'IA dans le prompt.</div>
        </div>`;
    }

    // Checkbox + bulk wiring
    root.querySelectorAll('.rp-mod input[type=checkbox]').forEach(cb => {
      cb.addEventListener('change', () => {
        if (cb.checked) selected.add(cb.dataset.slug); else selected.delete(cb.dataset.slug);
        regenerate();
      });
    });
    const setAll = (pred) => {
      selected = new Set(mods.filter(pred).map(m => m.slug));
      root.querySelectorAll('.rp-mod input[type=checkbox]').forEach(cb => { cb.checked = selected.has(cb.dataset.slug); });
      regenerate();
    };
    root.querySelector('#rp-all').addEventListener('click', () => setAll(() => true));
    root.querySelector('#rp-none').addEventListener('click', () => setAll(() => false));
    root.querySelector('#rp-wrong').addEventListener('click', () => setAll(m => quickWrongCount(m.slug) > 0));

    copyBtn.addEventListener('click', () => {
      if (!currentPrompt) return;
      copyText(currentPrompt).then(ok => toast(
        ok ? `📋 Prompt copié (${currentPrompt.length.toLocaleString('fr-FR')} car.)` : '⚠️ Copie impossible — sélectionne le texte et copie à la main',
        ok ? 'ok' : 'warn'));
    });
    dlBtn.addEventListener('click', () => {
      if (!currentPrompt) return;
      const ok = downloadTextFile(`qe-prompt-ia-${localDayStr()}.txt`, currentPrompt);
      toast(ok ? '⬇ Prompt téléchargé' : '⚠️ Téléchargement impossible', ok ? 'ok' : 'warn');
    });

    // Keyboard: C copies, Esc → dashboard.
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      const inField = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
      if (inField) return;
      if (handleGlobalKeys(e)) return;
      if ((e.key === 'c' || e.key === 'C') && !copyBtn.disabled) { e.preventDefault(); copyBtn.click(); }
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);

    // Keep the on-screen report honest when a module's progress is reset
    // elsewhere: re-read localStorage and rebuild when this page is restored
    // from the back/forward cache (back button) or when another tab changes a
    // qe:answers/exam/progress key. Otherwise it could show errors just wiped.
    window.addEventListener('pageshow', (e) => { if (e.persisted) regenerate(); });
    window.addEventListener('storage', (e) => {
      if (!e.key || /^qe:(answers|exam|progress)\./.test(e.key)) regenerate();
    });

    regenerate();
  }

  // =====================================================================
  // ==============  HIGH-YIELD ANALYSIS PAGE (high-yield.html)  =========
  // =====================================================================
  // A document browser: lists every module (no quiz) and links/previews its
  // high-yield analysis doc (PDF / Word / txt) from qe-analysis/<slug>/. The
  // available docs come from window.QE_ANALYSIS, baked by tools/build-analysis.js.
  function bootHighYield() {
    const hyParams = new URLSearchParams(location.search);
    if (hyParams.get('m') && hyParams.get('print')) { bootHYPrint(hyParams.get('m')); return; }
    if (hyParams.get('m')) { bootHYTrainer(hyParams.get('m'), hyParams.get('d') === 'quiz'); return; }
    buildTopbar({ search: false, active: 'highyield', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Forte rentabilité</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const mods = window.QE_MODULES || [];
    const sems = window.QE_SEMESTERS || {};
    const counts = window.QE_COUNTS || {};
    const analysis = window.QE_ANALYSIS || {};
    const semNum = (s) => parseInt(String(s).replace(/\D/g, ''), 10) || 0;
    const grouped = {};
    mods.forEach(m => { (grouped[m.sem] ||= []).push(m); });

    const PREVIEWABLE = /\.(pdf|txt|md)$/i;
    const docMeta = (f) => {
      if (/\.pdf$/i.test(f))        return { icon: '📄' };
      if (/\.(docx?|odt)$/i.test(f)) return { icon: '📝' };
      if (/\.(txt|md)$/i.test(f))    return { icon: '📃' };
      if (/\.pptx?$/i.test(f))       return { icon: '📊' };
      return { icon: '📎' };
    };
    const available = mods.filter(m => (analysis[m.slug] || []).length).length;

    const card = (m) => {
      const files = analysis[m.slug] || [];
      const base = `qe-analysis/${m.slug}/`;
      const cnt = counts[m.slug];
      const meta = `${m.sem}${cnt ? ' · ' + cnt.questions + ' Q' : ''}`;
      if (!files.length) {
        return `<div class="hy-card empty">
          <div class="hy-title">${escapeHtml(m.name)}</div>
          <div class="hy-meta">${meta}</div>
          <div class="hy-soon">Analyse à venir</div>
        </div>`;
      }
      const docs = files.map((f) => {
        const href = base + encodeURIComponent(f);
        const can = PREVIEWABLE.test(f);
        return `<div class="hy-doc">
          <span class="hy-doc-name">${docMeta(f).icon} ${escapeHtml(f)}</span>
          <span class="hy-doc-act">
            ${can ? `<button class="mini hy-prev" data-src="${escapeHtml(href)}" data-name="${escapeHtml(f)}">Aperçu</button>` : ''}
            <a class="mini" href="${escapeHtml(href)}" target="_blank" rel="noopener">Ouvrir ↗</a>
            <a class="mini" href="${escapeHtml(href)}" download="${escapeHtml(f)}">Télécharger ↓</a>
          </span>
        </div>`;
      }).join('');
      const hx = (window.QE_HY_INDEX || {})[m.slug];
      const train = hx ? `<div class="hy-train">
          <a class="mini hy-go" href="high-yield.html?m=${encodeURIComponent(m.slug)}" title="Les vraies questions (corrections officielles), classées par rang HY, corrigées avec la fiche">▶ Questions officielles <b>${hx.linked}</b></a>
          <a class="mini" href="high-yield.html?m=${encodeURIComponent(m.slug)}&amp;d=quiz" title="Cartes vrai/faux tirées de la fiche HY">🧠 Quiz fiche <b>${hx.quiz}</b></a>
          ${hx.qpdf ? `<a class="mini" href="qe-analysis/${encodeURIComponent(m.slug)}/quiz/${encodeURIComponent(hx.qpdf)}" download="${escapeHtml(hx.qpdf)}" title="Tout le module en quiz fiche, corrigé à la fin">⬇ PDF</a>` : ''}
        </div>` : '';
      return `<div class="hy-card has">
        <div class="hy-title">${escapeHtml(m.name)} <span class="hy-badge">${files.length}</span></div>
        <div class="hy-meta">${meta}</div>
        ${train}
        <div class="hy-docs">${docs}</div>
        <div class="hy-preview"></div>
      </div>`;
    };

    const EXTRA_RESOURCES = [
      {
        title: 'RMMG — Noms des Médicaments Génériques',
        source: { label: 'ammps.gov.ma', href: 'https://www.ammps.gov.ma/repertoire-medicaments-generiques' },
        files: [
          { name: 'Anki v4 (2 000 cartes)', icon: '🃏',
            href: 'https://raw.githubusercontent.com/achma-learning/anki-decks/main/RMMG-AMMPS/v4%20medicaments_generiques_maroc.apkg',
            dl: 'v4 medicaments_generiques_maroc.apkg' },
          { name: 'Dictionnaire pharmacologique', icon: '📄',
            href: 'https://raw.githubusercontent.com/achma-learning/anki-decks/main/RMMG-AMMPS/dictionnaire%20pharmacologique%20-%20medicament.pdf',
            dl: 'dictionnaire pharmacologique - medicament.pdf' },
        ]
      },
      {
        title: 'Médicaments essentiels (MSF)',
        source: { label: 'MSF Medical Guidelines', href: 'https://medicalguidelines.msf.org/fr/viewport/EssDr/francais/medicaments-essentiels-16682579.html' },
        files: [
          { name: 'Guide MSF guideline-339-fr', icon: '📄',
            href: 'https://raw.githubusercontent.com/achma-learning/anki-decks/main/RMMG-AMMPS/M%C3%A9dicaments%20essentiels%20(MSF)%20guideline-339-fr.pdf',
            dl: 'Médicaments essentiels (MSF) guideline-339-fr.pdf' },
        ]
      }
    ];
    const extraCard = (res) => {
      const docs = res.files.map(f => `<div class="hy-doc">
          <span class="hy-doc-name">${f.icon} ${escapeHtml(f.name)}</span>
          <span class="hy-doc-act">
            <a class="mini" href="${escapeHtml(f.href)}" target="_blank" rel="noopener">Ouvrir ↗</a>
            <a class="mini" href="${escapeHtml(f.href)}" download="${escapeHtml(f.dl)}">Télécharger ↓</a>
          </span>
        </div>`).join('');
      return `<div class="hy-card has">
        <div class="hy-title">${escapeHtml(res.title)} <span class="hy-badge">${res.files.length}</span></div>
        <div class="hy-meta">Source : <a href="${escapeHtml(res.source.href)}" target="_blank" rel="noopener">${escapeHtml(res.source.label)} ↗</a></div>
        <div class="hy-docs">${docs}</div>
      </div>`;
    };

    root.innerHTML = `
      <div class="container hy-page">
        <div class="hero hy-hero">
          <h1>📈 Questions à forte rentabilité</h1>
          <p>Pour chaque module, le document d'analyse <b>high-yield</b> (leçons classées par fréquence, Q/R dédupliquées et pièges ⚠) produit avec le skill <code>qe-analysis</code>. <b>${available}/${mods.length}</b> module(s) disponible(s).</p>
        </div>
        <div id="hy-grid">
          ${Object.keys(grouped).sort((a, b) => semNum(b) - semNum(a)).map(sem => `
            <div class="semester">
              <div class="semester-head"><span class="tag">${sem.toUpperCase()}</span><span class="name">${escapeHtml(sems[sem] || '')}</span></div>
              <div class="hy-cards">${grouped[sem].map(card).join('')}</div>
            </div>`).join('')}
        </div>
        <div class="semester" style="margin-top:24px;">
          <div class="semester-head"><span class="tag">PLUS</span><span class="name">Ressources complémentaires</span></div>
          <div class="hy-cards">${EXTRA_RESOURCES.map(extraCard).join('')}</div>
        </div>
      </div>
    `;

    // Inline preview (PDF / txt) via an iframe — toggles open/closed per doc.
    root.querySelectorAll('.hy-prev').forEach(btn => {
      btn.addEventListener('click', () => {
        const cardEl = btn.closest('.hy-card');
        const host = cardEl.querySelector('.hy-preview');
        const src = btn.dataset.src;
        if (host.dataset.src === src && host.innerHTML) { host.innerHTML = ''; host.dataset.src = ''; btn.classList.remove('on'); return; }
        cardEl.querySelectorAll('.hy-prev').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
        host.dataset.src = src;
        host.innerHTML = `<iframe class="hy-frame" src="${escapeHtml(src)}" title="${escapeHtml(btn.dataset.name)}"></iframe>`;
      });
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (handleGlobalKeys(e)) return;
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);
  }

  // ----- High-yield trainer (high-yield.html?m=<slug>[&d=quiz]) -----
  // Two decks on the Condensé trainer, from data/<slug>.hy.js (tools/build-hy.js):
  //  · « Questions officielles » — the module's Condensé items (real questions,
  //    official keys) ordered by the high-yield PDF's lesson rank; the correction
  //    shows the fiche block the question tests (exact "📋 Vu" link, else the
  //    closest block by text). Progress: LS 'hy.<slug>'.
  //  · « Quiz fiche » (&d=quiz) — one card per fiche block: facts true, traps
  //    false with their correction. Progress: LS 'hyq.<slug>'.
  function loadScriptOnce(src, test) {
    return new Promise((resolve, reject) => {
      if (test()) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src; s.onload = () => test() ? resolve() : reject(new Error('unexpected data'));
      s.onerror = () => reject(new Error('missing ' + src));
      document.head.appendChild(s);
    });
  }
  // Printable « Quiz fiche » of a whole module (high-yield.html?m=<slug>&d=quiz&print=1):
  // the cards lesson by lesson with empty boxes, then the answer key with each
  // false statement's correction. tools/build-hy-pdf.js prints it to
  // qe-analysis/<slug>/quiz/<slug>-quiz-fiche.pdf.
  function bootHYPrint(slug) {
    document.documentElement.classList.add('hy-print-doc');
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const mod = (window.QE_MODULES || []).find(m => m.slug === slug) || { slug, name: slug, sem: '' };
    loadScriptOnce('data/' + slug + '.hy.js', () => window.QE_HY && window.QE_HY.slug === slug).then(() => {
      const H = window.QE_HY;
      let n = 0;
      const num = new Map();
      H.quiz.forEach(it => num.set(it.id, ++n));
      const stem = (it) => it.stem.replace(/\s+—\s+cochez les propositions justes$/, '');
      const byLesson = new Map();
      H.quiz.forEach(it => (byLesson.get(it.li) || byLesson.set(it.li, []).get(it.li)).push(it));
      const lessonHead = (L) => `<h2 class="hp-lesson"><span class="hp-rank">RANG ${L.r}</span> ${escapeHtml(L.title)}${L.meta ? ` <small>${escapeHtml((L.meta.match(/~?[\d.,]+\s*Q\/exam\w*/) || [''])[0])}</small>` : ''}</h2>`;
      const cards = [...byLesson.entries()].map(([li, its]) => lessonHead(H.lessons[li]) + its.map(it => `
        <div class="hp-card">
          <div class="hp-q"><b>${num.get(it.id)}.</b> ${escapeHtml(stem(it))} <span class="hp-hint">— cochez les propositions justes</span></div>
          ${it.props.map((p, i) => `<div class="hp-opt"><span class="hp-box"></span><b>${cdLetter(i)}</b> ${escapeHtml(p.t)}</div>`).join('')}
        </div>`).join('')).join('');
      const key = H.quiz.map(it => {
        const ok = it.props.map((p, i) => p.ok ? cdLetter(i) : null).filter(Boolean).join(', ') || '—';
        const fx = it.props.map((p, i) => !p.ok ? `<div class="hp-fx"><b>${cdLetter(i)}</b> ✗ ${escapeHtml(p.t)}${p.fix ? ` <span class="hp-arrow">→ ${escapeHtml(p.fix)}</span>` : ''}${p.g ? ' <i>(reformulé)</i>' : ''}</div>` : '').join('');
        return `<div class="hp-key"><div><b>${num.get(it.id)}.</b> ${ok}</div>${fx}</div>`;
      }).join('');
      const date = new Date().toLocaleDateString('fr-FR');
      root.innerHTML = `<div class="hy-print">
        <header class="hp-title">
          <h1>${escapeHtml(mod.name)} — Quiz fiche HY</h1>
          <p>${escapeHtml(String(mod.sem || '').toUpperCase())} · ${H.quiz.length} cartes · ${H.lessons.length} leçons classées par fréquence aux examens · source : ${escapeHtml(H.pdf || 'fiche HY')} · ${date}</p>
          <p class="hp-warn">Cartes construites depuis la fiche high-yield : faits = vrais, pièges = faux. Ce ne sont pas des énoncés officiels de la faculté ; « reformulé » = phrase négative de la fiche retournée automatiquement. Corrigé en fin de document.</p>
        </header>
        ${cards}
        <section class="hp-keys"><h2 class="hp-lesson">Corrigé</h2>${key}</section>
      </div>`;
      document.title = `${mod.name} — Quiz fiche HY`;
      document.documentElement.classList.add('hy-print-ready');
    }).catch(() => { root.innerHTML = `<p style="padding:20px">Pas de quiz fiche pour ${escapeHtml(mod.name)}.</p>`; });
  }

  function bootHYTrainer(slug, quiz) {
    const mod = (window.QE_MODULES || []).find(m => m.slug === slug) || { slug, name: slug, sem: '' };
    buildTopbar({ search: false, active: 'highyield', crumbHtml: `<a href="index.html">Dashboard</a> · <a href="high-yield.html">Forte rentabilité</a> · <b>${escapeHtml(mod.name)}</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    root.innerHTML = '<div class="cd-landing"><p>Chargement…</p></div>';
    const fail = () => { root.innerHTML = `<div class="cd-landing"><p>Pas de fiche HY en questions pour <b>${escapeHtml(mod.name)}</b>.</p><p><a href="high-yield.html">← Forte rentabilité</a></p></div>`; };
    const hyOk = () => window.QE_HY && window.QE_HY.slug === slug;
    const loads = [loadScriptOnce('data/' + slug + '.hy.js', hyOk)];
    if (!quiz) loads.push(loadCondensed(slug, ''));
    Promise.all(loads).then(() => {
      const H = window.QE_HY;
      const nLinked = Object.keys(H.link).length;
      const enc = encodeURIComponent(slug);
      const top = `<div class="hy-tabs">
          <a class="hy-tab ${quiz ? '' : 'on'}" href="high-yield.html?m=${enc}" title="Vraies questions, corrections officielles, classées par rang HY">📋 Questions officielles <small>${nLinked}</small></a>
          <a class="hy-tab ${quiz ? 'on' : ''}" href="high-yield.html?m=${enc}&amp;d=quiz" title="Cartes vrai/faux construites depuis la fiche HY">🧠 Quiz fiche <small>${H.quiz.length}</small></a>
          ${quiz ? '<div class="hy-note">Cartes tirées de la fiche HY : faits = vrais, pièges = faux. Ce ne sont pas des énoncés officiels — « reformulé » = phrase négative de la fiche retournée automatiquement.</div>' : ''}
          ${quiz ? `<a class="hy-tab" href="${(window.QE_HY_INDEX || {})[slug] && window.QE_HY_INDEX[slug].qpdf ? `qe-analysis/${enc}/quiz/${encodeURIComponent(window.QE_HY_INDEX[slug].qpdf)}" download="${escapeHtml(window.QE_HY_INDEX[slug].qpdf)}` : `high-yield.html?m=${enc}&amp;d=quiz&amp;print=1" target="_blank" rel="noopener`}" title="Tout le module en quiz fiche (PDF, corrigé à la fin)">⬇ Quiz PDF</a>` : ''}
          ${H.pdf ? `<a class="hy-tab ghost" href="qe-analysis/${enc}/${encodeURIComponent(H.pdf)}" target="_blank" rel="noopener">📄 PDF</a>` : ''}
        </div>`;
      const lessonName = (li) => li >= 0 && H.lessons[li] ? `#${H.lessons[li].r} ${H.lessons[li].title}` : 'Hors fiche HY';
      const rankHead = (li) => {
        const L = H.lessons[li];
        if (!L) return '<div class="hy-rank off">Hors fiche HY</div>';
        return `<div class="hy-rank"><span class="hy-rank-n">RANG ${L.r}</span> ${escapeHtml(L.title)}${L.meta ? ` <span class="hy-rank-meta">${escapeHtml((L.meta.match(/~?[\d.,]+\s*Q\/exam\w*/) || [''])[0])}</span>` : ''}</div>`;
      };
      const ul = (arr, cls) => arr.length ? `<ul class="${cls}">${arr.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>` : '';
      const blockHtml = (L, B) => `<div class="hy-blk">
          ${B.h ? `<div class="hy-blk-h">${escapeHtml(B.h)}</div>` : ''}
          ${ul(B.facts, 'hy-facts')}${ul(B.traps.map(t => t.replace(/^(⚠\s*)+/, '')), 'hy-traps')}
          ${B.vu ? `<div class="hy-vu">📋 ${escapeHtml(B.vu)}</div>` : ''}
        </div>`;
      const ficheHtml = (li, bi, how, notes, ownCard) => {
        const L = H.lessons[li];
        if (!L) return '';
        const HOW = { v: ['📋 fiche liée', 'La fiche cite cette question (📋 Vu)'], s: ['≈ fiche la plus proche', 'Rapprochement automatique par le texte — à vérifier'], l: ['leçon', 'Aucune fiche précise : toute la leçon'] };
        const h = HOW[how] || null;
        const B = bi >= 0 ? L.blocks[bi] : null;
        const others = L.blocks.filter((_, j) => j !== bi);
        return `<div class="hy-fiche">
          <div class="hy-fiche-head">📈 Fiche HY · RANG ${L.r} — ${escapeHtml(L.title)}${h ? ` <span class="hy-how ${how}" title="${escapeHtml(h[1])}">${h[0]}</span>` : ''}</div>
          ${notes && notes.length ? `<div class="hy-notes">${notes.map(n => `⚠ ${escapeHtml(n)}`).join('<br>')}</div>` : ''}
          ${B && !ownCard ? blockHtml(L, B) : ''}
          ${B && ownCard && B.vu ? `<div class="hy-vu">📋 ${escapeHtml(B.vu)}</div>` : ''}
          ${others.length ? `<details class="hy-more"${B ? '' : ' open'}><summary>${B ? 'Le reste de la leçon' : 'Toute la leçon'} (${others.length} fiche${others.length > 1 ? 's' : ''})</summary>${others.map(x => blockHtml(L, x)).join('')}</details>` : ''}
          ${L.src ? `<div class="hy-src">📖 ${escapeHtml(L.src)}</div>` : ''}
        </div>`;
      };
      const common = {
        top, noFilter: quiz,
        sideTitle: `${mod.name} · HY ${quiz ? 'quiz' : 'officielles'}`,
        groupName: lessonName,
      };
      let runner;
      if (quiz) {
        const D = { slug, name: mod.name, codes: H.codes, items: H.quiz };
        runner = runCondensed(D, root, { ...common, ns: 'hyq', group: (it) => it.li, head: (it) => rankHead(it.li), after: (it) => ficheHtml(it.li, it.bi, null, it.notes, true) });
      } else {
        const C = window.QE_CONDENSED;
        const pos = (it) => { const l = H.link[it.id]; return l ? [l[0], l[1] < 0 ? 999 : l[1]] : [9999, 0]; };
        const items = C.items.slice().sort((a, b) => { const pa = pos(a), pb = pos(b); return pa[0] - pb[0] || pa[1] - pb[1] || b.n - a.n; });
        const D = { ...C, items };
        const li = (it) => (H.link[it.id] || [-1])[0];
        runner = runCondensed(D, root, { ...common, ns: 'hy', group: li, head: (it) => rankHead(li(it)),
          after: (it) => { const l = H.link[it.id]; return l ? ficheHtml(l[0], l[1], l[2]) : '<div class="hy-fiche"><div class="hy-fiche-head">📈 Aucune fiche HY ne couvre cette question.</div></div>'; } });
      }
      state.viewer = runner;
    }).catch(fail);
  }

  // =====================================================================
  // ==================  CONDENSÉ PAGE (condensed.html)  =================
  // =====================================================================
  // High-yield set built from all past sessions of a module: the same question
  // asked in several sessions is merged into one (propositions of every version,
  // most frequent first), clinical cases are kept whole, and items are ordered
  // by how many sessions asked them. Data: data/<slug>.condensed.js
  // (window.QE_CONDENSED, tools/build-condensed.js). Progress lives in
  // LS 'condensed.<slug>' = { [itemId]: { p, c, v, ts } } and is separate from
  // the module's normal answers.
  //   condensed.html            → list of modules that have a condensed set
  //   condensed.html?m=<slug>   → the trainer
  const CD_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const cdLetter = (i) => i < 26 ? CD_LETTERS[i] : 'Z' + (i - 25);
  const cdTier = (n) => n >= 5 ? 0 : n >= 3 ? 1 : n === 2 ? 2 : 3;
  const CD_TIERS = ['🔥 ×5 et plus', '×3 – ×4', '×2', '×1 · posées une seule fois'];
  function condensedKeys(extra) {
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (handleGlobalKeys(e)) return;
      if (extra) extra(e);
    }, true);
  }
  // Load data/<slug>.condensed.js (base = '' from the site root, '../' from modules/).
  function loadCondensed(slug, base) {
    return new Promise((resolve, reject) => {
      if (window.QE_CONDENSED && window.QE_CONDENSED.slug === slug) { resolve(window.QE_CONDENSED); return; }
      const s = document.createElement('script');
      s.src = (base || '') + 'data/' + slug + '.condensed.js';
      s.onload = () => (window.QE_CONDENSED && window.QE_CONDENSED.slug === slug) ? resolve(window.QE_CONDENSED) : reject(new Error('unexpected data'));
      s.onerror = () => reject(new Error('missing ' + s.src));
      document.head.appendChild(s);
    });
  }

  // ===== Lesson picker (curriculum filter dialog) =====
  // Shared by the Training viewer and the Condensé trainer. opts:
  //   info     window.QE_LESSONS[slug] (or null: raw topics only)
  //   entries  [{ keys: ['l3', 'g0', 't:<topic>'…], done, ok, topics: [...] }], one per question / item
  //   selected keys applied now · onApply(keys) · unit ['item', 'items'] · abbr 'it' · doneOne/doneMany
  // Keys: 'l<i>' = lesson i, 'g<i>' = sub-module i, 't:<topic>' = outside the curriculum.
  function openLessonPicker(opts) {
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    const lessonInfo = opts.info, entries = opts.entries;
    const [one, many] = opts.unit || ['question', 'questions'];
    const abbr = opts.abbr || 'q';
    const draft = new Set(opts.selected || []);
    // Per-key stats: entries, answered (with a known correction), correct.
    const stats = new Map();
    const keyCounts = new Map();
    const rawTopics = new Map();   // key → the question topics behind it (searchable: "rao", "mvte"…)
    entries.forEach(e => {
      e.keys.forEach(k => {
        keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
        (e.topics || []).forEach(t => { if (t) (rawTopics.get(k) || rawTopics.set(k, new Set()).get(k)).add(t); });
        const s = stats.get(k) || { n: 0, done: 0, ok: 0 };
        s.n++; if (e.done) { s.done++; if (e.ok) s.ok++; }
        stats.set(k, s);
      });
    });
    const rows = [];   // { key, label, group?, depth }
    if (lessonInfo) {
      lessonInfo.groups.forEach((g, gi) => {
        if (g) rows.push({ key: 'g' + gi, label: g, group: true });
        lessonInfo.lessons.forEach((l, li) => {
          if (lessonInfo.lessonGroup[li] === gi) rows.push({ key: 'l' + li, label: l, parent: g ? 'g' + gi : null });
        });
      });
    }
    const others = [...keyCounts.keys()].filter(k => k.startsWith('t:')).sort((a, b) => a.localeCompare(b, 'fr'));
    const statTxt = (k) => {
      const s = stats.get(k);
      if (!s) return '0';
      const acc = s.done ? ` · ${Math.round((s.ok / s.done) * 100)}%` : '';
      return `${s.n} ${abbr} · ${s.done} ${s.done > 1 ? (opts.doneMany || 'faites') : (opts.doneOne || 'faite')}${acc}`;
    };
    const accCls = (k) => {
      const s = stats.get(k);
      if (!s || s.done < 3) return '';
      const a = s.ok / s.done;
      return a >= 0.75 ? ' good' : a < 0.5 ? ' weak' : ' mid';
    };
    const rowHtml = (r) => {
      const empty = !keyCounts.has(r.key);
      // 📄 the cours' first Drive file (opens Drive; doesn't toggle the row)
      const li = /^l\d+$/.test(r.key) ? +r.key.slice(1) : -1;
      const doc = li >= 0 && lessonInfo && lessonInfo.links && lessonInfo.links.l && lessonInfo.links.l[li];
      return `<div class="lf-row${r.group ? ' lf-group' : ''}${r.parent ? ' lf-child' : ''}${empty ? ' empty' : ''}" data-key="${escapeHtml(r.key)}"${r.parent ? ` data-parent="${r.parent}"` : ''} data-search="${escapeHtml([r.label, ...(r.group ? [] : rawTopics.get(r.key) || [])].join(' | '))}">
        <span class="lf-check" aria-hidden="true"></span>
        <span class="label">${escapeHtml(r.label)}${doc ? ` <a class="lf-doc" href="${escapeHtml(doc[0][1])}" target="_blank" rel="noopener" title="Cours sur Google Drive : ${escapeHtml(doc.map(d => d[0]).join(' · '))}">📄</a>` : ''}</span>
        <span class="right${accCls(r.key)}">${statTxt(r.key)}</span>
      </div>`;
    };
    const overlay = makeOverlay((panel) => {
      panel.classList.add('lf-panel');
      panel.innerHTML = `
        <h3>🏷 Filtrer par cours${lessonInfo ? ` — <span class="lf-cur">${escapeHtml(lessonInfo.cur)}</span>` : ''}</h3>
        <input class="lf-search" type="search" placeholder="Rechercher un cours…" autocomplete="off" spellcheck="false">
        <div class="lf-list">
          ${rows.map(rowHtml).join('')}
          ${others.length ? `<div class="group-title lf-others">${lessonInfo ? 'Autres thèmes (hors curriculum)' : 'Thèmes'}</div>
            ${others.map(k => rowHtml({ key: k, label: k.slice(2) })).join('')}` : ''}
        </div>
        <div class="lf-actions">
          <span class="lf-summary"></span>
          <button type="button" class="mini" id="lf-hide-empty" title="Cacher les cours sans question">Masquer vides</button>
          <button type="button" class="mini" id="lf-clear">Tout effacer</button>
          <button type="button" class="primary" id="lf-apply">Appliquer</button>
        </div>
        <div class="esc-hint lf-keys">Tapez pour chercher · <kbd>↑</kbd><kbd>↓</kbd> naviguer · <kbd>Espace</kbd> cocher · <kbd>Entrée</kbd> appliquer · <kbd>Esc</kbd> fermer</div>
      `;
    });
    const panel = overlay.querySelector('.panel');
    const search = panel.querySelector('.lf-search');
    const allRows = [...panel.querySelectorAll('.lf-row')];
    let cursor = -1;
    const visibleRows = () => allRows.filter(r => !r.hidden && !r.classList.contains('empty'));
    const refresh = () => {
      allRows.forEach(r => {
        const on = draft.has(r.dataset.key);
        const viaParent = !on && r.dataset.parent && draft.has(r.dataset.parent);
        r.classList.toggle('on', on);
        r.classList.toggle('via', !!viaParent);
        r.setAttribute('aria-checked', String(on || !!viaParent));
      });
      let n = 0;
      if (draft.size) entries.forEach(e => { if (e.keys.some(k => draft.has(k))) n++; });
      panel.querySelector('.lf-summary').textContent = draft.size
        ? `${n} ${one}(s) · ${draft.size} sélection(s)`
        : `Aucun filtre · ${entries.length} ${many}`;
    };
    const setCursor = (i) => {
      const vis = visibleRows();
      allRows.forEach(r => r.classList.remove('focused'));
      if (!vis.length) { cursor = -1; return; }
      cursor = Math.max(0, Math.min(vis.length - 1, i));
      vis[cursor].classList.add('focused');
      vis[cursor].scrollIntoView({ block: 'nearest' });
    };
    const toggleRow = (r) => {
      if (!r || r.classList.contains('empty')) return;
      const k = r.dataset.key;
      if (draft.has(k)) draft.delete(k); else draft.add(k);
      refresh();
    };
    const apply = () => { closeOverlays(); opts.onApply([...draft]); };
    allRows.forEach(r => {
      r.setAttribute('role', 'checkbox');
      r.addEventListener('click', () => toggleRow(r));
    });
    panel.querySelectorAll('.lf-doc').forEach(a => a.addEventListener('click', (e) => e.stopPropagation()));
    search.addEventListener('input', () => {
      const q = norm(search.value);
      const shown = new Set();
      allRows.forEach(r => {
        const hit = !q || norm(r.dataset.search).includes(q);
        r.hidden = !hit;
        r.classList.remove('ctx');
        if (hit && r.dataset.parent) shown.add(r.dataset.parent);
      });
      // Keep a sub-module header visible when one of its lessons matches.
      allRows.forEach(r => {
        if (r.hidden && r.classList.contains('lf-group') && shown.has(r.dataset.key)) { r.hidden = false; r.classList.add('ctx'); }
      });
      const othersHead = panel.querySelector('.lf-others');
      if (othersHead) othersHead.hidden = !allRows.some(r => !r.hidden && r.dataset.key.startsWith('t:'));
      // Cursor on the first real match, not a header shown only for context.
      setCursor(Math.max(0, visibleRows().findIndex(r => !r.classList.contains('ctx'))));
    });
    let hideEmpty = !!LS.get('lessonFilter.hideEmpty', false);
    const applyHideEmpty = () => {
      panel.classList.toggle('hide-empty', hideEmpty);
      panel.querySelector('#lf-hide-empty').textContent = hideEmpty ? 'Afficher vides' : 'Masquer vides';
    };
    panel.querySelector('#lf-hide-empty').addEventListener('click', () => {
      hideEmpty = !hideEmpty; LS.set('lessonFilter.hideEmpty', hideEmpty); applyHideEmpty();
    });
    applyHideEmpty();
    panel.querySelector('#lf-clear').addEventListener('click', () => { draft.clear(); refresh(); });
    panel.querySelector('#lf-apply').addEventListener('click', apply);
    overlay._qeOwnsTyping = true;
    overlay._qeKeyHandler = (e) => {
      const k = e.key;
      const inSearch = e.target === search;
      if (k === 'ArrowDown') { setCursor(cursor + 1); return true; }
      if (k === 'ArrowUp')   { setCursor(cursor - 1); return true; }
      if (k === 'Enter') {
        // Ctrl/⌘+Enter or Enter on an untouched search applies; Enter on a
        // focused row while searching toggles it first (quick pick).
        if (inSearch && search.value && cursor >= 0 && !e.ctrlKey && !e.metaKey) {
          const r = visibleRows()[cursor];
          if (r && !draft.has(r.dataset.key)) toggleRow(r);
        }
        apply(); return true;
      }
      if (k === ' ' && (!inSearch || cursor >= 0 && !search.value)) { toggleRow(visibleRows()[cursor]); return true; }
      // Typing anywhere goes to the search box.
      if (!inSearch && k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        search.focus(); search.value += k; search.dispatchEvent(new Event('input')); return true;
      }
      return false;
    };
    refresh();
    // Start the cursor on the first selected row (or the first row).
    const vis = visibleRows();
    const firstOn = vis.findIndex(r => draft.has(r.dataset.key));
    setCursor(firstOn >= 0 ? firstOn : 0);
    // Don't pop the on-screen keyboard on touch devices.
    if (!window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) setTimeout(() => search.focus(), 0);
    // Accent/case-insensitive search ("hepatite" finds "Hépatites").
    function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  }

  // ===== Google Drive course files (data/liste cours/lesson-links.json → QE_LESSONS[slug].links) =====
  // links = { f: [[label, href, isRecording]], l: { "<lesson idx>": [[title, href, prof, year]] } }
  const hasCoursLinks = (info) => !!(info && info.links);
  function coursFileIcon(t) {
    const ext = (String(t).match(/\.([a-z0-9]+)\s*$/i) || [])[1] || '';
    return /pdf/i.test(ext) ? '📕' : /pptx?|key/i.test(ext) ? '📊' : /docx?/i.test(ext) ? '📝' : /mp4|wmv|m4a|mp3|aac|webm/i.test(ext) ? '🎧' : '📄';
  }
  // Panel listing the course files of the given filter keys ('l<i>' lessons; other keys
  // only name the topic), then the module's Drive folders. Links open in Drive.
  function openCoursPanel(info, keys, title) {
    if (document.querySelector('.overlay')) { closeOverlays(); return; }
    const lk = info && info.links;
    const lessons = [...new Set((keys || []).filter(k => /^l\d+$/.test(k)).map(k => +k.slice(1)))];
    const groupsOnly = lessons.length ? [] : [...new Set((keys || []).filter(k => /^g\d+$/.test(k)).map(k => +k.slice(1)))];
    const fileRow = (f) => `<a class="cp-file" href="${escapeHtml(f[1])}" target="_blank" rel="noopener">
        <span class="cp-ico">${coursFileIcon(f[0])}</span>
        <span class="cp-t">${escapeHtml(String(f[0]).replace(/\.[a-z0-9]+\s*$/i, '').replace(/[_]+/g, ' ').trim())}</span>
        <span class="cp-meta">${escapeHtml([f[2], f[3]].filter(Boolean).join(' · '))}</span></a>`;
    const coursHtml = lessons.map(i => {
      const files = (lk && lk.l && lk.l[i]) || [];
      return `<div class="cp-cours"><div class="cp-name">${escapeHtml(info.lessons[i])}<span class="cp-group">${escapeHtml(info.groups[info.lessonGroup[i]] || '')}</span></div>
        ${files.length ? files.map(fileRow).join('') : '<div class="cp-none">Pas de fichier pour ce cours dans le Drive — voir les dossiers du module ci-dessous.</div>'}</div>`;
    }).join('');
    const other = !lessons.length
      ? `<div class="cp-none">${groupsOnly.length ? `Rattachée au sous-module <b>${escapeHtml(groupsOnly.map(g => info.groups[g]).join(', '))}</b>, sans cours précis` : 'Cette question n\'est rattachée à aucun cours du curriculum'} : voir les dossiers du module.</div>` : '';
    const folders = lk && lk.f && lk.f.length
      ? `<div class="group-title">Dossiers du module</div><div class="cp-folders">${lk.f.map(f => `<a class="cp-folder" href="${escapeHtml(f[1])}" target="_blank" rel="noopener">${f[2] ? '🎧' : '📁'} ${escapeHtml(f[0])}</a>`).join('')}</div>` : '';
    makeOverlay((panel) => {
      panel.classList.add('cours-panel');
      panel.innerHTML = `<h3>📄 Cours${title ? ` — <span class="lf-cur">${escapeHtml(title)}</span>` : ''}</h3>
        ${coursHtml}${other}${folders}
        <div class="esc-hint">S'ouvre dans Google Drive (internet nécessaire) · <kbd>Esc</kbd> fermer</div>`;
    });
  }

  // Filter keys of one question: its per-question classification, else its topic.
  function lessonKeysFor(info, key, topic) {
    const t = (topic || '').trim();
    const targets = info && ((info.qs && info.qs[key]) || (t && info.topics[t]));
    if (!targets || !targets.length) return ['t:' + (t || '(sans thème)')];
    const ks = new Set();
    targets.forEach(x => {
      if (x >= 0) { ks.add('l' + x); ks.add('g' + info.lessonGroup[x]); }
      else ks.add('g' + (-x - 1));
    });
    return [...ks];
  }

  function bootCondensed() {
    const params = new URLSearchParams(location.search);
    const slug = params.get('m');
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const index = window.QE_CONDENSED_INDEX || {};

    // ----- landing: list of condensed modules -----
    if (!slug) {
      buildTopbar({ search: false, active: 'condensed', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Condensé</b>` });
      const mods = (window.QE_MODULES || []).filter(m => index[m.slug]);
      const card = (m) => {
        const ix = index[m.slug];
        const st = LS.get('condensed.' + m.slug, {}) || {};
        const done = Object.values(st).filter(r => r && r.c).length;
        const good = Object.values(st).filter(r => r && r.c && r.v === 'ok').length;
        return `<a class="cd-mod" href="condensed.html?m=${encodeURIComponent(m.slug)}">
          <div class="cd-mod-title">${escapeHtml(m.name)} <span class="tag">${escapeHtml(m.sem.toUpperCase())}</span></div>
          <div class="cd-mod-meta">${ix.total} questions → <b>${ix.items}</b> items · ${ix.repeated} reposées · ${ix.cases} cas cliniques</div>
          <div class="cd-mod-meta">${done ? `${done}/${ix.items} faits · ${good}✓` : 'pas encore commencé'}</div>
        </a>`;
      };
      root.innerHTML = `<div class="cd-landing">
        <h2>📚 Condensé — l'examen à haut rendement</h2>
        <p class="cd-lead">Toutes les sessions d'un module, fusionnées : une question reposée dans plusieurs sessions n'apparaît
        qu'une fois, avec toutes les propositions vues au fil des années (les plus fréquentes d'abord). Les questions les plus
        reposées viennent en premier ; les cas cliniques restent entiers.</p>
        ${mods.length ? `<div class="cd-mods">${mods.map(card).join('')}</div>` : '<p>Aucun module condensé pour l\'instant.</p>'}
      </div>`;
      condensedKeys();
      return;
    }

    const mod = (window.QE_MODULES || []).find(m => m.slug === slug) || { slug, name: slug, sem: '' };
    buildTopbar({ search: false, active: 'condensed', crumbHtml: `<a href="index.html">Dashboard</a> · <a href="condensed.html">Condensé</a> · <b>${escapeHtml(mod.name)}</b>` });
    root.innerHTML = '<div class="cd-landing"><p>Chargement…</p></div>';
    loadCondensed(slug, '').then(D => { state.viewer = runCondensed(D, root); })
      .catch(() => { root.innerHTML = `<div class="cd-landing"><p>Pas de version condensée pour <b>${escapeHtml(mod.name)}</b>.</p><p><a href="condensed.html">← Modules condensés</a></p></div>`; });
  }

  // The trainer itself, used by condensed.html?m=<slug>, by a module page in
  // Condensé mode and by the high-yield trainer (high-yield.html?m=<slug>).
  // opts (all optional): ns (progress namespace, default 'condensed'),
  // group(it) / groupName(g) (sidebar sections), head(it) (HTML above the
  // stem), after(it) (HTML under the correction), top (HTML above the card),
  // sideTitle, noFilter. Returns { hwNav } for the Android volume buttons.
  function runCondensed(D, root, opts = {}) {
    const slug = D.slug;
    const items = D.items;
    const code = (l) => (D.codes && D.codes[l]) || l;
    const NS = opts.ns || 'condensed';
    const LSK = NS + '.' + slug, LSC = NS + '.cur.' + slug;
    let prog = LS.get(LSK, {}) || {};
    let idx = Math.min(Math.max(0, +LS.get(LSC, 0) || 0), items.length - 1);
    const hash = parseInt((location.hash || '').replace('#', ''), 10);
    if (hash >= 1 && hash <= items.length) idx = hash - 1;
    let picked = null;                       // q: Set of prop idx ; case: array of Sets
    let checked = false;
    let activeSub = 0;                       // case: sub-question the 1–9 keys answer
    let sideHidden = !!LS.get('condensed.sideHidden', document.documentElement.classList.contains('touch-ui'));

    const sessChips = (labels, cls = '') => labels.map(l => `<span class="cd-sess ${cls}${/\b20\d\d\b/.test(l) ? '' : ' rec'}" title="${escapeHtml(l)}${/\b20\d\d\b/.test(l) ? '' : ' — recueil, non compté dans ×N'}">${escapeHtml(code(l))}</span>`).join('');
    const badge = (it) => `<span class="cd-freq t${cdTier(it.n)}" title="Posée dans ${it.n} session${it.n > 1 ? 's' : ''}">×${it.n}</span>`;

    // ----- cours / sous-module filter (C) -----
    // An item belongs to every cours of the questions merged into it (all
    // sessions, every sub-question of a case): per-question classification
    // first, else the question's topic (it.tp), as in the Training filter.
    const info = (window.QE_LESSONS || {})[slug] || null;
    const itemKeys = items.map(it => [...new Set(it.keys.flatMap(k => lessonKeysFor(info, k, (it.tp || {})[k])))]);
    const known = new Set(itemKeys.flat());
    const LSF = NS + '.filter.' + slug;
    let sel = new Set((LS.get(LSF, []) || []).filter(k => known.has(k)));
    let view = null;                         // item indexes inside the filter, or null = all
    const rebuildView = () => {
      view = sel.size ? items.map((_, i) => i).filter(i => itemKeys[i].some(k => sel.has(k))) : null;
      if (view && !view.length) view = null;
    };
    rebuildView();
    const order = () => view || items.map((_, i) => i);
    const isDone = (it) => !!(prog[it.id] && prog[it.id].c);
    const firstOpen = () => { const o = order(); const j = o.find(i => !isDone(items[i])); return j != null ? j : o[0]; };
    if (view && !view.includes(idx)) idx = firstOpen();
    const keyLabel = (k) => k.startsWith('t:') ? k.slice(2) : (k[0] === 'g' ? info.groups : info.lessons)[+k.slice(1)];
    // Cours of the current item, for the header (all of them, not only the first).
    const itemCours = (i) => itemKeys[i].filter(k => k[0] === 'l').map(keyLabel);
    function setFilter(keys) {
      sel = new Set(keys); LS.set(LSF, [...sel]); rebuildView();
      if (view && !view.includes(idx)) idx = firstOpen();
      LS.set(LSC, idx); history.replaceState(null, '', '#' + (idx + 1));
      load(); render();
      toast(view ? `🏷 Filtre : ${view.length} item(s)` : '🏷 Filtre retiré', 'ok');
    }
    function openFilter() {
      openLessonPicker({
        info, selected: [...sel], onApply: setFilter, unit: ['item', 'items'], abbr: 'it', doneOne: 'fait', doneMany: 'faits',
        entries: items.map((it, i) => {
          const r = prog[it.id];
          const done = !!(r && r.c && r.v && r.v !== 'unknown');
          return { keys: itemKeys[i], done, ok: done && r.v === 'ok', topics: Object.values(it.tp || {}) };
        }),
      });
    }
    function filterBarHtml() {
      if (!view) return '';
      const pos = view.indexOf(idx);
      const done = view.filter(i => isDone(items[i])).length;
      const names = [...sel].map(keyLabel);
      const shown = names.slice(0, 3).map(n => `<span class="lf-tag">${escapeHtml(n)}</span>`).join('');
      const more = names.length > 3 ? `<span class="lf-tag more">+${names.length - 3}</span>` : '';
      return `<div class="lf-bar" title="${escapeHtml(names.join(' · '))}">
        <span class="lf-bar-pos">🏷 ${pos >= 0 ? pos + 1 : '–'} / ${view.length} · ${done} fait${done > 1 ? 's' : ''}</span>
        <span class="lf-bar-tags">${shown}${more}</span>
        <button type="button" class="mini lf-bar-edit" title="Modifier le filtre (C)">Modifier</button>
        <button type="button" class="mini lf-bar-clear" title="Retirer le filtre (Shift+C)">✕</button>
      </div>`;
    }

    let shownAt = Date.now();
    function load() {
      shownAt = Date.now();
      const it = items[idx], rec = prog[it.id];
      checked = !!(rec && rec.c);
      activeSub = 0;
      if (it.kind === 'case') picked = it.qs.map((_, i) => new Set((rec && rec.p && rec.p[i]) || []));
      else picked = new Set((rec && rec.p) || []);
    }
    function gradeSub(props, sel) {
      const known = props.map((p, i) => ({ p, i })).filter(x => x.p.ok !== null);
      if (!known.length) return 'unknown';
      const exact = known.every(x => x.p.ok === sel.has(x.i));
      if (exact) return 'ok';
      return known.some(x => x.p.ok && sel.has(x.i)) ? 'partial' : 'bad';
    }
    function grade(it) {
      if (it.kind !== 'case') return gradeSub(it.props, picked);
      const vs = it.qs.map((q, i) => gradeSub(q.props, picked[i])).filter(v => v !== 'unknown');
      if (!vs.length) return 'unknown';
      if (vs.every(v => v === 'ok')) return 'ok';
      return vs.some(v => v !== 'bad') ? 'partial' : 'bad';
    }
    function save() {
      const it = items[idx];
      const p = it.kind === 'case' ? picked.map(s => [...s]) : [...picked];
      const sub = checked && it.kind === 'case' ? it.qs.map((q, i) => gradeSub(q.props, picked[i])) : undefined;
      prog[it.id] = { p, c: checked, v: checked ? grade(it) : undefined, ...(sub ? { sv: sub } : {}), ts: Date.now() };
      LS.set(LSK, prog);
    }
    // Statistics (qe:stats.<slug>, mode 'c'): a checked item counts for every
    // question merged into it — in a case, each shown sub-question gets its own
    // grade and the other sessions' copies the case's overall grade.
    const SCORE = { ok: 1, partial: 0.5, bad: 0 };
    function itemResults(it, r) {
      if (!it.qi || !r || !r.c || !r.v) return [];
      const subOf = new Map();
      if (it.kind === 'case' && r.sv) it.qs.forEach((q, i) => subOf.set(q.key, r.sv[i]));
      const out = [];
      it.keys.forEach((k, j) => {
        const sc = SCORE[subOf.has(k) ? subOf.get(k) : r.v];
        if (sc != null && it.qi[j] != null) out.push([it.qi[j], sc, r.ts]);
      });
      return out;
    }
    // Progress saved before the statistics existed is added once per page load
    // (recordResults keeps the most recent attempt, so this is idempotent).
    recordResults(slug, items.flatMap(it => itemResults(it, prog[it.id])), 'c');

    function optsHtml(props, sel, sub) {
      return props.map((p, i) => {
        const isPicked = sel.has(i);
        let cls = 'opt';
        if (!checked && isPicked) cls += ' selected';
        if (checked && p.ok !== null) {
          if (p.ok && isPicked) cls += ' correct';
          else if (!p.ok && isPicked) cls += ' wrong';
          else if (p.ok && !isPicked) cls += ' missed';
        }
        if (checked && p.ok === null) cls += ' cd-unknown';
        // After checking: in how many sessions this proposition was asked, when,
        // and how each session's key answered it when they disagree.
        let meta = '';
        if (checked && (p.fix || p.g || p.w)) {
          meta += `<div class="hy-fix">${!p.ok && p.fix ? '→ ' + escapeHtml(p.fix) : ''}` +
            (p.g ? ' <span class="hy-gen" title="Énoncé faux obtenu en retournant une phrase négative de la fiche (pas un énoncé officiel)">reformulé</span>' : '') +
            (p.w ? ' <span class="hy-warn" title="Piège signalé par la fiche — l\'énoncé est vrai">⚠ piège</span>' : '') + '</div>';
        }
        if (checked && p.s) {
          meta += `<div class="cd-opt-meta"><span class="cd-opt-n">${p.n || p.s.length}×</span> ${sessChips(p.s)}` +
            (p.yes ? `<span class="cd-conflict" title="Les corrections officielles ne sont pas d'accord">⚠ vrai : ${p.yes.map(l => escapeHtml(code(l))).join(', ')} · faux : ${p.no.map(l => escapeHtml(code(l))).join(', ')}</span>` : '') +
            (p.ok === null ? '<span class="cd-conflict">pas de correction officielle</span>' : '') + '</div>';
        }
        return `<div class="${cls}" data-sub="${sub}" data-i="${i}">
          <div class="letter">${cdLetter(i)}</div>
          <div class="text">${escapeHtml(p.t)}${meta}</div>
        </div>`;
      }).join('');
    }

    function navHtml() {
      let html = '', cur = -1;
      const o = order();
      const grpOf = opts.group || ((it) => cdTier(it.n));
      const grpName = opts.groupName || ((g) => CD_TIERS[g]);
      o.forEach(i => {
        const it = items[i];
        const t = grpOf(it);
        if (t !== cur) { if (cur !== -1) html += '</div></div>'; cur = t; html += `<div class="exam-group"><div class="exam-name"><span class="name">${escapeHtml(String(grpName(t)))}</span><span class="stats">${o.filter(j => grpOf(items[j]) === t).length}</span></div><div class="q-list">`; }
        const r = prog[it.id];
        let cls = 'q-chip';
        if (r && r.c) cls += r.v === 'ok' ? ' correct' : r.v === 'partial' ? ' partial' : r.v === 'bad' ? ' wrong' : ' picked';
        if (i === idx) cls += ' current';
        html += `<button class="${cls}" data-go="${i}" title="${escapeHtml(it.kind === 'case' ? 'Cas clinique' : (it.stem || '').slice(0, 80))} · ×${it.n}">${i + 1}${it.kind === 'case' ? '·c' : ''}</button>`;
      });
      return html + (cur !== -1 ? '</div></div>' : '');
    }

    function render() {
      const it = items[idx];
      const scope = order().map(i => items[i]);
      const doneN = scope.filter(isDone).length;
      const okN = scope.filter(x => isDone(x) && prog[x.id].v === 'ok').length;
      const cours = itemCours(idx);
      let body;
      if (it.kind === 'case') {
        body = `<div class="cd-case-tag">🩺 Cas clinique — gardé tel quel</div>` + it.qs.map((q, i) => `
          <div class="cd-sub ${i === activeSub && !checked ? 'active' : ''}" data-sub-box="${i}">
            <div class="cd-sub-head"><span class="cd-sub-n">${i + 1}/${it.qs.length}</span>${q.s && q.s.length ? `<span class="cd-freq t${cdTier(q.n || q.s.length)}">×${q.n || q.s.length}</span>${sessChips(q.s)}` : ''}</div>
            <div class="qtext">${escapeHtml(q.stem)}</div>
            <div class="options">${optsHtml(q.props, picked[i], i)}</div>
            ${checked && q.diff ? `<div class="cd-diffs">${q.diff.map(d => `⚠ ${escapeHtml(code(d.exam))} donnait : ${d.ok.map(escapeHtml).join(' · ') || '—'}`).join('<br>')}</div>` : ''}
          </div>`).join('');
      } else {
        body = `<div class="qtext">${escapeHtml(it.stem)}</div><div class="options">${optsHtml(it.props, picked, -1)}</div>`;
      }
      let feedback = '';
      if (checked) {
        const v = grade(it);
        const right = it.kind === 'case' ? '' : it.props.map((p, i) => p.ok ? cdLetter(i) : null).filter(Boolean).join(', ');
        const src = !it.keys.length ? (it.sessions && it.sessions.length ? `<small>Fiche vue en : ${it.sessions.map(l => escapeHtml(l)).join(' · ')}</small>` : '') : `<small>Posée ×${it.n} : ${it.sessions.map(l => escapeHtml(l)).join(' · ')}<br>Sources : ${it.keys.map(k => escapeHtml(k.replace('#', ' Q')) + (it.inv && it.inv.includes(k) ? ' ↺' : '')).join(', ')}${it.inv ? '<br>↺ posée en « cochez la réponse fausse » : sa clé est inversée ici' : ''}</small>`;
        feedback = v === 'unknown' ? `<div class="feedback show">Pas de correction officielle pour cet item.${src}</div>`
          : v === 'ok' ? `<div class="feedback show ok">✓ Correct${right ? ` (${right})` : ''}${src}</div>`
          : v === 'partial' ? `<div class="feedback show partial">~ Partiel${right ? ` — bonne(s) réponse(s) : ${right}` : ''}${src}</div>`
          : `<div class="feedback show bad">✗ Faux${right ? ` — bonne(s) réponse(s) : ${right}` : ''}${src}</div>`;
      }
      root.innerHTML = `
        <div class="viewer cd-viewer ${sideHidden ? 'no-sidebar' : ''}">
          ${sideHidden ? '' : `<aside class="sidebar"><h3>${escapeHtml(opts.sideTitle || D.name + ' · condensé')}</h3>${navHtml()}</aside>`}
          <div class="qpane">
            ${opts.top || ''}
            <div class="qhead">
              <div class="qmeta">Item <b>${idx + 1}</b> / ${items.length} · ${doneN}${view ? ` / ${view.length}` : ''} faits · ${okN}✓</div>
              ${cours.length ? `<div class="qtopic" title="${escapeHtml(cours.join(' · '))}">${escapeHtml(cours[0])}${cours.length > 1 ? ` <span class="lf-tag more">+${cours.length - 1}</span>` : ''}</div>` : it.cours ? `<div class="qtopic">${escapeHtml(it.cours)}</div>` : ''}
            </div>
            ${filterBarHtml()}
            ${opts.head ? opts.head(it) : ''}
            ${it.n || (it.sessions || []).length ? `<div class="cd-years">${it.n ? badge(it) : ''}${sessChips(it.sessions || [])}</div>` : ''}
            ${body}
            <div class="controls">
              <div class="ctl-nav">
                <button id="cd-prev" title="Précédent (←)">‹ Préc.</button>
                <button id="cd-check" class="primary" title="Espace / Entrée">${checked ? 'Suivant ›' : 'Corriger'}</button>
                <button id="cd-next" class="${checked ? 'is-dup' : ''}" title="Suivant (→)"${checked ? ' aria-hidden="true" tabindex="-1"' : ''}>Suiv. ›</button>
              </div>
              <div class="ctl-more">
                <button id="cd-reset" title="Effacer la réponse (R)">Effacer</button>
                <button id="cd-side" title="Navigation (H)">${sideHidden ? '☰ Afficher' : '☰ Masquer'}</button>
                <button id="cd-todo" title="Prochain item pas encore fait (U)">⏭ Non fait</button>
                ${!opts.noFilter && (info || known.size > 1) ? `<button id="cd-filter" class="${view ? 'active' : ''}" title="Filtrer par sous-module ou cours (C)">🏷 ${view ? 'Filtre' : 'Cours'}</button>` : ''}
                ${hasCoursLinks(info) ? '<button id="cd-cours" title="Ouvrir le cours de cet item (Google Drive)">📄 Drive</button>' : ''}
                ${NS === 'condensed' && (window.QE_HY_INDEX || {})[slug] ? `<a class="btn" id="cd-hy" href="${location.pathname.includes('/modules/') ? '../' : ''}high-yield.html?m=${encodeURIComponent(slug)}" title="Même module, classé par rang HY et corrigé avec la fiche high-yield">📈 HY</a>` : ''}
                ${focusBtnHtmlCd()}
              </div>
              <div class="progress" title="${doneN}/${scope.length}"><span style="width:${scope.length ? doneN / scope.length * 100 : 0}%"></span></div>
            </div>
            ${feedback}
            ${checked && opts.after ? opts.after(it) : ''}
            ${checked && hasCoursLinks(info) ? `<button type="button" class="cp-revise" id="cd-cours-fb">📄 Revoir le cours${cours.length ? ' : ' + escapeHtml(cours[0]) + (cours.length > 1 ? ' +' + (cours.length - 1) : '') : ''}</button>` : ''}
          </div>
        </div>`;
      wire();
      // Keep the current chip visible inside its own scrolling list only, never by
      // scrolling the page: on phones and tablets the grid sits under the question,
      // and scrollIntoView() there made every tap on a proposition jump the page
      // down past the propositions to the grid.
      const cur = root.querySelector('.q-chip.current');
      for (let box = cur && cur.parentElement; box && box !== root; box = box.parentElement) {
        if (box.scrollHeight <= box.clientHeight + 1 || !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) continue;
        const a = cur.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (a.top < b.top || a.bottom > b.bottom) box.scrollTop += a.top - b.top - (b.height - a.height) / 2;
        break;
      }
    }
    function focusBtnHtmlCd() {
      const on = document.documentElement.classList.contains('focus-mode');
      return `<button id="cd-focus" class="${on ? 'active' : ''}" title="Focus (Z)">🎯 ${on ? 'Quitter focus' : 'Focus'}</button>`;
    }

    // Previous / next item inside the filter (or the whole set).
    function step(dir) {
      const o = order(), p = o.indexOf(idx);
      if (p >= 0) return o[Math.min(Math.max(0, p + dir), o.length - 1)];
      const j = dir > 0 ? o.find(i => i > idx) : [...o].reverse().find(i => i < idx);
      return j != null ? j : idx;
    }
    function go(i) {
      idx = Math.min(Math.max(0, i), items.length - 1);
      LS.set(LSC, idx);
      history.replaceState(null, '', '#' + (idx + 1));
      load(); render(); window.scrollTo(0, 0);
    }
    function toggle(sub, i) {
      if (checked) return;
      if (sub >= 0) activeSub = sub;
      const set = sub >= 0 ? picked[sub] : picked;
      if (!set) return;
      set.has(i) ? set.delete(i) : set.add(i);
      save(); render();
    }
    function check() {
      if (checked) { go(step(1)); return; }
      checked = true; save();
      const it = items[idx], r = prog[it.id];
      recordResults(slug, itemResults(it, r), 'c');
      // Streak / activity: one answered item, like one question in Training.
      if (r.v !== 'unknown') logActivity(r.v === 'ok', Date.now() - shownAt);
      render();
    }
    function reset() {
      const it = items[idx];
      delete prog[it.id]; LS.set(LSK, prog);
      // Its Condensé results leave the statistics (a later Training/Exam answer stays).
      const mine = new Set(it.qi || []);
      forgetResults(slug, (q, v) => v[2] === 'c' && mine.has(q));
      load(); render();
    }
    function nextTodo() {
      const o = order(), p = Math.max(0, o.indexOf(idx));
      for (let k = 1; k <= o.length; k++) { const j = o[(p + k) % o.length]; if (!isDone(items[j])) { go(j); return; } }
      toast(view ? 'Tout est fait dans ce filtre 🎉' : 'Tout est fait 🎉', 'ok');
    }

    function wire() {
      root.querySelectorAll('.opt').forEach(el => el.addEventListener('click', () => toggle(+el.dataset.sub, +el.dataset.i)));
      root.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => go(+el.dataset.go)));
      root.querySelector('#cd-prev').onclick = () => go(step(-1));
      root.querySelector('#cd-next').onclick = () => go(step(1));
      const fb = root.querySelector('#cd-filter'); if (fb) fb.onclick = openFilter;
      const openCd = () => openCoursPanel(info, itemKeys[idx], D.name);
      const cb = root.querySelector('#cd-cours'); if (cb) cb.onclick = openCd;
      const cf = root.querySelector('#cd-cours-fb'); if (cf) cf.onclick = openCd;
      const fe = root.querySelector('.lf-bar-edit'); if (fe) fe.onclick = openFilter;
      const fc = root.querySelector('.lf-bar-clear'); if (fc) fc.onclick = () => setFilter([]);
      root.querySelector('#cd-check').onclick = check;
      root.querySelector('#cd-reset').onclick = reset;
      root.querySelector('#cd-todo').onclick = nextTodo;
      root.querySelector('#cd-side').onclick = () => { sideHidden = !sideHidden; LS.set('condensed.sideHidden', sideHidden); render(); };
      root.querySelector('#cd-focus').onclick = () => { toggleFocus(); render(); };
    }

    // Keys: 1–9 toggle the first propositions (in a case: of the active
    // sub-question, moved with ↑ ↓ or by clicking), Space/Enter check / next, ← → move, R reset,
    // H navigation, U next undone. Single letters m s l z f p stay global.
    condensedKeys((e) => {
      const k = e.key;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-9]$/.test(k)) {
        e.preventDefault();
        const it = items[idx];
        if (it.kind === 'case') { if (+k - 1 < it.qs[activeSub].props.length) toggle(activeSub, +k - 1); }
        else if (+k - 1 < it.props.length) toggle(-1, +k - 1);
      } else if (k === ' ' || k === 'Enter') { e.preventDefault(); check(); }
      else if (k === 'ArrowRight' || k === 'j' || k === 'J') { e.preventDefault(); go(step(1)); }
      else if (k === 'ArrowLeft' || k === 'k' || k === 'K') { e.preventDefault(); go(step(-1)); }
      else if (k === 'c' && !opts.noFilter) { e.preventDefault(); openFilter(); }
      else if (k === 'C' && !opts.noFilter) { e.preventDefault(); if (view) setFilter([]); }
      else if ((k === 'ArrowDown' || k === 'ArrowUp') && items[idx].kind === 'case' && !checked) {
        e.preventDefault();
        activeSub = Math.min(Math.max(0, activeSub + (k === 'ArrowDown' ? 1 : -1)), items[idx].qs.length - 1);
        render(); const box = root.querySelector(`[data-sub-box="${activeSub}"]`); if (box) box.scrollIntoView({ block: 'nearest' });
      }
      else if (k === 'r' || k === 'R') { e.preventDefault(); reset(); }
      else if (k === 'h' || k === 'H') { e.preventDefault(); sideHidden = !sideHidden; LS.set('condensed.sideHidden', sideHidden); render(); }
      else if (k === 'u' || k === 'U') { e.preventDefault(); nextTodo(); }
    });

    load(); render();
    return { hwNav: (dir) => { if (dir > 0) check(); else go(step(-1)); }, render, lessonFilter: openFilter, openCours: hasCoursLinks(info) ? () => openCoursPanel(info, itemKeys[idx], D.name) : null, startTimer() {}, stopTimer() {} };
  }

  // =====================================================================
  // ===================  CURRICULUM PAGE (curriculum.html)  =============
  // =====================================================================
  // Renders the FMPM program (data/liste cours/<sem> liste cours.txt) as two
  // semesters per academic year, with collapsible Module → Sub-module → Course
  // trees and direct download of each source .txt (+ the complete S1–S10 file).
  // Reads the baked window.QE_CURRICULUM (tools/build-curriculum.js); if it's
  // missing (unbaked dev server) it falls back to fetch()ing the .txt files,
  // exactly like the question viewer falls back from data/<slug>.data.js.
  function bootCurriculum() {
    buildTopbar({ search: false, active: 'curriculum', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Curriculum</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));

    const DIR = 'data/liste cours/';
    const COMPLETE_FILE = 'curriculum_FMPM_S1-S10.txt';
    const YEARS = [
      { label: '1ère année', sems: ['s1', 's2'] },
      { label: '2ème année', sems: ['s3', 's4'] },
      { label: '3ème année', sems: ['s5', 's6'] },
      { label: '4ème année', sems: ['s7', 's8'] },
      { label: '5ème année', sems: ['s9', 's10'] },
    ];
    // Encode the relative path (keeps "/", encodes the spaces in "liste cours").
    const fileHref = (file) => encodeURI(DIR + file);

    // Parse the indented "- " outline into a tree of { text, children }. Depth
    // comes from leading whitespace, so it handles Module / Sub-module / Course
    // (or any depth) generically. The bare "S1" title and any "#"-prefixed
    // professor/metadata line are dropped — never shown (per the spec).
    function parseCurriculum(raw) {
      const out = [];
      const stack = [{ indent: -1, node: { children: out } }];
      (raw || '').split(/\r?\n/).forEach(line => {
        if (!line.trim()) return;
        const m = line.match(/^(\s*)[-+*•·]\s+(.*)$/);
        let indent, text;
        if (m) { indent = m[1].length; text = m[2].trim(); }
        else {
          const t = line.trim();
          if (/^s\d{1,2}$/i.test(t)) return;          // bare "S1" semester title
          indent = (line.match(/^\s*/)[0] || '').length;
          text = t;
        }
        if (!text || text.charAt(0) === '#') return;    // professor / metadata marker
        while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
        const node = { text, children: [] };
        stack[stack.length - 1].node.children.push(node);
        stack.push({ indent, node });
      });
      return out;
    }

    // Number of leaf courses in a subtree (badge on each module / sub-module).
    function countLeaves(nodes) {
      let n = 0;
      nodes.forEach(x => { n += (x.children && x.children.length) ? countLeaves(x.children) : 1; });
      return n;
    }

    // A node with children → collapsible <details>; a leaf → plain <li>.
    // Modules (depth 0) start open; sub-modules start collapsed to stay compact
    // on very large files.
    function renderNodes(nodes, depth) {
      return `<ul class="cur-list cur-d${depth}">` + nodes.map(n => {
        if (n.children && n.children.length) {
          const open = depth === 0 ? ' open' : '';
          return `<li class="cur-branch"><details${open}><summary>`
            + `<span class="cur-name">${escapeHtml(n.text)}</span>`
            + `<span class="cur-count">${countLeaves(n.children)}</span></summary>`
            + renderNodes(n.children, depth + 1) + `</details></li>`;
        }
        return `<li class="cur-leaf">${escapeHtml(n.text)}</li>`;
      }).join('') + `</ul>`;
    }

    function semColumn(sem, info) {
      const SU = sem.toUpperCase();
      const file = (info && info.file) || `${sem} liste cours.txt`;
      if (!info || !info.exists) {
        return `<section class="cur-sem missing" aria-label="${SU}">
          <div class="cur-sem-head is-missing"><span class="cur-sem-tag">${SU}</span></div>
          <div class="cur-empty">Curriculum non disponible</div>
        </section>`;
      }
      const tree = parseCurriculum(info.raw);
      const body = tree.length ? renderNodes(tree, 0) : `<div class="cur-empty">Curriculum vide</div>`;
      return `<section class="cur-sem" aria-label="${SU}">
        <a class="cur-sem-head" href="${escapeHtml(fileHref(file))}" download="${escapeHtml(file)}"
           title="Download semester curriculum (.txt)">
          <span class="cur-sem-tag">${SU}</span>
          <span class="cur-sem-dl" aria-hidden="true">⬇</span>
          <span class="cur-sem-meta">${tree.length} module(s) · ${countLeaves(tree)} cours</span>
        </a>
        ${body}
      </section>`;
    }

    function render(curr) {
      const sems = (curr && curr.semesters) || {};
      const complete = (curr && curr.complete) || { file: COMPLETE_FILE, exists: true };
      const dlAll = (pos) => complete.exists
        ? `<a class="cur-dl-all" href="${escapeHtml(fileHref(complete.file))}" download="${escapeHtml(complete.file)}">⬇ Download Complete Curriculum (S1–S10)</a>`
        : `<span class="cur-dl-all disabled" title="Fichier complet non disponible">⬇ Download Complete Curriculum (S1–S10)</span>`;
      const yearsHtml = YEARS.map(y => `
        <section class="cur-year">
          <h2 class="cur-year-title">${y.label}</h2>
          <div class="cur-cols">${y.sems.map(s => semColumn(s, sems[s])).join('')}</div>
        </section>`).join('');
      root.innerHTML = `
        <div class="container cur-page">
          <div class="hero cur-hero">
            <h1>📚 Curriculum FMPM — S1 à S10</h1>
            <p>Le programme officiel des cours, regroupé par année (deux semestres par ligne). Survolez un semestre pour télécharger son fichier source <code>.txt</code>, ou récupérez le curriculum complet ci-dessous.</p>
            <div class="cur-dl-row">
              ${dlAll('top')}
              <span class="cur-tools">
                <button type="button" class="mini" id="cur-expand">Tout déplier</button>
                <button type="button" class="mini" id="cur-collapse">Tout replier</button>
              </span>
            </div>
          </div>
          ${yearsHtml}
          <div class="cur-dl-row cur-dl-bottom">${dlAll('bottom')}</div>
        </div>`;

      const setAll = (open) => root.querySelectorAll('.cur-sem details').forEach(d => { d.open = open; });
      const exp = root.querySelector('#cur-expand'); if (exp) exp.addEventListener('click', () => setAll(true));
      const col = root.querySelector('#cur-collapse'); if (col) col.addEventListener('click', () => setAll(false));
    }

    // Read the curriculum from the live .txt files. Used both as the file://
    // fallback when nothing is baked, and (on a server) to self-heal a stale
    // bake. A 404 means the semester genuinely has no file (exists:false); a
    // network error keeps whatever the bake had so we never lose a semester.
    function fetchCurriculum(baked) {
      const bs = (baked && baked.semesters) || {};
      const bc = (baked && baked.complete) || {};
      const semesters = {};
      const sems = YEARS.flatMap(y => y.sems);
      const one = (sem) => {
        const file = (bs[sem] && bs[sem].file) || `${sem} liste cours.txt`;
        return fetch(fileHref(file))
          .then(res => res.ok ? res.text().then(raw => ({ file, exists: true, raw })) : { file, exists: false, raw: '' })
          .catch(() => bs[sem] || { file, exists: false, raw: '' })
          .then(rec => { semesters[sem] = rec; });
      };
      const completeFile = bc.file || COMPLETE_FILE;
      const completeP = fetch(fileHref(completeFile))
        .then(res => ({ file: completeFile, exists: res.ok }))
        .catch(() => ({ file: completeFile, exists: !!bc.exists }));
      return Promise.all([...sems.map(one), completeP])
        .then(results => ({ semesters, complete: results[results.length - 1] }));
    }

    // True if the freshly-fetched curriculum differs from the baked one (a
    // semester appeared/disappeared or its content changed). Lets us skip a
    // needless re-render (which would reset the open/closed state) when in sync.
    function curriculumDiffers(a, b) {
      if (!b) return true;
      const sa = a.semesters || {}, sb = b.semesters || {};
      const keys = new Set([...Object.keys(sa), ...Object.keys(sb)]);
      for (const k of keys) {
        const x = sa[k] || {}, y = sb[k] || {};
        if (!!x.exists !== !!y.exists) return true;
        if ((x.raw || '') !== (y.raw || '')) return true;
      }
      return !!(a.complete || {}).exists !== !!(b.complete || {}).exists;
    }

    // Render the baked data immediately (instant, and the only source on
    // file://). Then, on an http(s) server, re-read the live .txt files and
    // re-render if they differ — so a semester .txt added/edited without
    // re-running tools/build-curriculum.js (e.g. the late s4) still shows up.
    // For an offline file:// copy, rebuild the bake to refresh it.
    const baked = window.QE_CURRICULUM || null;
    if (baked) render(baked);
    if (/^https?:$/.test(location.protocol)) {
      fetchCurriculum(baked)
        .then(fresh => { if (fresh && curriculumDiffers(fresh, baked)) render(fresh); })
        .catch(() => { if (!baked) render(null); });
    } else if (!baked) {
      render(null);
    }

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (handleGlobalKeys(e)) return;
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);
  }

  // ===== Utils =====
  // =====================================================================
  // ==================  PLAYLIST FMPM PAGE (playlist-fmpm.html)  =======
  // =====================================================================
  function bootPlaylistFMPM() {
    buildTopbar({ search: false, active: 'playlist', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Playlist FMPM</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));

    // URLs extracted from the PDF hyperlink annotations (PyMuPDF).
    // url      = YouTube / website link for the module name
    // teamsUrl = Google Drive Teams folder (S6 only — separate from YouTube)
    // url:null = module listed in PDF without a playlist link (S1 non-anatomy)
    const SEMS = [
      { sem: 'S1', groups: [[
        { name: 'Anatomie 1',                                    url: 'https://anatomie-fmpm.uca.ma/espace-etudiants/cours/' },
        { name: 'Santé publique',                                url: null },
        { name: 'Biologie',                                      url: null },
        { name: 'Chimie et Biochimie',                           url: null },
        { name: 'Communication et Langues',                      url: null },
        { name: 'Méthodologie d\'apprentissage et Terminologie', url: null },
      ]] },
      { sem: 'S2', groups: [[
        { name: 'Anatomie 2',                  url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zc_nBUikaFbQ4wIsCL7XWjs' },
        { name: 'Biophysique',                 url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zeGLldm74nlK_rZ4qv_uD-G' },
        { name: 'Histologie-Embryologie 1',    url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zfbPMBwVBLF3Ygk1f0wZDQi' },
        { name: 'Histoire de la médecine',     url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zdNUwyuw82aWhbeXeM4EWm9' },
        { name: 'Psychosociologie',            url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zeNJDdle0GYbqwlDX_U38QN' },
        { name: 'Techniques de communication', url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zcQ6jdeKjCzqf2YIqB2BLTe' },
      ]] },
      { sem: 'S3', groups: [[
        { name: 'Anatomie 3',                          url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zdsfg8k-DCEMRklYz2-7fPP' },
        { name: 'Sémiologie 1',                        url: 'https://youtube.com/playlist?list=PLpOpQbt9_0zeaXUrnd6ywnMx4_7vZRMiF' },
        { name: 'Histologie-Embryologie 2',            url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zcMePjk12A0s2Kf4i-Hspoa' },
        { name: 'Bactériologie-Virologie-Immunologie', url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zc2qUzO0eF1gsuCTWxNB7GG' },
        { name: 'Physiologie 1',                       url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zeCYE0YLhkms7uIcTJB07Vp' },
        { name: 'Secourisme — Médecine expérimentale', url: 'https://www.youtube.com/playlist?list=PLpOpQbt9_0zdhrnejVC1LvrROdawerkku' },
      ]] },
      { sem: 'S4', groups: [[
        { name: 'Anatomie 4',               url: 'https://youtube.com/playlist?list=PLpOpQbt9_0zdD4VwnikMcTS4gsfFIeL7E&si=_gtLOYXlCGTr_-nG' },
        { name: 'Sémiologie 2',             url: 'https://youtube.com/playlist?list=PLpOpQbt9_0zcUbBAvdJIsln9AljEoUumg&si=jcxTrx0fvCVQr13L' },
        { name: 'Hématologie fondamentale', url: 'https://youtube.com/playlist?list=PLpOpQbt9_0zdibAVXaFIbCrOs0zG3uXx8&si=31f_XwX876EpXpwv' },
        { name: 'Biochimie clinique',       url: 'https://youtube.com/playlist?list=PLpOpQbt9_0zeeFDTuP9RDfxRafx4BsuVY&si=hOPmO5OdGwicbh-H' },
        { name: 'Physiologie 2',            url: 'https://youtube.com/playlist?list=PLpOpQbt9_0zfQzqsdYRfNlyjyV3Hew9EK&si=7tps8zPBeUuMEAF6' },
      ]] },
      { sem: 'S5', groups: [[
        { name: 'Radiologie et Imagerie',                          url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikpIhVY9e4CXn78bY_wmlSnd' },
        { name: 'Pharmacologie',                                   url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikoW5nDPybhpOssVKFAQzprI' },
        { name: 'Anatomie pathologique générale',                  url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikoAyrY3yX-03WiDLoJ_3pc1' },
        { name: 'Parasitologie-Mycologie / Maladies infectieuses', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrcn3y7OCSogIMQNswHCV-z' },
        { name: 'TD Parasitologie-Mycologie',                      url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrphvrwo9M6BZVHH8mLK1RH' },
      ]] },
      { sem: 'S6', groups: [[
        { name: 'Digestif',          url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikp6T_JmxFhdfyAUKZDucjhn', teamsUrl: 'https://drive.google.com/drive/folders/1N-bU-HAC_50EUgH8ZG0vOsxz-aYHF6IJ' },
        { name: 'Cardio-Vasculaire', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikotMakzGdRNGnwppIAr0agC', teamsUrl: 'https://drive.google.com/drive/folders/1YrARZrAuUp5aPbqcFa778oo2stOlvtrT' },
        { name: 'Respiratoire',      url: 'https://youtube.com/playlist?list=PLHp64AVMIikr9T1zPha0vv_GUbbMZM6lh',    teamsUrl: 'https://drive.google.com/drive/folders/1HLNMJHSghp8l5jPwisD8AeJU7VKlybUv' },
      ]] },
      { sem: 'S7', groups: [
        [
          { name: 'Pédiatrie',             url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikq0b3UfddkTZxm2FYV5PmuQ' },
          { name: 'Chirurgie pédiatrique', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikob0wxSiiuIqHX-mqoA5Fph' },
        ],
        [
          { name: 'Neurologie',     url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrldTf4d3-d1g9uLIy_0Y_B' },
          { name: 'Neurochirurgie', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikoycNdWVqNoAbKMxDNREhAl' },
        ],
        [
          { name: 'Oncologie-Radiothérapie', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikr0dHLW88OMz0oIHmjFnw7X' },
          { name: 'Hématologie clinique',    url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrW2SzoH8iO9QIJanEH88Xk' },
        ],
        [
          { name: 'Endocrinologie', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikqeAmpID9OTmtuT4ju2nEPP' },
          { name: 'Dermatologie',   url: 'https://www.youtube.com/playlist?list=PLHp64AVMIiko2aTUi-MGlOhGBPip1QCrV' },
        ],
      ] },
      { sem: 'S8', groups: [
        [
          { name: 'Rhumatologie',             url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrRjX-ah2OgFp3rnyPD-qmF' },
          { name: 'Traumatologie-orthopédie', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikqTvhNkZiA1b9MzGf3Or_6b' },
        ],
        [
          { name: 'Immunopathologie',    url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikq37L5fr8XR3kJY77u3C6v0' },
          { name: 'Maladies systémiques', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikqoX_WHrV6P2OD521tLv0x6' },
          { name: 'Génétique',           url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrGLKe5luwnHV2GUQ3E6O5N' },
        ],
        [
          { name: 'Anatomie pathologique spécifique 1 & 2', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikp8ybv4qqNoLvwuWPMj8o4w' },
        ],
      ] },
      { sem: 'S9', groups: [[
        { name: 'Gynéco-Obstétrique',                            url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrzMbpA_M1NVshx5i826Uvk' },
        { name: 'Urgences-Réanimation',                          url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrPejvkLbLkgewSFW0wmtgH' },
        { name: 'Douleur / Soins palliatifs / Chir réparatrice', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrsVjp78lerJ-NcZa0F2SAn' },
        { name: 'ORL',                                           url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikpMSfTAkXp7bbMDfDVJQgd3' },
        { name: 'Maxillo-faciale',                               url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikpjw6emfSnCwbEtFkI5Ipzw' },
        { name: 'Ophtalmologie',                                 url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikpavLHhX2VLXT2oXOhqw5iW' },
        { name: 'Santé mentale',                                 url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikqrXMqUhr0NsP-y_A3S6ieH' },
      ]] },
      { sem: 'S10', groups: [
        [
          { name: 'Médecine légale',     url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikpXHj1gqiJ7xTIPnrw1ZR8i' },
          { name: 'Médecine du travail', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikqxpsP2kzUzUBGzKmy9KHiC' },
          { name: 'Éthique',             url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikrUetvCXVz_Blo_KKxxjSp0' },
        ],
        [
          { name: 'Santé publique', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikoRqR3jx3NeqC0jHLYX3-c3' },
        ],
        [
          { name: 'Urologie',    url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikoy9b6zKulK2J-KBaFMQzpM' },
          { name: 'Néphrologie', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikpzXJCrDem_r4TSuIQ6IVxH' },
        ],
        [
          { name: 'Synthèse Thérapeutique', url: 'https://www.youtube.com/playlist?list=PLHp64AVMIikqVDpZXVkiHKcRCSHe4-R8c' },
        ],
      ] },
    ];

    const EXT = ' target="_blank" rel="noopener"';
    // Full S2→S10 video backup: one 126 GB zip mirrored on archive.org
    const BACKUP_ZIP  = 'https://archive.org/download/fmpm-playlist/fmpm%20playlist.zip';
    const BACKUP_ITEM = 'https://archive.org/details/fmpm-playlist';
    const renderItem = (m) => {
      if (!m.url) return `<span class="pl-nolink">${escapeHtml(m.name)}</span>`;
      if (m.teamsUrl) {
        // S6: module name → YouTube, separate (Teams) → Google Drive
        return `<a class="pl-link" href="${escapeHtml(m.url)}"${EXT}>${escapeHtml(m.name)}</a><a class="pl-teams-link" href="${escapeHtml(m.teamsUrl)}"${EXT}> (Teams)</a>`;
      }
      return `<a class="pl-link" href="${escapeHtml(m.url)}"${EXT}>${escapeHtml(m.name)}</a>`;
    };

    const renderRow = (s) => {
      const inner = s.groups
        .map(grp => grp.map(renderItem).join('<span class="pl-dot"> · </span>'))
        .join('<span class="pl-bar"> | </span>');
      return `<div class="pl-row">
        <span class="pl-sem">${escapeHtml(s.sem)}</span>
        <div class="pl-modules">${inner}</div>
      </div>`;
    };

    root.innerHTML = `
      <div class="container pl-page">
        <div class="hero pl-hero">
          <h1>▶ Playlist FMPM</h1>
          <p>Cours par semestre — Faculté de Médecine et de Pharmacie de Marrakech.
             Cliquez sur un module pour ouvrir la playlist.</p>
          <div class="pl-badge-row">
            <span class="pl-badge yt">▶ YouTube</span>
            <span class="pl-badge drive">(Teams) Google Drive</span>
          </div>
        </div>
        <div class="pl-table">
          ${SEMS.map(renderRow).join('')}
        </div>
        <div class="pl-backup">
          <div class="pl-backup-main">
            <h2 class="pl-backup-title">🗄️ Sauvegarde complète — S2 à S10</h2>
            <p class="pl-backup-desc">
              Toutes les vidéos des playlists ci-dessus réunies dans une seule archive
              <code>.zip</code> (126 Go / 117 Gio), hébergée sur archive.org.
              À garder sous la main si une playlist YouTube devient indisponible.
            </p>
          </div>
          <div class="pl-backup-actions">
            <a class="pl-backup-btn" href="${BACKUP_ZIP}"${EXT}>⬇ Télécharger le .zip</a>
            <a class="pl-backup-alt" href="${BACKUP_ITEM}"${EXT}>Page archive.org (torrent, reprise)</a>
          </div>
        </div>
        <div class="pl-foot">FMPM · Marrakech · cliquez sur un module pour ouvrir la playlist</div>
      </div>
    `;

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (handleGlobalKeys(e)) return;
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);
  }

  // ====================  DATA / USEFUL LINKS PAGE (data.html)  =========
  // A plain, hand-maintained list of external resources (archives, drives,
  // linktrees). The list itself lives in data.html (window.QE_DATA_LINKS) —
  // to add a link, add an entry there; nothing else needs to change.
  function bootData() {
    buildTopbar({ search: false, active: 'data', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Data</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));

    // Defined in data.html (window.QE_DATA_LINKS), so the links live in the page itself.
    const LINK_GROUPS = window.QE_DATA_LINKS || [];

    const EXT = ' target="_blank" rel="noopener"';
    const prettyUrl = (u) => {
      try {
        const p = new URL(u);
        return p.host.replace(/^www\./, '') + decodeURIComponent(p.pathname) + p.search;
      } catch { return u; }
    };

    const renderLink = (l) => `
      <div class="dl-card">
        <div class="dl-card-main">
          <div class="dl-card-head">
            <a class="dl-title" href="${escapeHtml(l.href)}"${EXT}>${escapeHtml(l.label)}</a>
            ${l.tag ? `<span class="dl-tag ${l.tagKind || ''}">${escapeHtml(l.tag)}</span>` : ''}
          </div>
          ${l.desc ? `<p class="dl-desc">${escapeHtml(l.desc)}</p>` : ''}
          <div class="dl-url" title="${escapeHtml(l.href)}">${escapeHtml(prettyUrl(l.href))}</div>
        </div>
        <div class="dl-card-actions">
          <a class="dl-btn" href="${escapeHtml(l.href)}"${EXT}>${l.download ? '⬇ Télécharger' : 'Ouvrir ↗'}</a>
          <button class="dl-copy" type="button" data-url="${escapeHtml(l.href)}">Copier le lien</button>
          ${l.alt ? `<a class="dl-alt" href="${escapeHtml(l.alt.href)}"${EXT}>${escapeHtml(l.alt.label)}</a>` : ''}
        </div>
      </div>`;

    const renderGroup = (g) => `
      <section class="dl-group">
        <h2 class="dl-group-title">${escapeHtml(g.title)}</h2>
        ${g.note ? `<p class="dl-group-note">${escapeHtml(g.note)}</p>` : ''}
        <div class="dl-cards">${g.links.map(renderLink).join('')}</div>
      </section>`;

    const total = LINK_GROUPS.reduce((n, g) => n + g.links.length, 0);

    root.innerHTML = `
      <div class="container dl-page">
        <div class="hero dl-hero">
          <h1>🗂️ Data — liens utiles</h1>
          <p>Ressources externes utiles pour réviser : archives de cours, applications
             hors ligne (PC &amp; Android), fiches S-ECN, chaînes YouTube et pages de liens des promos. ${total} lien${total > 1 ? 's' : ''}
             — tous s'ouvrent dans un nouvel onglet.</p>
        </div>
        ${LINK_GROUPS.map(renderGroup).join('')}
        <div class="dl-foot">Un lien mort ou une ressource à ajouter ? Ouvre une issue sur le dépôt.</div>
      </div>
    `;

    root.addEventListener('click', (e) => {
      const btn = e.target.closest('.dl-copy');
      if (!btn) return;
      copyText(btn.dataset.url).then(ok => {
        toast(ok ? '📋 Lien copié' : '❌ Copie impossible', ok ? 'ok' : 'bad');
        if (!ok) return;
        const old = btn.textContent;
        btn.textContent = '✓ Copié';
        btn.classList.add('done');
        setTimeout(() => { btn.textContent = old; btn.classList.remove('done'); }, 1400);
      });
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (handleGlobalKeys(e)) return;
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);
  }

  // ====================  VALIDATION PAGE (validation.html)  ============
  // The FMPM rules for acquiring / compensating a module, the thresholds of
  // every module's exam (from assets/modules.js `exam`), a note calculator on
  // the official barème, and the official documents (docs/validation/) with
  // open / download / share. Sharing: the Android app's QEAndroid.shareAsset
  // (system share sheet with the PDF attached), else the Web Share API (the
  // file itself when the browser can, else the link), else copy the link.
  const VALIDATION_DOCS = [
    { file: 'docs/validation/modalites-validation-fmpm.pdf', title: 'Modalités de validation — FMPM',
      desc: '« La réforme médicale — quelques questions pratiques » : acquérir un module, compensation, TD/TP, capitalisation, algorithme après délibération.', tag: 'PDF · 1 p.' },
    { file: 'docs/validation/bareme-correction-fmpm.pdf', title: 'Barème de correction des QCM',
      desc: 'Note /20 selon le nombre de bonnes réponses, pour les épreuves de 50, 40, 30 et 20 questions (30/50 = 10/20).', tag: 'PDF · 1 p.' },
    { file: 'docs/validation/feuille-reponses-qcm.pdf', title: 'Feuille de réponses QCM (entraînement)',
      desc: 'Feuille de réponses A4 au format de l’examen (Q1–Q50, A–E), à imprimer pour s’entraîner en conditions réelles.', tag: 'PDF · A4' },
    { file: 'docs/validation/elements-de-reponse.pdf', title: 'Éléments de réponse — modèle',
      desc: 'Modèle vierge de la grille « CORRECTION » (éléments de réponse) utilisée pour corriger les copies.', tag: 'PDF · A4' },
  ];

  async function shareFile(href, title) {
    const abs = new URL(href, location.href);
    const name = decodeURIComponent(abs.pathname.split('/').pop());
    if (IN_APP) {
      if (typeof window.QEAndroid.shareAsset === 'function') {
        try { window.QEAndroid.shareAsset(decodeURIComponent(abs.pathname), title); return; } catch {}
      }
      toast("Mets l'app à jour (v1.6+) pour partager le fichier", 'bad');
      return;
    }
    if (navigator.share) {
      try {
        if (navigator.canShare && /^https?:$/.test(location.protocol)) {
          const blob = await shareFile.fetch(abs.href);
          const file = blob && new File([blob], name, { type: blob.type || 'application/pdf' });
          if (file && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title, text: title + ' — FMPM' });
            return;
          }
        }
        await navigator.share({ title, text: title + ' — FMPM', url: abs.href });
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const ok = await copyText(abs.href);
    toast(ok ? '📋 Lien copié — colle-le pour partager' : '❌ Partage impossible', ok ? 'ok' : 'bad');
  }
  // The PDF is fetched as soon as the finger / pointer goes down, so the
  // click's share() still runs inside the browser's user-activation window.
  shareFile.cache = new Map();
  shareFile.fetch = (url) => {
    if (!shareFile.cache.has(url)) {
      shareFile.cache.set(url, fetch(url).then(r => (r.ok ? r.blob() : null)).catch(() => null));
    }
    return shareFile.cache.get(url);
  };

  function bootValidation() {
    buildTopbar({ search: false, active: 'validation', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Validation</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const mods = window.QE_MODULES || [];
    const sems = window.QE_SEMESTERS || {};

    const docCard = (d) => `
      <div class="dl-card">
        <div class="dl-card-main">
          <div class="dl-card-head">
            <a class="dl-title" href="${escapeHtml(d.file)}" target="_blank" rel="noopener">${escapeHtml(d.title)}</a>
            <span class="dl-tag">${escapeHtml(d.tag)}</span>
          </div>
          <p class="dl-desc">${escapeHtml(d.desc)}</p>
        </div>
        <div class="dl-card-actions">
          <a class="dl-btn" href="${escapeHtml(d.file)}" target="_blank" rel="noopener">Ouvrir ↗</a>
          ${IN_APP ? '' : `<a class="dl-copy" href="${escapeHtml(d.file)}" download>⬇ Télécharger</a>`}
          <button class="dl-copy va-share" type="button" data-file="${escapeHtml(d.file)}" data-title="${escapeHtml(d.title)}">↗ Partager</button>
        </div>
      </div>`;

    // S9 first, then S10, then the rest in order.
    const ORDER = ['s9', 's10'];
    const semKeys = Object.keys(sems).sort((a, b) => {
      const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
      return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib) || (parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));
    });
    const modRow = (m) => {
      const rows = moduleRuleRows(m);
      const split = rows[0].split;
      const body = rows.map(r => `
        <tr>
          <td>${escapeHtml(r.name)}</td>
          <td class="er-num">${escapeHtml(r.nq || '—')}</td>
          <td class="er-num"><span class="er-chip val">${r.sign} ${escapeHtml(r.val)}</span></td>
          <td class="er-num"><span class="er-chip comp">${r.sign} ${escapeHtml(r.comp)}</span></td>
        </tr>`).join('');
      return `
        <div class="va-mod" id="${escapeHtml(m.slug)}">
          <div class="va-mod-head">
            <a href="modules/${escapeHtml(m.slug)}.html">${escapeHtml(m.name)}</a>
            <span class="va-mod-kind">${split ? rows.length + ' éléments · barème officiel par élément' : 'épreuve unique · barème officiel'}</span>
          </div>
          <table class="exam-rules va-rules">
            <thead><tr><th>${split ? 'Élément' : 'Épreuve'}</th><th>Questions</th><th>Validation ≥ 10/20</th><th>${split ? 'Non éliminatoire ≥ 7/20' : 'Compensation ≥ 7/20'}</th></tr></thead>
            <tbody>${body}</tbody>
          </table>
        </div>`;
    };
    const semBlock = (k) => {
      const list = mods.filter(m => m.sem === k);
      if (!list.length) return '';
      const hasSplit = list.some(m => m.exam && m.exam.subs);
      return `
        <section class="dl-group va-sem">
          <h3 class="dl-group-title">${escapeHtml(sems[k] || k.toUpperCase())}</h3>
          ${hasSplit ? '' : `<p class="dl-group-note">Une épreuve par module, notée au barème officiel. Les sous-modules de ce semestre ne sont pas encore renseignés comme éléments séparés : la règle « élément &lt; 7/20 » ne s'applique donc qu'au module entier.</p>`}
          <div class="va-mods">${list.map(modRow).join('')}</div>
        </section>`;
    };

    root.innerHTML = `
      <div class="container dl-page va-page">
        <div class="hero dl-hero">
          <h1>⚖️ Validation des modules — FMPM</h1>
          <p>Comment un module est acquis, compensé ou à repasser, les seuils de chaque épreuve
             (S9 en premier) et les documents officiels à ouvrir, télécharger ou partager. Ces règles
             sont celles qu'applique le <b>mode Examen</b> à la correction.</p>
          <div class="va-hero-actions">
            <button class="dl-btn va-share-page" type="button">↗ Partager cette page</button>
          </div>
        </div>

        <section class="dl-group">
          <h2 class="dl-group-title">📄 Documents officiels</h2>
          <p class="dl-group-note">Disponibles hors ligne. « Partager » envoie le PDF lui-même quand l'appareil le permet (WhatsApp, Drive, e-mail…), sinon son lien.</p>
          <div class="dl-cards">${VALIDATION_DOCS.map(docCard).join('')}</div>
        </section>

        <section class="dl-group">
          <h2 class="dl-group-title">📐 Les règles en bref</h2>
          <div class="va-grid">
            <div class="va-card">
              <h4>✅ Acquérir un module</h4>
              <ul>
                <li>Module acquis si sa note est <b>≥ 10/20</b> <i>et</i> chaque élément de module <b>≥ 7/20</b>.</li>
                <li>Un élément <b>&lt; 7/20</b> n'est jamais acquis, quelle que soit la note du module.</li>
                <li>Module ≥ 10 mais un élément &lt; 7 : seul cet élément est refait au rattrapage.</li>
                <li>Module &lt; 10 : <b>tous</b> ses éléments sont refaits, même ceux ≥ 10.</li>
              </ul>
            </div>
            <div class="va-card">
              <h4>🔁 Compenser</h4>
              <ul>
                <li>Pas de compensation entre les éléments d'un même module.</li>
                <li>Un module se compense s'il a <b>≥ 7/20</b> et si la <b>moyenne générale de l'année ≥ 10/20</b>.</li>
                <li><b>2 modules</b> compensés au maximum ; jamais à la fin du 1<sup>er</sup> partiel.</li>
                <li>On peut repasser un module compensé (demande écrite au Vice-Doyen) : la meilleure note est gardée.</li>
              </ul>
            </div>
            <div class="va-card">
              <h4>🧪 TD / TP</h4>
              <ul>
                <li>10 à 20 % de la note du module (fixé par l'enseignant).</li>
                <li>TD/TP &lt; 7/20 : jamais acquis — contacter l'enseignant responsable.</li>
                <li>Écrit à repasser si module &lt; 10 ; la note de TD/TP ≥ 7 est gardée.</li>
              </ul>
            </div>
            <div class="va-card">
              <h4>📦 Capitalisation (redoublement)</h4>
              <ul>
                <li>Module <b>majeur ≥ 12/20</b> : acquis pour l'année suivante.</li>
                <li>Module <b>mineur / complémentaire ≥ 10/20</b> : acquis définitivement.</li>
                <li>Les stages cliniques ne sont pas capitalisés.</li>
              </ul>
            </div>
            <div class="va-card va-wide">
              <h4>🗓️ Déroulé</h4>
              <p>Fin du 1<sup>er</sup> partiel : notes validées et affichées, sans compensation. Fin du 2<sup>e</sup> partiel,
                 après délibération : <span class="er-chip val">réussite</span> · <span class="er-chip comp">réussite par compensation</span>
                 · <span class="er-chip fail">rattrapage</span>. Après rattrapage : réussite · réussite par compensation · échec
                 (→ modalités de capitalisation).</p>
            </div>
          </div>
        </section>

        <section class="dl-group">
          <h2 class="dl-group-title">🧮 Calculateur de note</h2>
          <p class="dl-group-note">Barème officiel dans les deux cas (colonnes 50 / 40 / 30 / 20 Q). Les autres tailles sont une estimation :
            une épreuve entière est ramenée sur 50 ; un élément de module demande 60 % de bonnes réponses pour 10/20 et 50 % pour 7/20 (65 % et 55 % sous 20 questions).</p>
          <div class="va-calc">
            <label>Questions <input id="va-n" type="number" min="1" max="200" value="50" inputmode="numeric"></label>
            <label>Bonnes réponses <input id="va-c" type="number" min="0" max="200" value="30" inputmode="numeric"></label>
            <label>Notation
              <select id="va-mode"><option value="bareme">Épreuve entière</option><option value="elem">Élément de module</option></select>
            </label>
            <div class="va-out" id="va-out" aria-live="polite"></div>
          </div>
        </section>

        <section class="dl-group">
          <h2 class="dl-group-title">🎯 Seuils par module</h2>
          <p class="dl-group-note">En nombre de bonnes réponses, au barème officiel : 50 Q → 30 = 10,00/20 · 22 = 7,25/20 ; élément de 40 Q → 22 et 18. ${RULE_APPROX} Les questions annulées par la faculté sont pour l'instant corrigées comme les autres (bandeau « Question annulée »).
            Quand le nombre de questions d'un élément varie d'une année à l'autre, le mode Examen recalcule les seuils sur l'épreuve réelle.</p>
          ${semKeys.map(semBlock).join('')}
        </section>


        <div class="dl-foot">Source : Faculté de Médecine et de Pharmacie de Marrakech — en cas de doute, l'affichage officiel de la faculté fait foi.</div>
      </div>
    `;

    // Calculator
    const nI = root.querySelector('#va-n'), cI = root.querySelector('#va-c'), mI = root.querySelector('#va-mode'), out = root.querySelector('#va-out');
    function calc() {
      const n = Math.max(1, Math.min(200, parseInt(nI.value, 10) || 0));
      const c = Math.max(0, Math.min(n, parseInt(cI.value, 10) || 0));
      const elem = mI.value === 'elem', grade = elem ? elementGrade : examGrade;
      const note = grade(c, n);
      const needV = examGradeThreshold(n, RULE_VAL20, grade);
      const needC = examGradeThreshold(n, RULE_ELIM20, grade);
      const cls = note >= RULE_VAL20 ? 'val' : note >= RULE_ELIM20 ? 'comp' : 'fail';
      const word = note >= RULE_VAL20 ? 'validé' : note >= RULE_ELIM20 ? (elem ? 'élément acquis, module à compléter' : 'compensable') : (elem ? 'élément éliminatoire' : 'rattrapage');
      const sign = BAREME[n] ? '≥' : '≈';
      out.innerHTML = `<b class="va-note ${cls}">${note.toFixed(2)}<small>/20</small></b>
        <span class="er-chip ${cls}">${escapeHtml(word)}</span>
        <span class="va-need">validation ${sign} ${needV} · ${elem ? 'élimination &lt; ' + needC : `compensation ${sign} ${needC}`} sur ${n}</span>`;
    }
    [nI, cI, mI].forEach(el => el.addEventListener('input', calc));
    calc();

    root.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.va-share');
      if (b && !IN_APP && navigator.canShare && /^https?:$/.test(location.protocol)) shareFile.fetch(new URL(b.dataset.file, location.href).href);
    });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('.va-share');
      if (b) { shareFile(b.dataset.file, b.dataset.title); return; }
      if (e.target.closest('.va-share-page')) {
        const url = location.href.split('#')[0];
        if (!IN_APP && navigator.share) {
          navigator.share({ title: 'Validation des modules — FMPM', url }).catch(err => {
            if (!err || err.name !== 'AbortError') copyText(url).then(ok => ok && toast('📋 Lien copié', 'ok'));
          });
        } else if (IN_APP) {
          shareFile(VALIDATION_DOCS[0].file, VALIDATION_DOCS[0].title);
        } else {
          copyText(url).then(ok => toast(ok ? '📋 Lien copié' : '❌ Copie impossible', ok ? 'ok' : 'bad'));
        }
      }
    });

    if (location.hash) {
      const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t) { t.classList.add('va-hit'); setTimeout(() => t.scrollIntoView({ block: 'center' }), 50); }
    }

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      if (handleGlobalKeys(e)) return;
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);
  }

  // ====================  ANSWER SHEET (feuille.html)  ==================
  // Landing page of the QR code printed on the « Guide de validation » page of
  // every poly: the blank A4 answer sheet, to print or download. The QR opens
  // feuille.html?qr, which forwards to the copy on the Internet Archive: change
  // FEUILLE_ARCHIVE to move every printed QR code at once ('' = stay on our page).
  // Use the /download/ address: ia600504.us.archive.org and the like are single
  // servers that can change.
  const FEUILLE_PDF = 'docs/validation/feuille-reponses-qcm.pdf';
  const FEUILLE_ARCHIVE = 'https://archive.org/download/fmpm-training-paper-qcm/training%20paper%20QCM.pdf';
  function bootFeuille() {
    if (FEUILLE_ARCHIVE && !IN_APP && new URLSearchParams(location.search).has('qr')) { location.replace(FEUILLE_ARCHIVE); return; }
    buildTopbar({ search: false, active: 'validation', crumbHtml: `<a href="index.html">Dashboard</a> · <a href="validation.html">Validation</a> · <b>Feuille réponse</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const title = 'Feuille de réponses QCM';
    root.innerHTML = `
      <div class="container dl-page fe-page">
        <div class="hero dl-hero">
          <h1>📝 Feuille réponse A4</h1>
          <p>Au format de celle de l'examen : Q1 à Q50, propositions A à E. Imprimez-la, prenez une session du
             <a href="poly.html">Poly d'exam</a> et donnez-vous 1 heure : 45 à 50 minutes pour répondre, 10 pour vérifier.</p>
          <div class="va-hero-actions">
            ${IN_APP ? '' : '<button class="dl-btn fe-print" type="button">🖨️ Imprimer</button>'}
            <a class="${IN_APP ? 'dl-btn' : 'dl-copy'}" href="${FEUILLE_PDF}" target="_blank" rel="noopener">Ouvrir le PDF ↗</a>
            ${IN_APP ? '' : `<a class="dl-copy" href="${FEUILLE_PDF}" download>⬇ Télécharger</a>`}
            <button class="dl-copy fe-share" type="button">↗ Partager</button>
            ${FEUILLE_ARCHIVE ? `<a class="dl-copy" href="${escapeHtml(FEUILLE_ARCHIVE)}" target="_blank" rel="noopener">Internet Archive ↗</a>` : ''}
          </div>
        </div>
        <img class="fe-sheet" src="docs/validation/feuille-reponses-qcm.svg" width="595" height="842" alt="Feuille de réponses vierge : code candidat, nom, prénom, puis 50 lignes de cases A à E">
        <div class="dl-foot">Combien de bonnes réponses faut-il ? <a href="validation.html">Règles et seuils de validation ›</a></div>
      </div>`;
    const p = root.querySelector('.fe-print');
    if (p) p.addEventListener('click', () => window.print());
    root.querySelector('.fe-share').addEventListener('click', () => shareFile(FEUILLE_PDF, title));
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (handleGlobalKeys(e)) return;
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);
  }

  // ====================  POLY D'EXAM (poly.html)  ======================
  // Printable exam compilations per semester and module (poly/pdf/<sem>/,
  // built by poly/outils/). The list is data/_poly.js (poly/outils/index.py).
  // Each module can have three versions; a missing one shows as "bientôt".
  // The PDFs weigh 15–70 MB: never bundled in the app nor cached by sw.js, and
  // sharing sends the link, not the file.
  const SITE_URL = 'https://achma-learning.github.io/qe/';
  const POLY_VERSIONS = [
    { key: 'texte',    name: 'Texte',     desc: 'Questions en texte, nettes à l\'impression ; corrigés officiels scannés' },
    { key: 'original', name: 'Original',  desc: 'Scans de la faculté, nettoyés en noir et blanc' },
    { key: 'cours',    name: 'Par cours', desc: 'Questions regroupées par leçon' },
  ];

  function bootPoly() {
    buildTopbar({ search: false, active: 'poly', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Poly d'exam</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const poly = window.QE_POLY || {};
    const sems = window.QE_SEMESTERS || {};
    const mods = window.QE_MODULES || [];
    const num = (k) => parseInt(k.slice(1), 10);
    const keys = Object.keys(poly).sort((a, b) => num(a) - num(b));
    const later = Object.keys(sems).filter(k => !poly[k]).sort((a, b) => num(a) - num(b));
    const href = (f) => (IN_APP ? SITE_URL : '') + f;

    const versionRow = (e, v) => {
      const d = e.versions[v.key];
      if (!d) {
        return `
          <div class="po-ver po-soon">
            <div class="po-ver-main"><b>${escapeHtml(v.name)}</b><span class="po-meta">bientôt</span><p>${escapeHtml(v.desc)}</p></div>
          </div>`;
      }
      const what = `${v.name}, ${e.nom}`;
      return `
        <div class="po-ver">
          <div class="po-ver-main">
            <b>${escapeHtml(v.name)}</b><span class="po-meta">${escapeHtml(d.pages)} p. · ${escapeHtml(String(d.mo).replace('.', ','))} Mo</span>
            <p>${escapeHtml(v.desc)}</p>
          </div>
          <div class="po-ver-actions">
            <a class="dl-btn" href="${escapeHtml(href(d.file))}" target="_blank" rel="noopener" aria-label="Ouvrir : ${escapeHtml(what)}">Ouvrir ↗</a>
            ${IN_APP ? '' : `<a class="dl-copy" href="${escapeHtml(d.file)}" download title="Télécharger" aria-label="Télécharger : ${escapeHtml(what)}">⬇</a>`}
            <button class="dl-copy po-share" type="button" data-file="${escapeHtml(d.file)}" data-title="${escapeHtml(e.nom)} (${escapeHtml(v.name)})" title="Partager le lien" aria-label="Partager : ${escapeHtml(what)}">↗ Lien</button>
          </div>
        </div>`;
    };
    const card = (e) => {
      const m = mods.find(x => x.slug === e.slug);
      const n = e.sessions - e.corriges;
      return `
        <div class="va-mod po-mod" id="${escapeHtml(e.slug)}">
          <div class="va-mod-head">
            ${m ? `<a href="modules/${escapeHtml(e.slug)}.html" title="Ouvrir le module dans la banque">${escapeHtml(e.nom)}</a>` : `<b>${escapeHtml(e.nom)}</b>`}
            <span class="va-mod-kind">${escapeHtml(e.sessions)} sessions, ${escapeHtml(e.de)} à ${escapeHtml(e.a)}${n > 0 ? ` · ${n} sans corrigé` : ''}</span>
          </div>
          ${POLY_VERSIONS.map(v => versionRow(e, v)).join('')}
        </div>`;
    };

    root.innerHTML = `
      <div class="container dl-page po-page">
        <div class="hero dl-hero">
          <h1>🖨️ Poly d'exam</h1>
          <p>Tous les examens d'un module dans un seul PDF A4 en noir et blanc, prêt à imprimer : chaque sujet
             est suivi de son corrigé, avec un sommaire cliquable, le programme du module et un guide de validation.</p>
          <div class="va-hero-actions">${keys.length > 1 ? keys.map(k => `<a class="dl-btn" href="#${escapeHtml(k)}">${escapeHtml(sems[k] || k.toUpperCase())}</a>`).join('') : ''}<a class="dl-copy" href="feuille.html">📝 Feuille réponse A4</a></div>
        </div>
        ${keys.map(k => `
          <section class="dl-group" id="${escapeHtml(k)}">
            <h2 class="dl-group-title">${escapeHtml(sems[k] || k.toUpperCase())}</h2>
            <div class="va-mods">${poly[k].map(card).join('')}</div>
          </section>`).join('') || '<p class="dl-group-note">Aucun recueil pour le moment.</p>'}
        ${later.length && keys.length ? `
          <section class="dl-group">
            <h2 class="dl-group-title">À venir</h2>
            <p class="dl-group-note">${later.map(k => escapeHtml(sems[k])).join(', ')}, avec les trois mêmes versions.</p>
          </section>` : ''}
        <div class="dl-foot">Recueils d'étude, pas des documents de la faculté : les pages et les grilles recomposées sont signalées dans chaque PDF.</div>
      </div>
    `;

    root.addEventListener('click', (e) => {
      const b = e.target.closest('.po-share');
      if (!b) return;
      const url = SITE_URL + b.dataset.file, title = "Poly d'exam : " + b.dataset.title;
      const copy = () => copyText(url).then(ok => toast(ok ? '📋 Lien copié' : '❌ Copie impossible', ok ? 'ok' : 'bad'));
      if (!IN_APP && navigator.share) navigator.share({ title, url }).catch(err => { if (!err || err.name !== 'AbortError') copy(); });
      else copy();
    });

    if (location.hash) {
      const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t) { if (t.classList.contains('po-mod')) t.classList.add('va-hit'); setTimeout(() => t.scrollIntoView({ block: t.classList.contains('po-mod') ? 'center' : 'start' }), 50); }
    }

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (handleGlobalKeys(e)) return;
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // =====================================================================
  // ===== Planner: activity calendar, module×semester heatmap, daily  ====
  // ===== study scheduler, data health, CSV export.                   ====
  // =====================================================================

  // Small deterministic PRNG (mulberry32) seeded from a string — used so the
  // "today's pick" is stable across reloads on the same day but rotates
  // automatically once local midnight passes.
  function seededRandom(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) {
      h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    let a = (h >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Weighted pick: modules with more wrong answers, more staleness, or less
  // coverage get a higher chance — but every module keeps a nonzero floor
  // weight so untouched ones surface too. Deterministic for a given day.
  function pickDailyModules(pool, count, daySeed) {
    const rng = seededRandom(daySeed);
    const remaining = pool.slice();
    const picked = [];
    const n = Math.min(count, remaining.length);
    for (let k = 0; k < n; k++) {
      const total = remaining.reduce((s, m) => s + m.weight, 0);
      let r = rng() * total;
      let idx = remaining.length - 1;
      for (let i = 0; i < remaining.length; i++) {
        r -= remaining[i].weight;
        if (r <= 0) { idx = i; break; }
      }
      picked.push(remaining[idx]);
      remaining.splice(idx, 1);
    }
    return picked;
  }

  function moduleScheduleWeight(gs, daysAgo) {
    // gs: one row of computeGlobalStats().perModule
    const wrongW = gs.wrong * 3;
    const staleW = gs.answered === 0 ? 4 : Math.min(daysAgo == null ? 6 : daysAgo, 20) * 0.5;
    const coverageW = gs.total > 0 ? (1 - gs.answered / gs.total) * 3 : 1;
    return 1 + wrongW + staleW + coverageW;
  }

  function bootPlanner() {
    buildTopbar({ search: false, active: 'planner', crumbHtml: `<a href="index.html">Dashboard</a> · <b>Planner</b>` });
    const root = document.getElementById('qe-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'qe-root' }));
    const mods = window.QE_MODULES || [];
    const sems = window.QE_SEMESTERS || {};
    const counts = window.QE_COUNTS || {};
    const gstats = computeGlobalStats();
    const gBySlug = Object.fromEntries(gstats.perModule.map(m => [m.slug, m]));

    // ---- Activity calendar heatmap (18 weeks, GitHub-style) ----
    const act = computeActivity();
    const WEEKS = 18;
    const today0 = new Date(); today0.setHours(0, 0, 0, 0);
    const gridStart = new Date(today0);
    gridStart.setDate(gridStart.getDate() - (WEEKS * 7 - 1) - today0.getDay());
    let maxAnswered = 1;
    const dayCells = [];
    for (let i = 0; i < WEEKS * 7; i++) {
      const d = new Date(gridStart); d.setDate(d.getDate() + i);
      const key = localDayStr(d);
      const rec = act.raw[key];
      const answered = rec ? rec.answered : 0;
      if (answered > maxAnswered) maxAnswered = answered;
      dayCells.push({ d, key, answered, correct: rec ? rec.correct : 0, future: d > today0 });
    }
    const levelOf = (n) => {
      if (n <= 0) return 0;
      const r = n / maxAnswered;
      if (r > 0.75) return 4;
      if (r > 0.5) return 3;
      if (r > 0.2) return 2;
      return 1;
    };
    const monthLabels = [];
    { let lastMonth = -1;
      for (let w = 0; w < WEEKS; w++) {
        const d = dayCells[w * 7].d;
        const mo = d.getMonth();
        if (mo !== lastMonth) { monthLabels.push({ w, label: d.toLocaleDateString('fr-FR', { month: 'short' }) }); lastMonth = mo; }
      }
    }
    const calHtml = `
      <div class="cal-heatmap" style="grid-template-columns: repeat(${WEEKS}, 1fr);">
        ${monthLabels.map(m => `<div class="cal-month" style="grid-column:${m.w + 1};">${escapeHtml(m.label)}</div>`).join('')}
        ${dayCells.map((c, i) => `
          <div class="cal-cell lvl${c.future ? '-future' : levelOf(c.answered)}"
               style="grid-column:${Math.floor(i / 7) + 1}; grid-row:${(i % 7) + 2};"
               title="${c.d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} — ${c.answered} question(s)${c.answered ? `, ${Math.round(c.correct * 100 / Math.max(1, c.answered))}% correct` : ''}"></div>
        `).join('')}
      </div>`;

    // ---- Module × semester revision-intensity heatmap ----
    const semOrder = Object.keys(sems);
    const wrongMax = Math.max(1, ...gstats.perModule.map(m => m.wrong));
    const mxsHtml = semOrder.map(sem => {
      const rowMods = mods.filter(m => m.sem === sem);
      return `
        <div class="mxs-row">
          <div class="mxs-sem">${sem.toUpperCase()}</div>
          <div class="mxs-cells">
            ${rowMods.map(m => {
              const gs = gBySlug[m.slug] || { total: (counts[m.slug] || {}).questions || 0, answered: 0, wrong: 0, accuracy: 0 };
              const started = gs.answered > 0;
              const heat = started ? Math.min(1, gs.wrong / wrongMax) : 0;
              const cov = gs.total > 0 ? Math.round(gs.answered * 100 / gs.total) : 0;
              return `
                <a class="mxs-cell ${started ? '' : 'unstarted'}" href="modules/${m.slug}.html"
                   style="${started ? `--heat:${heat.toFixed(3)};` : ''}"
                   title="${escapeHtml(m.name)} — ${started ? `${cov}% couvert, ${gs.wrong} erreur(s), ${Math.round(gs.accuracy * 100)}% de réussite` : 'Non commencé'}">
                  <span class="mxs-name">${escapeHtml(m.name)}</span>
                  <span class="mxs-meta">${started ? cov + '%' : '—'}</span>
                </a>`;
            }).join('')}
          </div>
        </div>`;
    }).join('');

    // ---- Daily scheduler ----
    const focusKey = 'planner.focusModules';
    let focus = new Set(LS.get(focusKey, []));
    const daySeed = localDayStr();
    function schedulePool() {
      const base = focus.size > 0 ? mods.filter(m => focus.has(m.slug)) : mods;
      return base.map(m => {
        const gs = gBySlug[m.slug] || { total: (counts[m.slug] || {}).questions || 0, answered: 0, wrong: 0, lastTs: 0 };
        const daysAgo = gs.lastTs ? Math.floor((Date.now() - gs.lastTs) / 86400000) : null;
        return { slug: m.slug, name: m.name, sem: m.sem, weight: moduleScheduleWeight(gs, daysAgo) };
      });
    }
    const picks = pickDailyModules(schedulePool(), 3, daySeed);

    // ---- Today's goal: finish at least one exam ----
    const doneToday = examsFinishedOn();

    // ---- Data health ----
    const modsWithData = mods.filter(m => (counts[m.slug] || {}).questions > 0).length;
    const totalQ = mods.reduce((s, m) => s + ((counts[m.slug] || {}).questions || 0), 0);
    const totalExams = mods.reduce((s, m) => s + ((counts[m.slug] || {}).exams || 0), 0);

    root.innerHTML = `
      <div class="container planner-page">
        <div class="hero planner-hero">
          <h1>🗓️ Planner</h1>
          <p>Calendrier d'activité, carte de chaleur par module, et un plan du jour qui priorise tes modules faibles ou en retard.</p>
        </div>

        <section class="pl-card">
          <div class="pl-card-head"><h2>📅 Activité — ${WEEKS} dernières semaines</h2>
            <span class="pl-sub">${act.streak} jour(s) de suite · ${act.activeDays} jour(s) actif(s) au total</span></div>
          ${calHtml}
          <div class="cal-legend">Moins <span class="cal-cell lvl0"></span><span class="cal-cell lvl1"></span><span class="cal-cell lvl2"></span><span class="cal-cell lvl3"></span><span class="cal-cell lvl4"></span> Plus</div>
        </section>

        <section class="pl-card">
          <div class="pl-card-head"><h2>🔥 Intensité de révision — module × semestre</h2>
            <span class="pl-sub">Plus rouge = plus d'erreurs enregistrées · gris = pas encore commencé</span></div>
          <div class="mxs-heatmap">${mxsHtml}</div>
        </section>

        <section class="pl-card pl-scheduler">
          <div class="pl-card-head"><h2>🎯 Plan du jour</h2>
            <span class="pl-sub">${focus.size > 0 ? focus.size + ' module(s) en focus' : 'Rotation sur tous les modules'}</span></div>
          <div class="pl-goal ${doneToday.length > 0 ? 'done' : ''}">
            ${doneToday.length > 0
              ? `✅ Objectif atteint — ${doneToday.length} examen(s) terminé(s) aujourd'hui (${doneToday.map(d => escapeHtml(d.moduleName)).join(', ')})`
              : `🎯 Objectif : termine au moins un examen aujourd'hui`}
          </div>
          <div class="pl-picks">
            ${picks.map(p => `
              <a class="pl-pick" href="modules/${p.slug}.html">
                <span class="pl-pick-sem">${p.sem.toUpperCase()}</span>
                <span class="pl-pick-name">${escapeHtml(p.name)}</span>
                <span class="pl-pick-go">Réviser →</span>
              </a>`).join('') || '<div class="pl-empty">Choisis au moins un module en focus ci-dessous.</div>'}
          </div>
          <details class="pl-focus">
            <summary>Focus mode — limiter la rotation à des modules choisis</summary>
            <div class="pl-focus-grid">
              ${mods.map(m => `
                <label class="pl-focus-item">
                  <input type="checkbox" data-slug="${m.slug}" ${focus.has(m.slug) ? 'checked' : ''}>
                  <span>${escapeHtml(m.name)}</span>
                </label>`).join('')}
            </div>
          </details>
        </section>

        <section class="pl-card">
          <div class="pl-card-head"><h2>🩺 Santé des données</h2></div>
          <div class="pl-health">
            <div class="pl-health-stat"><b>${modsWithData}</b>/${mods.length} modules ont des données hors-ligne</div>
            <div class="pl-health-stat"><b>${totalQ.toLocaleString('fr-FR')}</b> questions baked · <b>${totalExams.toLocaleString('fr-FR')}</b> examens</div>
            ${modsWithData < mods.length ? `<div class="pl-health-warn">⚠️ ${mods.length - modsWithData} module(s) sans données baked — voir <code>how-to-add-new-exam.md</code>.</div>` : ''}
          </div>
          <button id="pl-export" class="mini">⬇ Exporter le rapport par module (.csv)</button>
        </section>
      </div>
    `;

    root.querySelectorAll('.pl-focus-item input').forEach(cb => {
      cb.addEventListener('change', () => {
        const slug = cb.dataset.slug;
        if (cb.checked) focus.add(slug); else focus.delete(slug);
        LS.set(focusKey, [...focus]);
        bootPlanner(); // re-render with the new pool
      });
    });

    root.querySelector('#pl-export').addEventListener('click', () => {
      const header = 'semestre,module,total,répondu,correct,partiel,faux,précision%\n';
      const rows = gstats.perModule.map(m => [
        m.sem, `"${m.name.replace(/"/g, '""')}"`, m.total, m.answered, m.correct, m.partial, m.wrong,
        Math.round(m.accuracy * 100),
      ].join(','));
      const ok = downloadTextFile('qe-planner-report.csv', header + rows.join('\n') + '\n');
      toast(ok ? '⬇ CSV téléchargé' : '❌ Téléchargement impossible', ok ? 'ok' : 'bad');
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); toggleCommandPalette(); return; }
      if (handleOverlayKeys(e)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (handleGlobalKeys(e)) return;
      if (e.key === '0' || (e.key === 'd' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); window.location.href = 'index.html'; }
    }, true);
  }

  // Expose
  window.QE = {
    bootDashboard,
    bootViewer,
    bootReport,
    bootHighYield,
    bootCondensed,
    bootCurriculum,
    bootPlaylistFMPM,
    bootData,
    bootValidation,
    bootPoly,
    bootFeuille,
    bootPlanner,
    showHelp,
    showSettings,
    showModuleSwitcher,
    showAnalysis,
    showCommandPalette,
    toggleFocus,
    // Android app: MainActivity calls QE.hwNav(1 | -1) on volume ▼ / ▲.
    hwNav: (dir) => { if (state.viewer && state.viewer.hwNav) state.viewer.hwNav(dir); },
    computeActivity,
    computeReminders,
    PRESETS,
  };

  // ===== PWA: installable + offline on the web (the file:// copy is already offline) =====
  (function registerPWA() {
    try {
      if (!String(location.protocol).startsWith('http')) return;     // skip file://
      const base = /\/modules\//.test(location.pathname) ? '../' : './';
      if (!document.querySelector('link[rel="manifest"]')) {
        const l = document.createElement('link');
        l.rel = 'manifest'; l.href = base + 'manifest.webmanifest';
        document.head.appendChild(l);
      }
      if (!document.querySelector('meta[name="theme-color"]')) {
        const m = document.createElement('meta');
        m.name = 'theme-color'; m.content = '#6c8dff';
        document.head.appendChild(m);
      }
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register(base + 'sw.js').catch(() => {});
        });
      }
    } catch (e) { /* PWA is a progressive enhancement — never block the app */ }
  })();
})();
