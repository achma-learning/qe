(function () {
  // Two tools per module. Routes (plain #name, the only thing an artifact link
  // keeps): #cd-<slug> = 📚 Condensé QE, #fiche-<slug> = 📖 High-yield; none =
  // menu. Old links (#hy-, #quiz-, #corrige-) land on the matching tool.
  var IDX = window.SA_INDEX, MODS = window.QE_MODULES;
  var r = (location.hash || '').slice(1), rm = r.match(/^(cd|hy|quiz|fiche|corrige)-(.+)$/);
  var v = rm ? rm[1] : '', m = rm ? rm[2] : '';
  if (m && !IDX[m]) { v = ''; m = ''; }
  if (v === 'hy') v = 'cd';
  if (v === 'quiz' || v === 'corrige') v = 'fiche';
  if (rm && v && ('#' + v + '-' + m) !== location.hash) try { history.replaceState(null, '', '#' + v + '-' + m); } catch (e) {}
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
    if (qa) return 'fiche-' + qa[1];
    if (!file) return null;
    var mod = qs && qs.get('m');
    if ((file === 'condensed' || file === 'high-yield') && mod) return 'cd-' + mod;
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
  var mod = MODS.find(function (x) { return x.slug === m; });
  var FEAT = {
    cd: { ico: '📚', t: 'Condensé QE', d: 'Les questions d\'examen, les plus posées d\'abord. Après chaque correction : la fiche high-yield du point testé.' },
    fiche: { ico: '📖', t: 'High-yield', d: 'La fiche high-yield du module, leçon par leçon, avec recherche.' }
  };
  var other = function (vv) { var o = vv === 'cd' ? 'fiche' : 'cd'; return '<a href="#' + o + '-' + esc(m) + '">' + FEAT[o].ico + ' ' + FEAT[o].t + ' ›</a>'; };

  // ---- Drive: course files of a cours, module folders ----
  var LX = function (slug) { var I = window.QE_LESSONS && window.QE_LESSONS[slug]; return I && I.links ? I : null; };
  var ext = function (u, t, cls) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener"' + (cls ? ' class="' + cls + '"' : '') + '>' + t + '</a>'; };
  var folders = function (slug) {
    var I = LX(slug); if (!I || !(I.links.f || []).length) return '';
    return '<div class="sa-drive">📁 Drive : ' + I.links.f.map(function (f) { return ext(f[1], (f[2] ? '🎧 ' : '') + esc(f[0])); }).join(' · ') + '</div>';
  };
  var coursLine = function (slug, list) {
    var I = LX(slug); if (!I || !list || !list.length) return '';
    var out = list.map(function (ci) {
      var fs = (I.links.l[ci] || []).slice().sort(function (a, b) { return /\.pdf$/i.test(b[0]) - /\.pdf$/i.test(a[0]); });
      if (!fs.length) return '';
      var who = fs[0][2] ? ' <small>' + esc(fs[0][2]) + '</small>' : '';
      return ext(fs[0][1], esc(I.lessons[ci]), 'sa-c') + who + fs.slice(1).map(function (f, k) { return ' ' + ext(f[1], '<small>' + (/\.pdf$/i.test(f[0]) ? 'pdf' : (f[0].split('.').pop() || 'fichier')) + ' ' + (k + 2) + '</small>', 'sa-cx'); }).join('');
    }).filter(Boolean);
    return out.length ? '<div class="sa-cours">📄 Cours : ' + out.join(' · ') + '</div>' : '';
  };
  var LINKS = '<div class="sa-links">' +
    ext('https://linktr.ee/fmpmpromo22.23', '🔗 Drives FMPM — promo 22-23', 'sa-link') +
    ext('https://round-coast-348.notion.site/recensesement-s9-3d128133010d802783b6da14847f4ccb?source=copy_link', '📋 Recensement S9', 'sa-link') + '</div>';

  // ---- 📚 Condensé QE ----
  if (v === 'cd' && window.SA_HAS_CD[m]) {
    window.QE_CONDENSED = data('cd-' + m);
    window.SA_QUERY = 'm=' + m;
    if (window.SA_HAS_HY[m]) { window.SA_FREQ = 1; window.QE_HY = data('hy-' + m); QE.bootHighYield(); }
    else QE.bootCondensed();
    var c = document.querySelector('.topbar .crumb');
    if (c) c.innerHTML = '<a href="#">← Menu</a> · ' + esc(mod.name) + ' · <b>📚 Condensé QE</b> · ' + other('cd');
    return;
  }

  var LSn = function (k) { try { var o = JSON.parse(localStorage.getItem('qe:' + k) || '{}') || {}; var d = 0, ok = 0; Object.keys(o).forEach(function (i) { if (o[i] && o[i].c) { d++; if (o[i].v === 'ok') ok++; } }); return d ? [d, ok] : null; } catch (e) { return null; } };
  var head = '<div class="sa-top"><a class="sa-brand" href="#"><span class="logo">QE</span> ' + esc(window.SA_SEM.toUpperCase()) + ' · Condensé + High-yield</a>' +
    '<button type="button" class="sa-theme" title="Thème clair / sombre">🌓</button></div>';

  // ---- 📖 High-yield ----
  if (v === 'fiche' && window.SA_HAS_HY[m]) {
    var H = data('hy-' + m);
    var ul = function (a, c) { return a.length ? '<ul class="' + c + '">' + a.map(function (x) { return '<li>' + esc(x.replace(/^(⚠\s*)+/, '')) + '</li>'; }).join('') + '</ul>' : ''; };
    root.innerHTML = head + '<div class="sa-page sa-fiche"><p class="sa-back"><a href="#">← Menu</a> · ' + other('fiche') + '</p>' +
      '<h1>📖 ' + esc(mod.name) + ' — High-yield</h1>' +
      '<p class="sa-sub">' + H.lessons.length + ' leçons, de la plus rentable à la moins rentable (rang = fréquence aux examens). ⚠ en rouge = pièges. 📄 = le cours (Drive) de la leçon.</p>' + folders(m) +
      '<input type="search" id="sa-q" class="sa-search" placeholder="Rechercher une leçon ou un mot (ex. : tocolyse, CA-125)…" autocomplete="off">' +
      '<nav class="sa-toc">' + H.lessons.map(function (L, i) { return '<button type="button" data-to="L' + i + '"><b>' + L.r + '</b> ' + esc(L.title) + '</button>'; }).join('') + '</nav>' +
      '<p class="sa-none" hidden>Aucun résultat.</p>' +
      H.lessons.map(function (L, i) {
        return '<section class="sa-lesson" id="L' + i + '"><h2><span class="hy-rank-n">RANG ' + L.r + '</span> ' + esc(L.title) + (L.meta ? ' <small>' + esc(L.meta) + '</small>' : '') + '</h2>' +
          (L.src ? '<div class="hy-src">📖 ' + esc(L.src) + '</div>' : '') + coursLine(m, L.cours) +
          L.blocks.map(function (B) { return '<div class="hy-blk">' + (B.h ? '<div class="hy-blk-h">' + esc(B.h) + '</div>' : '') + ul(B.facts, 'hy-facts') + ul(B.traps, 'hy-traps') + (B.vu ? '<div class="hy-vu">📋 ' + esc(B.vu) + '</div>' : '') + '</div>'; }).join('') + '</section>';
      }).join('') + '</div>';
    root.querySelectorAll('[data-to]').forEach(function (b) { b.onclick = function () { var t = document.getElementById(b.dataset.to); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
    // Search: keeps the lessons (and their blocks) that contain every word typed.
    var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var secs = [].slice.call(root.querySelectorAll('.sa-lesson')), toc = [].slice.call(root.querySelectorAll('.sa-toc button'));
    var q = root.querySelector('#sa-q'), none = root.querySelector('.sa-none');
    q.oninput = function () {
      var w = norm(q.value).split(/\s+/).filter(Boolean), shown = 0;
      secs.forEach(function (s, i) {
        var title = norm(s.querySelector('h2').textContent), any = false;
        s.querySelectorAll('.hy-blk').forEach(function (b) {
          var t = title + ' ' + norm(b.textContent), ok = w.every(function (x) { return t.indexOf(x) >= 0; });
          b.hidden = !!w.length && !ok; any = any || ok;
        });
        var on = !w.length || any; s.hidden = !on; toc[i].hidden = !on; if (on) shown++;
      });
      none.hidden = shown > 0;
    };
  } else {
    // ---- menu ----
    root.innerHTML = head + '<div class="sa-page"><h1>' + esc(window.SA_SEM.toUpperCase()) + ' — réviser les QE</h1>' +
      '<p class="sa-sub">Deux outils par module : <b>📚 Condensé QE</b> — les questions d\'examen, les plus posées d\'abord, corrigées avec la fiche high-yield ; <b>📖 High-yield</b> — la fiche à lire. ' +
      'Données du ' + esc(window.SA_BUILT) + ' · la progression reste dans ce navigateur.</p>' + LINKS +
      '<div class="sa-mods">' + MODS.map(function (x) {
        var s = IDX[x.slug], e = esc(x.slug), p = LSn('condensed.' + x.slug), pct = p ? Math.round(100 * p[0] / s.items) : 0;
        return '<div class="sa-mod"><div class="sa-mod-t">' + esc(x.name) + '</div>' +
          '<div class="sa-mod-m">' + s.total + ' questions d\'examen → ' + s.items + ' items</div>' +
          '<div class="sa-acts">' +
          (s.items ? '<a class="sa-btn main" href="#cd-' + e + '"><span class="sa-bt">📚 Condensé QE</span><small>' +
            (p ? (p[0] >= s.items ? 'terminé' : 'reprendre') + ' · ' + p[0] + '/' + s.items + ' faits · ' + p[1] + '✓' : s.items + ' items') + '</small>' +
            (p ? '<span class="sa-bar"><i style="width:' + pct + '%"></i></span>' : '') + '</a>' : '') +
          (s.lessons ? '<a class="sa-btn" href="#fiche-' + e + '"><span class="sa-bt">📖 High-yield</span><small>' + s.lessons + ' leçons</small></a>' : '') +
          '</div>' + folders(x.slug) + '</div>';
      }).join('') + '</div></div>';
  }
  var th = root.querySelector('.sa-theme');
  if (th) th.onclick = function () { var r = document.documentElement; var light = !r.classList.contains('light'); r.classList.toggle('light', light); try { localStorage.setItem('qe:theme', JSON.stringify(light ? 'light' : 'dark')); } catch (e) {} };
})();
