import json,html
from config import *
R=json.load(open('repo.json')); S=json.load(open('structure.json'))
e=html.escape
NODISP={"orl":["25/R","24/E","17/R","17/N"],"gyn":["20/R"],"psy":["24/E1","21/R"],"urg":["24/E","18/R"]}
LBL={"orl":{"25/R":"Session de Rattrapage 2025","24/E":"Session Exceptionnelle Octobre 2024","17/R":"Session Juin 2017","17/N":"Session Mai 2017"},
"gyn":{"20/R":"Session Septembre 2020"},"psy":{"24/E1":"Session Exceptionnelle · Octobre 2024","21/R":"2ème Session · 2021"},
"urg":{"24/E":"Session Exceptionnelle Octobre 2024","18/R":"Session de Rattrapage Juin 2018"}}
def status(m,code):
    exam=CODES[m][code]; qs=[q for q in R[SLUG[m]]['questions'] if q['exam']==exam]
    off=sum(1 for q in qs if q.get('correct') and not q.get('isProbable')); pr=sum(1 for q in qs if q.get('correct') and q.get('isProbable'))
    return len(qs),off,pr
def notes(m,meta,newcounts):
    rows=""
    for code in NODISP[m]:
        n,off,pr=status(m,code)
        if off==n: st=f'<span class="ok">complétée ◊ ({off}/{n}, officielle)</span>'
        elif off+pr==n: st=f'<span class="pr">complétée ≈ ({pr}/{n}, probable)</span>'
        elif off+pr>0: st=f'<span class="pr">partielle ≈ ({off+pr}/{n})</span> <span class="no">· reste non disponible</span>'
        else: st='<span class="no">toujours non disponible</span>'
        rows+=f'<tr><td><b>{code}</b></td><td>{e(LBL[m][code])}</td><td>{st}</td></tr>'
    newrows="".join(f'<tr><td><b>{c}</b></td><td>{e({"26/N":"Session Normale 2026","25/R":"Session de Rattrapage 2025"}[c])}</td><td>{"2025-2026" if c=="26/N" else "2024-2025"}</td><td class="ok">officielle</td><td>{newcounts[c]} q.</td></tr>' for c in NEW[m])
    miss=newcounts.get('missing',0)
    lis="".join(f'<li>{e(S[m][x["cours"]]["title"])} — <b>+{x["n"]}</b></li>' for x in meta)
    return f'''<section class="upd" style="--acc:#0e9f77"><div class="mark">§UPD§</div>
<h1>Mise à jour — Édition 2026<small>Ce qui a changé par rapport à l'édition 2017 – 2025 · source : banque de questions QE (FMPM)</small></h1>
<div class="box"><p><b>Navigation :</b> chaque ligne du <b>sommaire est cliquable</b> ; le badge vert <b>+n · 2026</b> indique le nombre de questions 2026 intégrées au cours. Sur chaque page, le bouton <b>⌂ Sommaire</b> (bas de page) ramène au sommaire et le titre du cours (en-tête, à droite) ramène au début du cours. Les signets du PDF reprennent la même structure.</p></div>
<h2>1 · Nouvelles sessions intégrées</h2>
<table class="t"><tr><th>Code</th><th>Session</th><th>Année univ.</th><th>Correction</th><th>Questions</th></tr>{newrows}</table>
<p>Chaque nouvelle question a été rangée dans son cours et <b>placée en tête du cours</b>, dans l'ordre chronologique décroissant des sessions (2026 → 2025 → 2024 …), exactement comme le reste du recueil. La <b>numérotation</b> des questions, des cas cliniques et des <b>tableaux de correction</b> a été mise à jour en conséquence, ainsi que les effectifs (questions, sessions) en tête de chaque cours. La mention <i>« Déjà posée (ou très proche) »</i> sous une question signale une question identique ou très proche d'une session antérieure — ce sont les questions qui « tombent » le plus.{f" {miss} question(s) qui manquaient dans l'édition précédente ont aussi été insérées à leur place chronologique." if miss else ""}</p>
<h2>2 · Corrections complétées</h2>
<table class="t"><tr><th>Code</th><th>Session (grille absente du recueil d'origine)</th><th>Statut dans cette édition</th></tr>{rows}</table>
<p>Dans les tableaux de correction, les cases auparavant « non disponible » sont remplies lorsque la réponse est connue : <b>◊</b> = correction officielle publiée en ligne (banque QE / e-qe) ; <b>≈</b> = correction probable (correction collective ou question identique déjà corrigée). En cas de doute, se référer à la version originale des annales.</p>
<h2>3 · Questions intégrées par cours</h2><ul style="columns:2;column-gap:18pt">{lis}</ul>
<p>Une <b>grille de correction de la session 2026</b> est ajoutée en fin de document (annexe), pour faire l'épreuve en conditions réelles.</p>
</section>'''
