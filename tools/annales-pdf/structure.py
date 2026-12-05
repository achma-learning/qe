import json,re,pymupdf as fitz
from config import *
from cours import rows
LAST={"orl":132,"gyn":173,"psy":219,"urg":210}
rx=re.compile(r'(\d\d)/(N|R1|R2|R|E1|E2|E)/(\d+)(?:\s*(?:à|-|–)\s*(\d+))?')
def clean_title(m,t):
    t=re.sub(r'\s*p\.\s*\d+','',t)
    t=re.sub(r'^\d+\s+','',t)
    t=re.sub(r'\s+\d+\s*(q\.|questions)?\s*$','',t)
    t=re.sub(r'\s+\d+\s*(q\.|questions)\s*$','',t)
    t=re.sub(r'\s*aucune question.*','',t)
    t=re.sub(r'\s+Prof?\.\s.*$','',t)
    return t.strip()
def structure(m):
    rs=rows(m); d=fitz.open(f"../pdfs/{m}.pdf")
    cours=[]
    for r in rs:
        cours.append(dict(title=clean_title(m,r['text']),start=(r['pages'][0] if r['pages'] else None),som_page=r['page'],y0=r['y0'],y1=r['y1'],raw=r['text']))
    starts=[c['start'] for c in cours if c['start']]
    for c in cours:
        if not c['start']: c['end']=None; continue
        nxt=[s for s in starts if s>c['start']]
        c['end']=(min(nxt)-1) if nxt else LAST[m]
        if c['end']<c['start']: c['end']=c['start']  # e.g. ORL 0 q.
    inv={v:k for k,v in CODES[m].items()}
    for c in cours:
        codes=set()
        if c['start']:
            for pi in range(c['start']-1,c['end']):
                for a,b,x,e in rx.findall(d[pi].get_text()):
                    lo=int(x);hi=int(e) if e else lo
                    for k in range(lo,hi+1): codes.add(f"{a}/{b}/{k}")
        c['codes']=sorted(codes)
    return cours
if __name__=="__main__":
    S={m:structure(m) for m in ["orl","gyn","psy","urg"]}
    json.dump(S,open('structure.json','w'),ensure_ascii=False,indent=0)
    for m,cs in S.items():
        print("==",m,sum(len(c['codes']) for c in cs))
        for i,c in enumerate(cs): print(i,c['start'],c['end'],len(c['codes']),c['title'])
