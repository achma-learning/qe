#!/usr/bin/env python3
"""Écrit data/_poly.js, la liste lue par la page « Poly d'exam » (poly.html), et le tableau des PDF de poly/README.md.
usage : python3 poly/outils/index.py
Parcourt les dossiers poly/outils/s*/ ; versions : texte (*_Texte.pdf), original (*.pdf), cours (*_Par-cours.pdf, pas encore produit)."""
import json, re, sys, importlib.util, pathlib
import pymupdf
ICI = pathlib.Path(__file__).resolve().parent; RAC = ICI.parent.parent
SUFFIXES = {'texte': '_Texte.pdf', 'original': '.pdf', 'cours': '_Par-cours.pdf'}
o = {}
for d in sorted(ICI.glob('s[0-9]*'), key=lambda d: int(d.name[1:])):
    sp = importlib.util.spec_from_file_location('sessions_'+d.name, d/'sessions.py'); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
    L = []
    for M in m.MODULES.values():
        e = {'slug': M['cle'], 'nom': M['nom'], 'versions': {}}
        for v, suf in SUFFIXES.items():
            f = RAC/'poly/pdf'/d.name/M['fichier'].replace('.pdf', suf)
            if not f.exists(): continue
            doc = pymupdf.open(f); T = doc.get_toc()
            e['versions'][v] = {'file': str(f.relative_to(RAC)), 'pages': len(doc), 'mo': round(f.stat().st_size/1e6, 1)}
            if v == 'original':
                an = [int(re.search(r'20\d\d', t)[0]) for n, t, _ in T if n == 1 and re.search(r'20\d\d', t)]
                e.update(sessions=len(an), de=min(an), a=max(an), corriges=sum(n == 2 and t != 'Sujet' for n, t, _ in T))
        if e['versions']: L.append(e)
    if L: o[d.name] = L
f = RAC/'data/_poly.js'
f.write_text("// Généré par poly/outils/index.py — ne pas modifier à la main.\nwindow.QE_POLY = "+json.dumps(o, ensure_ascii=False, indent=1)+";\n")
# liste des PDF dans poly/README.md, entre les deux repères
R = RAC/'poly/README.md'; t = R.read_text(); lig = ['| | Module | Exams | Years | Texte | Original |', '|---|---|---|---|---|---|']
def lien(v): return f"[{v['pages']} p. · {v['mo']:.0f} MB]({v['file'].removeprefix('poly/')})" if v else 'soon'
for k, L in sorted(o.items(), key=lambda x: -int(x[0][1:])):
    for i, e in enumerate(L):
        v = e['versions']; lig.append(f"| {'**'+k.upper()+'**' if not i else ''} | {e['nom']} | {e.get('sessions', '')} | {e.get('de', '')}–{e.get('a', '')} | {lien(v.get('texte'))} | {lien(v.get('original'))} |")
V = [v for L in o.values() for e in L for v in e['versions'].values()]
lig += ['', f"{len(V)} PDFs, {sum(e.get('sessions', 0) for L in o.values() for e in L)} exams, {sum(v['mo'] for v in V):.0f} MB."]
t, n = re.subn(r'(<!-- liste:début[^\n]*-->\n).*?(<!-- liste:fin -->)', lambda m: m[1]+'\n'.join(lig)+'\n'+m[2], t, flags=re.S); assert n == 1, 'repères absents de poly/README.md'
R.write_text(t)
print(f.relative_to(RAC), {k: [len(e['versions']) for e in v] for k, v in o.items()})
