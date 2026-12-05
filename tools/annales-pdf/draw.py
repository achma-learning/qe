# Drawing primitives that reproduce each module's original look (calibrated from the original pages).
import pymupdf as fitz, re
FD="/usr/share/fonts/truetype/liberation/"
FF={'r':FD+"LiberationSans-Regular.ttf",'b':FD+"LiberationSans-Bold.ttf",'i':FD+"LiberationSans-Italic.ttf"}
FO={k:fitz.Font(fontfile=v) for k,v in FF.items()}
def H(c):
    if not isinstance(c,str): return c
    c=c.lstrip('#'); return tuple(int(c[i:i+2],16)/255 for i in (0,2,4))
def I2C(i): return ((i>>16)&255)/255,((i>>8)&255)/255,(i&255)/255
def sty(font): return 'b' if 'Bold' in font else ('i' if 'Italic' in font else 'r')
def tw(s,size,st='r'): return FO[st].text_length(s,size)
def put(page,x,y,s,size,color,st='r',align='l'):
    if isinstance(color,str): color=H(color)
    w=tw(s,size,st)
    if align=='r': x-=w
    elif align=='c': x-=w/2
    page.insert_text((x,y),s,fontsize=size,fontname={'r':'NR','b':'NB','i':'NI'}[st],fontfile=FF[st],color=color)
    return w
def clean(t):
    t=(t or "").replace(" "," ").replace("\t"," ")
    t=re.sub(r'[​﻿]','',t)
    out=[]
    for ch in t:
        if ch in "\n" or FO['r'].has_glyph(ord(ch)): out.append(ch)
        else: out.append({'‑':'-','‐':'-','≤':'≤','≥':'≥','→':'→','β':'β','α':'α'}.get(ch,'?' if ord(ch)>0x2000 else ch))
    return "".join(out)
def wrap(text,size,st,width):
    """greedy word wrap -> list of lines"""
    lines=[]
    for para in clean(text).split("\n"):
        words=para.split()
        if not words: continue
        cur=words[0]
        for w in words[1:]:
            if tw(cur+" "+w,size,st)<=width: cur+=" "+w
            else: lines.append(cur); cur=w
        while tw(cur,size,st)>width and len(cur)>4:   # very long token
            k=len(cur)
            while k>1 and tw(cur[:k],size,st)>width: k-=1
            lines.append(cur[:k]); cur=cur[k:]
        lines.append(cur)
    return lines or [""]
RED=re.compile(r"\b(sauf|SAUF|fausses?|FAUSSES?|inexactes?|INEXACTES?|incorrectes?|INCORRECTES?)\b")
def put_rich(page,x,y,s,size,color,st,red=None):
    """draw a line, colouring RED words when red colour given"""
    if not red or not RED.search(s): return put(page,x,y,s,size,color,st)
    pos=0
    for mm in RED.finditer(s):
        if mm.start()>pos: x+=put(page,x,y,s[pos:mm.start()],size,color,st)
        x+=put(page,x,y,mm.group(0),size,red,st); pos=mm.end()
    if pos<len(s): put(page,x,y,s[pos:],size,color,st)
KAP=0.5523
def rrect(page,r,rad,fill=None,color=None,width=1.0,left_only=False):
    r=fitz.Rect(r); rad=min(rad,r.width/2,r.height/2)
    sh=page.new_shape()
    if rad<=0.01: sh.draw_rect(r)
    else:
        x0,y0,x1,y1=r; k=rad*KAP; P=fitz.Point
        sh.draw_line(P(x0+rad,y0),P(x1-rad,y0))
        sh.draw_bezier(P(x1-rad,y0),P(x1-rad+k,y0),P(x1,y0+rad-k),P(x1,y0+rad))
        sh.draw_line(P(x1,y0+rad),P(x1,y1-rad))
        sh.draw_bezier(P(x1,y1-rad),P(x1,y1-rad+k),P(x1-rad+k,y1),P(x1-rad,y1))
        sh.draw_line(P(x1-rad,y1),P(x0+rad,y1))
        sh.draw_bezier(P(x0+rad,y1),P(x0+rad-k,y1),P(x0,y1-rad+k),P(x0,y1-rad))
        sh.draw_line(P(x0,y1-rad),P(x0,y0+rad))
        sh.draw_bezier(P(x0,y0+rad),P(x0,y0+rad-k),P(x0+rad-k,y0),P(x0+rad,y0))
    sh.finish(fill=fill,color=color,width=width if color else 0,closePath=True)
    sh.commit()
