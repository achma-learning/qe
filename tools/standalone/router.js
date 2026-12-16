
(function () {
  // Routes (plain #name, the only thing an artifact link keeps): #cd-<slug>,
  // #hy-<slug>, #quiz-<slug>, #fiche-<slug>, #corrige-<slug>; none = menu.
  var IDX = window.SA_INDEX, MODS = window.QE_MODULES;
  var r = (location.hash || '').slice(1), rm = r.match(/^(cd|hy|quiz|fiche|corrige)-(.+)$/);
  var v = rm ? rm[1] : '', m = rm ? rm[2] : '';
  if (m && !IDX[m]) { v = ''; m = ''; }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
  var data = function (id) { var el = document.getElementById(id); return el ? JSON.parse(el.textContent) : null; };
  var go = function (route) { if (('#' + route) === location.hash || (!route && !location.hash)) return; location.hash = route; };
  addEventListener('hashchange', function () { location.reload(); });
  // ---- keep every in-app link inside this file ----
  function rewrite(href) {
    if (!href || /^(javascript:|mailto:|https?:)/i.test(href)) return null;
    if (href[0] === '#') return null;
    var mm = href.match(/(?:^|\/)([\w-]+)\.html(?:\?([^#]*))?/), file = mm && mm[1], qs = mm && mm[2] ? new URLSearchParams(mm[2].replace(/&amp;/g, '&')) : null;
    var qa = href.match(/qe-analysis\/([^/]+)\//);
    if (qa && /\/quiz\/.*\.pdf$/i.test(href)) return 'corrige-' + qa[1];
    if (qa) return 'fiche-' + qa[1];
    if (!file) return null;
    var mod = qs && qs.get('m');
    if (file === 'condensed' && mod) return 'cd-' + mod;
    if (file === 'high-yield' && mod) return (qs.get('print') ? 'corrige-' : qs.get('d') === 'quiz' ? 'quiz-' : 'hy-') + mod;
    if (/^s\d+-/.test(file)) return 'cd-' + file;
    return '';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var to = rewrite(a.getAttribute('href'));
    if (to == null) return;
    e.preventDefault(); e.stopPropagation(); go(to);
  }, true);

  var root = document.getElementById('qe-root');
  if (v === 'cd' && window.SA_HAS_CD[m]) { window.SA_QUERY = 'm=' + m; window.QE_CONDENSED = data('cd-' + m); return QE.bootCondensed(); }
  if ((v === 'hy' || v === 'quiz' || v === 'corrige') && window.SA_HAS_HY[m]) {
    window.QE_HY = data('hy-' + m);
    if (v === 'hy' && window.SA_HAS_CD[m]) window.QE_CONDENSED = data('cd-' + m);
    window.SA_QUERY = 'm=' + m + (v === 'quiz' ? '&d=quiz' : v === 'corrige' ? '&d=quiz&print=1' : '');
    QE.bootHighYield();
    if (v === 'corrige') {
      var bar = document.createElement('div'); bar.className = 'sa-top';
      bar.innerHTML = '<a class="sa-brand" href="#"><span class="logo">QE</span> Retour au menu</a><a class="sa-brand" href="#quiz-' + esc(m) + '">🧠 Faire le quiz ›</a>';
      document.body.insertBefore(bar, document.body.firstChild);
    }
    return;
  }
  var mod = MODS.find(function (x) { return x.slug === m; });
  var LSn = function (k) { try { var o = JSON.parse(localStorage.getItem('qe:' + k) || '{}') || {}; var d = 0, ok = 0; Object.keys(o).forEach(function (i) { if (o[i] && o[i].c) { d++; if (o[i].v === 'ok') ok++; } }); return d ? d + ' faits · ' + ok + '✓' : ''; } catch (e) { return ''; } };
  var head = '<div class="sa-top"><a class="sa-brand" href="#"><span class="logo">QE</span> ' + esc(window.SA_SEM.toUpperCase()) + ' · Condensé + High-yield</a>' +
    '<button type="button" class="sa-theme" title="Thème clair / sombre">🌓</button></div>';
  if (v === 'fiche' && window.SA_HAS_HY[m]) {
    var H = data('hy-' + m);
    var ul = function (a, c) { return a.length ? '<ul class="' + c + '">' + a.map(function (x) { return '<li>' + esc(x.replace(/^(⚠\s*)+/, '')) + '</li>'; }).join('') + '</ul>' : ''; };
    root.innerHTML = head + '<div class="sa-page sa-fiche"><h1>📖 ' + esc(mod.name) + ' — fiche high-yield</h1>' +
      '<p class="sa-sub">' + H.lessons.length + ' leçons classées par fréquence aux examens · source : ' + esc(H.pdf || '') + ' · <a href="#hy-' + esc(m) + '">▶ réviser en questions</a> · <a href="#quiz-' + esc(m) + '">🧠 quiz fiche</a></p>' +
      '<nav class="sa-toc">' + H.lessons.map(function (L, i) { return '<button type="button" data-to="L' + i + '"><b>' + L.r + '</b> ' + esc(L.title) + '</button>'; }).join('') + '</nav>' +
      H.lessons.map(function (L, i) {
        return '<section class="sa-lesson" id="L' + i + '"><h2><span class="hy-rank-n">RANG ' + L.r + '</span> ' + esc(L.title) + (L.meta ? ' <small>' + esc(L.meta) + '</small>' : '') + '</h2>' +
          (L.src ? '<div class="hy-src">📖 ' + esc(L.src) + '</div>' : '') +
          L.blocks.map(function (B) { return '<div class="hy-blk">' + (B.h ? '<div class="hy-blk-h">' + esc(B.h) + '</div>' : '') + ul(B.facts, 'hy-facts') + ul(B.traps, 'hy-traps') + (B.vu ? '<div class="hy-vu">📋 ' + esc(B.vu) + '</div>' : '') + '</div>'; }).join('') + '</section>';
      }).join('') + '</div>';
    root.querySelectorAll('[data-to]').forEach(function (b) { b.onclick = function () { var t = document.getElementById(b.dataset.to); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
  } else {
    root.innerHTML = head + '<div class="sa-page"><h1>' + esc(window.SA_SEM.toUpperCase()) + ' — Condensé + High-yield</h1>' +
      '<p class="sa-sub">Les questions d\'examen reposées, fusionnées et classées par fréquence, et les fiches high-yield en questions · données du ' + esc(window.SA_BUILT) + '. La progression reste dans ce navigateur.</p>' +
      '<div class="sa-mods">' + MODS.map(function (x) {
        var s = IDX[x.slug], e = esc(x.slug);
        return '<div class="sa-mod"><div class="sa-mod-t">' + esc(x.name) + '</div>' +
          '<div class="sa-mod-m">' + s.total + ' questions → ' + s.items + ' items condensés · ' + s.lessons + ' leçons HY</div>' +
          '<div class="sa-acts">' +
          (s.items ? '<a class="sa-btn main" href="#cd-' + e + '">📚 Condensé <small>' + s.items + '</small></a>' : '') +
          (s.linked ? '<a class="sa-btn main" href="#hy-' + e + '">▶ HY · questions officielles <small>' + s.linked + '</small></a>' : '') +
          (s.quiz ? '<a class="sa-btn" href="#quiz-' + e + '">🧠 Quiz fiche <small>' + s.quiz + '</small></a>' : '') +
          (s.lessons ? '<a class="sa-btn" href="#fiche-' + e + '">📖 Fiche HY</a>' : '') +
          (s.quiz ? '<a class="sa-btn" href="#corrige-' + e + '">📄 Quiz + corrigé</a>' : '') +
          '</div><div class="sa-prog">' +
          ['condensed', 'hy', 'hyq'].map(function (k, i) { var t = LSn(k + '.' + x.slug); return t ? '<span>' + ['Condensé', 'HY', 'Quiz'][i] + ' : ' + t + '</span>' : ''; }).join('') +
          '</div></div>';
      }).join('') + '</div></div>';
  }
  var th = root.querySelector('.sa-theme');
  if (th) th.onclick = function () { var r = document.documentElement; var light = !r.classList.contains('light'); r.classList.toggle('light', light); try { localStorage.setItem('qe:theme', JSON.stringify(light ? 'light' : 'dark')); } catch (e) {} };
})();
