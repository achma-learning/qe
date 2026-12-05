import json,re,html
from collections import defaultdict
from config import *
from fix_assign import FIX
S=json.load(open('structure.json')); N=json.load(open('new.json')); R=json.load(open('repo.json'))
NAVY={"orl":"#14304f","gyn":"#11284b","psy":"#143050","urg":"#14304f"}
BLUE=("#1d6fd8","#eef4fd","#bfd6f5"); GREEN=("#0e9f77","#ecf8f3","#b5e3d3"); ORANGE=("#e07b12","#fef3e5","#f6d3a8")
MAG=("#c0307a","#fdecf4","#f1bad6"); GBLUE=("#1f6fd6","#eaf2fd","#b9d3f4")
GYN_D={0:'g',1:'g',2:'g',4:'g',8:'g',10:'g',12:'g',13:'g',14:'g',15:'g',16:'g',20:'g',31:'g',40:'g',43:'g',44:'g'}
def disc(m,i):
    if m=="orl": return ("ORL",BLUE) if i<=13 else (("Chirurgie maxillo-faciale",GREEN) if i<=22 else ("Ophtalmologie",ORANGE))
    if m=="urg": return ("Urgences-Réanimation",BLUE) if i<=17 else (("Soins palliatifs",ORANGE) if i<=22 else ("Chirurgie plastique",GREEN))
    if m=="gyn": return ("Gynécologie",MAG) if GYN_D.get(i)=='g' else ("Obstétrique",GBLUE)
    return ("Santé mentale",GREEN)
MODNAME={"orl":"ORL – Ophtalmologie – Chirurgie maxillo-faciale","gyn":"Gynécologie – Obstétrique","psy":"Santé mentale","urg":"Urgences-Réanimation · Soins palliatifs · Chirurgie plastique"}
NEWLBL={"26/N":"Session Normale 2026","25/R":"Session de Rattrapage 2025"}
e=lambda s: html.escape(s or "")
RED=re.compile(r"(\b(?:sauf|SAUF|fausses?|FAUSSES?|inexactes?|INEXACTES?|n['’]est pas|ne sont pas|INCORRECTES?|incorrectes?)\b)")
def stem_html(t):
    t=e(t).replace("\n","<br>")
    return RED.sub(r'<span class="red">\1</span>',t)
SPLIT=re.compile(r'(?<=[.!?»)])\s*(?=[A-ZÉÈÀÂÎÔÛÇ][a-zéèàâêîôûç’\' ])')
def split_case(t):
    t=t.strip()
    parts=SPLIT.split(t.replace("\n"," "))
    if len(parts)>=2 and (parts[-1].rstrip().endswith(("?",":")) ):
        vign=" ".join(parts[:-1]).strip(); q=parts[-1].strip()
        if len(vign)>=90: return vign,q
    return None,t
def dupchips(q):
    return ""
