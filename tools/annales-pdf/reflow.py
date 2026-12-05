# Stage B: rebuild a cours with its new questions merged at the top (chronological order), renumbered.
import pymupdf as fitz, re, json, statistics
from draw import *
from table import *
from analyze import analyze, blocks, spans_in, TBL, lines_of
CODE=re.compile(r'(\d\d)/(N|R1|R2|R|E1|E2|E)/(\d+)')
SUB={'N':1,'R':3,'R1':3,'R2':4,'E':5,'E1':5,'E2':6}
def rank(code):
    mm=CODE.search(code); return (int(mm.group(1))*10+SUB[mm.group(2)], -int(mm.group(3)))
CTOP=58.0
YBOT={'orl':786,'gyn':787,'psy':786,'urg':792}
TGAP={'orl':16,'gyn':16,'psy':16,'urg':None}
SPLIT=re.compile(r'(?<=[.!?»)])\s*(?=[A-ZÉÈÀÂÎÔÛÇ][a-zéèàâêîôûç’\' ])')
def split_case(t):
    t=clean(t).strip(); parts=SPLIT.split(t.replace("\n"," "))
    if len(parts)>=2 and parts[-1].rstrip().endswith(("?",":")):
        v=" ".join(parts[:-1]).strip(); q=parts[-1].strip()
        if len(v)>=90: return v,q
    return None,t
def sample(page,x,y):
    pix=page.get_pixmap(clip=fitz.Rect(x-0.5,y-0.5,x+0.5,y+0.5),dpi=72)
    return tuple(v/255 for v in pix.pixel(0,0)[:3])
class Src:
    """collects redactions on base pages + overlay ops (absolute source coords)"""
    def __init__(s,doc): s.doc=doc; s.red={}; s.touch={}
    def redact(s,pn,r): s.red.setdefault(pn,[]).append(fitz.Rect(r))
    def strip(s,pn,r): s.touch.setdefault(pn,[]).append(fitz.Rect(r))
    def apply(s):
        for pn,rs in s.touch.items():
            p=s.doc[pn]
            for r in rs: p.add_redact_annot(r,fill=False)
            p.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE,graphics=fitz.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED,text=fitz.PDF_REDACT_TEXT_NONE)
        for pn,rs in s.red.items():
            p=s.doc[pn]
            for r in rs: p.add_redact_annot(r,fill=False)
            p.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE,graphics=fitz.PDF_REDACT_LINE_ART_NONE,text=fitz.PDF_REDACT_TEXT_REMOVE)
        s.red={}; s.touch={}
def tins(b,dx=0.25,dy=None):
    r=fitz.Rect(b); dy=r.height*0.22 if dy is None else dy
    return fitz.Rect(r.x0+dx,r.y0+dy,r.x1-dx,r.y1-dy)
def op_text(s,text,x=None,align='l'):
    x=s['origin'][0] if x is None else x
    return ('t',x,s['origin'][1],text,s['size'],s['color'],sty(s['font']),align)
def run_ops(page,ops,dx,dy):
    for o in ops:
        if o[0]=='t': put(page,o[1]+dx,o[2]+dy,o[3],o[4],I2C(o[5]),o[6],o[7])
        elif o[0]=='rect': page.draw_rect(fitz.Rect(o[1])+(dx,dy,dx,dy),fill=o[2],color=None,width=0)
        elif o[0]=='circ': page.draw_circle(fitz.Point(o[1][0]+dx,o[1][1]+dy),o[2],fill=o[3],color=None,width=0)
