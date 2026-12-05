# Correction-table chrome capture / redraw, entry calibration and new-entry drawing.
import pymupdf as fitz, re, statistics
from draw import *
from analyze import TBL
def ctr(r): r=fitz.Rect(r); return fitz.Point((r.x0+r.x1)/2,(r.y0+r.y1)/2)
def capture_chrome(p,head,ents,m):
    """head: dict(y0,y1 (head slice bottom), body_bot); ents: entries of this page"""
    body_top=min(e['y0'] for e in ents); body_bot=head['body_bot']
    D=p.get_drawings()
    # header bar top: filled rect just above body_top containing 'Question'
    bars=[d for d in D if d.get('fill') and d['rect'].y1<=head['y1']+0.6 and d['rect'].y1>=body_top-2 and d['rect'].height>8 and d['rect'].width>90]
    bar_top=min([d['rect'].y0 for d in bars] or [body_top-18])
    hdr_idx=min([i for i,d in enumerate(D) if d in bars] or [0])
    cap=dict(bar_top=bar_top,body_top=body_top,body_bot=body_bot,bg=[],hl=[],vl=[],ol=[],boxbg=[])
    rows=sorted(set((round(e['y0'],1),round(e['y1'],1)) for e in ents))
    for i,d in enumerate(D):
        r=fitz.Rect(d['rect'])
        if r.y1<bar_top-0.5 or r.y0>body_bot+0.5: continue
        f=d.get('fill'); c=d.get('color')
        if f and r.height<40 and r.width>150 and r.y0>=body_top-0.6 and d['items'][0][0]=='re':
            k=[j for j,(a,b) in enumerate(rows) if abs(a-r.y0)<0.8]
            if k: cap['bg'].append(dict(x0=r.x0,x1=r.x1,color=f,parity=k[0]%2))
        elif c and r.height<0.3 and r.width>150 and body_top-0.6<=r.y0<=body_bot+0.6:
            cap['hl'].append(dict(x0=r.x0,x1=r.x1,color=c,w=d['width'],top=abs(r.y0-body_top)<0.6,bot=abs(r.y0-body_bot)<0.6))
        elif c and r.width<0.3 and r.height>40:
            cap['vl'].append(dict(x=r.x0,dy0=r.y0-bar_top,dy1=r.y1-body_bot,color=c,w=d['width']))
        elif c and r.width>200 and r.height>40:
            own=[e['y1'] for e in ents if r.x0-1<=(TBL[m]['cols'][e['col']][0]+TBL[m]['cols'][e['col']][1])/2<=r.x1+1]
            cap['ol'].append(dict(x0=r.x0,x1=r.x1,dy0=r.y0-bar_top,dy1=r.y1-(max(own) if own else body_bot),y1=r.y1,color=c,w=d['width'],rad=radius_of(d),fill=f,top=i>hdr_idx,full=r.width>400))
        elif f and r.width>200 and r.height>40 and min(f)>0.98:
            cap['boxbg'].append(dict(x0=r.x0,x1=r.x1,dy0=r.y0-bar_top,dy1=r.y1-body_bot))
    # dedupe hl by x-range
    seen=set(); hl=[]
    for h in cap['hl']:
        k=(round(h['x0']),round(h['x1']))
        if k in seen: continue
        seen.add(k); hl.append(h)
    cap['hl_top']=any(h['top'] for h in cap['hl']); cap['hl']=hl
    cap['equal']=len(set(round(o['y1']) for o in cap['ol']))<=1
    bgs={}
    for b in cap['bg']: bgs.setdefault((round(b['x0'],1),round(b['x1'],1)),b)
    cap['bg']=list(bgs.values())
    cap['vl']=[v for v in cap['vl'] if not any(abs(v['x']-o['x0'])<0.8 or abs(v['x']-o['x1'])<0.8 for o in cap['ol'])]
    vs={}
    for v in cap['vl']: vs[round(v['x'],1)]=v
    cap['vl']=list(vs.values())
    return cap
def chrome_strips(m,body_top,body_bot):
    return [fitz.Rect(a,body_top+0.4,b,body_bot-0.4) for a,b in TBL[m]['strips']]