def radius_of(dr):
    cs=[i for i in dr['items'] if i[0]=='c']
    return max([abs(i[4].x-i[1].x) for i in cs],default=0)
def circle(page,c,r,fill=None,color=None,width=0.8):
    page.draw_circle(c,r,fill=fill,color=color,width=width if color else 0)
# ---------------------------------------------------------------- cards
MOD={ # wrap limits & spacings
 'orl':dict(stem_max=545.3,opt_max=545.3,stem_ls=13.2,opt_sp=17.2,opt_wrap=11.2),
 'psy':dict(stem_max=542.6,opt_max=542.6,stem_ls=13.2,opt_sp=17.2,opt_wrap=11.2),
 'urg':dict(stem_max=542.9,opt_max=542.7,stem_ls=13.2,opt_sp=17.2,opt_wrap=11.2),
 'gyn':dict(stem_max=475.3,opt_max=549.2,stem_ls=11.4,opt_sp=13.0,opt_wrap=10.4),
}
REDC={'gyn':'#c62828','orl':'#c0392b'}
def _spans(p,y0,y1):
    for b in p.get_text("dict")['blocks']:
        for l in b.get('lines',[]):
            for s in l['spans']:
                if y0-1<=s['bbox'][1] and s['bbox'][3]<=y1+1 and s['text'].strip(): yield s
def calib_card(p,y0,y1,m):
    D=[d for d in p.get_drawings() if d['rect'].y0>=y0-1.5 and d['rect'].y1<=y1+1.5]
    big=[d for d in D if d.get('fill') and d['rect'].width>400]
    card=max(big,key=lambda d:d['rect'].height)
    R=fitz.Rect(card['rect'])
    st=[d for d in D if d.get('color') and d['rect'].width>400]
    stroke=st[0]['color'] if st else card.get('color'); sw=(st[0]['width'] if st else card.get('width')) or 0.8
    rad=max([radius_of(d) for d in D if d['rect'].width>400]+[0])
    if rad<1: rad=6.0
    circ=[d for d in D if d.get('fill') and 12<d['rect'].width<26 and d['rect'].x0<75 and abs(d['rect'].width-d['rect'].height)<0.5 and d['fill']!=(1,1,1)]
    nc=min(circ,key=lambda d:d['rect'].y0)
    sp=list(_spans(p,y0,y1))
    num=[s for s in sp if re.fullmatch(r'\d+',s['text'].strip()) and s['color']==0xffffff and s['bbox'][0]<75][0]
    sx=78.0 if m!='gyn' else 68.0; ox=98.0 if m!='gyn' else 84.0
    stem=[s for s in sp if abs(s['origin'][0]-sx)<0.6 and 'Bold' in s['font'] and s['color']!=0xffffff]
    opt=[s for s in sp if abs(s['origin'][0]-ox)<0.6]
    ocirc=sorted([d for d in D if d.get('fill')==(1,1,1) or (d.get('fill') and min(d['fill'])>0.98) if 7<d['rect'].width<15 and d['rect'].x0<100],key=lambda d:d['rect'].y0)
    oc=ocirc[0]; ocr=fitz.Rect(oc['rect']); occ=fitz.Point((ocr.x0+ocr.x1)/2,(ocr.y0+ocr.y1)/2)
    lets=[s for s in sp if re.fullmatch(r'[A-E]',s['text'].strip()) and s['bbox'][0]<ocr.x1 and s['bbox'][2]>ocr.x0]
    lt=min(lets,key=lambda s:s['bbox'][1])
    lastc=fitz.Rect(ocirc[-1]['rect']); lastcy=(lastc.y0+lastc.y1)/2
    sb=sorted(set(round(s['origin'][1],1) for s in stem))
    code=[s for s in sp if re.fullmatch(r'\(\d\d/[A-Z0-9]+/\d+\)',s['text'].strip())]
    ncr=fitz.Rect(nc['rect'])
    c=dict(x0=R.x0,x1=R.x1,fill=card['fill'],stroke=stroke,sw=sw,rad=rad,
      nc_dx=(ncr.x0+ncr.x1)/2-R.x0, nc_dy=(ncr.y0+ncr.y1)/2-R.y0, nc_r=ncr.width/2, nc_fill=nc['fill'],
      nc_stroke=nc.get('color'), nc_sw=nc.get('width') or 0,
      num_size=num['size'], num_font=sty(num['font']), num_dy=num['origin'][1]-(ncr.y0+ncr.y1)/2,
      sx=sx, stem_b0=sb[0]-R.y0, stem_size=stem[0]['size'], stem_color=stem[0]['color'],
      dy_opt=occ.y-sb[-1], oc_x=occ.x, oc_r=ocr.width/2, oc_stroke=oc.get('color'), oc_sw=oc.get('width') or 1.0,
      let_size=lt['size'], let_color=lt['color'], let_font=sty(lt['font']), let_dy=lt['origin'][1]-occ.y,
      ox=ox, opt_size=opt[0]['size'], opt_color=opt[0]['color'], opt_dy=opt[0]['origin'][1]-occ.y,
      pad_b=R.y1-lastcy)
    if code: c.update(code_size=code[0]['size'],code_color=code[0]['color'],code_x1=code[0]['bbox'][2],code_dy=code[0]['origin'][1]-sb[0])
    c.update(MOD[m]); c['m']=m
    return c
