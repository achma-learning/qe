import pymupdf as fitz, json, re, sys
from config import *
from gen_comp import disc, NAVY
from notes import status
S=json.load(open('structure.json')); META=json.load(open('comp_meta.json')); R=json.load(open('repo.json'))
FD="/usr/share/fonts/truetype/liberation/"
FONTS={'r':FD+"LiberationSans-Regular.ttf",'b':FD+"LiberationSans-Bold.ttf",'i':FD+"LiberationSans-Italic.ttf"}
FO={k:fitz.Font(fontfile=v) for k,v in FONTS.items()}
def H(c): c=c.lstrip('#'); return tuple(int(c[i:i+2],16)/255 for i in (0,2,4))
def I2C(i): return ((i>>16)&255)/255,((i>>8)&255)/255,(i&255)/255
def tw(s,size,st='r'): return FO[st].text_length(s,size)
def put(page,x,y,s,size,color,st='r',align='l'):
    w=tw(s,size,st)
    if align=='r': x-=w
    elif align=='c': x-=w/2
    page.insert_text((x,y),s,fontsize=size,fontname={'r':'LSR','b':'LSB','i':'LSI'}[st],fontfile=FONTS[st],color=color)
    return w
def sstyle(s):
    f=s['font']; return 'b' if 'Bold' in f else ('i' if 'Italic' in f else 'r')
def spans(page):
    for b in page.get_text("dict")['blocks']:
        for l in b.get('lines',[]):
            for s in l['spans']: yield s
def inset(r,dx=0.4,dy=None):
    r=fitz.Rect(r); h=r.height; dy=h*0.25 if dy is None else dy
    return fitz.Rect(r.x0+dx,r.y0+dy,r.x1-dx,r.y1-dy)
class Pg:
    """collect redactions + deferred drawing for one page"""
    def __init__(s,page): s.p=page; s.red=[]; s.ops=[]
    def redact(s,r): s.red.append(fitz.Rect(r))
    def later(s,f): s.ops.append(f)
    def replace_span(s,sp,new,align='l'):
        s.redact(inset(sp['bbox']))
        x=sp['bbox'][2] if align=='r' else sp['origin'][0]
        st=sstyle(sp); size=sp['size']; col=I2C(sp['color']); y=sp['origin'][1]
        s.later(lambda p: put(p,x,y,new,size,col,st,align))
    def commit(s):
        if s.red:
            for r in s.red: s.p.add_redact_annot(r,fill=False)
            s.p.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE,graphics=fitz.PDF_REDACT_LINE_ART_NONE,text=fitz.PDF_REDACT_TEXT_REMOVE)
        for f in s.ops: f(s.p)
CODE=re.compile(r'(\d\d/(?:N|R1|R2|R|E1|E2|E)/\d+)')
UPD_AFTER={"orl":4,"gyn":5,"psy":4,"urg":3}      # 1-based original page after which the update page goes
SOMMAIRE={"orl":[3,4],"gyn":[4,5],"psy":[2,3],"urg":[2,3]}
LEGEND={"orl":4,"gyn":3,"psy":4,"urg":3}
COVER_NUM={"orl":{"700":"750","14":"15"},"gyn":{"800":"850","16":"17"},"psy":{"850":"950","17":"19"},"urg":{"797":"850","16":"17"}}
SOM_HDR={"orl":[("490 questions · 14 sessions","540 questions · 15 sessions")],"psy":[("850 questions · 17 sessions","950 questions · 19 sessions")],"urg":[("797 questions","850 questions")],"gyn":[]}
MARK={"◊":"#19a05a","≈":"#b7791f"}
def repo_q(m,code):
    sess,qn=code.rsplit('/',1); ex=CODES[m].get(sess)
    if not ex: return None
    for q in R[SLUG[m]]['questions']:
        if q['exam']==ex and q['qn']==int(qn): return q
def comp_layout(m):
    d=fitz.open(f'comp_{m}.pdf'); marks=[]
    for i,p in enumerate(d):
        for t in re.findall(r'§(UPD|BLK\d+|GRID\d\d/\w+)§',p.get_text()): marks.append((t,i))
    rng={}
    for k,(t,i) in enumerate(marks):
        j=marks[k+1][1] if k+1<len(marks) else len(d)
        rng[t]=list(range(i,j))
    return d,rng
