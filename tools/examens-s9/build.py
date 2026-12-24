#!/usr/bin/env python3
"""Construit les 4 recueils d'examens S9 (docs/examens-s9/*.pdf).
usage : python3 build.py <dossier de travail> [orl gyn psy urg]
Le dossier de travail contient src/<nom>.pdf (scans) et ocr/<nom>-PPP.pdf (calque texte Tesseract)."""
import sys, re, json, html, base64, subprocess, pathlib
from concurrent.futures import ProcessPoolExecutor
import pymupdf
import scans
from sessions import MODULES, TAMPONS
ICI = pathlib.Path(__file__).parent; RAC = ICI.parent.parent; W = pathlib.Path(sys.argv[1]).resolve()
A4 = (595.28, 841.89); ECH = .925; HAUT = 40   # page d'origine entière, réduite à 92,5 % pour laisser les bandeaux
F = '/usr/share/fonts/opentype/inter/'; FR, FB = F+'Inter-Medium.otf', F+'Inter-Bold.otf'
fr, fb = pymupdf.Font(fontfile=FR), pymupdf.Font(fontfile=FB)
esc = html.escape

# ---------- données ----------
def banque(cle):
    js = (RAC/f'data/{cle}.data.js').read_text()
    code = 'const window={};'+js+';process.stdout.write(JSON.stringify(window.QE_DATA.questions))'
    f = W/f'_{cle}.cjs'; f.write_text(code)
    return json.loads(subprocess.run(['node', str(f)], capture_output=True, text=True, check=True).stdout)
def bruts():
    """réponses particulières de la banque brute : annulées et doubles grilles"""
    o = {}
    for f in (RAC/'data/s9').glob('*.txt'):
        m = {'G': 'gyn', 'O': 'orl', 'S': 'psy', 'U': 'urg'}[f.name[0]]
        for l in f.read_text().splitlines():
            a = re.match(r'Correction officielle - (.+?) Q(\d+) = (.*)', l)
            if a and ('Annul' in a[3] or '|' in a[3]): o[m, a[1], int(a[2])] = a[3]
    return o
G = json.loads((ICI/'data/grilles.json').read_text()); J = json.loads((ICI/'data/jumelles.json').read_text())
def net(t):
    t = re.sub(r'\s*Grille de correction officielle\s*:.*$', '', t.strip(), flags=re.S)
    t = re.sub(r'(?<=[a-zà-ÿ0-9)%])([.?!])(?=[A-ZÉÈÀÊ][a-zà-ÿ’\' ])', r'\1\n', t)
    return re.sub(r'[ \t]+', ' ', t)
def texte(nom):
    """papier transcrit -> liste ('titre',t) ('cas',t) ('q',n,flag,stem,[opts],renvoi,rep)"""
    o = []
    for l in (ICI/'data'/nom).read_text().splitlines():
        if not l.strip(): continue
        if l[0] == '@': o.append(('titre', l[1:]))
        elif l[0] == '#': o.append(('cas', l[1:]))
        else:
            a = l.split('|'); m = re.match(r'(\d+)(.?)', a[0])
            rv = next((x[1:] for x in a[2:] if x[:1] == '>'), ''); rp = next((x[1:] for x in a[2:] if x[:1] == '='), '')
            o.append(('q', int(m[1]), m[2], a[1], [x for x in a[2:] if x[:1] not in '>='], rv, rp))
    return o
