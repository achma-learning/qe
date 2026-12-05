# Final assembly: base pages + reflowed cours (2026 merged at the top) + update page + grids; links, TOC, footers.
import pymupdf as fitz, json, re, sys
import assemble, draw
assemble.put=draw.put            # avoid font-name clashes with embedded source pages
from assemble import Pg, spans, inset, header_model, stamp, hdr_link, pill, comp_layout, UPD_AFTER, SOMMAIRE, H, tw, I2C, sstyle, COVER_NUM
from reflow import *
from test_reflow import defaults_for
from fix_assign import FIX
S=json.load(open('structure.json')); N=json.load(open('new.json'))
put=draw.put
def make_stamp(m,src):
    if m!='urg': return None
    for pn in range(len(src.doc)):
        p=src.doc[pn]
        for s in [s for b in p.get_text("dict")['blocks'] for l in b.get('lines',[]) for s in l['spans']]:
            if s['text'].strip()=='ANNULÉE':
                tb=fitz.Rect(s['bbox']); cy=(tb.y0+tb.y1)/2
                ds=[fitz.Rect(d['rect']) for d in p.get_drawings() if fitz.Rect(d['rect']).intersects(tb+(-3,-3,3,3)) and d['rect'].width<120]
                r=tb
                for d in ds: r|=d
                r=r+(-1.5,-1.5,1.5,1.5)
                cx0=40.0 if tb.x0<297 else 306.3
                def st(page,x0,ycen,r=r,cx0=cx0,cy=cy,pn=pn):
                    dx=x0-cx0; dy=ycen-cy
                    page.show_pdf_page(r+(dx,dy,dx,dy),src.doc,pn,clip=r)
                return st