def build(m):
    src=fitz.open(f"../pdfs/{m}.pdf"); comp,rng=comp_layout(m); cours=S[m]
    n0=len(src)
    after=dict()   # orig 1-based page -> list of comp page lists (inserted after)
    before=dict()
    def add(dct,k,v): dct.setdefault(k,[]).append(v)
    add(after,UPD_AFTER[m],('UPD',rng['UPD']))
    for ci,c in enumerate(cours):
        if f'BLK{ci}' in rng: add(after,c['end'],(f'BLK{ci}',rng[f'BLK{ci}']))
    grids=[k for k in rng if k.startswith('GRID')]
    for g in grids:
        if m=="orl" and g=="GRID26/N": add(before,133,(g,rng[g]))
        else: add(after,n0,(g,rng[g]))
    seq=[]  # ('s',i0) or ('c',i0,label)
    for i in range(1,n0+1):
        for lab,pl in before.get(i,[]): seq+= [('c',p,lab) for p in pl]
        seq.append(('s',i-1))
        for lab,pl in after.get(i,[]): seq+= [('c',p,lab) for p in pl]
    N=len(seq)
    o2n={x[1]:k for k,x in enumerate(seq) if x[0]=='s'}       # 0-based
    lab_first={}
    for k,x in enumerate(seq):
        if x[0]=='c' and x[2] not in lab_first: lab_first[x[2]]=k
    page_cours={}
    for ci,c in enumerate(cours):
        if c['start']:
            for p in range(c['start']-1,c['end']): page_cours[p]=ci
    som0=o2n[SOMMAIRE[m][0]-1]
    # ---------- fix original pages ----------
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
            t=sp['text']; y=sp['bbox'][1]
            # page number in footer
            if i>0 and y>790 and re.fullmatch(r'\d+ / \d+',t.strip()):
                pg.replace_span(sp,f"{o2n[i]+1} / {N}",'r'); continue
            # year range 2025 -> 2026 (also letter-spaced)
            if re.search(r'(2\s*0\s*1\s*[67]\s*–\s*2\s*0\s*2\s*)5',t): continue
            if i==0 and t.strip() in COVER_NUM[m] and sp['size']>25:
                pg.replace_span(sp,COVER_NUM[m][t.strip()],'l'); continue
            # references to pages in sommaire / legend / intro pages
            if i<6 and re.search(r'\(page \d+\)|en page \d+|légende : page \d+',t):
                new=re.sub(r'(page )(\d+)',lambda z:z.group(1)+str(o2n[int(z.group(2))-1]+1),t)
                if new!=t: pg.replace_span(sp,new,'l')
        # ---- sommaire ----
        if i+1 in SOMMAIRE[m]:
            for ci,c in enumerate(cours):
                if c['som_page']!=i: continue
                rowsp=[s for s in sp_all if s['bbox'][1]>=c['y0']-2 and s['bbox'][3]<=c['y1']+2]
                for s in rowsp:
                    mm=re.fullmatch(r'p\.\s*(\d+)',s['text'].strip())
                    if mm: pg.replace_span(s,f"p. {o2n[int(mm.group(1))-1]+1}",'r')
                cnt=[s for s in rowsp if re.search(r'^\d+( q\.| questions)?$',s['text'].strip()) and s['bbox'][0]>350]
                cnt=[s for s in cnt if not re.match(r'^\d+$',s['text'].strip()) or m=="urg"]
                ymid=(c['y0']+c['y1'])/2
                if m=="urg":
                    # urg rows are 2-line (title+prof) ; count column at x~386
                    cnt=[s for s in rowsp if re.fullmatch(r'\d+',s['text'].strip()) and 380<s['bbox'][0]<400]
                    ymid=(cnt[0]['bbox'][1]+cnt[0]['bbox'][3])/2 if cnt else ymid
                blk=f'BLK{ci}'
                tgt=o2n[c['start']-1] if c['start'] else None
                chip=None
                if blk in lab_first:
                    n=next(x['n'] for x in META[m] if x['cours']==ci)
                    label=f"+{n} · 2026"; w=tw(label,6.4,'b')+10
                    xr=(cnt[0]['bbox'][0]-6) if cnt else 450
                    other=[s for s in rowsp if s not in cnt and s['bbox'][2]<xr and not re.fullmatch(r'p\.\s*\d+',s['text'].strip())]
                    if other: 
                        mx=max(s['bbox'][2] for s in other)
                        if xr-w<mx+3: xr=mx+3+w
                    chip=fitz.Rect(xr-w,ymid-5.2,xr,ymid+5.2)
                    def drawchip(p,chip=chip,label=label):
                        p.draw_rect(chip,color=H("#0e9f77"),fill=H("#0e9f77"),radius=0.5,width=0)
                        put(p,(chip.x0+chip.x1)/2,chip.y1-3.2,label,6.4,(1,1,1),'b','c')
                    pg.later(drawchip)
                    if not c['start']: tgt=lab_first[blk]
                c['_chip']=chip; c['_tgt']=tgt; c['_blk']=lab_first.get(blk)
        # ---- missing corrections ----
        if i>=4: fill_tables(m,page,pg,page_cours.get(i),nfilled)
        if i+1==LEGEND[m]: legend(m,page,pg,sp_all)
        pg.commit()
    # ---------- assemble ----------
    out=fitz.open()
    for x in seq:
        if x[0]=='s': out.insert_pdf(src,from_page=x[1],to_page=x[1],links=False,annots=False)
        else: out.insert_pdf(comp,from_page=x[1],to_page=x[1],links=False,annots=False)
    # header/footer model from an original content page
    model=header_model(src,m)
    for k,x in enumerate(seq):
        p=out[k]
        if x[0]=='c':
            lab=x[2]
            if lab=='UPD': right="Mise à jour 2026"
            elif lab.startswith('BLK'): right="Complément 2026 · "+cours[int(lab[3:])]['title']
            else: right="Grille de correction "+lab[4:]
            stamp(p,m,model,right,k+1,N)
            if lab.startswith('BLK'):
                ci=int(lab[3:]); st=cours[ci]['start']
                for r in p.search_for("Début du cours"):
                    if st: p.insert_link({'kind':fitz.LINK_GOTO,'from':r+(-14,-3,4,3),'page':o2n[st-1]})
                for r in p.search_for("Sommaire")[:1]:
                    p.insert_link({'kind':fitz.LINK_GOTO,'from':r+(-12,-3,4,3),'page':som0})
                if k==lab_first[lab] or True:
                    hdr_link(p,model,o2n[st-1] if st else k)
        if k!=0 and not (x[0]=='s' and x[1]+1 in SOMMAIRE[m]):
            pill(p,m,som0)
        if x[0]=='s' and x[1] in page_cours:
            c=cours[page_cours[x[1]]]
            if c['start']: hdr_link(p,model,o2n[c['start']-1])
    # sommaire links
    for ci,c in enumerate(cours):
        p=out[o2n[c['som_page']]]
        row=fitz.Rect(40,c['y0']-3,556,c['y1']+3)
        if m=="urg": row=fitz.Rect(40,c['y0']-4,556,c['y1']+4)
        chip=c.get('_chip')
        if c.get('_tgt') is not None:
            if chip:
                p.insert_link({'kind':fitz.LINK_GOTO,'from':fitz.Rect(row.x0,row.y0,chip.x0-1,row.y1),'page':c['_tgt']})
                p.insert_link({'kind':fitz.LINK_GOTO,'from':fitz.Rect(chip.x1+1,row.y0,row.x1,row.y1),'page':c['_tgt']})
            else: p.insert_link({'kind':fitz.LINK_GOTO,'from':row,'page':c['_tgt']})
        if chip: p.insert_link({'kind':fitz.LINK_GOTO,'from':chip+(-1,-2,1,2),'page':c['_blk']})
    # urg: correction-page column link (second p. N)
    # TOC
    toc=[]
    for lvl,title,pg_ in src.get_toc():
        toc.append([lvl,title,o2n[pg_-1]+1])
    newtoc=[]
    inserted_upd=False
    starts={o2n[c['start']-1]+1:ci for ci,c in enumerate(cours) if c['start']}
    for idx,(lvl,title,pno) in enumerate(toc):
        if not inserted_upd and pno>lab_first['UPD']+1:
            newtoc.append([1,"Mise à jour 2026 (nouveautés, navigation)",lab_first['UPD']+1]); inserted_upd=True
        newtoc.append([lvl,title,pno])
        nxt=toc[idx+1] if idx+1<len(toc) else None
        if pno in starts and (nxt is None or nxt[2]!=pno or nxt[0]<=lvl):
            ci=starts[pno]; b=f'BLK{ci}'
            if b in lab_first:
                n=next(x['n'] for x in META[m] if x['cours']==ci)
                newtoc.append([lvl+1,f"Complément 2026 (+{n} q.)",lab_first[b]+1])
    # cours without TOC match
    have={t[2] for t in newtoc if t[1].startswith("Complément")}
    for ci,c in enumerate(cours):
        b=f'BLK{ci}'
        if b in lab_first and lab_first[b]+1 not in have:
            n=next(x['n'] for x in META[m] if x['cours']==ci)
            pos=max(k for k,t in enumerate(newtoc) if t[2]<=lab_first[b]+1)
            newtoc.insert(pos+1,[min(newtoc[pos][0]+1,newtoc[pos][0]+1),f"{c['title']} — Complément 2026 (+{n} q.)",lab_first[b]+1])
    gl=[g for g in lab_first if g.startswith('GRID')]
    if gl:
        # place grid entries in page order
        for g in sorted(gl,key=lambda g:lab_first[g]):
            pos=max([k for k,t in enumerate(newtoc) if t[2]<=lab_first[g]+1] or [len(newtoc)-1])
            newtoc.insert(pos+1,[1,f"Grille de correction {g[4:]} (édition 2026)",lab_first[g]+1])
    # fix levels (must not jump)
    for k in range(1,len(newtoc)):
        if newtoc[k][0]>newtoc[k-1][0]+1: newtoc[k][0]=newtoc[k-1][0]+1
    newtoc[0][0]=1
    out.set_toc(newtoc)
    out.set_metadata({**src.metadata,"title":(src.metadata.get('title') or '').replace('2025','2026')+" — édition 2026","producer":"pymupdf"})
    json.dump(o2n,open(f'map_{m}.json','w'))
    print(m,"pages",n0,"->",N,"filled",nfilled)
    return out