def grille(mod, s, Q, BR):
    """{n: (lettres, statut, source)} ; statuts off prob jum lu ann na"""
    g = {n: ('', 'na', '') for n in range(1, 51)}
    def bk(ex):
        for q in Q:
            if q['exam'] != ex or not q['correct']: continue
            n, br = q['qn'], BR.get((mod, ex, q['qn']), '')
            if q['isProbable']: yield n, (''.join(q['correct']), 'prob', '')
            elif 'Annul' in br: yield n, ('', 'ann', '')
            elif '|' in br: yield n, (''.join(q['correct']), 'off', 'ou '+re.sub('[^A-E]', '', br.split('|')[1]))
            else: yield n, (''.join(q['correct']), 'off', '')
        for (m, e, n), br in BR.items():
            if m == mod and e == ex and 'Annul' in br: yield n, ('', 'ann', '')
    if s['banque']: g.update(bk(s['banque']))
    t = re.sub(r'^2e session', '2e session', s['titre'])
    for q, (a, src) in J.get(f'{mod} {t}', {}).items():
        g[int(q)] = (a.strip('≈'), 'jprob' if '≈' in a else 'jum', src)
    for it in filter(None, G.get(f'{mod} {t}', '').split(';')):
        n, a = it.split(); n = int(n)
        if a == '?': continue
        g[n] = ('', 'ann', '') if a == 'X' else (a.strip('~'), 'lu' if '~' in a else 'off', '')
    if s['corr'] == 'texte':
        for x in texte(s['texte']):
            if x[0] == 'q' and x[6]: g[x[1]] = (x[6], 'jum', x[5])
        g = {n: v for n, v in g.items() if n <= 42}
    return g

# ---------- HTML ----------
def svg(n): return 'data:image/svg+xml;base64,'+base64.b64encode((ICI/'data'/n).read_bytes()).decode()
FM, UC = svg('fmpm-nouveau-logo-nb.svg'), svg('uca-universite-cadi-ayyad-nb.svg')
CSS0 = "*{box-sizing:border-box}body{margin:0;-webkit-print-color-adjust:exact}"
CSS = """@page{size:A4;margin:46pt 56pt 48pt 62pt}*{box-sizing:border-box}body{margin:0;font:11.2pt/1.3 "Liberation Serif",serif;color:#000;-webkit-print-color-adjust:exact}
body.gyn{font:10.8pt/1.34 Carlito,sans-serif}sup{font-size:.62em;line-height:0}
.ent{display:flex;justify-content:space-between;font-weight:bold;font-size:11.4pt;line-height:1.25;margin-bottom:20pt}.ent div:last-child{text-align:center}
.lg{display:flex;align-items:center}.lg .c{overflow:hidden;position:relative}.lg img{position:absolute;top:0}
.lg.dx{justify-content:space-between;margin:0 14pt 24pt 0}.lg.ce{justify-content:center;gap:42pt;border-bottom:1.4pt solid #000;padding-bottom:5pt;margin:0 -14pt 14pt}
.tit{text-align:center;font-weight:bold;font-size:12.2pt;line-height:1.35;margin:0 0 16pt}.tit.n{font-weight:normal}
.note{font:7.4pt/1.35 Inter,sans-serif;text-align:center;margin:-9pt 0 12pt;color:#000}
.q{break-inside:avoid;margin:0 0 1.5pt}.urg .q{margin-bottom:9pt}.q .s{font-weight:bold;padding-left:20pt;text-indent:-20pt}.q .s i{font-style:normal;display:inline-block;width:20pt;text-indent:0}.psy .q{margin-left:0}
.q .o{padding-left:42pt;text-indent:-18pt}.q .o i{font-style:normal;display:inline-block;width:18pt;text-indent:0}.psy .q .o i{font-weight:bold}.urg .q .o1{margin-top:5pt}
.ti{font-weight:bold;text-decoration:underline;font-size:12pt;margin:9pt 0 5pt;break-after:avoid}.cas{font-weight:bold;text-align:justify;margin:5pt 0 3pt;break-after:avoid;break-inside:avoid}.rv{font:7.2pt Inter,sans-serif;padding-left:24pt;margin:1pt 0 3pt}
.f{font-family:"Liberation Sans",Arial,sans-serif;height:738pt;position:relative}
.f .l{position:absolute;left:0;font-size:9.6pt;line-height:1.15}.f .cs{position:absolute;left:46pt;display:flex;border:.8pt solid #000;border-right:0}.f .cs i{width:15.3pt;height:19pt;border-right:.8pt solid #000}
.f .rq{position:absolute;left:322pt;top:12pt;width:192pt;height:116pt;border:1pt solid #000;padding:2pt 4pt;font:bold 8.6pt/1.35 "Liberation Sans"}.f .st{position:absolute;left:104pt;top:46pt;font-size:37pt;letter-spacing:.5pt;transform:rotate(-13deg);white-space:nowrap}
.f hr{position:absolute;top:143pt;left:-4pt;right:-2pt;border:0;border-top:1.3pt solid #000;margin:0}
.f table{position:absolute;top:196pt;border-collapse:collapse;border:1.3pt solid #000}.f th{background:#c4c4c4;font-size:9.4pt;height:16pt;padding:0}.f td{height:17.1pt;padding:0;text-align:center;width:14.7pt;position:relative}.f td.n{width:31pt;text-align:left;padding-left:4pt;font-size:8.4pt;font-weight:bold}
.f .b{display:block;width:9.6pt;height:9.6pt;border:1.1pt solid #000;margin:auto;position:relative}.f .b svg{position:absolute;inset:0;width:100%;height:100%}.f .b.v{border:.6pt solid #888}
.f .sr{position:absolute;left:100%;top:3.2pt;margin-left:7pt;white-space:nowrap;font:7.4pt Inter}.f tr.a td.n:after{content:"";position:absolute;left:28pt;width:86pt;top:8.4pt;border-top:1pt solid #000;z-index:2}
.f .pied{position:absolute;bottom:0;left:0;right:0;font:7.4pt/1.45 Inter,sans-serif;text-align:center}"""
def logo(x0, x1, h):
    """partie [x0,x1] (fraction de largeur) du logo FMPM, hauteur h pt"""
    L_ = h*2400/969; return f'<div class=c style="width:{(x1-x0)*L_:.1f}pt;height:{h}pt"><img src="{FM}" style="height:{h}pt;left:{-x0*L_:.1f}pt"></div>'