def build(m):
    cours=S[m]; base_n=[len(c['codes']) for c in cours]
    # count of questions displayed per cours in original = number of cards; approximate via sommaire count
    qcount=[]
    for c in cours:
        mm=re.search(r'(\d+)\s*(q\.|questions)',c['raw']); qcount.append(int(mm.group(1)) if mm else 0)
    blocks=defaultdict(list)
    for q in N[m]:
        ci=FIX.get((m,q['code']),q['cours'])
        q['cours']=ci; blocks[ci].append(q)
    order={"26/N":0,"25/R":1}
    for ci in blocks: blocks[ci].sort(key=lambda q:(order.get(q['code'].rsplit('/',1)[0],2),int(q['code'].rsplit('/',1)[1])))
    out=[]; meta=[]
    for ci in sorted(blocks):
        qs=blocks[ci]; c=cours[ci]; dname,(acc,tint,bord)=disc(m,ci)
        start=qcount[ci]
        sess=sorted(set(q['code'].rsplit('/',1)[0] for q in qs if not q.get('missing')),key=lambda s:order.get(s,9))
        nmiss=sum(1 for q in qs if q.get('missing'))
        sub=" + ".join(NEWLBL[s] for s in sess)
        if nmiss: sub+=(" · " if sub else "")+f"{nmiss} question{'s' if nmiss>1 else ''} absente{'s' if nmiss>1 else ''} de l'édition précédente"
        h=[f'<section class="blk" style="--acc:{acc};--tint:{tint};--bord:{bord}">',
           f'<div class="mark">§BLK{ci}§</div>',
           f'<div class="hero"><div class="ribbon">NOUVEAU · ÉDITION 2026</div>'
           f'<div class="ht">Complément 2026 — {e(c["title"])}</div>'
           f'<div class="hs">{e(dname)} · {e(sub)}</div>'
           f'<div class="hn"><b>{len(qs)}</b> question{"s" if len(qs)>1 else ""} ajoutée{"s" if len(qs)>1 else ""} · numérotation à la suite du cours (Q{start+1} → Q{start+len(qs)})</div>'
           f'<div class="hb"><span class="btn" id="back">↩ Début du cours</span><span class="btn">⌂ Sommaire</span></div></div>']
        # group by case
        i=0; num=start
        rows=[]
        while i<len(qs):
            q=qs[i]
            grp=[q]
            if q.get('case'):
                while i+len(grp)<len(qs) and qs[i+len(grp)].get('case')==q['case']: grp.append(qs[i+len(grp)])
            if len(grp)>1 or (q.get('case') and len(grp)==1 and split_case(q['text'])[0]):
                vign,first=split_case(grp[0]['text'])
                c0=grp[0]['code']; c1=grp[-1]['code'].rsplit('/',1)[1]
                rng=f"({c0}{' à '+c1 if len(grp)>1 else ''})"
                if vign: h.append(f'<div class="case"><b>Cas clinique {e(rng)} :</b> {stem_html(vign)}</div>')
                for k,g in enumerate(grp):
                    num+=1; rows.append((num,g))
                    h.append(card(num,g,first if (k==0 and vign) else g['text']))
            else:
                num+=1; rows.append((num,q))
                vign,first=split_case(q['text'])
                if vign and len(vign)>160:
                    h.append(f'<div class="case"><b>Énoncé ({e(q["code"])}) :</b> {stem_html(vign)}</div>')
                    h.append(card(num,q,first))
                else: h.append(card(num,q,q['text']))
            i+=len(grp)
        h.append(corr_table(m,rows,c['title']))
        h.append('</section>')
        out.append("\n".join(h)); meta.append(dict(cours=ci,n=len(qs),first=start+1,codes=[q['code'] for q in qs]))
    return out,meta
def card(num,q,text):
    chips=""
    d=q.get('dups') or []
    if d:
        chips=f'<div class="dup">↻ Déjà posée (ou très proche) : {" · ".join(e(x) for x in d[:6])}{" …" if len(d)>6 else ""}</div>'
    if q.get('missing'): chips+='<div class="miss">Question absente de l\'édition précédente</div>'
    if q.get('annulled'): chips+='<div class="ann">Annulée</div>'
    opts="".join(f'<li><span class="L">{e(o["letter"])}</span><span>{stem_html(o["text"])}</span></li>' for o in q['options'])
    return (f'<div class="card"><div class="num">{num}</div><div class="body">'
            f'<div class="stem"><span class="st">{stem_html(text)}</span><span class="code">({e(q["code"])})</span></div>'
            f'<ul class="opts">{opts}</ul>{chips}</div></div>')
def pastilles(q,style):
    corr=set(q.get('correct') or [])
    if q.get('annulled') or not corr:
        return '<span class="ann2">Annulée</span>' if q.get('annulled') else '<span class="nd">non disponible</span>'
    letters=[o['letter'] for o in q['options']] or list("ABCDE")
    if style=="text": s="".join(sorted(corr))
    else: s="".join(f'<span class="p{" on" if L in corr else ""}">{L}</span>' for L in letters)
    if q.get('isProbable'): s+='<span class="prob" title="correction probable">≈</span>'
    alts=q.get('alts')
    return s