def card_layout(c,stem,options,chip=None,code=None):
    L=[]; y=c['stem_b0']
    sl=wrap(stem,c['stem_size'],'b',c['stem_max']-c['sx'])
    for i,t in enumerate(sl): L.append(('stem',c['sx'],y+i*c['stem_ls'],t))
    yb=y+(len(sl)-1)*c['stem_ls']
    cy=yb+c['dy_opt']
    for o in options:
        ol=wrap(o['text'],c['opt_size'],'r',c['opt_max']-c['ox'])
        L.append(('opt',cy,o['letter'],ol))
        last=cy; cy+=c['opt_sp']+(len(ol)-1)*c['opt_wrap']
    h=last+c['pad_b']
    if chip:
        cl=wrap(chip,7.4,'i',c['opt_max']-c['sx'])
        base=last+c['pad_b']-1.5
        for i,t in enumerate(cl): L.append(('chip',c['sx'],base+i*9.6,t))
        h=base+(len(cl)-1)*9.6+8.5
    if code: L.append(('code',code))
    return L,h
def draw_card(page,c,y,num,stem,options,chip=None,code=None,accent_override=None):
    L,h=card_layout(c,stem,options,chip,code)
    R=fitz.Rect(c['x0'],y,c['x1'],y+h)
    rrect(page,R,c['rad'],fill=c['fill'],color=c['stroke'],width=c['sw'])
    ncc=fitz.Point(R.x0+c['nc_dx'],y+c['nc_dy'])
    circle(page,ncc,c['nc_r'],fill=c['nc_fill'],color=c['nc_stroke'],width=c['nc_sw'])
    put(page,ncc.x,ncc.y+c['num_dy'],str(num),c['num_size'],(1,1,1),c['num_font'],'c')
    red=REDC.get(c['m'])
    for it in L:
        if it[0]=='stem': put_rich(page,it[1],y+it[2],it[3],c['stem_size'],I2C(c['stem_color']),'b',red)
        elif it[0]=='opt':
            _,cy,letter,ol=it; cc=fitz.Point(c['oc_x'],y+cy)
            circle(page,cc,c['oc_r'],fill=(1,1,1),color=c['oc_stroke'],width=c['oc_sw'])
            put(page,cc.x,cc.y+c['let_dy'],letter,c['let_size'],I2C(c['let_color']),c['let_font'],'c')
            for i,t in enumerate(ol): put_rich(page,c['ox'],cc.y+c['opt_dy']+i*c['opt_wrap'],t,c['opt_size'],I2C(c['opt_color']),'r',red)
        elif it[0]=='chip': put(page,it[1],y+it[2],it[3],7.4,'#a0661a','i')
        elif it[0]=='code' and 'code_size' in c:
            put(page,c['code_x1'],y+c['stem_b0']+c['code_dy'],f"({it[1]})",c['code_size'],I2C(c['code_color']),'b','r')
    return h
