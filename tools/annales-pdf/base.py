# Stage A: page-level fixes on the original PDF (same page count): years, cover numbers, filled corrections, legend status.
import pymupdf as fitz, re, json
from assemble import *
def make_base(m):
    src=fitz.open(f"../pdfs/{m}.pdf"); cours=S[m]; n0=len(src)
    page_cours={}
    for ci,c in enumerate(cours):
        if c['start']:
            for p in range(c['start']-1,c['end']): page_cours[p]=ci
    nfilled={}
    for i in range(n0):
        page=src[i]; pg=Pg(page)
        for l in page.get_links(): page.delete_link(l)
        sp_all=list(spans(page))
        for b in page.get_text("rawdict")['blocks']:
            for l in b.get('lines',[]):
                for rs in l['spans']:
                    chars=rs['chars']; t="".join(c['c'] for c in chars)
                    if any(a in t for a,b in SOM_HDR[m]):
                        nt=re.sub(r'(20\d\d\s*–\s*202)5',r'\g<1>6',t)
                        for a,b2 in SOM_HDR[m]: nt=nt.replace(a,b2)
                        rs2=dict(rs); rs2['text']=t; pg.replace_span(rs2,nt,'l'); continue
                    for mm in re.finditer(r'(2\s*0\s*1\s*[67]\s*–\s*2\s*0\s*2\s*)5',t):
                        k0=mm.end()-1; tail=chars[k0:]
                        pg.redact(inset(fitz.Rect(tail[0]['bbox'])|fitz.Rect(tail[-1]['bbox']),0.3))
                        def dr(p,tail=tail,rs=rs):
                            for j,c in enumerate(tail):
                                ch='6' if j==0 else c['c']
                                if ch.strip(): put(p,c['origin'][0],c['origin'][1],ch,rs['size'],I2C(rs['color']),sstyle(rs))
                        pg.later(dr)
        for sp in sp_all:
            t=sp['text']
            if re.search(r'(2\s*0\s*1\s*[67]\s*–\s*2\s*0\s*2\s*)5',t): continue
            if i==0 and t.strip() in COVER_NUM[m] and sp['size']>25:
                pg.replace_span(sp,COVER_NUM[m][t.strip()],'l'); continue
        if i>=4: fill_tables(m,page,pg,page_cours.get(i),nfilled)
        if i+1==LEGEND[m]: legend(m,page,pg,sp_all)
        pg.commit()
    return src,nfilled
if __name__=="__main__":
    import sys
    for m in sys.argv[1:]:
        d,nf=make_base(m); d.save(f'base_{m}.pdf',garbage=3,deflate=True); print(m,nf)