def br(t): return re.sub(r' ([:;?!])', '\u00a0\\1', esc(t)).replace('\n', '<br>')
STY = {'orl': ('{}-', '{}-'), 'gyn': ('{}.', '{}-'), 'psy': ('{}.', '{}.'), 'urg': ('{}.', '{}.')}
def h_q(mod, n, stem, opts, lettres='ABCDE', rv=''):
    a, b = STY[mod]
    return f'<div class=q><div class=s><i>{a.format(n)}</i>{br(stem)}</div>'+''.join(f'<div class="o{"" if k else " o1"}"><i>{b.format(l)}</i>{br(o)}</div>' for k, (l, o) in enumerate(zip(lettres, opts)))+(f'<div class=rv>→ question voisine : {esc(rv)}</div>' if rv else '')+'</div>'
def annee(t):
    y = int(re.search(r'20\d\d', t)[0]); m = t.lower()
    return f'{y}-{y+1}' if re.search('décembre 2016|décembre 2017', m) else f'{y-1}-{y}'
def h_sujet(mod, s, Q):
    an = annee(s['titre']); ses = {'Session normale 2026': 'SESSION NORMALE 2026', 'Rattrapage 2025': 'SESSION DE RATTRAPAGE 2025'}.get(s['titre'])
    ent = f'<div class=ent><div>UNIVERSITE CADI AYYAD<br>FACULTE DE MEDECINE ET DE PHARMACIE<br>MARRAKECH</div><div>Année universitaire {an}<br>5<sup>ème</sup> Année</div></div>'
    if s['texte']:
        ent = '<div class="lg dx">'+logo(0, .335, 62)+logo(.40, 1, 62)+'</div>'
        tit = {'R1': 'Epreuve : ORL, OPHTALMOLOGIE, MAXILLO-FACIALE<br>Session Juin 2019 &nbsp;&nbsp; 5<sup>ème</sup> Année', 'R': 'Epreuve : ORL – OPHTALMOLOGIE – CHIRURGIE MAXILLO-FACIALE<br>2<sup>ème</sup> session &nbsp;&nbsp; 5<sup>ème</sup> Année', 'F': 'Epreuve : ORL – OPHTALMOLOGIE – CHIRURGIE MAXILLO-FACIALE<br>Session Juillet 2018 &nbsp;&nbsp; 5<sup>ème</sup> Année'}[s['note']]
    elif mod == 'orl': tit = f'EPREUVE DE PATHOLOGIE ORL OPHTALMO.MAXILLO FACIALE<br>{ses}'
    elif mod == 'gyn': tit = f'EPREUVE DE GYNECOLOGIE OBSTETRIQUE<br>{ses}'
    elif mod == 'urg': tit = f'EXAMEN ECRIT<br>EPREUVE URGENCES REANIMATION-CHIRURGIE PLASTIQUE<br>DOULEURS SOINS PALLIATIFS<br>{ses}'
    else:
        ent = '<div class="lg ce">'+logo(0, .335, 60)+logo(.40, 1, 60)+'</div>'
        tit = f'EPREUVE DE SANTE MENTALE<br>5<sup>ème</sup> ANNEE / {ses.capitalize()}<br>ANNEE UNIVERSITAIRE {an}'
    if s['texte']:
        c = ''
        for x in texte(s['texte']):
            c += f'<div class=ti>{br(x[1])} :</div>' if x[0] == 'titre' else f'<div class=cas>{br(x[1])}</div>' if x[0] == 'cas' else h_q(mod, str(x[1])+('*' if x[2] == '°' else ''), x[3], x[4], rv=x[5])
        src = {'R1': 'Sujet recomposé : le scan d’origine est taché. Texte retranscrit question par question, orthographe corrigée.',
               'R': 'Sujet recomposé : le scan d’origine est presque noir. * = question complétée grâce à une question identique d’une autre session ; [illisible] = passage perdu. L’année (2019) est peu lisible sur l’original.',
               'F': 'Fragments recomposés : le scan d’origine est presque entièrement noir. 42 questions identifiables, numérotées dans l’ordre de lecture (numéros d’origine illisibles). [texte entre crochets] = déduit ; […] ou [illisible] = perdu.'}[s['note']]
    else:
        qs = sorted((q for q in Q if q['exam'] == s['banque']), key=lambda q: q['qn']); assert len(qs) == 50, (s['titre'], len(qs))
        c = ''.join(h_q(mod, q['qn'], net(q['text']), [net(o['text']) for o in q['options']], [o['letter'] for o in q['options']]) for q in qs)
        src = 'Sujet recomposé à partir de la banque QE (scan non fourni) : ce n’est pas l’original de la faculté.'
    return f'<body class={mod}>{ent}<div class=tit>{tit}</div><div class=note>{src}</div>{c}'
