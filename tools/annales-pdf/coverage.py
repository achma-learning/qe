import json,re,pymupdf as fitz
from config import *
R=json.load(open('repo.json'))
rx=re.compile(r'(\d\d)/(N|R1|R2|R|E1|E2|E)/(\d+)(?:\s*(?:à|-|–)\s*(\d+))?')
for m in ["orl","gyn","psy","urg"]:
    d=fitz.open(f"../pdfs/{m}.pdf")
    codes=set()
    for p in d:
        t=p.get_text()
        for a,b,c,e in rx.findall(t):
            lo=int(c); hi=int(e) if e else lo
            for k in range(lo,hi+1): codes.add(f"{a}/{b}/{k}")
    qs=R[SLUG[m]]['questions']
    inv={v:k for k,v in CODES[m].items()}
    missing={}
    for q in qs:
        if q['exam'] in inv:
            code=f"{inv[q['exam']]}/{q['qn']}"
            if code not in codes: missing.setdefault(q['exam'],[]).append(q['qn'])
    unknown=[c for c in codes if c.rsplit('/',1)[0] not in CODES[m]]
    print(m,len(codes),"missing:",{k:(len(v),v[:15]) for k,v in missing.items()},"unknown:",sorted(unknown)[:10])