def rewrite_line(src,pn,sp,new,align='l',dots=()):
    """sp: spans of one line (left->right), new: replacement texts. Returns ops. Shifts following spans/dots."""
    ops=[]; p=src.doc[pn]
    for s in sp: src.redact(pn,tins(s['bbox']))
    if align=='r':
        x=sp[-1]['bbox'][2]
        for s,t in reversed(list(zip(sp,new))):
            ops.append(op_text(s,t,x,'r')); x-=tw(t,s['size'],sty(s['font']))
            # gap to previous
        return ops
    x=sp[0]['bbox'][0]; shift=0; prev_end_old=None
    for k,(s,t) in enumerate(zip(sp,new)):
        if k>0: x+= s['bbox'][0]-prev_end_old
        for d in dots:
            if prev_end_old is not None and prev_end_old-0.5<=d['rect'].x0<=s['bbox'][0]+0.5:
                dsh=x-s['bbox'][0]
                if abs(dsh)>0.05:
                    r=fitz.Rect(d['rect']); bg=sample(p,r.x0-2,(r.y0+r.y1)/2)
                    ops.append(('rect',r+(-0.6,-0.6,0.6,0.6),bg))
                    ops.append(('circ',((r.x0+r.x1)/2+dsh,(r.y0+r.y1)/2),r.width/2,d['fill']))
        ops.append(op_text(s,t,x,'l'))
        prev_end_old=s['bbox'][2]; x+=tw(t,s['size'],sty(s['font']))
    return ops
def line_spans(p,y0,y1):
    L={}
    for s in spans_in(p,y0,y1):
        L.setdefault(round(s['origin'][1],1),[]).append(s)
    return [sorted(v,key=lambda s:s['bbox'][0]) for k,v in sorted(L.items())]
def plural(n,w): return f"{n} {w}{'s' if n>1 else ''}"
def header_ops(m,src,pn,blk,info):
    p=src.doc[pn]; ops=[]
    T=info['total']
    for ln in line_spans(p,blk['y0'],blk['y1']):
        txt="".join(s['text'] for s in ln)
        if m=='orl' and re.search(r'^\d+\s+questions?$',txt.strip()) and ln[0]['bbox'][0]>380:
            ops+=rewrite_line(src,pn,ln,[str(T)]+[(' questions' if T>1 else ' question')]*(len(ln)-1),'r')
        elif m=='orl' and re.search(r'^\d+ occurrences?$',txt.strip()):
            n=int(re.search(r'\d+',txt).group())+info['new']
            ops+=rewrite_line(src,pn,ln,[plural(n,'occurrence')],'r')
        elif m in('gyn','psy','urg') and re.search(r'\d+ questions?',txt) and ln[0]['size']<10.5 and not re.search(r'COURS',txt):
            def f(t):
                if re.fullmatch(r'\s*\d+ questions?\s*',t): return re.sub(r'\d+ questions?',plural(T,'question'),t)
                t=re.sub(r'(·\s+)(\d+) questions?(\s+·)',lambda z:z.group(1)+plural(T,'question')+z.group(3),t)
                t=re.sub(r'issues de (\d+) sessions?',lambda z:'issues de '+plural(int(z.group(1))+info['sess'],'session'),t)
                t=re.sub(r'(·\s+)(\d+) sessions?\s*$',lambda z:z.group(1)+plural(int(z.group(2))+info['sess'],'session'),t)
                t=re.sub(r'(\d+) cas cliniques? \((\d+) questions?\)',lambda z:f"{int(z.group(1))+info['cases']} cas clinique{'s' if int(z.group(1))+info['cases']>1 else ''} ({plural(int(z.group(2))+info['caseq'],'question')})",t)
                t=re.sub(r'(\d+) questions? isolées?',lambda z:f"{int(z.group(1))+info['iso']} question{'s' if int(z.group(1))+info['iso']>1 else ''} isolée{'s' if int(z.group(1))+info['iso']>1 else ''}",t)
                return t
            new=[f(s['text']) for s in ln]
            if new!=[s['text'] for s in ln]:
                dots=[d for d in p.get_drawings() if d['rect'].width<9 and abs((d['rect'].y0+d['rect'].y1)/2-(ln[0]['bbox'][1]+ln[0]['bbox'][3])/2)<5 and d.get('fill')]
                ops+=rewrite_line(src,pn,ln,new,'l',dots)
    return ops