CROIX = '<svg viewBox="0 0 10 10"><path d="M.6 .6L9.4 9.4M9.4 .6L.6 9.4" stroke="#000" stroke-width="1.7"/></svg>'
LEG = {'off': '', 'prob': '≈ réponse probable (banque QE, non officielle)', 'jum': 'id. = réponse officielle d’une question identique d’une autre session', 'jprob': 'id. ≈ = question identique, réponse seulement probable', 'lu': '~ case peu lisible sur la fiche d’origine', 'na': 'cases grises = pas de réponse disponible'}
def h_grille(mod, s, g, Q):
    nb = {q['qn']: [o['letter'] for o in q['options']] for q in Q if q['exam'] == s['banque']} if s['banque'] else {}
    N = max(g); toutprob = {v[1] for v in g.values()} == {'prob'}
    def ligne(n):
        a, st, src = g[n]; ok = nb.get(n, 'ABCDE')
        b = ''.join('<td>'+('' if l not in ok else f'<span class="b{" x" if l in a else " v" if st == "na" else ""}">{CROIX if l in a else ""}</span>')+('%s' if l == 'E' else '')+'</td>' for l in 'ABCDE')
        x = {'ann': 'Annulée', 'jum': f'id. {src}', 'jprob': f'id. ≈ {src}', 'lu': '~', 'prob': '' if toutprob else '≈'}.get(st, src)
        return f'<tr{" class=a" if st == "ann" else ""}><td class=n>Q{n}</td>{b % (f"<span class=sr>{esc(x)}</span>" if x else "")}</tr>'
    H = '<tr><th></th>'+''.join(f'<th>{l}</th>' for l in 'ABCDE')+'</tr>'
    tb = '<table style="left:104pt">'+H+''.join(map(ligne, range(1, 26)))+'</table><table style="left:322pt">'+H+''.join(map(ligne, range(26, N+1)))+'</table>'
    st = {v[1] for v in g.values()}; k = sum(v[1] != 'na' for v in g.values())
    if s['corr'] == 'banque': src = 'Grille recomposée à partir des '+('réponses <b>probables</b>, non officielles,' if toutprob else 'réponses officielles')+' de la banque QE'+(' (fiche d’origine absente ou mal scannée).' if s['src'] else '.')
    elif s['corr'] == 'grille': src = f'Grille recomposée : fiche officielle abîmée, cases relues à fort grossissement ({k} réponses sur {N}).'
    else: src = f'Grille recomposée : aucune fiche officielle pour cette session, réponses reprises de questions identiques d’autres sessions ({k} sur {N}).'
    leg = ' &nbsp;·&nbsp; '.join(LEG[x] for x in LEG if x in st and LEG[x] and not (x == 'prob' and toutprob))
    cs = lambda t, n: f'<div class=cs style="top:{t}pt">'+'<i></i>'*n+'</div>'
    ses = s['titre'] if s['titre'].startswith(('Session', '2e')) else 'Session '+s['titre'][0].lower()+s['titre'][1:] if ',' in s['titre'] or 'Ratt' in s['titre'] else 'Session '+s['titre']
    return f'<body><div class=f><div class=l style="top:14pt">Code<br>candidat</div>{cs(14, 12)}<div class=l style="top:61pt">Nom</div>{cs(57, 17)}<div class=l style="top:106pt">Prénom</div>{cs(101, 17)}<div class=l style="left:322pt;top:-1pt;font-size:8.4pt">Remarques :</div><div class=rq>Université Cadi Ayyad<br>Faculté de Médecine et de Pharmacie de Marrakech<br>_<br>Année Universitaire {annee(s["titre"])}<br>{esc(ses)}<br>_<br>{esc(MODULES[mod]["court"])}<br>5ème Année</div><div class=st>CORRECTION</div><hr>{tb}<div class=pied>{src}{"<br>"+leg if leg else ""}</div></div>'
