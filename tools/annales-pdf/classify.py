import json,re,unicodedata
from difflib import SequenceMatcher
from collections import Counter,defaultdict
from config import *
R=json.load(open('repo.json')); S=json.load(open('structure.json'))
def norm(s):
    s=unicodedata.normalize('NFKD',s.lower()); s=''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+',' ',s).strip()
def qsig(q): return norm(q['text'])+' | '+' | '.join(norm(o['text']) for o in q['options'])
def classify(m):
    qs=R[SLUG[m]]['questions']; cls=R[SLUG[m]]['cls']; cours=S[m]
    inv={v:k for k,v in CODES[m].items()}; newinv={v:k for k,v in NEW[m].items()}
    code2cours={}
    for i,c in enumerate(cours):
        for cd in c['codes']: code2cours[cd]=i
    old=[];new=[]
    for q in qs:
        if q['exam'] in inv:
            cd=f"{inv[q['exam']]}/{q['qn']}"
            q['code']=cd
            if cd in code2cours: q['cours']=code2cours[cd]; old.append(q)
            else: new.append(q); q['missing']=True
        elif q['exam'] in newinv:
            q['code']=f"{newinv[q['exam']]}/{q['qn']}"; new.append(q)
    # lesson -> cours majority
    vote=defaultdict(Counter)
    for q in old:
        for l in cls.get(f"{q['exam']}#{q['qn']}",{}).get('c',[])[:1]: vote[l][q['cours']]+=1
    sig={id(q):qsig(q) for q in old}
    for q in new:
        s=qsig(q); dups=[]
        for o in old:
            r=SequenceMatcher(None,s,sig[id(o)]).quick_ratio()
            if r<0.8: continue
            r=SequenceMatcher(None,s,sig[id(o)]).ratio()
            if r>=0.86:
                st=SequenceMatcher(None,norm(q['text']),norm(o['text'])).ratio()
                dups.append((r,o,r>=0.9 and st>=0.9))
        dups.sort(key=lambda x:-x[0])
        q['dups']=[o['code'] for r,o,ok in dups if ok]
        c=cls.get(f"{q['exam']}#{q['qn']}",{}); q['lessons']=c.get('c',[]); q['case']=c.get('case')
        if dups:
            q['cours']=Counter(o['cours'] for r,o,ok in dups).most_common(1)[0][0]; q['how']='dup'
        else:
            l=q['lessons'][0] if q['lessons'] else None
            if l and vote[l]: q['cours']=vote[l].most_common(1)[0][0]; q['how']='lesson'
            else: q['cours']=None; q['how']='?'
    # case consistency: same case -> cours of first member that has 'dup' else first
    groups=defaultdict(list)
    for q in new:
        if q['case']: groups[q['case']].append(q)
    for g in groups.values():
        pick=next((q['cours'] for q in g if q['how']=='dup'),g[0]['cours'])
        for q in g: q['cours']=pick
    return new,vote
if __name__=="__main__":
    out={}
    for m in ["orl","gyn","psy","urg"]:
        new,vote=classify(m)
        out[m]=new
        print("==",m,len(new))
        for q in new:
            print(f" {q['code']:9} {q['how']:6} -> {q['cours']} {S[m][q['cours']]['title'][:35] if q['cours'] is not None else '???':35} | {q['lessons'][:2]} | {q['text'][:60]!r} dups={q['dups'][:3]} case={q['case']}")
    json.dump(out,open('new.json','w'),ensure_ascii=False)
