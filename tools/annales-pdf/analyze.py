# Parse each cours of an (already fixed) annales PDF into flow blocks + correction-table entries.
import pymupdf as fitz, json, re
TT=re.compile(r'tableau de correction',re.I)
YTOP,YFOOT=27,800
TBL={  # per module table geometry
 "orl":dict(cols=[(40.0,297.6),(297.6,555.3)],strips=[(40.6,41.6)],numre=r'^Q\d+$'),
 "psy":dict(cols=[(40.0,297.6),(297.6,555.3)],strips=[(40.6,41.6)],numre=r'^Q\d+$'),
 "gyn":dict(cols=[(36.0,290.6),(304.6,559.3)],strips=[(37,38),(42.3,42.6),(305.6,306.6),(310.9,311.2)],numre=r'^\d+$'),
 "urg":dict(cols=[(40.0,289.0),(306.3,555.3)],strips=[(41,42),(307.3,308.3)],numre=r'^\d+$'),
}
def lines_of(p):
    out=[]
    for b in p.get_text("dict")['blocks']:
        if b['type']==1: out.append(dict(bbox=b['bbox'],text='',spans=[],img=True)); continue
        for l in b['lines']:
            t="".join(s['text'] for s in l['spans'])
            if t.strip(): out.append(dict(bbox=l['bbox'],text=t,spans=l['spans']))
    return out
def blocks(p,y0=YTOP,y1=YFOOT,gap=2.5):
    iv=[]
    for d in p.get_drawings():
        r=d['rect']
        if r.y1>y0 and r.y0<y1 and r.width<p.rect.width-1: iv.append((max(r.y0,y0),min(r.y1,y1)))
    for l in lines_of(p):
        r=l['bbox']
        if r[3]>y0 and r[1]<y1: iv.append((max(r[1],y0),min(r[3],y1)))
    for im in p.get_image_info():
        r=im['bbox']
        if r[3]>y0 and r[1]<y1: iv.append((r[1],r[3]))
    iv.sort(); out=[]
    for a,b in iv:
        if out and a<=out[-1][1]+gap: out[-1][1]=max(out[-1][1],b)
        else: out.append([a,b])
    return out
def spans_in(p,y0,y1,x0=0,x1=1e9):
    r=[]
    for b in p.get_text("dict")['blocks']:
        for l in b.get('lines',[]):
            for s in l['spans']:
                cy=(s['bbox'][1]+s['bbox'][3])/2; cx=(s['bbox'][0]+s['bbox'][2])/2
                if y0<=cy<=y1 and x0<=cx<=x1 and s['text'].strip(): r.append(s)
    return r
def card_number(p,y0,y1,m):
    for s in spans_in(p,y0,y0+40,0,75):
        if re.fullmatch(r'\d+',s['text'].strip()) and 'Bold' in s['font'] and s['color']==0xffffff: return s