def h_sommaire(mod, L, total):
    M = MODULES[mod]; n = len(L); h = min(24.2, 610/n); rows = ''; prec = None
    for i, e in enumerate(L):
        an = re.search(r'20\d\d', e['titre'])[0]; new = an != prec; prec = an
        c = f'<a class="bt pl" href="https://aller.a/{e["pc"]}">{e["lc"]}<b>{e["pc"]}</b></a>' if e['pc'] else '<span class="bt no">Pas de corrigé</span>'
        rows += f'<tr class="{"y" if new and i else ""}"><td class=an>{an if new else ""}</td><td class=t>{esc(e["titre"])}<small>{e["rem"]}</small></td><td><a class=bt href="https://aller.a/{e["ps"]}">Sujet<b>{e["ps"]}</b></a></td><td>{c}</td></tr>'
    css = f'''@page{{size:A4;margin:0}}.p{{width:595pt;height:841pt;padding:26pt 40pt 22pt;font-family:Inter,sans-serif;display:flex;flex-direction:column;overflow:hidden}}
.lg{{display:flex;justify-content:space-between;align-items:center}}.lg .f{{height:46pt}}.lg .u{{height:54pt}}.lg div{{text-align:center;font-size:8.4pt;line-height:1.5}}
.tt{{border-top:1.6pt solid #000;border-bottom:.6pt solid #000;margin:9pt 0 7pt;padding:8pt 0 8pt;text-align:center}}.tt .k{{font-size:8pt;letter-spacing:1.6pt;text-transform:uppercase}}.tt h1{{font:700 {16.5 if len(M["nom"])<52 else 13.5}pt/1.25 Inter;margin:3pt 0 2pt;text-transform:none;letter-spacing:-.2pt}}.tt p{{margin:0;font-size:8.4pt}}
table{{width:100%;border-collapse:collapse}}td{{height:{h:.2f}pt;padding:0;vertical-align:middle}}tr.y td{{border-top:.5pt solid #aaa}}.an{{width:44pt;font:700 11pt Inter}}.t{{font-size:9.6pt;font-weight:600}}.t small{{font-weight:400;font-size:7.2pt;margin-left:7pt}}
td:nth-child(3){{width:88pt}}td:nth-child(4){{width:122pt}}
.bt{{display:flex;justify-content:space-between;align-items:center;height:{min(17,h-4):.1f}pt;border:.9pt solid #000;border-radius:5pt;padding:0 8pt;font-size:8pt;font-weight:500;color:#000;text-decoration:none;margin-left:6pt}}.bt b{{font-weight:700}}.pl{{background:#e4e4e4}}.no{{border:.6pt dashed #888;color:#444;justify-content:center;font-weight:400}}
.ft{{margin-top:auto;border-top:.6pt solid #000;padding-top:5pt;font-size:7.2pt;line-height:1.5}}'''
    return css, f'''<div class=p><div class=lg><img class=f src="{FM}"><div>5<sup>e</sup> année de médecine<br><b>Semestre 9</b></div><img class=u src="{UC}"></div>
<div class=tt><div class=k>Recueil des examens et corrigés</div><h1>{esc(M["nom"])}</h1><p>{n} sessions, de {re.search(r"20..",L[-1]["titre"])[0]} à 2026 &nbsp;·&nbsp; {total} pages</p></div><table>{rows}</table>
<div class=ft>Cliquez sur un bouton pour ouvrir le sujet ou le corrigé ; le nombre est la page du document. Chaque page a un bouton « Sommaire ». Recueil d’étude : les sujets sont les scans d’origine nettoyés pour l’impression ; les pages <b>recomposées</b> et les <b>grilles recomposées</b> sont signalées et ne sont pas des documents de la faculté.</div></div>'''

