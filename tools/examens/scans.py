"""Nettoyage d'une page scannée pour l'impression N&B.
page(doc,p,rot) -> (octets image, cadre en pt (page entière), (L,H) page)"""
import io, numpy as np, pymupdf
from PIL import Image
from scipy import ndimage as nd

def bilevel(doc, p):
    im = doc[p-1].get_images()
    return bool(im) and sum(i[4] == 1 for i in im) > len(im)/2

def renforce(a, k):
    """page très grise ou piquée (photo froissée, photocopie de photocopie) : l'encre est mesurée par rapport au
    grain qui l'entoure, l'encre pâle est relevée là où le fond est propre. Aucune lettre n'est supprimée."""
    H, W = a.shape; plein = lambda m, o: nd.zoom(m, (H/m.shape[0], W/m.shape[1]), order=o)
    t = a[::2, ::2]
    bg = plein(nd.gaussian_filter(nd.percentile_filter(t, 88, size=int(23*k)|1), 6*k), 1)
    D = nd.gaussian_filter(np.clip(1-a/np.maximum(bg, 40), 0, 1), k)
    L = plein(nd.gaussian_filter(nd.percentile_filter(D[::4, ::4], 55, size=int(17*k)|1), 4*k), 1)      # densité du grain
    u = D[:H//8*8, :W//8*8].reshape(H//8, 8, W//8, 8).max((1, 3))
    hi = plein(nd.gaussian_filter(nd.percentile_filter(u, 90, size=int(15*k)|1), 5*k), 1)                 # noirceur du texte voisin
    g = 1+(np.clip(.62/np.maximum(hi, .12), 1, 3.2)-1)*np.clip(1-L/.12, 0, 1)
    e = np.clip((g*(D-1.15*L)-(.045+.045*np.clip(L/.08, 0, 1)))/(.34*(1-.45*L)), 0, 1)
    ink = e > .25; lab, n = nd.label(ink, np.ones((3, 3)))
    if n:                                        # poussières : très petites taches loin de toute ligne de texte
        ar = np.bincount(lab.ravel()); big = (ar >= 60*k*k)[lab] & ink
        dm = nd.maximum(nd.uniform_filter(big.astype(np.float32), (int(15*k)|1, int(45*k)|1)), lab, np.arange(n+1))
        kill = ((ar < 20*k*k) & (dm < .025)) | ((ar < 50*k*k) & (dm < .008)); kill[0] = False
        e[nd.binary_dilation(kill[lab], iterations=2) & ~nd.binary_dilation(big, iterations=2)] = 0
    return (255*(1-e)).astype(np.float32)

def clean(doc, p, rot=0, dpi=None, masques=(), fort=False, cadre=None):
    bw = not fort and bilevel(doc, p); dpi = dpi or (300 if bw else 200)
    x = doc[p-1].get_pixmap(dpi=dpi, colorspace='gray', alpha=False)
    a = np.frombuffer(x.samples, np.uint8).reshape(x.height, x.stride)[:, :x.width].astype(np.float32)
    if rot: a = np.rot90(a, -rot//90)
    k = dpi/100
    if fort: a = renforce(a, dpi/200)
    elif not bw:                                 # fond gris/ombres -> blanc
        s = a[::4, ::4]
        bg = nd.gaussian_filter(nd.percentile_filter(s, 85, size=int(16*k)|1), 6*k)
        bg = nd.zoom(bg, (a.shape[0]/bg.shape[0], a.shape[1]/bg.shape[1]), order=1)
        r = a/np.maximum(bg, 60)
        a = np.clip((r-.38)/(.90-.38), 0, 1)*255
    for x0, y0, x1, y1 in masques:                # filigranes « Scanned by CamScanner »
        a = a.copy() if not a.flags.writeable else a
        u = dpi/72; a[int(y0*u):int(y1*u)+1, int(x0*u):int(x1*u)+1] = 255
    ink = a < 128
    # masses noires de photocopie : gros aplats (ouverture morphologique) reliés au bord
    q = 4
    h, w = (ink.shape[0]//q)*q, (ink.shape[1]//q)*q
    d = ink[:h, :w].reshape(h//q, q, w//q, q).mean((1, 3))
    solid = nd.binary_opening(d > .75, np.ones(((9 if bw else int(6*k))|1,)*2))
    grown = nd.binary_dilation(solid, iterations=int(5*k)) & (nd.uniform_filter(d, 5) > .22) | solid
    lab, n = nd.label(grown)
    if n:
        H, W = lab.shape; e = int(.06*W); keep = set()
        for i, sl in enumerate(nd.find_objects(lab), 1):
            y, z = sl
            c = (solid[sl] & (lab[sl] == i)).sum()
            if not c: continue
            bord = y.start < .035*H or y.stop > .965*H or z.start < e or z.stop > W-e
            loin = z.start > .8*W or y.start > .8*H or z.stop < .1*W
            if (bord or loin) and c > 150 or c > .015*H*W: keep.add(i)
        m = np.isin(lab, list(keep)); m = nd.binary_dilation(m, iterations=2) & (d > .05) | m
        M = np.zeros_like(ink); M[:h, :w] = np.kron(m, np.ones((q, q), bool))
        a[M] = 255; ink = a < 128
    # points isolés
    lab, n = nd.label(ink, np.ones((3, 3)))
    if n:
        H, W = ink.shape                         # filets de photocopieuse en bordure
        for i, (y, z) in enumerate(nd.find_objects(lab), 1):
            l, t = z.stop-z.start, y.stop-y.start
            if (l > .12*W and t < .012*H and (y.start < .05*H or y.stop > .9*H)) or (l > .12*W and t < .03*H and (y.start < .012*H or y.stop > .988*H)) or \
               ((z.stop < .035*W or z.start > .965*W or y.stop < .015*H or y.start > .985*H) and     # jamais une lettre
                (t > .025*H or l > .08*W or max(l, t) > 7*min(l, t) or z.start < 3 or z.stop > W-3 or y.start < 3 or y.stop > H-3)) or \
               (t > .05*H and l < .03*W and (z.start < .05*W or z.stop > .85*W)):
                a[y, z][lab[y, z] == i] = 255; ink[y, z][lab[y, z] == i] = False
        lab[~ink] = 0
        sz = np.bincount(lab.ravel()); lim = 3.2*k if bw else 1.5*k
        a[(sz < lim)[lab] & ink] = 255; ink = a < 128
    if cadre:                                    # photo d'une fiche : redressée, puis recadrée (fractions de la page redressée)
        x0, y0, x1, y1, *t = cadre
        if t: a = nd.rotate(np.clip(a, 0, 255), t[0], reshape=True, order=1, cval=255)
        h, w = a.shape; a = a[int(y0*h):int(y1*h), int(x0*w):int(x1*w)]
    b = (0, 0, a.shape[1], a.shape[0])           # page entière : mise en page d'origine conservée
    c = a[b[1]:b[3], b[0]:b[2]].astype(np.uint8)
    im = Image.fromarray(c); f = io.BytesIO()
    if bw: im.convert('1', dither=0).save(f, 'TIFF', compression='group4', dpi=(dpi, dpi))
    else: im.save(f, 'JPEG', quality=62, optimize=True)
    u = 72/dpi
    return f.getvalue(), tuple(v*u for v in b), (a.shape[1]*u, a.shape[0]*u)

def filigranes(ocr, W, H, src=None):
    """zones « Scanned by/with CamScanner » repérées par l'OCR, en bas de page"""
    o = []
    for x0, y0, x1, y1, w, *_ in ocr[0].get_text('words'):
        lw = w.lower()
        if y0 > .8*H and ('camsc' in lw or lw.startswith('scann') or 'amscan' in lw): o.append((x0, y0, x1, y1))
    if src is not None:                          # filigrane présent comme vrai texte
        for r in src.search_for('CamScanner'):
            if r.y0 > .8*H: o.append(tuple(r))
    if not o: return []
    x0, y0 = min(b[0] for b in o), min(b[1] for b in o); x1, y1 = max(b[2] for b in o), max(b[3] for b in o)
    if y1-y0 > 40: return []
    return [(max(0, x0-90 if x0 > .5*W else x0-30), y0-4, W, y1+5)]