def analyze(doc,m,c):
    """returns dict(blocks=[...], table=dict(...)) for cours c (structure entry)"""
    pages=list(range(c['start']-1,c['end']))
    flow=[]; tstart=None
    for pn in pages:
        p=doc[pn]
        tl=[l for l in lines_of(p) if TT.search(l['text'])]
        lim=YFOOT
        if tl and tstart is None:
            # table title block top
            bl=blocks(p)
            ty=tl[0]['bbox'][1]
            tb=[b for b in bl if b[0]<=ty+0.5<=b[1]+0.5][0]
            tstart=(pn,tb[0]); lim=tb[0]-0.5
        if tstart and pn>tstart[0]: break
        for b in blocks(p,YTOP,lim):
            if b[0]>798: continue   # footer
            kind='other'; num=None
            txt=" ".join(l['text'] for l in lines_of(p) if b[0]-0.5<=l['bbox'][1]<=b[1])
            ns=card_number(p,b[0],b[1],m)
            if pn==pages[0] and not flow: kind='header'
            elif ns is not None and ns['bbox'][1]<b[0]+30: kind='card'; num=int(ns['text'])
            elif re.search(r'^\s*CAS CLINIQUE\b.*Questions?\s+\d+',txt) and b[1]-b[0]<30: kind='band_case'
            elif re.search(r'^\s*QUESTIONS ISOLÉES',txt) and b[1]-b[0]<30: kind='band_iso'
            elif re.search(r'cas clinique',txt,re.I): kind='case'
            flow.append(dict(kind=kind,page=pn,y0=b[0],y1=b[1],num=num,numspan=ns,text=txt[:80]))
    # ---- table ----
    T=TBL[m]; entries=[]; heads=[]; notes=None
    if tstart is None: return dict(flow=flow,heads=[],entries=[],notes=None,tstart=None)
    tpages=[pn for pn in pages if pn>=tstart[0]]
    for pn in tpages:
        p=doc[pn]; top=tstart[1] if pn==tstart[0] else YTOP
        ns=[s for s in spans_in(p,top,811) if re.fullmatch(T['numre'],s['text'].strip()) and 'Bold' in s['font']
            and any(a-1<=s['bbox'][0]<=a+30 for a,_ in T['cols'])]
        if m in('gyn','urg'): ns=[s for s in ns if s['color']==0xffffff]
        if not ns: continue
        # row boundaries from horizontal chrome
        hb=set()
        for d in p.get_drawings():
            r=d['rect']
            if r.y0<top or r.y0>795: continue
            if r.height<0.2 and r.width>150: hb.add(round(r.y0,1))
            elif d.get('fill') and r.width>150 and 5<=r.height<40: hb.add(round(r.y0,1)); hb.add(round(r.y1,1))
            elif d.get('color') and r.width>200 and r.height>40 and r.y1<795: hb.add(round(r.y1,1))
        hb=sorted(hb)
        first_y=min(s['bbox'][1] for s in ns)
        # header bar: filled rect containing 'Question' header text
        qh=[s for s in spans_in(p,top,first_y) if s['text'].strip().startswith('Question')]
        hbot=max(d['rect'].y1 for d in p.get_drawings() if d.get('fill') and any(fitz.Rect(d['rect']).contains(fitz.Point((s['bbox'][0]+s['bbox'][2])/2,(s['bbox'][1]+s['bbox'][3])/2)) for s in qh) and d['rect'].height<40)
        acc=[d['rect'].y1 for d in p.get_drawings() if d.get('fill') and abs(d['rect'].y0-hbot)<0.3 and d['rect'].height<2.5]
        if acc: hbot=max(acc)
        rows=[]
        for s in ns:
            cy=(s['bbox'][1]+s['bbox'][3])/2
            a=max([y for y in hb if y<cy-2]+[hbot]); b=min([y for y in hb if y>cy+2]+[9999])
            ci=0 if s['bbox'][0]<T['cols'][1][0]-5 else 1
            entries.append(dict(page=pn,col=ci,y0=a,y1=b,num=int(re.sub(r'\D','',s['text'])),numspan=s))
        body_bot=max(e['y1'] for e in entries if e['page']==pn)
        if body_bot>=9999: body_bot=max(e['y1'] for e in entries if e['page']==pn and e['y1']<9999)
        heads.append(dict(page=pn,y0=top,y1=hbot,body_bot=body_bot))
    # fix open-ended last rows: use median row height
    import statistics
    hs=[e['y1']-e['y0'] for e in entries if e['y1']<9999]
    med=statistics.median(hs) if hs else 20
    for e in entries:
        if e['y1']>=9999: e['y1']=e['y0']+med
    # notes below the table on the last page
    lp=heads[-1]['page']; p=doc[lp]
    bb=max(e['y1'] for e in entries if e['page']==lp)
    # outer box bottoms (gyn/urg/psy boxes extend below last row)
    for d in p.get_drawings():
        r=d['rect']
        if d.get('color') and r.width>200 and r.y0<bb and abs(r.y1-bb)<25 and r.height>60: bb=max(bb,r.y1)
    nb=[b for b in blocks(p,bb+1.2,790)]
    if nb:
        notes=dict(page=lp,y0=nb[0][0],y1=nb[-1][1])
        # the notes box can run past the usual bottom margin: take its drawn background
        for d in p.get_drawings():
            r=d['rect']
            if r.width>300 and r.height>20 and notes['y0']-14<=r.y0<=notes['y0']+1 and r.y1>notes['y1']:
                notes['y0']=min(notes['y0'],r.y0); notes['y1']=r.y1
        if notes['y1']>790:
            notes['y1']=max(notes['y1'],max([b[3] for b in p.get_text('blocks') if notes['y0']<=b[1]<notes['y1']] or [0]))
    heads[-1]['body_bot']=bb
    entries.sort(key=lambda e:e['num'])
    return dict(flow=flow,heads=heads,entries=entries,notes=notes,tstart=tstart)
if __name__=="__main__":
    import sys
    S=json.load(open('structure.json'))
    for m in sys.argv[1:]:
        d=fitz.open(f'../pdfs/{m}.pdf')
        for ci,c in enumerate(S[m]):
            if not c['start']: continue
            try: A=analyze(d,m,c)
            except Exception as ex: print(m,ci,c['title'][:30],"ERR",repr(ex)); continue
            cards=[b for b in A['flow'] if b['kind']=='card']
            nums=[b['num'] for b in cards]; en=[e['num'] for e in A['entries']]
            ok=nums==list(range(1,len(nums)+1)) and en==nums
            kinds={k:sum(1 for b in A['flow'] if b['kind']==k) for k in ('header','band_case','band_iso','case','other')}
            if not ok or kinds['other'] or kinds['header']!=1:
                print(m,ci,c['title'][:30],"cards",len(cards),"entries",len(en),kinds, "BAD" if not ok else "", [b['text'][:50] for b in A['flow'] if b['kind']=='other'][:3], nums[:3], en[:3])
        print(m,"done")