def header_model(src,m):
    p=src[S[m][0]['start']+1-1+1] if False else src[S[m][1]['start']]   # a content page
    hl=hr=fl=None; fn=None; line=None
    for s in spans(p):
        if s['bbox'][3]<24:
            if s['bbox'][0]<100: hl=dict(s)
            elif s['bbox'][0]<300 and hl is not None: hl['text']+=s['text']
            elif hr is None or s['bbox'][0]>hr['bbox'][0]: hr=s
        if s['bbox'][1]>795:
            if re.fullmatch(r'\d+ / \d+',s['text'].strip()): fn=s
            elif s['bbox'][0]<100: fl=dict(s)
            elif fl is not None and s['bbox'][0]<450 and abs(s['origin'][1]-fl['origin'][1])<1: fl['text']+=s['text']
    bands=[(dr['rect'],dr['fill']) for dr in p.get_drawings() if dr['rect'].y1<=26 and dr.get('fill')]
    lines=[dr for dr in p.get_drawings() if dr['rect'].y0>795 and dr['rect'].height<1.5]
    return dict(hl=hl,hr=hr,fl=fl,fn=fn,bands=bands,line=lines[0] if lines else None)
def stamp(p,m,md,right,k,N):
    for r,f in md['bands']: p.draw_rect(r,fill=f,color=None,width=0)
    hl,hr,fl,fn=md['hl'],md['hr'],md['fl'],md['fn']
    put(p,hl['origin'][0],hl['origin'][1],re.sub(r'(20\d\d\s*–\s*202)5',r'\g<1>6',hl['text']),hl['size'],I2C(hl['color']),sstyle(hl))
    lt=re.sub(r'(20\d\d\s*–\s*202)5',r'\g<1>6',hl['text'])
    avail=hr['bbox'][2]-(hl['origin'][0]+tw(lt,hl['size'],sstyle(hl))+18)
    if tw(right,hr['size'],sstyle(hr))>avail and right.startswith("Complément 2026 · "): right=right[len("Complément 2026 · "):]
    while tw(right,hr['size'],sstyle(hr))>avail and len(right)>8: right=right[:-2].rstrip()+"…" if not right.endswith("…") else right[:-2]+"…"
    put(p,hr['bbox'][2],hr['origin'][1],right,hr['size'],I2C(hr['color']),sstyle(hr),'r')
    if md['line']:
        L=md['line']; p.draw_line(fitz.Point(L['rect'].x0,L['rect'].y0),fitz.Point(L['rect'].x1,L['rect'].y0),color=L['color'],width=L['width'] or 0.6)
    ft=re.sub(r'(20\d\d\s*–\s*202)5',r'\g<1>6',fl['text'])
    put(p,fl['origin'][0],fl['origin'][1],ft,fl['size'],I2C(fl['color']),sstyle(fl))
    put(p,fn['bbox'][2],fn['origin'][1],f"{k} / {N}",fn['size'],I2C(fn['color']),sstyle(fn),'r')