def draw_chrome(page,cap,bar_top,body_top,heights,phase,ncol=None):
    """phase 'under' (before head slice) or 'over' (after)"""
    body_bot=body_top+sum(heights)
    ncol=ncol or (len(heights),len(heights))
    def nrows(x0,x1):
        if x1-x0>400 or cap['equal']: return len(heights)
        return ncol[0] if x0<297 else ncol[1]
    def obot(o): return body_top+sum(heights[:nrows(o['x0'],o['x1'])])+o['dy1']
    if phase=='under':
        for o in cap['ol']:
            if not o['top']:
                rrect(page,fitz.Rect(o['x0'],bar_top+o['dy0'],o['x1'],obot(o)),o['rad'],fill=o['fill'],color=o['color'],width=o['w'])
            elif o['fill']:
                rrect(page,fitz.Rect(o['x0'],bar_top+o['dy0'],o['x1'],obot(o)),o['rad'],fill=o['fill'])
        y=body_top
        for i,h in enumerate(heights):
            for b in cap['bg']:
                if b['parity']==i%2 and i<nrows(b['x0'],b['x1']): page.draw_rect(fitz.Rect(b['x0'],y,b['x1'],y+h),fill=b['color'],color=None,width=0)
            y+=h
        return
    y=body_top
    for i,h in enumerate(heights):
        for l in cap['hl']:
            if (i>0 or cap['hl_top']) and i<nrows(l['x0'],l['x1']): page.draw_line((l['x0'],y),(l['x1'],y),color=l['color'],width=l['w'])
        y+=h
    for l in cap['hl']:
        if any(x['bot'] for x in cap['hl']): page.draw_line((l['x0'],y),(l['x1'],y),color=l['color'],width=l['w'])
    for v in cap['vl']:
        page.draw_line((v['x'],bar_top+v['dy0']),(v['x'],body_bot+v['dy1']),color=v['color'],width=v['w'])
    for o in cap['ol']:
        if o['top']: rrect(page,fitz.Rect(o['x0'],bar_top+o['dy0'],o['x1'],obot(o)),o['rad'],color=o['color'],width=o['w'])
# ---------------------------------------------------------------- entry content
def entry_items(p,e,m):
    cols=TBL[m]['cols']; x0,x1=cols[e['col']]
    R=fitz.Rect(x0+0.5,e['y0']+0.3,x1-0.5,e['y1']-0.3)
    sp=[s for b in p.get_text("dict")['blocks'] for l in b.get('lines',[]) for s in l['spans'] if s['text'].strip() and R.contains(ctr(s['bbox']))]
    dr=[d for d in p.get_drawings() if R.contains(ctr(d['rect'])) and d['rect'].height<R.height and d['rect'].width<60 and d['rect'].height>2]
    return R,sp,dr
def content_box(p,e,m):
    R,sp,dr=entry_items(p,e,m)
    bb=None
    for s in sp: bb=fitz.Rect(s['bbox']) if bb is None else bb|fitz.Rect(s['bbox'])
    for d in dr: bb=fitz.Rect(d['rect']) if bb is None else bb|fitz.Rect(d['rect'])
    return R,bb
