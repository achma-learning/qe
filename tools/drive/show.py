import json, sys
R = json.load(open('auto.json'))
for slug in sys.argv[1:]:
    print('\n##', slug)
    for x in R[slug]['rows']:
        ms = ' || '.join(f"[{j}] {m['s']} {m['t'][:52]} ({m['prof'][-22:]})" for j, m in enumerate(x['m'])) or '—'
        print(f"{x['i']:2} {x['cours'][:44]:44} → {ms}")
