import json, re, unicodedata
T = json.load(open('tree.json')); L = json.load(open('lessons.json'))
# Extra crawls: a path starting with one of these names is looked up in that tree
# (HUB-S10 = the S10 folder of the FMPM drives hub; see README).
EXTRA = {'HUB-S10': 'tree-s10.json'}
_trees = {}
def find(path, n=None):
    if n is None:
        if path[0] in EXTRA:
            if path[0] not in _trees: _trees[path[0]] = json.load(open(EXTRA[path[0]]))
            return find(path[1:], _trees[path[0]])
        n = T
    for x in n:
        if x['t'] == path[0]: return x if len(path) == 1 else find(path[1:], x.get('kids') or [])
    raise KeyError(path)
# module → course folders (newest first); recordings listed separately
MOD = {
 's5-anatomie-pathologique': [['3A','S5 24-25','Anapath']],
 's5-parasito-maladie-infectieuse': [['3A','S5 24-25','Parasito-Maladies infectieuses']],
 's5-pharmacologie': [['3A','S5 24-25','Pharmaco']],
 's5-radiologie': [['3A','S5 24-25','Radio']],
 's6-cardio-ccv': [['3A','S6 24-25','Patho cardiaque']],
 's6-gastro-viscerale': [['3A','S6 24-25','Patho digestive']],
 's6-pneumo-chir-thoracique': [['3A','S6 24-25','Patho respiratoire']],
 's7-glandes-endocrines-revetement': [['4A','S7 25-26','Dermato - Endocrino'], ['4A','S7 24-25','Nouveaux cours','Endocrino-dermatologie']],
 's7-hematologie-oncologie': [['4A','S7 25-26','Hémato - Oncologie'], ['4A','S7 24-25','Nouveaux cours','Hemato-oncologie']],
 's7-maladie-enfant': [['4A','S7 25-26',"Maladies de l'enfant"], ['4A','S7 24-25','Nouveaux cours','Maladies de l_enfant'], ['4A','S7 24-25','Anciens cours','Maladies de l_enfant']],
 's7-neuro-neurochir': [['4A','S7 25-26','Neuro - Neurochirurgie'], ['4A','S7 24-25','Nouveaux cours','Neuro-neurochir']],
 's8-anapath-2': [['4A','S8 25-26','Anapath'], ['4A','S8 24-25','Anapath']],
 's8-appareil-locomoteur': [['4A','S8 25-26','Appareil locomoteur'], ['4A','S8 24-25','Appareil locomoteur']],
 's8-immuno-genetique-med-interne': [['4A','S8 25-26','Immuno-genetique-maladie de systeme'], ['4A','S8 24-25','Immuno-Génétique-Maladies de syst']],
 's9-gyneco-obstetricale': [['5A','Gyneco- obstérique'], ['5A','s9 25-26','Gyneco-Obstérique']],
 's9-orl-ophtalmo-maxillo': [['5A','ORL - Maxillo - Ophtalmo'], ['5A','s9 25-26','ORL-Maxillo-Ophtalmo']],
 's9-sante-mentale': [['5A','Santé mentale'], ['5A','s9 25-26','Santé mentale']],
 's9-urgence-rea-soins-palliatifs': [['5A','Urgence - Réa - soins palliative'], ['5A','s9 25-26','Ugrence-Réa - Soins palliatifs - Chir plastique']],
 's10-nephro-uro': [['HUB-S10','S10 25-26','Néphro-Urologie'], ['HUB-S10','s10 aio','s10 24-25','Cours S10 (2024-2025)','urologie-nephrologie']],
 's10-sante-publique': [['HUB-S10','S10 25-26','Santé publique'], ['HUB-S10','s10 aio','s10 24-25','Cours S10 (2024-2025)','santé publique']],
 's10-med-legal-ethique': [['HUB-S10','S10 25-26','Méd légale - Ethique - Med de travail'], ['HUB-S10','s10 aio','s10 24-25','Cours S10 (2024-2025)','médecine légale -éthique-médecine de travail']],
 's10-synthese-therapeutique': [['HUB-S10','S10 25-26','Synthèse thérapeutique'], ['HUB-S10','s10 aio','s10 24-25','Cours S10 (2024-2025)','synthèse thérapeutique']],
}
def fix(s):
    s = unicodedata.normalize('NFC', s).replace('\ufe0f', '')
    try:
        if 'Ã' in s or 'â€' in s: return s.encode('latin-1').decode('utf-8')
    except Exception: pass
    return s