def corr_table(m,rows,title):
    style="text" if m=="psy" else "past"
    half=(len(rows)+1)//2
    L=rows[:half]; Rr=rows[half:]
    def tr(r):
        if not r: return '<td class="q"></td><td class="c"></td>'
        n,q=r; return f'<td class="q"><b>Q{n}</b> <span class="cd">({e(q["code"])})</span></td><td class="c">{pastilles(q,style)}</td>'
    body="".join(f'<tr>{tr(L[i])}{tr(Rr[i] if i<len(Rr) else None)}</tr>' for i in range(half))
    return (f'<div class="ctab"><div class="cth"><span>Tableau de correction — Complément 2026</span><span class="ctn">{e(title)} · {len(rows)} question{"s" if len(rows)>1 else ""}</span></div>'
            f'<table><thead><tr><th>Question</th><th>Correction</th><th>Question</th><th>Correction</th></tr></thead><tbody>{body}</tbody></table>'
            f'<div class="cnote">Code (année / session / n° dans l\'épreuve) · grille : correction officielle de la session · ≈ correction probable.</div></div>')
CSS=open('comp.css').read()
def grid_page(m,code,exam,title,note):
    qs=[q for q in R[SLUG[m]]['questions'] if q['exam']==exam]
    def rowh(q):
        corr=set(q.get('correct') or [])
        cells="".join(f'<td><span class="bx{" x" if L in corr else ""}">{"✕" if L in corr else ""}</span></td>' for L in "ABCDE")
        ans="Annulée" if q.get('annulled') else ("".join(sorted(corr)) or "—")
        if q.get('isProbable'): ans+=" ≈"
        return f'<tr><td class="gq">Q{q["qn"]}</td>{cells}<td class="ga">{ans}</td></tr>'
    half=(len(qs)+1)//2
    th='<tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th><th class="ga">Réponses</th></tr>'
    t1="".join(rowh(q) for q in qs[:half]); t2="".join(rowh(q) for q in qs[half:])
    return (f'<section class="grid"><div class="mark">§GRID{code}§</div><div class="ghero"><div><div class="ght">Grille de correction — {e(title)}</div>'
            f'<div class="ghs">Code {e(code)} · {len(qs)} questions</div></div><div class="gtag">ÉDITION 2026</div></div>'
            f'<div class="gwrap"><table class="gt">{th}{t1}</table><table class="gt">{th}{t2}</table></div>'
            f'<div class="gnote"><b>Comment lire la grille</b><br>Case cochée (✕) = proposition juste ; la colonne « Réponses » rappelle les lettres justes. {e(note)}</div></section>')
if __name__=="__main__":
    import sys
    allmeta={}
    for m in ["orl","gyn","psy","urg"]:
        blocks,meta=build(m)
        notes=open(f'notes_{m}.html').read() if False else ""
        grids=[]
        for code,exam in NEW[m].items():
            grids.append(grid_page(m,code,exam,NEWLBL[code],"Source : correction officielle publiée de la session (banque QE / e-qe)."))
        if m=="orl":
            for code,exam,t in [("25/R","Rattrapage 2025","Session de Rattrapage 2025"),("24/E","Exceptionnelle Octobre 2024","Session Exceptionnelle Octobre 2024"),("17/N","Mai 2017","Session Mai 2017")]:
                grids.append(grid_page(m,code,exam,t+" (reconstituée)","Grille absente du recueil d'origine, reconstituée à partir de la correction officielle publiée en ligne (banque QE / e-qe) : en cas de doute, se référer à la version originale."))
        from notes import notes
        nc={c:sum(1 for q in N[m] if q['code'].startswith(c+'/') and not q.get('missing')) for c in NEW[m]}; nc['missing']=sum(1 for q in N[m] if q.get('missing'))
        upd=notes(m,meta,nc)
        doc=f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>{CSS}</style></head><body class="m-{m}" style="--navy:{NAVY[m]}">'+upd+"\n".join(blocks)+"\n".join(grids)+'</body></html>'
        open(f'comp_{m}.html','w').write(doc)
        allmeta[m]=meta
        print(m,len(blocks),"blocks",sum(x['n'] for x in meta),"q")
    json.dump(allmeta,open('comp_meta.json','w'),ensure_ascii=False,indent=1)
