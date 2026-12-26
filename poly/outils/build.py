#!/usr/bin/env python3
"""Construit les recueils d'examens d'un semestre (poly/pdf/<sem>/*.pdf).
usage : python3 build.py <s5|s6|s7|s8|s9|s10> <dossier de travail> [modules]
option --texte : édition texte (*_Texte.pdf), sujets recomposés depuis la banque ou, là où elle n'a rien, depuis poly/sujets/<sem>/ (retranscription du scan) ; seuls les corrigés restent des scans.
Le dossier de travail contient src/<nom>.pdf (scans) et ocr/<nom>-PPP.pdf (calque texte Tesseract)."""
import io, sys, re, json, html, base64, subprocess, pathlib, unicodedata
from concurrent.futures import ProcessPoolExecutor
import numpy as np, pymupdf
from PIL import Image
from scipy import ndimage as nd
import scans, validation
SEM, W = sys.argv[1], pathlib.Path(sys.argv[2]).resolve()
ICI = pathlib.Path(__file__).resolve().parent; RAC = ICI.parent.parent; DOC = RAC/'poly/pdf'/SEM
sys.path.insert(0, str(ICI/SEM))
import sessions
from sessions import MODULES, TAMPONS
NOTES = getattr(sessions, 'NOTES', {})
import entetes
from entetes import ENTETES, TABLEAUX, FIGURES, ARTEFACTS, STY, STYLE
CADRES = getattr(sessions, 'CADRES', {})     # photos de fiches : (x0, y0, x1, y1[, angle]) à garder, en fractions
FORT = getattr(sessions, 'FORT', set())       # pages très grises : nettoyage renforcé
SUITE = getattr(entetes, 'SUITE', {})     # parties rédactionnelles après les QCM
LEGER = getattr(sessions, 'LEGER', False)  # scans en noir et blanc franc (sauf les pages avec photo) : fichiers 4 à 5 fois plus légers
PHOTOS = {}                               # semestres « légers » : figures à garder en niveaux de gris sur la page scannée
for L_ in FIGURES.values() if LEGER and not getattr(entetes, 'DESSINS', False) else ():
    for f_, p_, *r_ in L_: PHOTOS.setdefault((f_, p_), []).append(r_[:4])
FICHES = {(c.split(':')[0], int(c.split(':')[1])) for M_ in MODULES.values() for s_ in M_['sessions'] for c in [s_['corr']] if c and ':' in c}   # corrigés scannés : toujours en niveaux de gris
PARTIES = getattr(entetes, 'PARTIES', {}) # intertitres du sujet : [(première question, texte)]
NIV = getattr(sessions, 'NIVEAU', 5)      # année d'études
LEGENDES = getattr(entetes, 'LEGENDES', {})   # {(module, titre, question): note sous l'énoncé}, ex. figure absente du scan
COURS = 2                                 # page « Programme du module », juste après le sommaire
GUIDE = 3                                 # page « Guide de validation », juste après le programme
nbq = lambda s: 42 if s['note'] == 'F' else s.get('n', 50)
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
    for m, M in MODULES.items():
        f = RAC/f'data/{SEM}'/M['banque']
        for l in f.read_text().splitlines():
            a = re.match(r'Correction officielle - (.+?) Q(\d+)(?: - [^=]*)? = (.*)', l)
            if a and ('Annul' in a[3] or '|' in a[3]): o[m, a[1], int(a[2])] = a[3]
    return o
G = json.loads((ICI/SEM/'data/grilles.json').read_text()); J = json.loads((ICI/SEM/'data/jumelles.json').read_text())
def net(t):
    t = re.sub(r'\s*Grille de correction officielle\s*:.*$', '', t.strip(), flags=re.S)
    for a, b in ARTEFACTS: t = re.sub(a, b, t)
    t = re.sub(r'(?<=[a-zà-ÿ0-9)%])([.?!])(?=[A-ZÉÈÀÊ][a-zà-ÿ’\' ])', r'\1\n', t)
    return re.sub(r'[ \t]+', ' ', t)
def texte(nom):
    """papier transcrit -> liste ('titre',t) ('cas',t) ('q',n,flag,stem,[opts],renvoi,rep)"""
    o = []
    for l in (ICI/SEM/'data'/nom).read_text().splitlines():
        if not l.strip(): continue
        if l[0] == '@': o.append(('titre', l[1:]))
        elif l[0] == '#': o.append(('cas', l[1:]))
        else:
            a = l.split('|'); m = re.match(r'(\d+)(.?)', a[0])
            rv = next((x[1:] for x in a[2:] if x[:1] == '>'), ''); rp = next((x[1:] for x in a[2:] if x[:1] == '='), '')
            o.append(('q', int(m[1]), m[2], a[1], [x for x in a[2:] if x[:1] not in '>='], rv, rp))
    return o
def sujet(f):
    """sujet retranscrit (poly/sujets/<sem>/<module>/<session>.txt) -> (style, année, en-tête, blocs)
    % style|année[;niveau]|en-tête   @ partie   ~ cas clinique ou consigne   & note de l'éditeur   1. énoncé (6b. = second n° 6 de l'original)   A. proposition   ! scan:page:x0,y0,x1,y1 figure   = réponse à rédiger"""
    st, an, t = 'N', '', ''; o = []
    for l in f.read_text(encoding='utf-8').splitlines():
        if not l.strip(): continue
        if l[0] == '%': st, an, t = l[1:].strip().split('|', 2)
        elif l[0] in '@~&': o.append((l[0], l[1:].strip().replace('¶', '\n')))
        elif l[0] == '!':
            f_, p_, c = l[1:].strip().split(':'); o[-1][3].append((f_, int(p_), *map(float, c.split(',')))) if o[-1][0] == 'q' else o.append(('!', [(f_, int(p_), *map(float, c.split(',')))]))
        elif m := re.match(r'(\d+)(b?)\. ?(.*)$', l): o.append(('q', int(m[1]) if not m[2] else m[1]+' bis', m[3].replace('¶', '\n'), [], []))
        elif m := re.match(r'([A-F])\. ?(.*)$', l): assert len(o[-1][4]) == 'ABCDEF'.index(m[1]), (f.name, l); o[-1][4].append(m[2])
        else: raise SystemExit(f'{f} : ligne inconnue « {l} »')
    return st, an, t, o
