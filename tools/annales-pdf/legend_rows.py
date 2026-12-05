# Insert new session rows (26/N, psy 25/R) into the legend "table des sessions" page.
import pymupdf as fitz, json, sys, shutil
FD="/usr/share/fonts/truetype/liberation/"
FONTS={"R":FD+"LiberationSans-Regular.ttf","B":FD+"LiberationSans-Bold.ttf","I":FD+"LiberationSans-Italic.ttf"}
LEG={"orl":4,"gyn":3,"psy":4,"urg":3}
def rgb(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def fkey(font): return "B" if "Bold" in font else ("I" if "Italic" in font else "R")

def clone(page, dr, dy):
    sh=page.new_shape()
    for it in dr['items']:
        if it[0]=='l': sh.draw_line(it[1]+(0,dy), it[2]+(0,dy))
        elif it[0]=='c': sh.draw_bezier(it[1]+(0,dy),it[2]+(0,dy),it[3]+(0,dy),it[4]+(0,dy))
        elif it[0]=='re': sh.draw_rect(it[1]+(0,dy))
        elif it[0]=='qu': sh.draw_quad(it[1]+(0,dy))
    sh.finish(fill=dr.get('fill'), color=dr.get('color'), width=dr.get('width') or 1,
              closePath=dr.get('closePath',False), even_odd=dr.get('even_odd',False),
              lineCap=max(dr.get('lineCap') or (0,)) if dr.get('lineCap') else 0, lineJoin=dr.get('lineJoin') or 0,
              fill_opacity=dr.get('fill_opacity') or 1, stroke_opacity=dr.get('stroke_opacity') or 1)
    sh.commit()

def txt(page, x, y, s, key, size, color, align=None, width=None):
    page.insert_font(fontname="L"+key, fontfile=FONTS[key])
    if align=="c":
        w=fitz.Font(fontfile=FONTS[key]).text_length(s, size); x=x-w/2
    page.insert_text((x,y), s, fontname="L"+key, fontsize=size, color=rgb(color) if isinstance(color,str) else color)

def spans_in(page, y0, y1):
    out=[]
    for b in page.get_text("dict")['blocks']:
        for l in b.get('lines',[]):
            for s in l['spans']:
                if s['text'].strip() and y0<= (s['bbox'][1]+s['bbox'][3])/2 <y1: out.append(s)
    return out

def rebuild(doc, pno, segs):
    """segs: list of (clip_y0, clip_y1, dy). Re-composes page pno from a pristine copy."""
    src=fitz.open(); src.insert_pdf(doc, from_page=pno, to_page=pno)
    p=doc[pno]; W=p.rect.width
    p.clean_contents()
    for x in p.get_contents(): doc.update_stream(x, b" ")
    for a,b,dy in segs:
        p.show_pdf_page(fitz.Rect(0,a+dy,W,b+dy), src, 0, clip=fitz.Rect(0,a,W,b))
    return src

def shift_links(p, segs):
    for l in p.get_links():
        r=l['from']; cy=(r.y0+r.y1)/2
        for a,b,dy in segs:
            if dy and a<=cy<b:
                l['from']=r+(0,dy,0,dy); p.update_link(l); break

def do(m, path):
    doc=fitz.open(path)
    o2n={int(k):v for k,v in json.load(open(f'map_{m}.json')).items()}
    pno=o2n[LEG[m]-1]; p=doc[pno]
    D=p.get_drawings()
    if m=="orl":
        Y,h=438.0,16.5
        segs=[(0,Y,0),(Y,700,h),(700,p.rect.height,0)]
        ref=[s for s in spans_in(p,Y,Y+h)]
        rebuild(doc,pno,segs); p=doc[pno]
        p.draw_rect(fitz.Rect(40,Y,555.3,Y+h), color=None, fill=rgb("#ffffff"))
        p.draw_line((40,Y+h),(555.3,Y+h), color=rgb("#e1e6ec"), width=0.5)
        vals={"25/N":"26/N","Session Février 2025":"Session Normale 2026","2024-2025":"2025-2026","disponible":"disponible"}
        for s in ref: txt(p, s['origin'][0], s['origin'][1], vals[s['text'].strip()], fkey(s['font']), s['size'], fitz.sRGB_to_pdf(s['color']))
        shift_links(p,segs)
    elif m=="gyn":
        Y,h=420.0,14.2; TB=652.0   # table bottom region / symbols box shifts less (gap absorbs 5pt)
        segs=[(0,Y,0),(Y,TB,h),(TB,790,h-5),(790,p.rect.height,0)]
        ref=spans_in(p,Y,Y+h); refd=[d for d in D if Y<d['rect'].y0 and d['rect'].y1<Y+h and d['rect'].x0>45]
        rebuild(doc,pno,segs); p=doc[pno]
        p.draw_rect(fitz.Rect(36.45,Y,558.85,Y+h), color=None, fill=(1,1,1))
        for x in (36.0,559.3): p.draw_line((x,Y-0.5),(x,Y+h+0.5), color=rgb("#d5dbe6"), width=0.9)
        for d in refd: clone(p,d,0)
        vals={"25/R":"26/N","Session Septembre 2025":"Session Normale 2026","2024-2025":"2025-2026","officielle":"officielle"}
        for s in ref: txt(p, s['origin'][0], s['origin'][1], vals[s['text'].strip()], fkey(s['font']), s['size'], fitz.sRGB_to_pdf(s['color']))
        shift_links(p,segs)
    elif m=="urg":
        Y,h=346.8,24.5
        segs=[(0,Y,0),(Y,760,h),(760,p.rect.height,0)]
        ref=spans_in(p,Y,Y+h); refd=[d for d in D if Y<d['rect'].y0 and d['rect'].y1<Y+h]
        rebuild(doc,pno,segs); p=doc[pno]
        p.draw_rect(fitz.Rect(40.45,Y,554.55,Y+h), color=None, fill=(1,1,1))
        for x in (40.0,555.0): p.draw_line((x,Y-0.5),(x,Y+h+0.5), color=rgb("#cfd8e3"), width=0.9)
        for d in refd: clone(p,d,0)
        vals={"25/N":"26/N","Session Février 2025":"Session Normale 2026","Normale · 1ère session":"Normale · 1ère session",
              "2024-2025":"2025-2026","50":"50","fournie *":"fournie"}
        for s in ref: txt(p, s['origin'][0], s['origin'][1], vals[s['text'].strip()], fkey(s['font']), s['size'], fitz.sRGB_to_pdf(s['color']))
        shift_links(p,segs)
    elif m=="psy":
        # redraw the whole body: 19 rows at 15.2pt
        HB,RH=430.0,15.2
        rows=[]
        for i in range(17):
            y0=HB+i*16.2; rows.append([(s['text'],s['origin'][0],s['origin'][1]-y0,fkey(s['font']),s['size'],fitz.sRGB_to_pdf(s['color']), (s['bbox'][0]+s['bbox'][2])/2) for s in spans_in(p,y0,y0+16.2)])
        def mk(tmpl, vals): return [(vals.get(t.strip(),t),x,oy,k,sz,c,cx) for (t,x,oy,k,sz,c,cx) in tmpl]
        new26=mk(rows[0],{"25/N":"26/N","1ère Session · Février 2025":"1ère Session · 2026","2024-2025":"2025-2026"})
        tmplR=rows[2]  # 24/R row
        new25R=mk(tmplR,{"24/R":"25/R","2ème Session (Rattrapage) · Septembre 2024":"2ème Session (Rattrapage) · 2025","2023-2024":"2024-2025"})
        allrows=[new26,rows[0],new25R]+rows[1:]
        n=len(allrows); BOT=HB+n*RH
        boxtop=717.4; dyb=BOT+12-boxtop
        segs=[(0,HB,0),(boxtop-2,800,dyb),(800,p.rect.height,0)]
        hdr=[s for s in spans_in(p,385,412) if '17' in s['text']]
        for s in hdr: p.add_redact_annot(fitz.Rect(s['bbox']), fill=False)
        p.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE, text=fitz.PDF_REDACT_TEXT_REMOVE)
        rebuild(doc,pno,segs); p=doc[pno]
        for i in range(n):
            y0=HB+i*RH
            p.draw_rect(fitz.Rect(40,y0,555.3,y0+RH), color=None, fill=rgb("#ffffff" if i%2==0 else "#f3f6fb"))
            if i<n-1: p.draw_line((40,y0+RH),(555.3,y0+RH), color=rgb("#cdd6e4"), width=0.5)
        for x in (102,319,439): p.draw_line((x,HB),(x,BOT), color=rgb("#cdd6e4"), width=0.5)
        bd=[d for d in D if d.get('color') and abs(d['rect'].y1-705.4)<0.2 and d['rect'].width>500][0]
        # stretch outer rounded border: move points below 600 by (BOT-705.4)
        sh=p.new_shape(); off=BOT-705.4
        f=lambda pt: fitz.Point(pt.x, pt.y+off if pt.y>600 else pt.y)
        for it in bd['items']:
            if it[0]=='l': sh.draw_line(f(it[1]),f(it[2]))
            elif it[0]=='c': sh.draw_bezier(f(it[1]),f(it[2]),f(it[3]),f(it[4]))
        sh.finish(color=bd['color'], width=bd['width'], closePath=bd.get('closePath',False)); sh.commit()
        for i,r in enumerate(allrows):
            y0=HB+i*RH; base=y0+(RH-16.2)/2
            for (t,x,oy,k,sz,c,cx) in r:
                if x<100 or (330<cx<560): txt(p,cx,base+oy,t,k,sz,c,align="c")  # centred columns
                else: txt(p,x,base+oy,t,k,sz,c)
        for s in hdr:
            txt(p,s['origin'][0],s['origin'][1],s['text'].replace('17','19'),fkey(s['font']),s['size'],fitz.sRGB_to_pdf(s['color']))
        shift_links(p,segs)
    doc.save(path+".tmp", garbage=3, deflate=True); doc.close(); shutil.move(path+".tmp", path)

for m in sys.argv[1:]:
    do(m, f"leg_{m}.pdf"); print("done",m)
