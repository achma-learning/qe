#!/usr/bin/env python3
"""Contrôle des recueils d'un semestre : python3 verifie.py <s6|s9|s10> <travail> [modules]"""
import sys, re, pypdfium2, pypdfium2.raw as pdfium
from build import *
ko = 0
def test(c, *m):
    global ko
    if not c: ko += 1; print('  ÉCHEC', *m)
def clics(chemin, d):
    """Chaque bouton, sur chaque page : objet lien propre à la page, puis clic au centre avec un second moteur (PDFium)."""
    vus = set(); p2 = pypdfium2.PdfDocument(chemin); nb = 0
    for pg in d:
        t, v = d.xref_get_key(pg.xref, 'Annots'); v = d.xref_object(int(v.split()[0])) if t == 'xref' else v
        ids = {int(x) for x in re.findall(r'(\d+) 0 R', v)}; test(not ids & vus, 'lien partagé entre pages', pg.number+1); vus |= ids
        for x in ids: test(d.xref_get_key(x, 'P')[1] == f'{pg.xref} 0 R', 'lien sans page', pg.number+1)
        b = {w[4]: w for w in pg.get_text('words', clip=(0, 0, 200, 33))} if pg.number else {}; q = p2[pg.number]; h = q.get_height()
        if pg.number: test('Sommaire' in b, 'bouton Sommaire absent', pg.number+1)
        for l in pg.get_links():
            if l['kind'] == pymupdf.LINK_URI: test(pg.number+1 == GUIDE and l['uri'] == validation.FEUILLE, 'lien externe', pg.number+1, l.get('uri')); continue
            r = l['from']; k = pdfium.FPDFLink_GetLinkAtPoint(q, (r.x0+r.x1)/2, h-(r.y0+r.y1)/2); test(k, 'clic sans effet', pg.number+1)
            if k: nb += 1; test(pdfium.FPDFDest_GetDestPageIndex(p2, pdfium.FPDFLink_GetDest(p2, k)) == l['page'], 'mauvaise page', pg.number+1)
        if 'Sommaire' in b:
            w = b['Sommaire']; k = pdfium.FPDFLink_GetLinkAtPoint(q, (w[0]+w[2])/2, h-(w[1]+w[3])/2)
            test(k and pdfium.FPDFDest_GetDestPageIndex(p2, pdfium.FPDFLink_GetDest(p2, k)) == 0, 'Sommaire inactif', pg.number+1)
    return nb
def lit_qr(pg):
    """adresse lue dans le QR code de la page, rendue comme à l'impression (None si OpenCV n'est pas installé)"""
    try: import cv2
    except ImportError: return None
    p = pg.get_pixmap(dpi=200, clip=pymupdf.Rect(400, 560, 595, 842), colorspace='gray')
    return cv2.QRCodeDetector().detectAndDecode(np.frombuffer(p.samples, np.uint8).reshape(p.h, p.stride)[:, :p.w].copy())[0]