def deacc(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
STOP = set('le la les de des du d l et en a au aux un une sur par pour chez dans cours cour pr prof fmpm annee eme 5e 4e 3e 4eme 5eme sp med fin def copie partie part version pdf pptx ppt key docx doc mp4 wmv final new nouveau updated teams sonorise sonorisee cours s9 s8 s7 s6 s5'.split())
ABBR = {'pid':'maladies inflammatoires pelvis','hrp':'hematome retro placentaire','map':'menace accouchement premature','mfiu':'mort foetale intra uterine','rcf':'rythme cardiaque foetal','afm':'allo immunisation foeto maternelle','la':'liquide amniotique','cpn':'suivi grossesse consultations prenatales','rciu':'retard croissance intra uterin','geu':'grossesse extra uterine','sua':'saignements uterins','ira':'insuffisance renale aigue','irc':'insuffisance renale chronique','sca':'syndrome coronarien aigu','avc':'accident vasculaire cerebral','hta':'hypertension arterielle','htap':'hypertension arterielle pulmonaire','aomi':'arteriopathie obliterante membres inferieurs','aaa':'anevrisme aorte abdominale','tvp':'thrombose veineuse profonde','ep':'embolie pulmonaire','bpco':'bronchopneumopathie chronique obstructive','tca':'troubles conduites alimentaires','toc':'trouble obsessionnel compulsif','tag':'trouble anxieux generalise','tdah':'trouble deficit attention hyperactivite','tsa':'trouble spectre autisme','ptsd':'stress post traumatique','sdra':'syndrome detresse respiratoire aigue','acr':'arret cardiaque','lnh':'lymphome non hodgkinien','lmc':'leucemie myeloide chronique','lla':'leucemie aigue','lam':'leucemie aigue','mici':'maladies inflammatoires chroniques intestin','rgo':'reflux gastro oesophagien','vih':'vih sida','tb':'tuberculose','pr':'','lupus':'lupus erythemateux systemique','les':'','sapl':'syndrome anti phospholipides','ai':'auto immunite','mai':'maladies auto immunes','hs':'hypersensibilite','ccv':'','orl':'','cci':'','upm':'','onn':'occlusion neonatale','eeg':'electroencephalogramme','pti':'purpura thrombopenique immunologique','hpb':'hypertrophie benigne prostate','dt':'delirium tremens','cpv':'canal peritoneo vaginal','iia':'invagination intestinale aigue','shp':'stenose hypertrophique pylore'}
def toks(s):
    s = deacc(fix(s)).lower()
    s = re.sub(r'\.(pdf|pptx?|key|docx?|mp4|wmv|m4a|mp3)$', '', s)
    s = re.sub(r"[^a-z0-9]+", ' ', s)
    out = []
    for w in s.split():
        if w.isdigit() or len(w) < 2: continue
        if w in ABBR: out += ABBR[w].split(); continue
        if w in STOP: continue
        out.append(w)
    SYN = {'mammaire': 'sein', 'mammair': 'sein', 'ovarien': 'ovaire', 'ovarienn': 'ovaire', 'genitaux': 'genital', 'genetal': 'genital', 'tubeculose': 'tuberculose', 'retroplacentaire': 'retro placentaire'}
    res = []
    for w in out:
        w = re.sub(r'(s|x|e|es|ies)$', '', w) if len(w) > 4 else w
        res += SYN.get(w, w).split()
    return res
def files(node, path):
    out = []
    for x in node.get('kids', []):
        if 'kids' in x: out += files(x, path + [fix(x['t'])])
        elif 'href' in x: out.append({'t': fix(x['t']), 'href': x['href'], 'path': path})
    return out
import math
def lev(a, b):
    if abs(len(a) - len(b)) > 2: return 9
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1): cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]
def near(x, y):
    if len(x) > 4 and len(y) > 4 and (x.startswith(y[:5]) or y.startswith(x[:5])): return True
    return len(x) >= 6 and len(y) >= 6 and lev(x, y) <= 2
def score(lt, ft, W):
    a, b = list(dict.fromkeys(lt)), set(ft)
    if not a or not b: return 0
    tot = sum(W.get(x, 1) for x in a)
    hit = sum(W.get(x, 1) * (1 if x in b else 0.6 if any(near(x, y) for y in b) else 0) for x in a)
    return hit / tot
REPORT = {}
for slug, paths in MOD.items():
    info = L[slug]; fs = []
    for p in paths:
        node = find(p); fs += [dict(f, src=' / '.join(p)) for f in files(node, [])]
    docs = [f for f in fs if not re.search(r'\.(mp4|wmv|m4a|mp3|jpe?g|png)$', f['t'], re.I)]
    # rarity weights over this module's cours names + file names
    docs_t = [toks(f['t']) for f in docs]; les_t = [toks(l) for l in info['lessons']]
    df = {}
    for ts in docs_t + les_t:
        for w in set(ts): df[w] = df.get(w, 0) + 1
    N = len(docs_t) + len(les_t)
    W = {w: math.log(1 + N / c) for w, c in df.items()}
    rows = []
    for i, les in enumerate(info['lessons']):
        lt = les_t[i]
        lj = ''.join(lt)
        def sc(k):
            v = score(lt, docs_t[k], W)
            if len(lj) >= 8 and lj in ''.join(docs_t[k]): v = max(v, 1.0)   # "retro placentaire" in "retroplacentaire"
            return v
        cands = sorted(((sc(k), docs[k]) for k in range(len(docs))), key=lambda x: -x[0])
        best = cands[0][0] if cands else 0
        keep, seen = [], set()
        for sc, f in cands:
            if sc < max(0.55, best - 0.2): break
            key = re.sub(r'[^a-z]', '', deacc(f['t']).lower().rsplit('.', 1)[0])[:30]
            if key in seen: continue
            seen.add(key); keep.append((round(sc, 2), f))
            if len(keep) == 3: break
        rows.append({'i': i, 'cours': les, 'group': info['groups'][info['lessonGroup'][i]], 'm': [{'s': s, 't': f['t'], 'href': f['href'], 'prof': ' / '.join(f['path']), 'src': f['src']} for s, f in keep]})
    REPORT[slug] = {'docs': len(docs), 'rows': rows}
json.dump(REPORT, open('auto.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
tot = sum(len(r['rows']) for r in REPORT.values()); hit = sum(1 for r in REPORT.values() for x in r['rows'] if x['m'])
print(f'cours with ≥1 candidate: {hit}/{tot}')
for slug, r in REPORT.items():
    print(f"{slug:36} docs {r['docs']:3}  matched {sum(1 for x in r['rows'] if x['m']):3}/{len(r['rows'])}")