def table_head_ops(m,src,pn,y0,y1,T):
    p=src.doc[pn]; ops=[]
    for ln in line_spans(p,y0,y1):
        for s in ln:
            if re.search(r'\d+ questions?',s['text']) and s['bbox'][0]>300:
                ops+=rewrite_line(src,pn,[s],[re.sub(r'\d+ questions?',plural(T,'question'),s['text'])],'r')
    return ops
def renumber_text(t,mp):
    t=re.sub(r'Q(\d+)',lambda z:'Q'+str(mp.get(int(z.group(1)),int(z.group(1)))),t)
    t=re.sub(r'(Questions? )(\d+)( à | – )(\d+)',lambda z:z.group(1)+str(mp.get(int(z.group(2)),z.group(2)))+z.group(3)+str(mp.get(int(z.group(4)),z.group(4))),t)
    return t
def reflow_cours(m,base,src,c,newqs,out,defaults,donor_c=None,stamp_src=None):
    donor=None
    W,Hh=base[0].rect.width,base[0].rect.height
    A=analyze(base,m,c)
    if not A['heads']:
        A['flow']=[b for b in A['flow'] if not re.search(r'Aucune question',b['text'])]
        donor=dict(A=analyze(base,m,donor_c))
    flow=A['flow']; ents=A['entries']
    # ---- codes of old cards
    for e in ents:
        R,sp,dr=entry_items(base[e['page']],e,m)
        e['codes']=["/".join(x) for x in CODE.findall(" ".join(s['text'] for s in sp))]
    byn={e['num']:e for e in ents}
    sec=('iso',0)
    for b in flow:
        if b['kind']=='band_case': sec=('case',id(b))
        elif b['kind']=='band_iso': sec=('iso',0)
        b['sec']=sec
        if b['kind']=='card': b['code']=(byn.get(b['num'],{}).get('codes') or ['00/N/0'])[0]
    # ---- new groups
    qs=sorted(newqs,key=lambda q:(-rank(q['code'])[0],-rank(q['code'])[1]))
    groups=[]
    for q in qs:
        if groups and q.get('case') and groups[-1][0].get('case')==q.get('case'): groups[-1].append(q)
        else: groups.append([q])
    seq=[('old',b) for b in flow if not (m=='psy' and b['kind'] in('band_case','band_iso'))]
    for g in groups:
        r=rank(g[0]['code'])
        idx=None
        for k,(t,u) in enumerate(seq):
            if t=='old' and u['kind']=='card' and rank(u['code'])<r: idx=k; break
        if idx is None:
            idx=max([k for k,(t,u) in enumerate(seq) if t=='new' or u['kind']!='header']+[0])+1
        else:
            while idx>1 and seq[idx-1][0]=='old' and seq[idx-1][1]['kind'] in ('case','band_case','band_iso'): idx-=1
            while idx<len(seq) and seq[idx][0]=='new': idx+=1
        seq.insert(idx,('new',g))
    # ---- numbering
    n=0; mp={}; newnum={}
    for t,u in seq:
        if t=='old' and u['kind']=='card': n+=1; mp[u['num']]=n
        elif t=='new':
            for q in u: n+=1; newnum[q['code']]=n
    T=n
    # ---- counts for headers
    oldsess=set(x.rsplit('/',1)[0] for x in c['codes'])
    newsess=set(q['code'].rsplit('/',1)[0] for q in newqs)-oldsess
    ncase=[g for g in groups if len(g)>1 or (g[0].get('case') and split_case(g[0]['text'])[0])]
    info=dict(total=T,new=len(newqs),sess=len(newsess),cases=len(ncase),caseq=sum(len(g) for g in ncase),iso=len(newqs)-sum(len(g) for g in ncase))
    # ---- card styles
    st_default=None; st_sec={}
    for b in flow:
        if b['kind']=='card':
            try: s=calib_card(base[b['page']],b['y0'],b['y1'],m)
            except Exception: continue
            st_default=st_default or s; st_sec.setdefault(b['sec'][0],s)
    if st_default is None and donor:
        for b in donor['A']['flow']:
            if b['kind']=='card':
                st_default=calib_card(base[b['page']],b['y0'],b['y1'],m); break
    st_default=st_default or defaults['card']
    def cstyle(kind):
        if m=='psy': return st_sec.get(kind) or defaults.get('card_'+kind) or st_default
        return st_default
    band_col={}
    for b in flow:
        if b['kind'] in('band_case','band_iso'):
            f=[d['fill'] for d in base[b['page']].get_drawings() if d.get('fill') and abs(d['rect'].y0-b['y0'])<1 and d['rect'].width>400]
            if f: band_col.setdefault(b['kind'],f[0])
    # ---- flow items
    items=[]
    def slice_item(b,ops,kind):
        y0,y1=b['y0'],b['y1']
        def d(page,y,b=b,ops=ops):
            page.show_pdf_page(fitz.Rect(0,y,W,y+(y1-y0)),src.doc,b['page'],clip=fitz.Rect(0,y0,W,y1))
            run_ops(page,ops,0,y-y0)
        return dict(kind=kind,h=y1-y0,draw=d,old=b)
    prev_key=None
    # psy section runs for bands
    def key_of(t,u,gi=None):
        if t=='old': return u['sec'] if u['kind']!='header' else None
        g=u
        return ('case','n'+g[0]['code']) if (len(g)>1 or (g[0].get('case') and split_case(g[0]['text'])[0])) else ('iso',0)
    runs=[]
    if m=='psy':
        for k,(t,u) in enumerate(seq):
            kk=key_of(t,u)
            if kk is None: continue
            if runs and runs[-1]['key']==kk: runs[-1]['idx'].append(k)
            else: runs.append(dict(key=kk,idx=[k]))
    run_start={r['idx'][0]:r for r in runs}
    def nums_in(idx):
        out_=[]
        for k in idx:
            t,u=seq[k]
            if t=='old' and u['kind']=='card': out_.append(mp[u['num']])
            elif t=='new': out_+=[newnum[q['code']] for q in u]
        return out_
    for k,(t,u) in enumerate(seq):
        if k in run_start:
            r=run_start[k]; ns=nums_in(r['idx'])
            if ns:
                a,b_=min(ns),max(ns); case=r['key'][0]=='case'
                right=(f"Questions {a} à {b_}" if case else f"Questions {a} – {b_}") if a!=b_ else f"Question {a}"
                col=band_col.get('band_case' if case else 'band_iso') or H('#1d6fd8' if case else '#0e9f77')
                items.append(dict(kind='band',h=23.0,draw=lambda page,y,lab=('CAS CLINIQUE' if case else 'QUESTIONS ISOLÉES'),right=right,col=col: draw_band(page,y,lab,right,col),keep=True))
        if t=='old':
            b=u; ops=[]; p=base[b['page']]
            if b['kind']=='header': ops=header_ops(m,src,b['page'],b,info)
            elif b['kind']=='card':
                s=b['numspan']; src.redact(b['page'],tins(s['bbox']))
                ops=[('t',(s['bbox'][0]+s['bbox'][2])/2,s['origin'][1],str(mp[b['num']]),s['size'],s['color'],sty(s['font']),'c')]
            elif b['kind'] in('case','other'):
                for ln in line_spans(p,b['y0'],b['y1']):
                    txt="".join(s['text'] for s in ln)
                    if re.search(r'Q\d+|Questions? \d+ (à|–) \d+',txt):
                        new=[renumber_text(s['text'],mp) for s in ln]
                        if new!=[s['text'] for s in ln]: ops+=rewrite_line(src,b['page'],ln,new,'l')
            it=slice_item(b,ops,b['kind'])
            if b['kind'] in('case',): it['keep']=True
            items.append(it)
        else:
            g=u; case=len(g)>1 or (g[0].get('case') and split_case(g[0]['text'])[0])
            vign,first=split_case(g[0]['text'])
            kind='case' if case else 'iso'
            cs=cstyle(kind)
            if case and vign:
                a=newnum[g[0]['code']]; b_=newnum[g[-1]['code']]
                if m=='orl': lab=f"CAS CLINIQUE · Q{a}–Q{b_}" if a!=b_ else f"CAS CLINIQUE · Q{a}"
                elif m=='gyn':
                    lab=f"Cas clinique ({g[0]['code']} à {g[-1]['code'].rsplit('/',1)[1]}) :" if len(g)>1 else f"Cas clinique ({g[0]['code']}) :"
                else: lab="CAS CLINIQUE"
                acc=None
                if m=='psy': acc=I2C(cs['nc_fill']) if isinstance(cs['nc_fill'],int) else cs['nc_fill']
                items.append(dict(kind='case',h=case_height(m,lab,vign),draw=lambda page,y,lab=lab,v=vign,acc=acc: draw_case(page,m,y,lab,v,acc),keep=True,new=True))
            for j,q in enumerate(g):
                stem=first if (j==0 and case and vign) else clean(q['text']).replace("\n"," ")
                d=q.get('dups') or []
                chip=("Déjà posée (ou très proche) : "+" · ".join(d[:6])+(" …" if len(d)>6 else "")) if d else None
                code=q['code'] if m=='gyn' else None
                h=card_height(cs,stem,q['options'],chip,code)
                items.append(dict(kind='card',h=h,new=True,draw=lambda page,y,cs=cs,num=newnum[q['code']],stem=stem,q=q,chip=chip,code=code: draw_card(page,cs,y,num,stem,q['options'],chip,code)))
    # ---- table preparation (before applying redactions)
    TB=prep_table(m,base,src,A,mp,T,donor)
    src.apply()
    # ---- layout
    pages=[]; st={'page':None,'y':CTOP,'prev':None}
    def newpage():
        pg=out.new_page(width=W,height=Hh); pages.append(pg.number); st['page']=pg; st['y']=CTOP; st['prev']=None
    newpage()
    hdr=[it for it in items if it['kind']=='header']
    hgap=12.0
    if len(flow)>1 and flow[1]['page']==flow[0]['page']: hgap=flow[1]['y0']-flow[0]['y1']
    for k,it in enumerate(items):
        pv=st['prev']
        if pv is None: gap=0
        elif pv.get('old') and it.get('old') and pv['old']['page']==it['old']['page'] and it['old']['y0']>pv['old']['y1']: gap=it['old']['y0']-pv['old']['y1']
        elif pv['kind']=='header': gap=hgap
        elif pv['kind'] in('band',) or (m=='psy' and pv['kind']=='case'): gap=6.0
        else: gap=7.0
        need=it['h']
        if it.get('keep') and k+1<len(items): need+=7+items[k+1]['h']
        if pv is not None and st['y']+gap+need>YBOT[m]:
            newpage(); gap=0
        it['draw'](st['page'],st['y']+gap)
        st['y']+=gap+it['h']; st['prev']=it
    TB_src[0]=src.doc
    newents=[(newnum[q['code']],q) for q in newqs]
    layout_table(m,TB,out,st,newpage,W,newents,stamp_src)
    return dict(pages=pages,total=T,info=info,map=mp,newnum=newnum)
