#!/usr/bin/env python3
"""Contrôle des 4 recueils : python3 verifie.py <s9|s10> <travail>"""
import sys, re
from build import *
ko = 0
def test(c, *m):
    global ko
    if not c: ko += 1; print('  ÉCHEC', *m)
BR = bruts()
for ed, mod, M in [(t, *x) for t in (0, 1) for x in MODULES.items()]:
    if ed:
        for s in M['sessions']:
            if s['titre'] in ENTETES[mod]: s.update(orig=ENTETES[mod][s['titre']][0], src=None)
    d = pymupdf.open(DOC/(M['fichier'].replace('.pdf', '_Texte.pdf') if ed else M['fichier'])); n = len(d); Q = banque(M['cle']); T = d.get_toc()
    ss = {}; cur = None
    for lv, t, p in T[1:]:
        if lv == 1: cur = ss.setdefault(t, {})
        else: cur['S' if t == 'Sujet' else 'C'] = p
    test(list(ss) == [s['titre'] for s in M['sessions']], 'ordre des sessions')
    att = sorted(p for v in ss.values() for p in v.values()); som = sorted(l['page']+1 for l in d[0].get_links())
    test(att == som, 'boutons du sommaire', set(att) ^ set(som))
    for l in d[0].get_links():   # le numéro imprimé dans le bouton = la page visée
        test(re.findall(r'\d+', d[0].get_textbox(l['from']))[-1:] == [str(l['page']+1)], 'bouton', d[0].get_textbox(l['from']))
    deb = sorted((v['S'], t) for t, v in ss.items())
    for p in range(2, n+1):
        t = [b for a, b in deb if a <= p][-1]; v = ss[t]; tx = d[p-1].get_text(clip=(0, 0, 400, 32))
        test(t in tx, 'bandeau', p, repr(tx)); lk = {l['page']+1 for l in d[p-1].get_links()}
        c = v.get('C') == p; test(('Corrigé' if c else 'Sujet') in tx, 'partie', p)
        test(lk == {1, v['S'] if c else v.get('C', 1)}, 'liens', p, lk); test(f'{p} / {n}' in d[p-1].get_text(), 'folio', p)
    nb = 0; prop = 0
    for s in M['sessions']:
        v = ss[s['titre']]
        if not s['src']:
            fin = v.get('C', n+1); tx = '\n'.join(d[p].get_text() for p in range(v['S']-1, fin-1)); N = nbq(s)
            a = STY[mod][0].format('X')[-1]; nums = [int(x) for x in re.findall(rf'^\s*(\d+)\*?{re.escape(a)}', tx, re.M)]
            manq = [k for k in range(1, N+1) if k not in nums and k not in s.get('trous', ())]; test(not manq, s['titre'], 'questions absentes', manq)
            if s.get('orig'):   # chaque proposition de la banque est imprimée
                # le texte imprimé, sans bandeau ni folio (une proposition peut être coupée par un saut de page)
                pl = re.sub(r'\W', '', '\n'.join(d[p].get_text(clip=(0, 36, 595, 800)) for p in range(v['S']-1, fin-1)))
                for q in Q:
                    if q['exam'] != s['orig'] or q['qn'] > N: continue
                    k = (mod, s['titre'], q['qn'])
                    if k in TABLEAUX or SEM == 's9' and k in FIGURES: continue   # S9 : propositions dans la figure
                    for o in q['options']: prop += 1; test(re.sub(r'\W', '', net(o['text']))[:40] in pl, 'texte perdu', s['titre'], q['qn'], o['text'][:50])
                    for mot in re.findall(r'\w{4,}', net(q['text'])): test(mot in pl, 'énoncé incomplet', s['titre'], q['qn'], mot)
        if s['banque'] and s['corr'] == 'banque':  # croix dessinées dans la grille = banque
            nb += 1; g = grille(mod, s, Q, BR)
            for q in Q:
                if q['exam'] == s['banque'] and g[q['qn']][1] != 'ann': test(g[q['qn']][0] == ''.join(q['correct']), 'grille', s['titre'], q['qn'])
    print(f'{mod}{" texte" if ed else ""} : {n} pages, {len(ss)} sessions, {len(som)} boutons, {nb} grilles banque, {prop} propositions relues, {len(d[0].get_images())} image(s) p.1')
print('OK' if not ko else f'{ko} échec(s)'); sys.exit(bool(ko))