def card_height(c,stem,options,chip=None,code=None): return card_layout(c,stem,options,chip,code)[1]
# ---------------------------------------------------------------- case boxes / bands
CASE={
 'orl':dict(x0=40,x1=555.3,fill='#f4f0fd',stroke='#b9a6ee',sw=0.9,rad=5,lab=('b',8.5,'#5b3fb5'),lx=51,lb=15.5,body=('r',9.5,'#2b2350'),bb=29.5,ls=12.8,max=545,pad=11.3,inline=False),
 'urg':dict(x0=40,x1=555.3,fill='#f4f0fd',stroke='#d6ccf2',sw=0.8,rad=3,lab=('b',8.5,'#6b4bc2'),lx=54,lb=16.7,body=('r',9.5,'#33414f'),bb=29.6,ls=12.4,max=541,pad=12.8,inline=False),
 'gyn':dict(x0=36,x1=559.3,fill='#fff7e1',stroke='#f0d589',sw=0.7,rad=6,lab=('b',8.3,'#4a3a10'),lx=53,lb=15.3,body=('r',8.3,'#4a3a10'),bb=15.3,ls=11.0,max=541.6,pad=9.7,inline=True,bar='#e0a100'),
 'psy':dict(x0=40.5,x1=554.8,fill='#ffffff',stroke='#1d6fd8',sw=1.1,rad=6,lab=('b',8.5,'#1d6fd8'),lx=52,lb=15.5,body=('r',9.6,'#26303d'),bb=29.6,ls=13.0,max=543,pad=11.4,inline=False),
}
def case_layout(m,label,text):
    k=CASE[m]; st,size,col=k['body']
    if k['inline']:
        lw=tw(label+" ",size,'b')
        first=wrap(text,size,st,k['max']-k['lx']-lw)
        # re-wrap: first line shorter
        words=clean(text).split(); lines=[]; cur=""; width=k['max']-k['lx']-lw
        for w in words:
            if not cur: cur=w; continue
            if tw(cur+" "+w,size,st)<=width: cur+=" "+w
            else: lines.append(cur); cur=w; width=k['max']-k['lx']
        if cur: lines.append(cur)
        h=k['bb']+(len(lines)-1)*k['ls']+k['pad']
        return lines,h,lw
    lines=wrap(text,size,st,k['max']-k['lx'])
    return lines,k['bb']+(len(lines)-1)*k['ls']+k['pad'],0
def draw_case(page,m,y,label,text,accent=None):
    k=CASE[m]; lines,h,lw=case_layout(m,label,text); st,size,col=k['body']
    R=fitz.Rect(k['x0'],y,k['x1'],y+h)
    stroke=k['stroke'] if not (m=='psy' and accent) else accent
    rrect(page,R,k['rad'],fill=H(k['fill']),color=H(stroke),width=k['sw'])
    if k.get('bar'): rrect(page,fitz.Rect(R.x0,R.y0,R.x0+5,R.y1),2.5,fill=H(k['bar']))
    ls,lsz,lc=k['lab']
    if m=='psy' and accent: lc=accent
    put(page,k['lx'],y+k['lb'],label,lsz,lc,ls)
    for i,t in enumerate(lines):
        x=k['lx']+(lw if (k['inline'] and i==0) else 0)
        put(page,x,y+k['bb']+i*k['ls'],t,size,col,st)
    return h
def case_height(m,label,text): return case_layout(m,label,text)[1]
def draw_band(page,y,label,right,color):
    rrect(page,fitz.Rect(40,y,555.3,y+23),5.0,fill=H(color) if isinstance(color,str) else color)
    put(page,52,y+15.5,label,10.5,(1,1,1),'b'); put(page,543.3,y+14.8,right,9.0,(1,1,1),'r','r')
    return 23.0