def pdfs(jobs, d):
    """jobs {nom: (css, corps)} -> d/nom.pdf via Chromium"""
    d.mkdir(exist_ok=True)
    for n, (c, b) in jobs.items(): pathlib.Path(d/f'{n}.html').write_text(f'<!doctype html><html lang=fr><meta charset=utf-8><style>{CSS if n != "sommaire" else CSS0}{c}</style>{b}')
    js = "const{chromium}=require('playwright');(async()=>{const b=await chromium.launch();for(const n of %s){const p=await b.newPage();await p.goto('file://%s/'+n+'.html');await p.evaluate(()=>document.fonts.ready);await p.pdf({path:'%s/'+n+'.pdf',preferCSSPageSize:true,printBackground:true});await p.close()}await b.close()})()" % (json.dumps(list(jobs)), d, d)
    subprocess.run(['node', '-e', js], check=True)

# ---------- assemblage ----------
def nettoie(t):
    import pickle, os
    c = W/f'cache/{t[0]}-{t[1]}-{t[2]}.pkl'; v = os.path.getmtime(ICI/'scans.py')
    if c.exists() and c.stat().st_mtime > v: return pickle.loads(c.read_bytes())
    r = _nettoie(t); c.parent.mkdir(exist_ok=True); c.write_bytes(pickle.dumps(r)); return r