def hdr_link(p,md,target):
    hr=md['hr']; y0,y1=0,22
    # right header text area
    words=[w for w in p.get_text("words") if w[3]<22 and w[0]>300]
    if not words: return
    x0=min(w[0] for w in words)
    p.insert_link({'kind':fitz.LINK_GOTO,'from':fitz.Rect(x0-2,y0,560,y1),'page':target})
def pill(p,m,som0):
    ws=[w for w in p.get_text("words") if w[1]>795]
    num=[w for w in ws if re.fullmatch(r'\d+',w[4])]
    if not ws: return
    right=[w for w in ws if w[0]>450]
    x1=min(w[0] for w in right)-10 if right else 500
    yc=(max(w[3] for w in ws)+min(w[1] for w in ws))/2
    label="⌂ Sommaire"; w=tw(label,6.6,'b')+12
    r=fitz.Rect(x1-w,yc-6,x1,yc+6)
    left=[q for q in ws if q[2]<x1-w-2]
    p.draw_rect(r,color=H("#c9d4e2"),fill=H("#eef3f9"),radius=0.5,width=0.6)
    put(p,(r.x0+r.x1)/2,r.y1-3.7,label,6.6,H(NAVY[m]),'b','c')
    p.insert_link({'kind':fitz.LINK_GOTO,'from':r,'page':som0})
