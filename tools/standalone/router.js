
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
  // The four tools, in study order. Menu cards and the page breadcrumb use these.
  var FEAT = [
    { v: 'cd', ico: '📚', t: 'Condensé QE', d: 'Les questions d\'examen reposées, fusionnées, les plus fréquentes d\'abord.', n: function (s) { return s.items + ' items'; } },
    { v: 'hy', ico: '✅', t: 'Condensé HY + correction', d: 'Les mêmes questions, par rang high-yield ; la correction montre la fiche du point testé.', n: function (s) { return s.linked + ' questions'; } },
    { v: 'fiche', ico: '📖', t: 'High-yield', d: 'La fiche high-yield (PDF) du module, leçon par leçon.', n: function (s) { return s.lessons + ' leçons'; } },
    { v: 'quiz', ico: '🧠', t: 'Quiz + correction', d: 'Vrai / faux tirés des fiches, puis le corrigé complet.', n: function (s) { return s.quiz + ' cartes'; } }
  ];
  var featOf = function (vv) { return FEAT.filter(function (f) { return f.v === (vv === 'corrige' ? 'quiz' : vv); })[0]; };
  // Inside a tool: "← Menu · Module · Tool" in place of the app's breadcrumb.
  var crumb = function () {
    var c = document.querySelector('.topbar .crumb'), md = MODS.find(function (x) { return x.slug === m; }), f = featOf(v);
    if (!c || !md || !f) return;
    c.innerHTML = '<a href="#">← Menu</a> · ' + esc(md.name) + ' · <b>' + f.ico + ' ' + esc(f.t) + '</b>' +
      (v === 'quiz' ? ' · <a href="#corrige-' + esc(m) + '">📄 Corrigé complet</a>' : '');
  };
  if (v === 'cd' && window.SA_HAS_CD[m]) { window.SA_QUERY = 'm=' + m; window.QE_CONDENSED = data('cd-' + m); QE.bootCondensed(); crumb(); return; }
  if ((v === 'hy' || v === 'quiz' || v === 'corrige') && window.SA_HAS_HY[m]) {
    window.QE_HY = data('hy-' + m);
    if (v === 'hy' && window.SA_HAS_CD[m]) window.QE_CONDENSED = data('cd-' + m);
    window.SA_QUERY = 'm=' + m + (v === 'quiz' ? '&d=quiz' : v === 'corrige' ? '&d=quiz&print=1' : '');
    QE.bootHighYield();
    crumb();
    if (v === 'corrige') {
      var bar = document.createElement('div'); bar.className = 'sa-top';
      bar.innerHTML = '<a class="sa-brand" href="#"><span class="logo">QE</span> ← Menu</a><a class="sa-brand" href="#quiz-' + esc(m) + '">🧠 Faire le quiz ›</a>';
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
    root.innerHTML = head + '<div class="sa-page sa-fiche"><p class="sa-back"><a href="#">← Menu</a></p><h1>📖 ' + esc(mod.name) + ' — High-yield</h1>' +
      '<p class="sa-sub">' + H.lessons.length + ' leçons classées par fréquence aux examens · source : ' + esc(H.pdf || '') + ' · <a href="#hy-' + esc(m) + '">✅ Condensé HY + correction</a> · <a href="#quiz-' + esc(m) + '">🧠 Quiz + correction</a></p>' +
      '<nav class="sa-toc">' + H.lessons.map(function (L, i) { return '<button type="button" data-to="L' + i + '"><b>' + L.r + '</b> ' + esc(L.title) + '</button>'; }).join('') + '</nav>' +
      H.lessons.map(function (L, i) {
        return '<section class="sa-lesson" id="L' + i + '"><h2><span class="hy-rank-n">RANG ' + L.r + '</span> ' + esc(L.title) + (L.meta ? ' <small>' + esc(L.meta) + '</small>' : '') + '</h2>' +
          (L.src ? '<div class="hy-src">📖 ' + esc(L.src) + '</div>' : '') +
          L.blocks.map(function (B) { return '<div class="hy-blk">' + (B.h ? '<div class="hy-blk-h">' + esc(B.h) + '</div>' : '') + ul(B.facts, 'hy-facts') + ul(B.traps, 'hy-traps') + (B.vu ? '<div class="hy-vu">📋 ' + esc(B.vu) + '</div>' : '') + '</div>'; }).join('') + '</section>';
      }).join('') + '</div>';
    root.querySelectorAll('[data-to]').forEach(function (b) { b.onclick = function () { var t = document.getElementById(b.dataset.to); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
  } else {
    var prog = { cd: 'condensed', hy: 'hy', quiz: 'hyq' };
    root.innerHTML = head + '<div class="sa-page"><h1>' + esc(window.SA_SEM.toUpperCase()) + ' — réviser les QE</h1>' +
      '<p class="sa-sub">Quatre outils par module. Commencez par le Condensé QE, corrigez avec le high-yield, finissez par le quiz. Données du ' + esc(window.SA_BUILT) + ' ; la progression reste dans ce navigateur.</p>' +
      '<details class="sa-how"' + (innerWidth > 600 ? ' open' : '') + '><summary>Comment ça marche ?</summary><ol>' + FEAT.map(function (f) { return '<li><b>' + f.ico + ' ' + esc(f.t) + '</b> ' + esc(f.d) + '</li>'; }).join('') + '</ol></details>' +
      '<div class="sa-mods">' + MODS.map(function (x) {
        var s = IDX[x.slug], e = esc(x.slug), has = { cd: s.items, hy: s.linked, fiche: s.lessons, quiz: s.quiz };
        return '<div class="sa-mod"><div class="sa-mod-t">' + esc(x.name) + '</div>' +
          '<div class="sa-mod-m">' + s.total + ' questions d\'examen → ' + s.items + ' items</div>' +
          '<div class="sa-acts">' + FEAT.map(function (f, i) {
            if (!has[f.v]) return '';
            var p = prog[f.v] ? LSn(prog[f.v] + '.' + x.slug) : '';
            return '<a class="sa-btn' + (i < 2 ? ' main' : '') + '" href="#' + f.v + '-' + e + '"><span class="sa-bt">' + f.ico + ' ' + esc(f.t) + '</span>' +
              '<small>' + esc(f.n(s)) + (p ? ' · ' + esc(p) : '') + '</small></a>';
          }).join('') + '</div></div>';
      }).join('') + '</div></div>';
  }
  var th = root.querySelector('.sa-theme');
  if (th) th.onclick = function () { var r = document.documentElement; var light = !r.classList.contains('light'); r.classList.toggle('light', light); try { localStorage.setItem('qe:theme', JSON.stringify(light ? 'light' : 'dark')); } catch (e) {} };
})();