def calib_entries(p,ents,m):
    cols=TBL[m]['cols']; cal=dict(m=m)
    filled=[];unfilled=[];letters=[]
    for e in ents:
        R,sp,dr=entry_items(p,e,m); x0=cols[e['col']][0]; cy=(e['y0']+e['y1'])/2
        ns=e['numspan']
        if 'num' not in cal:
            cal['num']=dict(size=ns['size'],font=sty(ns['font']),color=ns['color'],dx=ns['bbox'][0]-x0,dxc=(ns['bbox'][0]+ns['bbox'][2])/2-x0,dy=ns['origin'][1]-cy)
        cs=[s for s in sp if re.search(r'\(\d\d/',s['text'])]
        if cs and ('code' not in cal or abs(cs[0]['size']-9.0)<0.05 and cal['code']['size']<9):
            s=cs[0]; cal['code']=dict(size=s['size'],font=sty(s['font']),color=s['color'],dx=s['bbox'][0]-x0,dy=s['origin'][1]-cy)
        circ=[d for d in dr if abs(d['rect'].width-d['rect'].height)<0.6 and 8<d['rect'].width<17]
        if m in('gyn','urg') and 'numc' not in cal:
            nc=[d for d in circ if fitz.Rect(d['rect']).contains(ctr(ns['bbox']))]
            if nc:
                r=fitz.Rect(nc[0]['rect']); cal['numc']=dict(dx=ctr(r).x-x0,dy=ctr(r).y-cy,r=r.width/2,fill=nc[0]['fill'])
        pc=[d for d in circ if not fitz.Rect(d['rect']).contains(ctr(ns['bbox']))]
        for d in pc:
            r=fitz.Rect(d['rect']); c=ctr(r)
            L=[s for s in sp if re.fullmatch(r'[A-E]',s['text'].strip()) and r.contains(ctr(s['bbox']))]
            rec=dict(dx=c.x-x0,dy=c.y-cy,r=r.width/2,fill=d.get('fill'),color=d.get('color'),w=d.get('width') or 0,
                     let=(dict(size=L[0]['size'],font=sty(L[0]['font']),color=L[0]['color'],dy=L[0]['origin'][1]-c.y,L=L[0]['text'].strip()) if L else None))
            if d.get('fill') and min(d['fill'])>0.98: unfilled.append(rec)
            else: filled.append(rec)
        if m=='psy':
            ls=[s for s in sp if re.fullmatch(r'[A-E]+',s['text'].strip()) and s['bbox'][0]-x0>120]
            if ls and 'ptxt' not in cal: s=ls[0]; cal['ptxt']=dict(size=s['size'],font=sty(s['font']),color=s['color'],dx=s['bbox'][0]-x0,dy=s['origin'][1]-cy)
    if filled: cal['on']=next((f for f in filled if f['let']),filled[0])
    if unfilled: cal['off']=next((f for f in unfilled if f['let']),unfilled[0])
    if m in('orl','urg'):
        slots={}
        for f in filled+unfilled:
            if f['let']: slots.setdefault(f['let']['L'],[]).append(f['dx'])
        cal['slots']={k:statistics.median(v) for k,v in slots.items()}
    if m=='gyn' and filled:
        cal['step']=15.6
        cal['cellc']=(cal.get('vline',152.8)+ (cols[0][1]-cols[0][0]))/2
    return cal
def draw_entry(page,cal,x0,cy,num,code,q,ann_stamp=None):
    m=cal['m']; n=cal['num']
    if m in('gyn','urg'):
        c=cal['numc']; cc=fitz.Point(x0+c['dx'],cy+c['dy'])
        circle(page,cc,c['r'],fill=c['fill'])
        put(page,cc.x,cy+n['dy'],str(num),n['size'],(1,1,1),n['font'],'c')
    else:
        put(page,x0+n['dx'],cy+n['dy'],f"Q{num}",n['size'],I2C(n['color']),n['font'])
    cd=cal['code']
    if m=='orl':
        cx=x0+n['dx']+tw(f"Q{num} ",n['size'],n['font'])
        put(page,cx,cy+cd['dy'],f"({code})",9.0,I2C(cd['color']),cd['font'])
    else: put(page,x0+cd['dx'],cy+cd['dy'],f"({code})",cd['size'],I2C(cd['color']),cd['font'])
    corr=set(q.get('correct') or [])
    if q.get('annulled') or not corr:
        if ann_stamp: ann_stamp(page,x0,cy)
        return
    if m in('orl','urg'):
        for L in "ABCDE":
            if L not in cal['slots']: continue
            st=cal['on'] if L in corr else cal['off']
            cc=fitz.Point(x0+cal['slots'][L],cy+cal['on']['dy'])
            circle(page,cc,st['r'],fill=st['fill'],color=st['color'],width=st['w'])
            lt=st['let']; put(page,cc.x,cc.y+lt['dy'],L,lt['size'],I2C(lt['color']),lt['font'],'c')
        if q.get('isProbable'): put(page,x0+cal['slots']['E']+cal['off']['r']+4,cy+3,"≈",8.5,'#b7791f','b')
    elif m=='gyn':
        st=cal['on']; ls=sorted(corr); k=len(ls)
        xc=x0+cal['cellc']
        for j,L in enumerate(ls):
            cc=fitz.Point(xc+(j-(k-1)/2)*cal['step'],cy+st['dy'])
            circle(page,cc,st['r'],fill=st['fill'])
            lt=st['let']; put(page,cc.x,cc.y+lt['dy'],L,lt['size'],(1,1,1),lt['font'],'c')
        if q.get('isProbable'): put(page,xc+((k-1)/2)*cal['step']+st['r']+3,cy+3,"≈",9,'#b7791f','b')
    else:
        t=cal['ptxt']; w=put(page,x0+t['dx'],cy+t['dy'],"".join(sorted(corr)),t['size'],I2C(t['color']),t['font'])
        if q.get('isProbable'): put(page,x0+t['dx']+w+3,cy+t['dy'],"≈",8.5,'#b7791f','b')
