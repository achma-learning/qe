"""Sanity check: card numbers of every merged cours run 1..N without gap (python3 check_numbering.py orl gyn psy urg)."""
import json,sys,pymupdf as fitz
for m in sys.argv[1:]:
    d=fitz.open(f'leg_{m}.pdf'); M=json.load(open(f'merge_{m}.json')); bad=0
    for ci,info in M.items():
        T=info['total']; seq=[]
        for pn in range(info['start'],info['start']+info['pages']):
            W=d[pn].get_text('words')
            for w in sorted(W,key=lambda w:w[1]):
                if not(w[4].isdigit() and 40<w[0]<68 and 60<w[1]<790 and w[2]-w[0]<22): continue
                if any(v[4].startswith('question') and abs(v[1]-w[1])<3 and 0<v[0]-w[2]<8 for v in W): continue
                seq.append(int(w[4]))
        # only numbers in sequence matter (case text may start with a digit): longest prefix walk
        k=0
        for x in seq:
            if x==k+1: k+=1
        if k<T: bad+=1; print(m,ci,'T',T,'reached',k)
    print(m,'cours',len(M),'bad',bad)
