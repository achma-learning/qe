import json, sys, re
exec(open('match.py').read().split('REPORT = {}')[0])
for slug in sys.argv[1:]:
    seen = set(); print('\n##', slug)
    for p in MOD[slug]:
        for f in files(find(p), []):
            if re.search(r'\.(mp4|wmv|m4a|mp3|jpe?g|png)$', f['t'], re.I): continue
            k = re.sub(r'[^a-z]', '', deacc(f['t']).lower().rsplit('.', 1)[0])[:30]
            if k in seen: continue
            seen.add(k); print(f"  {f['t'][:70]:70} | {' / '.join(f['path'])[:40]}")