BR = bruts()
for ed, mod, M in [(t, *x) for t in (0, 1) for x in MODULES.items() if len(sys.argv) < 4 or x[0] in sys.argv[3:]]:
    if ed:
        for s in M['sessions']:
            if s['titre'] in ENTETES[mod]: s.update(orig=ENTETES[mod][s['titre']][0], src=None)
            elif t := retranscrit(mod, s): s.update(trans=t, src=None)
            test(not s['src'], s['titre'], 'sujet encore en scan')
    f = DOC/(M['fichier'].replace('.pdf', '_Texte.pdf') if ed else M['fichier']); d = pymupdf.open(f); n = len(d); nc = clics(f, d); Q = banque(M['cle']); T = d.get_toc()
    ss = {}; cur = None
    test(T[1] == [1, 'Programme du module', COURS], 'signet du programme'); test(T[2] == [1, 'Guide de validation', GUIDE], 'signet du guide')
    for lv, t, p in T[3:]:
        if lv == 1: cur = ss.setdefault(t, {})
        else: cur['S' if t == 'Sujet' else 'C'] = p
    test(list(ss) == [s['titre'] for s in M['sessions']], 'ordre des sessions')
    att = sorted([COURS, GUIDE]+[p for v in ss.values() for p in v.values()]); som = sorted(l['page']+1 for l in d[0].get_links())
    test(att == som, 'boutons du sommaire', set(att) ^ set(som))
    for l in d[0].get_links():   # le numéro imprimé dans le bouton = la page visée
        test(re.findall(r'\d+', d[0].get_textbox(l['from']))[-1:] == [str(l['page']+1)], 'bouton', d[0].get_textbox(l['from']))
    deb = sorted((v['S'], t) for t, v in ss.items())
    P = d[COURS-1]; tx = re.sub(r'\W', '', P.get_text()); LC = lecons(M['cle'])['lessons']   # page « Programme du module »
    test('Programme du module' in P.get_text(clip=(200, 0, 595, 32)) and {l['page'] for l in P.get_links()} == {0, GUIDE-1}, 'page programme')
    for l in LC: test(re.sub(r'\W', '', l) in tx, 'cours absent du programme', l)
    bas = [w for w in P.get_text('words') if w[3] > 810]; test(len({round(w[3]) for w in bas}) == 1 and not re.search('sessions|classement', ' '.join(w[4] for w in bas)), 'liste des cours trop longue pour la page')
    V = d[GUIDE-1]; tx = V.get_text(); g = validation.GUIDE[SEM][mod]; z = re.sub(r'\s', '', tx)   # page « Guide de validation »
    test('Guide de validation' in V.get_text(clip=(200, 0, 595, 32)) and sorted((l['kind'], l.get('page', -1)) for l in V.get_links()) == sorted([(pymupdf.LINK_GOTO, 0), (pymupdf.LINK_GOTO, COURS-1), (pymupdf.LINK_URI, -1)]), 'page guide', V.get_links())
    for a, k, _ in g.get('el', [('Module entier', 50, 0)])+([('Épreuve entière', 50, 0)] if g.get('el') else []):
        test(re.search(re.escape(re.sub(r'\s', '', a))+rf'\d+{k}\d+à{k}min≈?{validation.seuil(k, 10)[0]}/{k}≈?{validation.seuil(k, 7)[0]}/{k}', z), 'seuils du guide', a, k)
    test(sum(e[1] for e in g.get('el', [(0, 50)])) == 50, 'guide : total des questions'); test(('divisé en' in tx, 'pas divisé en' in tx) == (True, not g.get('el')), 'guide : organisation')
    test(max(w[3] for w in V.get_text('words') if w[1] < 822) < 812, 'guide trop long pour la page')
    qr = lit_qr(V); test(qr in (None, validation.FEUILLE), 'QR code', qr)
    for p in range(GUIDE+1, n+1):
        t = [b for a, b in deb if a <= p][-1]; v = ss[t]; tx = d[p-1].get_text(clip=(200, 0, 595, 32)); bt = d[p-1].get_text(clip=(0, 0, 200, 32))
        test(t in tx, 'bandeau', p, repr(tx)); lk = {l['page']+1 for l in d[p-1].get_links()}
        c = v.get('C') == p; test(('Corrigé' if c else 'Sujet') in tx, 'partie', p); test('C' not in v or ('Sujet' if c else 'Corrigé') in bt, 'bouton de l’autre partie', p)
        test(lk == {1, v['S'] if c else v.get('C', 1)}, 'liens', p, lk); test(f'{p} / {n}' in d[p-1].get_text(), 'folio', p)
    if ed:   # aucune page de questions n'est une image
        for t, v in ss.items():
            for p in range(v['S'], v.get('C', min([x['S'] for x in ss.values() if x['S'] > v['S']]+[n+1]))):
                test(not any(pymupdf.Rect(i['bbox']).get_area() > .5*d[p-1].rect.get_area() for i in d[p-1].get_image_info()), 'page de questions scannée', t, p)
    nb = 0; prop = 0; ret = 0
    for s in M['sessions']:
        v = ss[s['titre']]
        if s.get('trans'):   # sujet retranscrit : chaque ligne du fichier est imprimée, dans l'ordre
            ret += 1; i = 0
            pl = re.sub(r'\W', '', '\n'.join(re.sub(r'\n\s*\d{1,2}\s*$', '', d[p].get_text(clip=(0, 36, 595, 800)).rstrip()) for p in range(v['S']-1, v.get('C', n+1)-1)))
            for b in sujet(s['trans'])[3]:
                for z in ([b[2]]+b[4] if b[0] == 'q' else [b[1]] if b[0] in '@~&' else []):
                    z = re.sub(r'\W', '', net(z)); j = pl.find(z, i); prop += 1; test(j >= 0, 'texte perdu', s['titre'], b[1], z[:60]); i = j+len(z) if j >= 0 else i
        elif not s['src']:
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
    print(f'{mod}{" texte" if ed else ""} : {n} pages, {len(ss)} sessions, {len(som)} boutons, {nb} grilles banque, {ret} sujets retranscrits, {prop} propositions relues, {len(LC)} cours, {nc} clics testés, {len(d[0].get_images())} image(s) p.1, QR {"lu" if qr else "non lu (OpenCV absent)"}')
print('OK' if not ko else f'{ko} échec(s)'); sys.exit(bool(ko))