def legend(m,page,pg,sp_all):
    ws=page.get_text("words")
    for sp in sp_all:
        t=sp['text'].strip()
        if t not in ("non disponible","non fournie"): continue
        ym=(sp['bbox'][1]+sp['bbox'][3])/2
        codes=[w for w in ws if abs((w[1]+w[3])/2-ym)<5 and re.fullmatch(r'\d\d/[A-Z]\d?',w[4])]
        if not codes: continue
        code=codes[0][4]
        n,off,pr=status(m,code)
        if off==n: txt,col="complétée ◊","#0e9f77"
        elif off+pr==n: txt,col="complétée ≈","#b7791f"
        elif off+pr: txt,col=f"partielle ≈ {off+pr}/{n}","#b7791f"
        else: continue
        pg.redact(inset(sp['bbox']))
        x,y,size=sp['origin'][0],sp['origin'][1],sp['size']
        pg.later(lambda p,x=x,y=y,size=size,txt=txt,col=col: put(p,x,y,txt,size,H(col),'b'))
def fill_tables(m,page,pg,ci,nfilled):
    ws=page.get_text("words")
    markers=[]
    for k,w in enumerate(ws):
        if m in("orl","urg") and w[4]=="non" and k+1<len(ws) and ws[k+1][4] in ("disponible","fournie"):
            markers.append(fitz.Rect(w[:4])|fitz.Rect(ws[k+1][:4]))
        if m=="gyn" and w[4]=="n/d": markers.append(fitz.Rect(w[:4]))
        if m=="psy" and w[4]=="—": markers.append(fitz.Rect(w[:4]))
    if not markers: return
    filled_here=0
    for mk in markers:
        ym=(mk.y0+mk.y1)/2
        cw=[w for w in ws if abs((w[1]+w[3])/2-ym)<4.5 and w[2]<=mk.x0+1 and CODE.search(w[4]) and mk.x0-w[2]<260]
        if not cw: continue
        cw.sort(key=lambda w:-w[2])
        # all codes on the row segment
        codes=CODE.findall(" ".join(w[4] for w in cw))
        q=None
        for cd in codes:
            qq=repo_q(m,cd)
            if qq and qq.get('correct'):
                if q is None or (q.get('isProbable') and not qq.get('isProbable')): q=qq
        if not q: continue
        corr=set(q['correct']); prob=q.get('isProbable'); sym="≈" if prob else "◊"
        acc=H(disc(m,ci if ci is not None else 0)[1][0])
        filled_here+=1
        pg.redact(inset(mk,0.2,1.0))
        if m=="orl":
            cx0,step,r=mk.x0+7.4,18,6.6; cy=ym-0.3
            def d(p,cx0=cx0,step=step,r=r,cy=cy,corr=corr,acc=acc,sym=sym):
                for j,L in enumerate("ABCDE"):
                    c=fitz.Point(cx0+j*step,cy)
                    if L in corr:
                        p.draw_circle(c,r+0.6,color=acc,fill=acc,width=0.8); put(p,c.x,cy+2.7,L,7.6,(1,1,1),'b','c')
                    else:
                        p.draw_circle(c,r,color=H("#c9d1da"),fill=(1,1,1),width=0.8); put(p,c.x,cy+2.7,L,7.6,H("#b4bec9"),'b','c')
                put(p,cx0+4*step+r+4,cy+3,sym,8.5,H(MARK[sym]),'b')
            pg.later(d)
        elif m=="urg":
            cw0=cw[0]; cy=(cw0[1]+cw0[3])/2-0.8
            cx0,step,r=mk.x0+9,19,6.7
            def d(p,cx0=cx0,step=step,r=r,cy=cy,corr=corr,acc=acc,sym=sym):
                for j,L in enumerate("ABCDE"):
                    c=fitz.Point(cx0+j*step,cy)
                    if L in corr:
                        p.draw_circle(c,r,color=acc,fill=acc,width=0.8); put(p,c.x,cy+2.6,L,7.2,(1,1,1),'b','c')
                    else:
                        p.draw_circle(c,r,color=H("#bfd6f5"),fill=(1,1,1),width=0.8); put(p,c.x,cy+2.6,L,7.2,H("#a9c2e3"),'b','c')
                put(p,cx0+4*step+r+4,cy+3,sym,8.5,H(MARK[sym]),'b')
            pg.later(d)
        elif m=="gyn":
            pix=page.get_pixmap(clip=fitz.Rect(mk.x0-30,ym-1,mk.x0-28,ym+1))
            bg=tuple(v/255 for v in pix.pixel(0,0))
            cx=(mk.x0+mk.x1)/2; n=len(corr); step=15.6; r=6.2
            def d(p,mk=mk,bg=bg,cx=cx,n=n,ym=ym,corr=corr,acc=acc,sym=sym):
                p.draw_rect(fitz.Rect(mk.x0-14,ym-7,mk.x1+14,ym+7),color=None,fill=bg,width=0)
                x0=cx-(n-1)*step/2
                for j,L in enumerate(sorted(corr)):
                    c=fitz.Point(x0+j*step,ym)
                    p.draw_circle(c,r,color=acc,fill=acc,width=0); put(p,c.x,ym+2.4,L,6.8,(1,1,1),"b","c")
                put(p,x0+(n-1)*step+r+3,ym+3,sym,9,H(MARK[sym]),"b")
            pg.later(d)
        else:  # psy
            sp=[s for s in spans(page) if s['text'].strip()=="—" and abs((s['bbox'][1]+s['bbox'][3])/2-ym)<3]
            y=sp[0]['origin'][1] if sp else mk.y1-1.5
            txt="".join(sorted(corr))
            def d(p,x=mk.x0,y=y,txt=txt,sym=sym):
                w=put(p,x,y,txt,9.4,H("#143050"),'b'); put(p,x+w+3,y,sym,8.5,H(MARK[sym]),'b')
            pg.later(d)
    nfilled[page.number+1]=filled_here
    # footnote fixes (ORL)
    if m=="orl" and filled_here:
        for sp in spans(page):
            if "sans correction" in sp['text']:
                rem=sum(1 for w in ws if w[4]=="non")-filled_here
                txt=("Édition 2026 : ◊ correction complétée (publiée en ligne) · ≈ probable"
                     + (f" · {rem} question(s) encore sans grille." if rem>0 else "."))
                pg.redact(inset(sp['bbox']))
                pg.later(lambda p,sp=sp,txt=txt: put(p,sp['origin'][0],sp['origin'][1],txt,sp['size'],I2C(sp['color']),sstyle(sp)))
if __name__=="__main__":
    names={"orl":"QCM_ORL-Ophtalmo-Maxillo_2017-2026","gyn":"QCM_Gyneco-Obstetrique_2016-2026","psy":"QCM_Sante-mentale_2017-2026","urg":"QCM_Urgences-Rea_2017-2026"}
    for m in (sys.argv[1:] or ["orl","gyn","psy","urg"]):
        out=build(m)
        out.save(f"out_{m}.pdf",garbage=4,deflate=True,deflate_fonts=True)