def prep_table(m,base,src,A,mp,T,donor=None):
    cols=TBL[m]['cols']
    TA=donor['A'] if donor else A
    heads=TA['heads']; ents=A['entries'] if not donor else []
    tents=TA['entries']
    hp=[]
    for h in heads:
        pe=[e for e in tents if e['page']==h['page']]
        hp.append(dict(page=h['page'],y0=h['y0'],y1=h['y1'],body_top=min(e['y0'] for e in pe),body_bot=h['body_bot'],rows_bot=max(e['y1'] for e in pe)))
    h0=hp[0]; p0=base[h0['page']]
    pe0=[e for e in tents if e['page']==h0['page']]
    cap=capture_chrome(p0,heads[0],pe0,m)
    cal=calib_entries(p0,pe0,m)
    single=min(e['y1']-e['y0'] for e in tents)
    rh=statistics.median([e['y1']-e['y0'] for e in tents])
    E=[]
    for e in ents:
        p=base[e['page']]; R,sp,dr=entry_items(p,e,m)
        R2,bb=content_box(p,e,m)
        clip=fitz.Rect(R.x0+0.6,max(R.y0,bb.y0-0.8),R.x1-0.6,min(R.y1,bb.y1+0.8))
        new=mp[e['num']]; ns=e['numspan']; ops=[]
        nl=1
        if m=='orl':
            x0=cols[e['col']][0]
            qc=[s for s in sp if s['bbox'][0]<x0+134 and not re.fullmatch(r'[A-E]',s['text'].strip())]
            L={}
            for s in qc: L.setdefault(round(s['origin'][1],1),[]).append(s)
            lines=[sorted(v,key=lambda s:s['bbox'][0]) for k,v in sorted(L.items())]
            nl=len(lines)
            fl=[ln for ln in lines if any(s is ns or s['text']==ns['text'] and s['bbox']==ns['bbox'] for s in ln)][0]
            ops=rewrite_line(src,e['page'],fl,[f"Q{new}" if s['text'].strip()==ns['text'].strip() and s['bbox'][0]==ns['bbox'][0] else s['text'] for s in fl],'l')
        elif m=='psy':
            ops=rewrite_line(src,e['page'],[ns],[f"Q{new}"],'l')
        else:
            src.redact(e['page'],tins(ns['bbox']))
            ops=[('t',(ns['bbox'][0]+ns['bbox'][2])/2,ns['origin'][1],str(new),ns['size'],ns['color'],sty(ns['font']),'c')]
        need=single+9.0*(nl-1) if m=='orl' else rh
        E.append(dict(old=e,num=new,clip=clip,ops=ops,need=need,cy=(e['y0']+e['y1'])/2,col=e['col']))
    if not donor:
        for h in hp:
            for r in chrome_strips(m,h['body_top'],h['body_bot']): src.strip(h['page'],r)
    hops=[table_head_ops(m,src,h['page'],h['y0'],h['y1'],T) for h in hp]
    notes=TA['notes'] if not donor else None
    if notes and notes['y1']>800:
        # the original notes box overlaps its page footer: drop the footer text from the slice
        np_=base[notes['page']]
        for b in np_.get_text('dict')['blocks']:
            for l in b.get('lines',[]):
                for sp in l['spans']:
                    t=sp['text'].strip()
                    if sp['bbox'][1]>805 and (t.startswith('Facult') or re.fullmatch(r'\d+ / \d+',t) or 'Sommaire' in t):
                        src.redact(notes['page'],tins(sp['bbox']))
    return dict(cap=cap,cal=cal,heads=hp,hops=hops,E=E,single=single,rh=rh,notes=notes)