def _nettoie(t):
    nom, p, rot = t; doc = pymupdf.open(W/f'src/{nom}.pdf'); o = pymupdf.open(W/(f'ocr/{nom}-{p:03d}.pdf' if not rot else f'ocr/{nom}-{p:03d}r.pdf')); pg = doc[p-1]
    fil = [] if rot else scans.filigranes(o, pg.rect.width, pg.rect.height, pg)
    w, h = pg.rect.width, pg.rect.height
    fil = fil+[(a*w, b*h, c*w, e*h) for a, b, c, e in TAMPONS.get((nom, p), [])]
    return scans.clean(doc, p, rot, masques=fil)
def bouton(pg, x1, txt, cible, plein=False):
    w = fb.text_length(txt, 7.6)+14; r = pymupdf.Rect(x1-w, 13, x1, 28)
    pg.draw_rect(r, color=0, fill=.89 if plein else None, width=.8, radius=.3)
    pg.insert_text((r.x0+7, 23.2), txt, fontsize=7.6, fontname='ib', fontfile=FB, color=0)
    pg.insert_link({'kind': pymupdf.LINK_GOTO, 'from': r, 'page': cible-1, 'to': pymupdf.Point(0, 0)}); return r.x0-6
def habille(pg, M, titre, partie, num, total, autre):
    for f, ff in (('ir', FR), ('ib', FB)): pg.insert_font(fontname=f, fontfile=ff)
    x = bouton(pg, 565, 'Sommaire', 1, True)
    if autre: x = bouton(pg, x, *autre)
    pg.insert_text((30, 23.2), titre, fontsize=9.4, fontname='ib', fontfile=FB)
    pg.insert_text((30+fb.text_length(titre, 9.4)+7, 23.2), partie, fontsize=8, fontname='ir', fontfile=FR)
    pg.draw_line((30, 33), (565, 33), color=0, width=.6)
    pg.insert_text((30, 833), f'S9 · {M["court"]}', fontsize=7.4, fontname='ir', fontfile=FR)
    t = f'{num} / {total}'; pg.insert_text((565-fb.text_length(t, 8), 833), t, fontsize=8, fontname='ib', fontfile=FB)
