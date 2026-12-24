#!/usr/bin/env python3
"""Écrit data/_poly.js, la liste lue par la page « Poly d'exam » (poly.html).
usage : python3 tools/examens/index.py
Parcourt les dossiers tools/examens/s*/ ; versions : texte (*_Texte.pdf), original (*.pdf), cours (*_Par-cours.pdf, pas encore produit)."""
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
            f = RAC/f'docs/examens-{d.name}'/M['fichier'].replace('.pdf', suf)
            if not f.exists(): continue
            doc = pymupdf.open(f); T = doc.get_toc()
            e['versions'][v] = {'file': str(f.relative_to(RAC)), 'pages': len(doc), 'mo': round(f.stat().st_size/1e6, 1)}
            if v == 'original':
                an = [int(re.search(r'20\d\d', t)[0]) for n, t, _ in T if n == 1 and re.search(r'20\d\d', t)]
                e.update(sessions=len(an), de=min(an), a=max(an), corriges=sum(n == 2 and t != 'Sujet' for n, t, _ in T))
        if e['versions']: L.append(e)
    if L: o[d.name] = L
f = RAC/'data/_poly.js'
f.write_text("// Généré par tools/examens/index.py — ne pas modifier à la main.\nwindow.QE_POLY = "+json.dumps(o, ensure_ascii=False, indent=1)+";\n")
print(f.relative_to(RAC), {k: [len(e['versions']) for e in v] for k, v in o.items()})