def build(m):
    base=fitz.open(f'base_{m}.pdf'); src=Src(fitz.open(f'base_{m}.pdf'))
    comp,rng=comp_layout(m); cours=S[m]; n0=len(base)
    dfl=defaults_for(m,base); stp=make_stamp(m,src)
    rf=fitz.open(); R={}
    byc={}
    for q in N[m]: byc.setdefault(FIX.get((m,q['code']),q['cours']),[]).append(q)
    for ci in sorted(byc):
        c=cours[ci]
        r=reflow_cours(m,base,src,c,byc[ci],rf,dfl,cours[28] if (m,ci)==('orl',27) else None,stp)
        r['new26']=sum(1 for q in byc[ci] if not q.get('missing')); R[ci]=r
        print(f"  {m} {ci:2d} {c['title'][:34]:34s} {c['end']-c['start']+1:2d}->{len(r['pages']):2d} p  {r['total']} q (+{len(byc[ci])})")
    merged={}
    for ci in R:
        for p in range(cours[ci]['start']-1,cours[ci]['end']): merged[p]=ci
    # ---- sequence
    seq=[]
    for i in range(n0):
        if m=="orl" and i==132 and 'GRID26/N' in rng: seq+=[('c',p,'GRID26/N') for p in rng['GRID26/N']]
        if i in merged:
            ci=merged[i]
            if i==cours[ci]['start']-1: seq+=[('r',p,ci) for p in R[ci]['pages']]
        else: seq.append(('s',i))
        if i+1==UPD_AFTER[m]: seq+=[('c',p,'UPD') for p in rng['UPD']]
    for g in [k for k in rng if k.startswith('GRID') and not (m=='orl' and k=='GRID26/N')]:
        seq+=[('c',p,g) for p in rng[g]]
    Nn=len(seq)
    o2n={x[1]:k for k,x in enumerate(seq) if x[0]=='s'}
    cstart={}
    for k,x in enumerate(seq):
        if x[0]=='r' and x[2] not in cstart: cstart[x[2]]=k
    def newpage_of(i):      # original 0-based page -> new 0-based
        if i in o2n: return o2n[i]
        return cstart[merged[i]]
    def start_of(ci):
        c=cours[ci]
        return cstart[ci] if ci in cstart else (o2n[c['start']-1] if c['start'] else None)
    lab_first={}
    for k,x in enumerate(seq):
        if x[0]=='c' and x[2] not in lab_first: lab_first[x[2]]=k
    page_cours={}
    for ci,c in enumerate(cours):
        if c['start']:
            for p in range(c['start']-1,c['end']): page_cours[p]=ci
    som0=o2n[SOMMAIRE[m][0]-1]
    # ---- fix kept base pages (footer numbers, page refs, sommaire)
    for i in range(n0):
        if i in merged: continue
        page=base[i]; pg=Pg(page); sp_all=list(spans(page))
        for sp in sp_all:
            t=sp['text']; y=sp['bbox'][1]
            if i>0 and y>790 and re.fullmatch(r'\d+ / \d+',t.strip()):
                pg.replace_span(sp,f"{o2n[i]+1} / {Nn}",'r'); continue
            if i<6 and re.search(r'\(page \d+\)|en page \d+|légende : page \d+',t):
                new=re.sub(r'(page )(\d+)',lambda z:z.group(1)+str(newpage_of(int(z.group(2))-1)+1),t)
                if new!=t: pg.replace_span(sp,new,'l')
        if i+1 in SOMMAIRE[m]:
            for ci,c in enumerate(cours):
                if c['som_page']!=i: continue
                rowsp=[s for s in sp_all if s['bbox'][1]>=c['y0']-2 and s['bbox'][3]<=c['y1']+2]
                st0=start_of(ci)
                for s in rowsp:
                    mm=re.fullmatch(r'p\.\s*(\d+)',s['text'].strip())
                    if mm and st0 is not None: pg.replace_span(s,f"p. {st0+1}",'r')
                cnt=[s for s in rowsp if re.search(r'^\d+( q\.| questions?)?$',s['text'].strip()) and s['bbox'][0]>350]
                cnt=[s for s in cnt if not re.match(r'^\d+$',s['text'].strip()) or m=="urg"]
                ymid=(c['y0']+c['y1'])/2
                if m=="urg":
                    cnt=[s for s in rowsp if re.fullmatch(r'\d+',s['text'].strip()) and 380<s['bbox'][0]<400]
                    ymid=(cnt[0]['bbox'][1]+cnt[0]['bbox'][3])/2 if cnt else ymid
                chip=None
                if ci in R:
                    T=R[ci]['total']
                    for s in cnt[:1]:
                        new=re.sub(r'^\d+',str(T),s['text'].strip())
                        if re.fullmatch(r'\d+ questions?',new): new=f"{T} question{'s' if T>1 else ''}"
                        pg.replace_span(s,new,'r')
                    n=R[ci]['new26']
                    if n:
                        label=f"+{n} · 2026"; w=tw(label,6.4,'b')+10
                        xr=(cnt[0]['bbox'][0]-6-max(0,tw(str(T),cnt[0]['size'],sstyle(cnt[0]))-tw(re.match(r'\d+',cnt[0]['text'].strip()).group(),cnt[0]['size'],sstyle(cnt[0])))) if cnt else 450
                        other=[s for s in rowsp if s not in cnt and s['bbox'][2]<xr and not re.fullmatch(r'p\.\s*\d+',s['text'].strip())]
                        if other:
                            mx=max(s['bbox'][2] for s in other)
                            if xr-w<mx+3: xr=mx+3+w
                        chip=fitz.Rect(xr-w,ymid-5.2,xr,ymid+5.2)
                        def drawchip(p,chip=chip,label=label):
                            p.draw_rect(chip,color=H("#0e9f77"),fill=H("#0e9f77"),radius=0.5,width=0)
                            put(p,(chip.x0+chip.x1)/2,chip.y1-3.2,label,6.4,(1,1,1),'b','c')
                        pg.later(drawchip)
                c['_tgt']=st0
        pg.commit()
    # ---- assemble
    out=fitz.open()
    for x in seq:
        if x[0]=='s': out.insert_pdf(base,from_page=x[1],to_page=x[1],links=False,annots=False)
        elif x[0]=='r': out.insert_pdf(rf,from_page=x[1],to_page=x[1],links=False,annots=False)
        else: out.insert_pdf(comp,from_page=x[1],to_page=x[1],links=False,annots=False)
    model=header_model(base,m)
    for k,x in enumerate(seq):
        p=out[k]
        if x[0]=='r':
            stamp(p,m,model,cours[x[2]]['title'],k+1,Nn)
            hdr_link(p,model,cstart[x[2]])
        elif x[0]=='c':
            lab=x[2]
            right="Mise à jour 2026" if lab=='UPD' else "Grille de correction "+lab[4:]
            stamp(p,m,model,right,k+1,Nn)
        elif x[1] in page_cours:
            c=cours[page_cours[x[1]]]
            if c['start']: hdr_link(p,model,o2n[c['start']-1])
        if k!=0 and not (x[0]=='s' and x[1]+1 in SOMMAIRE[m]): pill(p,m,som0)
    for ci,c in enumerate(cours):
        p=out[o2n[c['som_page']]]
        row=fitz.Rect(40,c['y0']-3,556,c['y1']+3)
        if m=="urg": row=fitz.Rect(40,c['y0']-4,556,c['y1']+4)
        tgt=start_of(ci)
        if tgt is not None: p.insert_link({'kind':fitz.LINK_GOTO,'from':row,'page':tgt})
    # ---- TOC
    newtoc=[]; ins=False
    for lvl,title,pg_ in base.get_toc():
        np_=newpage_of(pg_-1)+1
        if not ins and np_>lab_first['UPD']+1:
            newtoc.append([1,"Mise à jour 2026 (nouveautés, navigation)",lab_first['UPD']+1]); ins=True
        newtoc.append([lvl,title,np_])
    for g in sorted([g for g in lab_first if g.startswith('GRID')],key=lambda g:lab_first[g]):
        pos=max([k for k,t in enumerate(newtoc) if t[2]<=lab_first[g]+1] or [len(newtoc)-1])
        newtoc.insert(pos+1,[1,f"Grille de correction {g[4:]} (édition 2026)",lab_first[g]+1])
    for k in range(1,len(newtoc)):
        if newtoc[k][0]>newtoc[k-1][0]+1: newtoc[k][0]=newtoc[k-1][0]+1
    newtoc[0][0]=1
    out.set_toc(newtoc)
    out.set_metadata({**base.metadata,"title":(base.metadata.get('title') or '').replace('2025','2026').replace(' — édition 2026','')+" — édition 2026","producer":"pymupdf"})
    json.dump({str(k):v for k,v in o2n.items()},open(f'map_{m}.json','w'))
    json.dump({str(ci):dict(start=cstart[ci],total=R[ci]['total'],new=R[ci]['new26'],pages=len(R[ci]['pages'])) for ci in R},open(f'merge_{m}.json','w'))
    print(m,"pages",n0,"->",Nn)
    return out
if __name__=="__main__":
    for m in (sys.argv[1:] or ["orl","gyn","psy","urg"]):
        out=build(m)
        out.save(f"out_{m}.pdf",garbage=4,deflate=True,deflate_fonts=True)