def construit(mod, pool):
    M = MODULES[mod]; Q = banque(M['cle']); BR = bruts(); d = W/f'html-{mod}'; jobs = {}
    for i, s in enumerate(M['sessions']):
        s['g'] = None
        if not s['src']: jobs[f's{i}'] = ('', h_sujet(mod, s, Q))
        if s['corr'] in ('banque', 'grille', 'jumelles', 'texte'):
            s['g'] = grille(mod, s, Q, BR); jobs[f'c{i}'] = ('@page{margin:46pt 34pt 44pt 42pt}', h_grille(mod, s, s['g'], Q))
    pdfs(jobs, d)
    norm = lambda src, p: (src, *(p if isinstance(p, tuple) else (p, 0)))
    plan = []; L = []; n = 2; scanl = []
    for i, s in enumerate(M['sessions']):
        ps = n; su = [norm(s['src'], p) for p in s['pages']] if s['src'] else [('PDF', f's{i}', k) for k in range(len(pymupdf.open(d/f's{i}.pdf')))]
        co = [] if not s['corr'] else [('PDF', f'c{i}', k) for k in range(len(pymupdf.open(d/f'c{i}.pdf')))] if s['g'] else [norm(s['corr'].split(':')[0], int(s['corr'].split(':')[1]))]
        if s['g']: assert len(co) == 1, (s['titre'], len(co))
        pc = n+len(su) if co else None; n += len(su)+len(co)
        plan += [(s, 'S', k, len(su), x, ps, pc) for k, x in enumerate(su)]+[(s, 'C', 0, 1, x, ps, pc) for x in co]
        scanl += [x for x in su+co if x[0] != 'PDF']
        k = sum(v[1] != 'na' for v in s['g'].values()) if s['g'] else 50; assert k, s['titre']; N = 42 if s['note'] == 'F' else 50
        prob = s['g'] and {v[1] for v in s['g'].values()} == {'prob'}
        lc = 'Corrigé' if k == N and not prob else 'Corrigé probable' if prob else f'Partiel {k}/{N}'
        rem = {'T': 'sujet recomposé', 'R': 'sujet recomposé', 'R1': 'sujet recomposé', 'F': 'fragments recomposés', 'M1': 'questions 1 à 12 manquantes', 'M2': 'questions 26 à 34 manquantes'}.get(s['note'], '')
        if s['g'] and s['corr'] != 'texte' and s['src']: rem = 'grille recomposée'
        L.append(dict(titre=s['titre'], ps=ps, pc=pc, lc=lc, rem=rem))
    total = n-1; pdfs({'sommaire': h_sommaire(mod, L, total)}, d)
    som = pymupdf.open(d/'sommaire.pdf'); assert len(som) == 1, 'sommaire > 1 page'
    out = pymupdf.open(); out.insert_pdf(som, links=False)
    for _ in range(total-1): out.new_page(width=A4[0], height=A4[1])
    for l in som[0].get_links():
        out[0].insert_link({'kind': pymupdf.LINK_GOTO, 'from': l['from'], 'page': int(l['uri'].rstrip('/').rsplit('/', 1)[1])-1, 'to': pymupdf.Point(0, 0)})
    img = dict(zip(scanl, pool.map(nettoie, scanl, chunksize=4))); ouv = {}
    for no, (s, t, k, nb, x, ps, pc) in enumerate(plan, 2):
        pg = out[no-1]
        if x[0] == 'PDF':
            src = ouv.setdefault(x[1], pymupdf.open(d/f'{x[1]}.pdf')); pg.show_pdf_page(pg.rect, src, x[2])
            if t == 'S': pg.insert_text((A4[0]/2-3, 812), str(k+1), fontsize=10, fontname='tiro')
        else:
            im, b, (w, h) = img[x]; e = min(A4[0]*ECH/w, A4[1]*ECH/h); L_, H_ = w*e, h*e
            x0 = (A4[0]-L_)/2; r = pymupdf.Rect(x0, HAUT, x0+L_, HAUT+H_)
            o = pymupdf.open(W/(f'ocr/{x[0]}-{x[1]:03d}.pdf' if not x[2] else f'ocr/{x[0]}-{x[1]:03d}r.pdf')); R = o[0].rect
            pg.show_pdf_page(r, o, 0, clip=pymupdf.Rect(b[0]*R.width/w, b[1]*R.height/h, b[2]*R.width/w, b[3]*R.height/h), keep_proportion=False)
            pg.insert_image(r, stream=im)
        habille(pg, M, s['titre'], ('Sujet' + (f' · {k+1}/{nb}' if nb > 1 else '')) if t == 'S' else 'Corrigé', no, total, (('Corrigé', pc) if pc else None) if t == 'S' else ('Sujet', ps))
    toc = [[1, 'Sommaire', 1]]
    for e in L:
        toc.append([1, e['titre'], e['ps']]); toc.append([2, 'Sujet', e['ps']])
        if e['pc']: toc.append([2, e['lc'], e['pc']])
    out.set_toc(toc, collapse=1); out.set_metadata({'title': f'Examens S9 – {M["court"]}', 'subject': 'Recueil des examens et corrigés, 5e année, FMPM', 'keywords': 'S9, FMPM, examens, corrigés'})
    out.set_pagemode('UseOutlines'); c = RAC/'docs/examens-s9'/M['fichier']; c.parent.mkdir(exist_ok=True)
    out.subset_fonts(); out.save(c, garbage=4, deflate=True, use_objstms=1); print(mod, total, 'p.', round(c.stat().st_size/1e6, 1), 'Mo')
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as pool:
        for m in sys.argv[2:] or MODULES: construit(m, pool)
