import json,re,pymupdf as fitz
SOM={"orl":[2,3],"gyn":[3,4],"psy":[1,2],"urg":[1,2]}  # 0-based sommaire pages
def rows(m):
    d=fitz.open(f"../pdfs/{m}.pdf")
    out=[]
    for pi in SOM[m]:
        p=d[pi]
        words=p.get_text("words")
        # find lines containing 'p. N'
        lines={}
        for w in words:
            key=round((w[1]+w[3])/2)
            lines.setdefault(key,[]).append(w)
        # merge close keys
        keys=sorted(lines)
        merged=[]
        for k in keys:
            if merged and k-merged[-1][0]<=3: merged[-1][1].extend(lines[k])
            else: merged.append([k,list(lines[k])])
        for k,ws in merged:
            ws.sort(key=lambda w:w[0])
            txt=" ".join(w[4] for w in ws)
            ps=re.findall(r'p\.\s*(\d+)',txt)
            if ps or 'aucune question' in txt:
                y0=min(w[1] for w in ws); y1=max(w[3] for w in ws)
                out.append(dict(page=pi,y0=y0,y1=y1,text=txt,pages=[int(x) for x in ps]))
    return out
if __name__=="__main__":
    for m in ["orl","gyn","psy","urg"]:
        print("==",m)
        for r in rows(m): print(r['page'],round(r['y0']),r['pages'],r['text'][:110])