def layout_table(m,TB,out,st,newpage,W,newents,stamp=None):
    cols=TBL[m]['cols']
    E=TB['E']+[dict(new=q,num=n,code=q['code'],need=(TB['single'] if m=='orl' else TB['rh'])) for n,q in newents]
    E.sort(key=lambda e:e['num'])
    def heights(es,sc=1.0):
        k=len(es); r=(k+1)//2; L=es[:r]; R=es[r:]
        return [sc*max(L[i]['need'],R[i]['need'] if i<len(R) else 0) for i in range(r)],L,R
    notes=TB['notes']; hp=TB['heads']
    def place_page(es,head,hops,with_notes,sc=1.0):
        page=st['page']; y=st['y']
        hh=head['y1']-head['y0']
        body_top=y+(head['body_top']-head['y0'])
        bar_top=body_top-(TB['cap']['body_top']-TB['cap']['bar_top'])
        hs,L,R=heights(es,sc)
        draw_chrome(page,TB['cap'],bar_top,body_top,hs,'under',(len(L),len(R)))
        page.show_pdf_page(fitz.Rect(0,y,W,y+hh),TB_src[0],head['page'],clip=fitz.Rect(0,head['y0'],W,head['y1']))
        run_ops(page,hops,0,y-head['y0'])
        draw_chrome(page,TB['cap'],bar_top,body_top,hs,'over',(len(L),len(R)))
        yy=body_top
        for i,h in enumerate(hs):
            cy=yy+h/2
            for ci,lst in ((0,L),(1,R)):
                if i>=len(lst): continue
                e=lst[i]
                if 'new' in e:
                    draw_entry(page,TB['cal'],cols[ci][0],cy,e['num'],e['code'],e['new'],stamp)
                else:
                    dx=cols[ci][0]-cols[e['col']][0]; dy=cy-e['cy']
                    page.show_pdf_page(e['clip']+(dx,dy,dx,dy),TB_src[0],e['old']['page'],clip=e['clip'])
                    run_ops(page,e['ops'],dx,dy)
            yy+=h
        st['y']=yy+(hp[-1]['body_bot']-hp[-1]['rows_bot'])
        st['prev']={'kind':'table'}
    def fits(es,y,head,notes_too,sc=1.0):
        hs,_,_=heights(es,sc)
        ext=hp[-1]['body_bot']-hp[-1]['rows_bot']
        tot=(head['body_top']-head['y0'])+sum(hs)+ext
        if notes_too and notes: tot+=(notes['y0']-hp[-1]['body_bot'])+(notes['y1']-notes['y0'])
        return y+tot<=YBOT[m]
    gap=TGAP[m]
    if st['prev'] is not None:
        if gap is None or not fits(E,st['y']+gap,hp[0],True): newpage()
        else: st['y']+=gap
    rest=E; first=True
    while rest:
        head=hp[0] if first else (hp[1] if len(hp)>1 else hp[0])
        hops=TB['hops'][0] if first else (TB['hops'][1] if len(hp)>1 else TB['hops'][0])
        k=len(rest)
        while k>1 and not fits(rest[:k],st['y'],head,k==len(rest)): k-=1
        if k<len(rest) or not fits(rest,st['y'],head,True):
            k2=len(rest)
            while k2>1 and not fits(rest[:k2],st['y'],head,False): k2-=1
            k=max(k,k2) if k2<len(rest) else k2
        sc=1.0
        if k<len(rest):
            # avoid a nearly empty continuation page: squeeze rows (<=10%) to keep the rest here
            for s_ in (0.97,0.94,0.91):
                if fits(rest,st['y'],head,True,s_): k=len(rest); sc=s_; break
            else:
                for s_ in (0.97,0.94,0.91):
                    if len(rest)-k<=8 and fits(rest,st['y'],head,False,s_): k=len(rest); sc=s_; break
        place_page(rest[:k],head,hops,k==len(rest),sc)
        rest=rest[k:]; first=False
        if rest: newpage()
    if notes:
        nh=notes['y1']-notes['y0']; off=notes['y0']-hp[-1]['body_bot']
        y=st['y']+off
        if y+nh>YBOT[m]+4: return   # generic legend: not worth a page of its own
        st['page'].show_pdf_page(fitz.Rect(0,y,W,y+nh),TB_src[0],notes['page'],clip=fitz.Rect(0,notes['y0'],W,notes['y1']))
        st['y']=y+nh
TB_src=[None]