def simple(t): return re.sub(r'[^a-z0-9]+', '-', ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn').lower()).strip('-')
def retranscrit(mod, s): f = RAC/'poly/sujets'/SEM/mod/f"{simple(s['titre'])}.txt"; return f if f.exists() else None
def grille(mod, s, Q, BR):
    """{n: (lettres, statut, source)} ; statuts off prob jum lu ann na"""
    g = {n: ('', 'na', '') for n in range(1, nbq(s)+1)}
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
    for n in s.get('trous', ()): g[n] = ('', 'ann', 'absente du sujet')
    if s['corr'] == 'texte':
        for x in texte(s['texte']):
            if x[0] == 'q' and x[6]: g[x[1]] = (x[6], 'jum', x[5])
    return g

# ---------- HTML ----------
def svg(n): return 'data:image/svg+xml;base64,'+base64.b64encode((ICI/'commun'/n).read_bytes()).decode()
FM, UC = svg('fmpm-nouveau-logo-nb.svg'), svg('uca-universite-cadi-ayyad-nb.svg')
CSS0 = "*{box-sizing:border-box}body{margin:0;-webkit-print-color-adjust:exact}"
CSS = """@page{size:A4;margin:46pt 56pt 48pt 62pt}*{box-sizing:border-box}body{margin:0;font:11.2pt/1.3 "Liberation Serif",serif;color:#000;-webkit-print-color-adjust:exact}
body.gyn{font:10.8pt/1.34 Carlito,sans-serif}sup{font-size:.62em;line-height:0}
.ent{display:flex;justify-content:space-between;font-weight:bold;font-size:11.4pt;line-height:1.25;margin-bottom:20pt}.ent div:last-child{text-align:center}
.lg{display:flex;align-items:center}.lg .c{overflow:hidden;position:relative}.lg img{position:absolute;top:0}
.lg.dx{justify-content:space-between;margin:0 14pt 24pt 0}.lg.ce{justify-content:center;gap:42pt;border-bottom:1.4pt solid #000;padding-bottom:5pt;margin:0 -14pt 14pt}
.tit{text-align:center;font-weight:bold;font-size:12.2pt;line-height:1.35;margin:0 0 16pt}.tit.n{font-weight:normal}.tit .nn{font-weight:normal;font-size:.9em}
.note{font:7.4pt/1.35 Inter,sans-serif;text-align:center;margin:-9pt 0 12pt;color:#000}
.q{break-inside:avoid;margin:0 0 1.5pt}.urg .q{margin-bottom:9pt}.q .s{font-weight:bold;padding-left:20pt;text-indent:-20pt}.q .s i{font-style:normal;display:inline-block;width:20pt;text-indent:0}.psy .q{margin-left:0}
.q .o{padding-left:42pt;text-indent:-18pt}.q .o i{font-style:normal;display:inline-block;width:18pt;text-indent:0}.psy .q .o i{font-weight:bold}.urg .q .o1{margin-top:5pt}
.ti{font-weight:bold;text-decoration:underline;font-size:12pt;margin:9pt 0 5pt;break-after:avoid}.cas{font-weight:bold;text-align:justify;margin:5pt 0 3pt;break-after:avoid;break-inside:avoid}.tb{border-collapse:collapse;margin:3pt 0 4pt 24pt;font-size:.95em}.tb td{border:.7pt solid #000;padding:1.5pt 8pt;text-align:center}.tb tr:first-child td{font-weight:bold}.redac{margin:16pt 0 0;break-inside:avoid}.redac .tit{margin-bottom:7pt}.redac p{margin:0 0 7pt;padding-left:20pt;text-indent:-20pt}.leg{text-align:center;font-size:.88em;margin:-3pt 0 6pt}.fig2{display:block;max-width:330pt;max-height:190pt;margin:5pt auto 7pt}.fig2.lg2{max-width:440pt}.fig{display:block;width:215pt;margin:3pt 0 5pt 24pt}.lg.gr{justify-content:center;gap:34pt;margin:0 0 12pt}.cad{display:flex;border:1pt solid #000;margin:0 0 14pt;font-weight:bold;font-size:10.6pt;text-align:center}.cad>div:first-child{width:46%;border-right:1pt solid #000}.cad p{margin:0;padding:2.5pt 4pt;border-bottom:.7pt solid #000}.cad p:last-child{border:0}.cad .lg{flex:1;justify-content:center}.rv{font:7.2pt Inter,sans-serif;padding-left:24pt;margin:1pt 0 3pt}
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
def br(t): return re.sub(r' ([:;?!]|points?\))', '\u00a0\\1', esc(t)).replace('\n', '<br>')
VU = {}
def enumere(t):
    """« 1- … 2- … 3- … » : une affirmation par ligne, comme sur l'original"""
    if not getattr(entetes, 'ENUMERE', False): return t
    k, P = 1, []
    for m in re.finditer(r'(?:(?<=\s)|^)([1-9]) ?(?:\.-|[-–:*).]) ?(?=[^\W\d]|[«(])', t):
        if int(m[1]) == k: P.append(m.start()); k += 1
    if len(P) < 3: return t
    m = re.search(r"\s(?=(?:Quel(?:le)?s? (?:est|sont)|Choix d|(?:L['’]association|La (?:bonne|combinaison)|Les? (?:association|réponse|bonne)|Coche|Indique|Parmi|Votre réponse)[^.]{0,60}$))", t[P[-1]+3:])
    if m: P.append(P[-1]+3+m.end())
    for i in reversed(P): t = t[:i].rstrip()+'\n'+t[i:]
    return t.lstrip('\n')
def coupe(t):
    """(mise en situation, question) d'une question à figure"""
    m = re.match(r'(.{60,}?[.:?!])\s+((?:(?<=[.:?!] )|(?<=\n))[A-ZÀÉ][^.]*?)$', t, re.S)
    return (m[1], m[2]) if m else ('', t)
def vignette(t):
    """(cas clinique, question) : la banque colle le cas à la première question"""
    m = re.match(r'(Cas clinique.{40,}?) — (.+)$', t, re.S)
    if not m and re.search(r'\bans\b|[Pp]atient|\bMr\b|\bMme\b|Monsieur|[Cc]as clinique', t):
        a, _, b = t.rpartition('\n')
        if len(a) > 110 and not b.startswith('•'): return a, b
        m = re.match(r'(.{100,}[.:)?])\s+((?:Quel|Que |Parmi|Comment|Votre)[^.]{5,220})$', t, re.S)
    return (m[1], m[2]) if m else ('', t)
def h_q(mod, n, stem, opts, lettres='ABCDEF', rv='', fig='', tel=False):
    a, b = STY[mod]
    cas, stem = ('', stem) if tel else coupe(stem) if fig and opts else vignette(stem); stem = enumere(stem)
    if cas and cas == VU.get('cas'): cas = ''                 # cas répété par la banque : imprimé une fois, comme l'original
    elif cas: VU['cas'] = cas; cas = f'<div class=cas>{br(cas)}</div>'
    if fig and (m := re.match(r'(Figure ?\d ?:.*?)\s+(?=(?:De|Quel)\w* )', stem)): fig += f'<div class=leg>{br(m[1])}</div>'; stem = stem[m.end():]
    av, ap = (fig, '') if cas or not opts else ('', fig)     # figure entre le cas et la question, sinon sous l'énoncé
    if not opts: av, ap = '', fig
    return f'<div class=q>{cas}{av}<div class=s><i>{a.format(n)}</i>{br(stem)}</div>{ap}'+''.join(f'<div class="o{"" if k else " o1"}"><i>{b.format(l)}</i>{br(o)}</div>' for k, (l, o) in enumerate(zip(lettres, opts)))+(f'<div class=rv>→ question voisine : {esc(rv)}</div>' if rv else '')+'</div>'
def annee(t):
    y = int(re.search(r'20\d\d', t)[0]); m = t.lower()
    return f'{y}-{y+1}' if re.search('décembre 2016|décembre 2017', m) else f'{y-1}-{y}'
def h_entete(mod, s, e=None):
    _, st, an, t = e or ENTETES[mod][s['titre']]; an, _, nv = an.partition(';'); NIV = nv or globals()['NIV']; x = lambda z: re.sub(r'\^(ème|ère|er|ER|re|e)(?!\w)', r'<sup>\1</sup>', esc(z))
    ent = {'T': f'<div class=ent><div>UNIVERSITE CADI AYYAD<br>FACULTE DE MEDECINE ET DE PHARMACIE<br>MARRAKECH</div><div>{"Année universitaire "+an if an else ""}<br>{f"{NIV}<sup>ème</sup> Année" if an else ""}</div></div>',
           'U': '<div class=ent style="border-bottom:1pt dashed #000;padding-bottom:5pt"><div>UNIVERSITE CADI AYYAD<br>MARRAKECH</div><div style="text-align:left">FACULTÉ DE MEDECINE<br>ET DE PHARMACIE</div></div>',
           'V': '<div class=tit style="font-style:italic;margin:0 0 5pt;padding-bottom:5pt;border-bottom:1.2pt solid #000">UNIVERSITE CADI AYYAD<br>FACULTE DE MEDECINE ET DE PHARMACIE<br>MARRAKECH</div>'+(f'<div class=ent style="margin-bottom:8pt;font-weight:normal"><div>Année Universitaire {an}</div><div>{NIV}<sup>ème</sup> Année</div></div>' if an else ''),
           'C': '<div class="lg ce">'+logo(0, .335, 60)+logo(.40, 1, 60)+'</div>', 'G': '<div class="lg gr">'+logo(0, .335, 78)+logo(.40, 1, 78)+'</div>',
           'D': '<div class="lg dx">'+logo(0, .335, 62)+logo(.40, 1, 62)+'</div>', 'N': '',
           'A': '<div class="lg dx" style="margin-bottom:8pt">'+logo(0, .335, 62)+logo(.40, 1, 62)+f'</div><div class=ent><div>Année universitaire {an}</div><div>{NIV}<sup>ème</sup> année</div></div>',
           'K': '<div class="lg dx" style="border-bottom:1.2pt solid #000;padding-bottom:4pt;margin-bottom:12pt">'+logo(0, .335, 50)+logo(.40, 1, 50)+'</div>',
           'B': '<div class=cad><div>'+''.join(f'<p>{x(l)}</p>' for l in t.split('|'))+'</div><div class=lg>'+logo(0, 1, 62)+'</div></div>',
           'E': '<div class="lg" style="justify-content:space-between;align-items:center;margin:0 0 5pt">'+logo(0, .335, 50)+'<div style="flex:1;text-align:center;font-weight:bold;font-size:10.6pt;line-height:1.3">'+'<br>'.join(x(l) for l in t.split('¦')[0].split('|'))+'</div>'+logo(.40, 1, 50)+'</div><div style="border:solid #000;border-width:1.3pt 0;margin:0 0 12pt;padding:3pt 0;font-weight:bold;font-size:8.6pt;line-height:1.3">'+x(t.partition('¦')[2]).replace('|', '<br>')+'</div>',
           'P': '<div class=ent style="margin-bottom:12pt"><div>Université Cadi Ayyad<br>Faculté de médecine et de Pharmacie</div><div class=lg>'+logo(0, 1, 34)+'</div></div>'}[st]
    if st == 'B': return ent.replace('¦', '<br>'), ''
    if st == 'E': return ent, ''
    return ent, '<br>'.join(f'<u>{x(l[1:])}</u>' if l[:1] == '_' else f'<span class=nn>{x(l[1:])}</span>' if l[:1] == '~' else x(l) for l in t.split('|'))
def figure(mod, s, q):
    k = (mod, s['titre'], q['qn'])
    if 'fig' in q: FIGURES[k] = q['fig']
    if k in TABLEAUX: return '<table class=tb>'+''.join('<tr>'+''.join(f'<td>{esc(c)}</td>' for c in l)+'</tr>' for l in TABLEAUX[k])+'</table>'
    f = FIGURES.get(k); o = f'<div class=leg>{esc(LEGENDES[k])}</div>' if k in LEGENDES else ''
    for f, p, a, b, c, d, *lg in f if isinstance(f, list) else [f] if f else []:
        g = pymupdf.open(W/f'src/{f}.pdf')[p-1]; r = g.rect
        px = g.get_pixmap(dpi=250, colorspace='gray', clip=pymupdf.Rect(a*r.width, b*r.height, c*r.width, d*r.height))
        if SEM == 's9': o += f'<img class=fig src="data:image/png;base64,{base64.b64encode(px.tobytes()).decode()}">'; continue
        im = Image.frombytes('L', (px.width, px.height), px.samples); bf = io.BytesIO(); fmt = 'png'
        if scans.photo(np.asarray(im, np.float32), 2.5): im.save(bf, 'JPEG', quality=80, optimize=True); fmt = 'jpeg'     # photo : gris conservés
        elif (f, p) in FORT:       # photo sombre : l'encre est mesurée par rapport au papier qui l'entoure
            z = np.asarray(im, np.float32); bg = nd.gaussian_filter(nd.percentile_filter(z[::4, ::4], 80, size=31), 9)
            bg = nd.zoom(bg, (z.shape[0]/bg.shape[0], z.shape[1]/bg.shape[1]), order=1)
            im = Image.fromarray((np.clip((z/np.maximum(bg, 40)-.62)/.30, 0, 1)*255).astype(np.uint8))
        else: im = im.point(lambda v: max(0, min(255, (v-45)*255//155)))     # fond blanc, traits noirs
        if fmt == 'png': im.save(bf, 'PNG', optimize=True)
        o += f'<img class="fig2{" lg2" if im.width > 2.3*im.height else ""}" src="data:image/{fmt};base64,{base64.b64encode(bf.getvalue()).decode()}">'+(f'<div class=leg>{esc(lg[0])}</div>' if lg else '')
    return o
def h_questions(mod, s, qs):
    c = ''; I = dict(PARTIES.get((mod, s['titre']), ()))
    for q in qs:
        if q['qn'] in I: c += f'<div class=ti>{esc(I[q["qn"]])}</div>'
        f = figure(mod, s, q)      # S9 : la figure contient les propositions ; ensuite elles restent imprimées
        c += h_q(mod, q['qn'], net(q['text']), [] if f and SEM == 's9' else [net(o['text']) for o in q['options']], [o['letter'] for o in q['options']], fig=f)
    return c
def h_page(mod, ref, Q):
    """page manquante d'un scan, recomposée : 'examen:a-b'"""
    ex, ab = ref.split(':'); a, b = map(int, ab.split('-')); VU.clear()
    return f'<body class={STYLE[mod]}><div class=note style="margin:0 0 12pt">Page recomposée à partir de la banque QE (questions {a} à {b}) : elle manque dans le scan.</div>'+h_questions(mod, {'titre': ''}, sorted((q for q in Q if q['exam'] == ex and a <= q['qn'] <= b), key=lambda q: q['qn']))
SANS = lambda mod, s: 'scan' in s and not s['scan'] and not s['texte']      # session qui n'existe que dans la banque
def h_transcrit(mod, s):
    """sujet absent de la banque, retranscrit d'après le scan"""
    st, an, t, B_ = sujet(s['trans']); VU.clear(); ent, tit = h_entete(mod, s, ('', st, an, t)); c = ''
    for b in B_:
        if b[0] == '@': c += f'<div class=ti>{br(b[1])}</div>'
        elif b[0] == '~': c += f'<div class=cas>{br(b[1])}</div>'
        elif b[0] == '&': c += f'<div class=note>{br(b[1])}</div>'
        elif b[0] == '!': c += figure(mod, s, {'qn': 0, 'fig': b[1]})
        else: c += h_q(mod, b[1], b[2], b[4], fig=figure(mod, s, {'qn': b[1], 'fig': b[3]}), tel=True)
    c = re.sub(r'\^(ème|ère|er|ER|re|e)(?!\w)', r'<sup>\1</sup>', c)
    return f'<body class={STYLE[mod]}>{ent}'+(f'<div class=tit>{tit}</div>' if tit else '')+f'<div class=note{"" if tit else " style=margin-top:0"}>Texte retranscrit d’après le sujet original (version « Original » de ce recueil).</div>{c}'
def h_sujet(mod, s, Q):
    if s.get('trans'): return h_transcrit(mod, s)
    VU.clear()
    an = annee(s['titre']); ses = {'Session normale 2026': 'SESSION NORMALE 2026', 'Rattrapage 2025': 'SESSION DE RATTRAPAGE 2025'}.get(s['titre']) if SEM == 's9' else None
    ent = f'<div class=ent><div>UNIVERSITE CADI AYYAD<br>FACULTE DE MEDECINE ET DE PHARMACIE<br>MARRAKECH</div><div>Année universitaire {an}<br>{NIV}<sup>ème</sup> Année</div></div>'
    if s['texte']:
        ent = '<div class="lg dx">'+logo(0, .335, 62)+logo(.40, 1, 62)+'</div>'
        tit = {'R1': 'Epreuve : ORL, OPHTALMOLOGIE, MAXILLO-FACIALE<br>Session Juin 2019 &nbsp;&nbsp; 5<sup>ème</sup> Année', 'R': 'Epreuve : ORL – OPHTALMOLOGIE – CHIRURGIE MAXILLO-FACIALE<br>2<sup>ème</sup> session &nbsp;&nbsp; 5<sup>ème</sup> Année', 'F': 'Epreuve : ORL – OPHTALMOLOGIE – CHIRURGIE MAXILLO-FACIALE<br>Session Juillet 2018 &nbsp;&nbsp; 5<sup>ème</sup> Année'}[s['note']]
    elif mod == 'orl': tit = f'EPREUVE DE PATHOLOGIE ORL OPHTALMO.MAXILLO FACIALE<br>{ses}'
    elif mod == 'gyn': tit = f'EPREUVE DE GYNECOLOGIE OBSTETRIQUE<br>{ses}'
    elif mod == 'urg': tit = f'EXAMEN ECRIT<br>EPREUVE URGENCES REANIMATION-CHIRURGIE PLASTIQUE<br>DOULEURS SOINS PALLIATIFS<br>{ses}'
    else:
        ent = '<div class="lg ce">'+logo(0, .335, 60)+logo(.40, 1, 60)+'</div>'
        tit = f'EPREUVE DE SANTE MENTALE<br>5<sup>ème</sup> ANNEE / {(ses or '').capitalize()}<br>ANNEE UNIVERSITAIRE {an}'
    if s.get('orig') or not (s['texte'] or ses) and s['titre'] in ENTETES[mod]: ent, tit = h_entete(mod, s)
    if s['texte']:
        c = ''
        for x in texte(s['texte']):
            c += f'<div class=ti>{br(x[1])} :</div>' if x[0] == 'titre' else f'<div class=cas>{br(x[1])}</div>' if x[0] == 'cas' else h_q(mod, str(x[1])+('*' if x[2] == '°' else ''), x[3], x[4], rv=x[5])
        src = {'R1': 'Sujet recomposé : le scan d’origine est taché. Texte retranscrit question par question, orthographe corrigée.',
               'R': 'Sujet recomposé : le scan d’origine est presque noir. * = question complétée grâce à une question identique d’une autre session ; [illisible] = passage perdu. L’année (2019) est peu lisible sur l’original.',
               'F': 'Fragments recomposés : le scan d’origine est presque entièrement noir. 42 questions identifiables, numérotées dans l’ordre de lecture (numéros d’origine illisibles). [texte entre crochets] = déduit ; […] ou [illisible] = perdu.'}[s['note']]
    else:
        qs = sorted((q for q in Q if q['exam'] == (s.get('orig') or s['banque'])), key=lambda q: q['qn']); assert len(qs) == nbq(s)-len(s.get('trous', ())), (s['titre'], len(qs))
        c = h_questions(mod, s, qs)
        if (mod, s['titre']) in SUITE:
            t, i, l = SUITE[mod, s['titre']]; c += f'<div class=redac><div class=tit>{br(t)}</div>'+(f'<p>{br(i)}</p>' if i else '')+''.join(f'<p>{k}. &nbsp;{br(x)}</p>' for k, x in enumerate(l, 1))+'</div>'
        src = 'Sujet recomposé à partir de la banque QE (scan non fourni) : ce n’est pas l’original de la faculté.' if not s.get('orig') or SANS(mod, s) else 'Texte de la banque QE, mis en page d’après l’original.'
    return f'<body class={STYLE[mod]}>{ent}'+(f'<div class=tit>{tit}</div>' if tit else '')+f'<div class=note{"" if tit else " style=margin-top:0"}>{src}</div>{c}'
CROIX = '<svg viewBox="0 0 10 10"><path d="M.6 .6L9.4 9.4M9.4 .6L.6 9.4" stroke="#000" stroke-width="1.7"/></svg>'
LEG = {'off': '', 'prob': '≈ réponse probable (banque QE, non officielle)', 'jum': 'id. = réponse officielle d’une question identique d’une autre session', 'jprob': 'id. ≈ = question identique, réponse seulement probable', 'lu': '~ case peu lisible sur la fiche d’origine', 'na': 'cases grises = pas de réponse disponible'}
def h_grille(mod, s, g, Q):
    nb = {q['qn']: [o['letter'] for o in q['options']] for q in Q if q['exam'] == s['banque']} if s['banque'] else {}
    N = max(g); toutprob = {v[1] for v in g.values()} == {'prob'}
    def ligne(n):
        a, st, src = g[n]; ok = nb.get(n, 'ABCDE')
        b = ''.join('<td>'+('' if l not in ok else f'<span class="b{" x" if l in a else " v" if st == "na" else ""}">{CROIX if l in a else ""}</span>')+('%s' if l == 'E' else '')+'</td>' for l in 'ABCDE')
        x = {'ann': src or 'Annulée', 'jum': f'id. {src}', 'jprob': f'id. ≈ {src}', 'lu': '~', 'prob': '' if toutprob else '≈'}.get(st, src)
        return f'<tr{" class=a" if st == "ann" else ""}><td class=n>Q{n}</td>{b % (f"<span class=sr>{esc(x)}</span>" if x else "")}</tr>'
    H = '<tr><th></th>'+''.join(f'<th>{l}</th>' for l in 'ABCDE')+'</tr>'
    tb = '<table style="left:104pt">'+H+''.join(map(ligne, range(1, min(N, 25)+1)))+'</table>'+('<table style="left:322pt">'+H+''.join(map(ligne, range(26, N+1)))+'</table>' if N > 25 else '')
    st = {v[1] for v in g.values()}; k = sum(v[1] != 'na' for v in g.values())
    if s['corr'] == 'banque': src = 'Grille recomposée à partir des '+('réponses <b>probables</b>, non officielles,' if toutprob else 'réponses officielles')+' de la banque QE'+(' (fiche d’origine absente ou mal scannée).' if s['src'] or s.get('scan') else '.')
    elif s['corr'] == 'grille': src = f'Grille recomposée : fiche officielle abîmée, cases relues à fort grossissement ({k} réponses sur {N}).'
    else: src = f'Grille recomposée : aucune fiche officielle pour cette session, réponses reprises de questions identiques d’autres sessions ({k} sur {N}).'
    leg = ' &nbsp;·&nbsp; '.join(LEG[x] for x in LEG if x in st and LEG[x] and not (x == 'prob' and toutprob))
    cs = lambda t, n: f'<div class=cs style="top:{t}pt">'+'<i></i>'*n+'</div>'
    ses = s['titre'] if s['titre'].startswith(('Session', '2e', '1re')) else 'Session '+s['titre'][0].lower()+s['titre'][1:] if ',' in s['titre'] or 'Ratt' in s['titre'] else 'Session '+s['titre']
    return f'<body><div class=f><div class=l style="top:14pt">Code<br>candidat</div>{cs(14, 12)}<div class=l style="top:61pt">Nom</div>{cs(57, 17)}<div class=l style="top:106pt">Prénom</div>{cs(101, 17)}<div class=l style="left:322pt;top:-1pt;font-size:8.4pt">Remarques :</div><div class=rq>Université Cadi Ayyad<br>Faculté de Médecine et de Pharmacie de Marrakech<br>_<br>Année Universitaire {annee(s["titre"])}<br>{esc(ses)}<br>_<br>{esc(MODULES[mod]["court"])}<br>{NIV}ème Année</div><div class=st>CORRECTION</div><hr>{tb}<div class=pied>{src}{"<br>"+leg if leg else ""}</div></div>'
def h_sommaire(mod, L, total, tx=False):
    AN = [re.search(r'20\d\d', e['titre'])[0] for e in L]
    M = MODULES[mod]; n = len(L); h = min(24.2, 610/(n+1)); prec = None
    rows = f'<tr class=pg><td class=an></td><td class=t>Le module<small>programme et règles de validation</small></td><td><a class=bt href="https://aller.a/{COURS}">Cours<b>{COURS}</b></a></td><td><a class=bt href="https://aller.a/{GUIDE}">Guide de validation<b>{GUIDE}</b></a></td></tr>'
    for i, e in enumerate(L):
        an = re.search(r'20\d\d', e['titre'])[0]; new = an != prec; prec = an
        c = f'<a class="bt pl" href="https://aller.a/{e["pc"]}">{e["lc"]}<b>{e["pc"]}</b></a>' if e['pc'] else '<span class="bt no">Pas de corrigé</span>'
        rows += f'<tr class="{"y" if new else ""}"><td class=an>{an if new else ""}</td><td class=t>{esc(e["titre"])}<small>{e["rem"]}</small></td><td><a class=bt href="https://aller.a/{e["ps"]}">Sujet<b>{e["ps"]}</b></a></td><td>{c}</td></tr>'
    css = f'''@page{{size:A4;margin:0}}.p{{width:595pt;height:841pt;padding:26pt 40pt 22pt;font-family:Inter,sans-serif;display:flex;flex-direction:column;overflow:hidden}}
.lg{{display:flex;justify-content:space-between;align-items:center}}.lg .f{{height:46pt}}.lg .u{{height:54pt}}.lg div{{text-align:center;font-size:8.4pt;line-height:1.5}}
.tt{{border-top:1.6pt solid #000;border-bottom:.6pt solid #000;margin:9pt 0 7pt;padding:8pt 0 8pt;text-align:center}}.tt .k{{font-size:8pt;letter-spacing:1.6pt;text-transform:uppercase}}.tt h1{{font:700 {16.5 if len(M["nom"])<52 else 13.5}pt/1.25 Inter;margin:3pt 0 2pt;text-transform:none;letter-spacing:-.2pt}}.tt p{{margin:0;font-size:8.4pt}}
table{{width:100%;border-collapse:collapse}}td{{height:{h:.2f}pt;padding:0;vertical-align:middle}}tr.y td{{border-top:.5pt solid #aaa}}.an{{width:44pt;font:700 11pt Inter}}.t{{font-size:9.6pt;font-weight:600}}.t small{{font-weight:400;font-size:7.2pt;margin-left:7pt}}
td:nth-child(3){{width:88pt}}td:nth-child(4){{width:122pt}}
.bt{{display:flex;justify-content:space-between;align-items:center;height:{min(17,h-4):.1f}pt;border:.9pt solid #000;border-radius:5pt;padding:0 8pt;font-size:8pt;font-weight:500;color:#000;text-decoration:none;margin-left:6pt}}.bt b{{font-weight:700}}.pl{{background:#e4e4e4}}.no{{border:.6pt dashed #888;color:#444;justify-content:center;font-weight:400}}
.ft{{margin-top:auto;border-top:.6pt solid #000;padding-top:5pt;font-size:7.2pt;line-height:1.5}}'''
    return css, f'''<div class=p><div class=lg><img class=f src="{FM}"><div>{NIV}<sup>e</sup> année de médecine<br><b>Semestre {SEM[1:]}</b></div><img class=u src="{UC}"></div>
<div class=tt><div class=k>Recueil des examens et corrigés</div><h1>{esc(M["nom"])}</h1><p>{n} sessions, de {min(AN)} à {max(AN)} &nbsp;·&nbsp; {total} pages</p></div><table>{rows}</table>
<div class=ft>Cliquez sur un bouton pour ouvrir le sujet ou le corrigé ; le nombre est la page du document. Chaque page a un bouton « Sommaire ». {'Recueil d’étude, pas un document de la faculté : tous les sujets sont en texte, repris de l’original et de la banque QE'+(' ; la mention « scan » indique les sessions encore en image' if any(e['rem'].startswith('scan') for e in L) else '')+'. Les corrigés sont les fiches d’origine scannées, sauf mention « grille recomposée ».' if tx else 'Recueil d’étude : les sujets sont les scans d’origine nettoyés pour l’impression ; les pages <b>recomposées</b> et les <b>grilles recomposées</b> sont signalées et ne sont pas des documents de la faculté.'}</div></div>'''

def lecons(cle):
    """leçons du module d'après data/_lessons.js (groups, lessons, lessonGroup, qs)"""
    js = 'const window={};'+(RAC/'data/_lessons.js').read_text()+f';process.stdout.write(JSON.stringify(window.QE_LESSONS["{cle}"]))'
    return json.loads(subprocess.run(['node', '-'], input=js, capture_output=True, text=True, check=True).stdout)
def h_programme(mod, Q):
    """liste des cours du module (programme officiel), sans le nom des enseignants, avec le nombre de questions tombées par cours"""
    M = MODULES[mod]; P = lecons(M['cle'])
    nb = {}
    for v in P['qs'].values():
        for k in v if isinstance(v, list) else [v]: nb[k] = nb.get(k, 0)+1
    N = len(P['lessons']); G = P['groups'] or ['']; lg = P['lessonGroup'] or [0]*N; col = N > 14; c = ''
    an = sorted({int(y) if len(y) == 4 else 2000+int(y) for x in {q['exam'] for q in Q} for y in re.findall(r'\b(20\d\d|\d\d)\b', x)[-1:]})
    k = 0; H = sum(0 if not n else 37+18*(n if n < 10 else (n+1)//2) for n in map(lg.count, range(len(G)))); deux = 9 if H < 690 else 6   # une colonne par groupe tant que la page suffit
    for i, g in enumerate(G):
        L_ = [j for j in range(N) if lg[j] == i]
        if not L_: continue
        c += f'<h2>{esc(g)}<span>{len(L_)} cours</span></h2><ol class="{"d" if len(L_) > deux else ""}" start={k+1}>'+''.join(f'<li value={k+1+z}><i></i><em>{k+1+z}</em><b>{esc(P["lessons"][j])}</b><u>{nb.get(j, 0) or "–"}</u></li>' for z, j in enumerate(L_))+'</ol>'; k += len(L_)
    t, e = (9.4, 4.2) if N < 34 else (8.6, 3.4) if N < 56 else (8.2, 2.3)
    if deux == 6: e = 2.8
    css = f'''@page{{size:A4;margin:0}}.p{{width:595pt;height:841pt;padding:52pt 40pt 34pt;font-family:Inter,sans-serif;display:flex;flex-direction:column;overflow:hidden}}
h1{{font:700 15pt/1.25 Inter;margin:0 0 2pt;text-align:center;letter-spacing:-.2pt}}.s{{text-align:center;font-size:8.4pt;margin:0 0 6pt;padding-bottom:8pt;border-bottom:1.2pt solid #000}}
h2{{font:700 11pt Inter;margin:11pt 0 5pt;padding:4pt 8pt;background:#e4e4e4;border-radius:4pt;display:flex;justify-content:space-between}}h2 span{{font-weight:500;font-size:8.4pt}}
ol{{list-style:none;margin:0;padding:0}}ol.d{{columns:2;column-gap:20pt}}li{{display:flex;align-items:flex-start;gap:5pt;font-size:{t}pt;line-height:1.28;padding:{e}pt 2pt;border-bottom:.4pt solid #bbb;break-inside:avoid}}
li i{{flex:none;width:8.5pt;height:8.5pt;border:.8pt solid #000;border-radius:1.6pt;margin-top:1.2pt}}li em{{flex:none;width:14pt;font-style:normal;font-size:.86em;text-align:right;padding-top:.6pt}}li b{{flex:1;font-weight:600}}li u{{flex:none;text-decoration:none;font-size:.86em;padding-top:.6pt;min-width:18pt;text-align:right}}
.ft{{margin-top:auto;border-top:.6pt solid #000;padding-top:5pt;font-size:7.2pt;line-height:1.5}}'''
    return css, f'''<div class=p><h1>Programme du module</h1><div class=s>{esc(M["nom"])} &nbsp;·&nbsp; {NIV}<sup>e</sup> année, semestre {SEM[1:]} &nbsp;·&nbsp; {N} cours</div>{c}
<div class=ft>Case à cocher : cours révisé. Nombre à droite : questions tombées sur ce cours dans les {len({q["exam"] for q in Q})} sessions de la banque QE ({an[0]}–{an[-1]}), classement fait par QE ; une question peut compter pour deux cours. Intitulés du programme de la FMPM.</div></div>'''
def h_guide(mod):
    M = MODULES[mod]; qr = (ICI/'commun/qr-feuille.svg').read_text()
    return validation.corps(SEM, mod, M, NIV, lecons(M['cle']), esc, qr)
def pdfs(jobs, d):
    """jobs {nom: (css, corps)} -> d/nom.pdf via Chromium"""
    d.mkdir(exist_ok=True)
    for n, (c, b) in jobs.items(): pathlib.Path(d/f'{n}.html').write_text(f'<!doctype html><html lang=fr><meta charset=utf-8><style>{CSS if n not in ("sommaire", "programme", "guide") else CSS0}{c}</style>{b}')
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
    return scans.clean(doc, p, rot, masques=fil, fort=(nom, p) in FORT, cadre=CADRES.get((nom, p)), leger=LEGER, photos=PHOTOS.get((nom, p), ()), fiche=(nom, p) in FICHES)
def bouton(pg, x0, txt, cible, plein=False):
    w = fb.text_length(txt, 7.6)+14; r = pymupdf.Rect(x0, 13, x0+w, 28)
    pg.draw_rect(r, color=0, fill=.89 if plein else None, width=.8, radius=.3)
    pg.insert_text((r.x0+7, 23.2), txt, fontsize=7.6, fontname='ib', fontfile=FB, color=0)
    pg.insert_link({'kind': pymupdf.LINK_GOTO, 'from': r+(-3, -10, 3, 6), 'page': cible-1, 'to': pymupdf.Point(0, 0)}); return r.x1+6   # zone plus haute que le bouton : visée au doigt
def liens_uniques(d):
    """Un objet lien par page. Sans cela, l'enregistrement fusionne les boutons identiques en un seul objet partagé par
    toutes les pages : interdit par la norme (ISO 32000, 12.5.2), et beaucoup de lecteurs ne l'activent que sur la première."""
    for pg in d:
        for k, x in enumerate(re.findall(r'(\d+) 0 R', d.xref_get_key(pg.xref, 'Annots')[1])):   # get_links() oublie la page encore ouverte
            d.xref_set_key(int(x), 'P', f'{pg.xref} 0 R'); d.xref_set_key(int(x), 'NM', f'(p{pg.number+1}-{k})')
def habille(pg, M, titre, partie, num, total, autre, note=''):
    for f, ff in (('ir', FR), ('ib', FB)): pg.insert_font(fontname=f, fontfile=ff)
    x = bouton(pg, 30, 'Sommaire', 1, True)     # boutons à gauche : la barre de défilement du téléphone est à droite
    if autre: x = bouton(pg, x, *autre)
    a = 565-fr.text_length(partie, 8); b = a-7-fb.text_length(titre, 9.4); assert b > x+6, (titre, partie)
    pg.insert_text((b, 23.2), titre, fontsize=9.4, fontname='ib', fontfile=FB)
    pg.insert_text((a, 23.2), partie, fontsize=8, fontname='ir', fontfile=FR)
    pg.draw_line((30, 33), (565, 33), color=0, width=.6)
    pg.insert_text((30, 833), f'{SEM.upper()} · {M["court"]}', fontsize=7.4, fontname='ir', fontfile=FR)
    if note:   # précision ajoutée quand la fiche officielle est vide, se contredit ou demande une lecture
        r = pymupdf.Rect(30, 802.5, 565, 823.5); pg.draw_rect(r, color=0, fill=1, width=.6, radius=.12)
        assert pg.insert_textbox(r+(6, 1.2, -6, 1), 'Note QE (non officielle). '+note, fontsize=7, fontname='ir', fontfile=FR) >= 0, titre
    t = f'{num} / {total}'; pg.insert_text((565-fb.text_length(t, 8), 833), t, fontsize=8, fontname='ib', fontfile=FB)
def construit(mod, pool, tx=False):
    M = MODULES[mod]; Q = banque(M['cle']); BR = bruts(); d = W/f'html-{mod}{"-t" if tx else ""}'; jobs = {}
    if tx:
        for s in M['sessions']:
            if s['titre'] in ENTETES[mod]: s.update(orig=ENTETES[mod][s['titre']][0], scan=s['src'], src=None)
            elif f := retranscrit(mod, s): s.update(trans=f, scan=s['src'], src=None)
    for i, s in enumerate(M['sessions']):
        s['g'] = None
        if not s['src']: jobs[f's{i}'] = ('', h_sujet(mod, s, Q))
        if s['corr'] in ('banque', 'grille', 'jumelles', 'texte'):
            s['g'] = grille(mod, s, Q, BR); jobs[f'c{i}'] = ('@page{margin:46pt 34pt 44pt 42pt}', h_grille(mod, s, s['g'], Q))
        if s['src']:
            for p in s['pages']:
                if isinstance(p, str): jobs[f'r{i}'] = ('', h_page(mod, p.split(':', 1)[1], Q))
    jobs['programme'] = h_programme(mod, Q); jobs['guide'] = h_guide(mod); pdfs(jobs, d)
    norm = lambda src, p: (src, *(p if isinstance(p, tuple) else (p, 0)))
    plan = []; L = []; n = GUIDE+1; scanl = []
    for i, s in enumerate(M['sessions']):
        ps = n; su = [('PDF', f'r{i}', 0) if isinstance(p, str) else norm(s['src'], p) for p in s['pages']] if s['src'] else [('PDF', f's{i}', k) for k in range(len(pymupdf.open(d/f's{i}.pdf')))]
        co = [] if not s['corr'] else [('PDF', f'c{i}', k) for k in range(len(pymupdf.open(d/f'c{i}.pdf')))] if s['g'] else [norm(s['corr'].split(':')[0], int(s['corr'].split(':')[1]))]
        if s['g']: assert len(co) == 1, (s['titre'], len(co))
        pc = n+len(su) if co else None; n += len(su)+len(co)
        plan += [(s, 'S', k, len(su), x, ps, pc) for k, x in enumerate(su)]+[(s, 'C', 0, 1, x, ps, pc) for x in co]
        scanl += [x for x in su+co if x[0] != 'PDF']
        N = nbq(s); k = sum(v[1] != 'na' for v in s['g'].values()) if s['g'] else N; assert k, s['titre']
        prob = s['g'] and {v[1] for v in s['g'].values()} == {'prob'}
        lc = 'Corrigé proposé' if s.get('recopie') == 'propose' else 'Corrigé recopié' if s.get('recopie') else 'Corrigé' if k == N and not prob else 'Corrigé probable' if prob else f'Partiel {k}/{N}'
        rem = {'T': 'sujet recomposé', 'R': 'sujet recomposé', 'R1': 'sujet recomposé', 'F': 'fragments recomposés', 'M1': 'questions 1 à 12 manquantes', 'M2': 'questions 26 à 34 manquantes', 'M3': 'questions 38 à 50 manquantes', 'M4': 'questions 27 à 33 manquantes', 'Q': 'rédactionnel'}.get(s['note'], '')
        if s.get('recopie'): rem = 'corrigé d’étudiants' if s['recopie'] == 'propose' else 'corrigé recopié, non officiel'
        if s['src'] and any(isinstance(p, str) for p in s['pages']): rem = 'une page recomposée'
        if s['g'] and s['corr'] != 'texte' and (s['src'] or s.get('scan')) and not str(s['note']).startswith('M'): rem = 'grille recomposée'
        if tx and s['src']: rem = 'scan' + (' · '+rem if rem else '')
        L.append(dict(titre=s['titre'], ps=ps, pc=pc, lc=lc, rem=rem))
    total = n-1; pro = pymupdf.open(d/'programme.pdf'); assert len(pro) == 1, 'programme > 1 page'; gui = pymupdf.open(d/'guide.pdf'); assert len(gui) == 1, 'guide > 1 page'; pdfs({'sommaire': h_sommaire(mod, L, total, tx)}, d)
    som = pymupdf.open(d/'sommaire.pdf'); assert len(som) == 1, 'sommaire > 1 page'
    out = pymupdf.open(); out.insert_pdf(som, links=False)
    for _ in range(total-1): out.new_page(width=A4[0], height=A4[1])
    for l in som[0].get_links():
        out[0].insert_link({'kind': pymupdf.LINK_GOTO, 'from': l['from'], 'page': int(l['uri'].rstrip('/').rsplit('/', 1)[1])-1, 'to': pymupdf.Point(0, 0)})
    img = dict(zip(scanl, pool.map(nettoie, scanl, chunksize=4))); ouv = {}
    out[COURS-1].show_pdf_page(out[COURS-1].rect, pro, 0); habille(out[COURS-1], M, 'Programme du module', 'Liste des cours', COURS, total, ('Validation', GUIDE))
    pg = out[GUIDE-1]; pg.show_pdf_page(pg.rect, gui, 0); habille(pg, M, 'Guide de validation', f'Semestre {SEM[1:]}', GUIDE, total, ('Programme', COURS))
    for l in gui[0].get_links(): pg.insert_link({'kind': pymupdf.LINK_URI, 'from': l['from'], 'uri': l['uri']})   # QR code cliquable
    for no, (s, t, k, nb, x, ps, pc) in enumerate(plan, GUIDE+1):
        pg = out[no-1]
        if x[0] == 'PDF':
            src = ouv.setdefault(x[1], pymupdf.open(d/f'{x[1]}.pdf')); pg.show_pdf_page(pg.rect, src, x[2])
            if t == 'S' and x[1][0] == 's': pg.insert_text((A4[0]/2-3, 812), str(k+1), fontsize=10, fontname='tiro')
        else:
            im, b, (w, h) = img[x]; e = min(A4[0]*ECH/w, A4[1]*ECH/h); L_, H_ = w*e, h*e
            x0 = (A4[0]-L_)/2; r = pymupdf.Rect(x0, HAUT, x0+L_, HAUT+H_)
            if x[:2] not in CADRES:   # calque de texte (invisible) sous l'image
              o = pymupdf.open(W/(f'ocr/{x[0]}-{x[1]:03d}.pdf' if not x[2] else f'ocr/{x[0]}-{x[1]:03d}r.pdf')); R = o[0].rect
              pg.show_pdf_page(r, o, 0, clip=pymupdf.Rect(b[0]*R.width/w, b[1]*R.height/h, b[2]*R.width/w, b[3]*R.height/h), keep_proportion=False)
            pg.insert_image(r, stream=im)
        habille(pg, M, s['titre'], ('Sujet' + (f' · {k+1}/{nb}' if nb > 1 else '')) if t == 'S' else 'Corrigé proposé par des étudiants, non officiel' if s.get('recopie') == 'propose' else 'Corrigé recopié par des étudiants, non officiel' if s.get('recopie') else 'Corrigé', no, total, (('Corrigé', pc) if pc else None) if t == 'S' else ('Sujet', ps), NOTES.get((mod, s['titre']), '') if t == 'C' else '')
    toc = [[1, 'Sommaire', 1], [1, 'Programme du module', COURS], [1, 'Guide de validation', GUIDE]]
    for e in L:
        toc.append([1, e['titre'], e['ps']]); toc.append([2, 'Sujet', e['ps']])
        if e['pc']: toc.append([2, e['lc'], e['pc']])
    out.set_toc(toc, collapse=1); out.set_metadata({'title': f'Examens {SEM.upper()} – {M["court"]}', 'subject': f'Recueil des examens et corrigés, {NIV}e année, FMPM', 'keywords': f'{SEM.upper()}, FMPM, examens, corrigés'})
    out.set_pagemode('UseOutlines'); c = DOC/(M['fichier'].replace('.pdf', '_Texte.pdf') if tx else M['fichier']); c.parent.mkdir(parents=True, exist_ok=True)
    out.subset_fonts(); liens_uniques(out); out.save(c, garbage=4, deflate=True, use_objstms=1); print(mod, total, 'p.', round(c.stat().st_size/1e6, 1), 'Mo')
if __name__ == '__main__':
    tx = '--texte' in sys.argv
    with ProcessPoolExecutor(4) as pool:
        for m in [a for a in sys.argv[3:] if a in MODULES] or MODULES: construit(m, pool, tx)
