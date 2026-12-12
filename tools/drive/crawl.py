import re, html, json, time, urllib.request, os, sys
# python3 crawl.py                      → the Promo 2022-2023 drive into tree.json
# python3 crawl.py <folder id> <out.json> → any other folder (e.g. the hub's S10 folder → tree-s10.json)
ROOT = sys.argv[1] if len(sys.argv) > 1 else '1tNKvCq6DrvHlFScx-0xGJgrpzMaUSq0rBTpqVw1yd2uZEDGwV9iKs3v03_fqLV__fQys6FRO'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'tree.json'
os.makedirs('cache', exist_ok=True)
n_req = 0
def listing(fid):
    global n_req
    p = f'cache/{fid}.html'
    if not os.path.exists(p):
        req = urllib.request.Request(f'https://drive.google.com/embeddedfolderview?id={fid}', headers={'User-Agent': 'Mozilla/5.0'})
        for attempt in range(4):
            try:
                data = urllib.request.urlopen(req, timeout=40).read().decode('utf-8', 'replace'); break
            except Exception as e:
                time.sleep(2 * (attempt + 1)); data = None
        if data is None: return None
        open(p, 'w', encoding='utf-8').write(data); n_req += 1; time.sleep(0.25)
    s = open(p, encoding='utf-8').read()
    out = []
    for m in re.finditer(r'<a href="([^"]+)"[^>]*>.*?class="flip-entry-title">([^<]*)<', s, re.S):
        href, title = html.unescape(m.group(1)), html.unescape(m.group(2)).strip()
        fm = re.search(r'/folders/([\w-]+)', href)
        out.append({'t': title, 'folder': fm.group(1) if fm else None, 'href': href.split('?')[0]})
    return out
def walk(fid, depth, path):
    items = listing(fid)
    if items is None: return {'error': True}
    node = []
    for it in items:
        if it['folder'] and depth < 7:
            node.append({'t': it['t'], 'id': it['folder'], 'kids': walk(it['folder'], depth + 1, path + [it['t']])})
        else:
            node.append({'t': it['t'], 'href': it['href']} if not it['folder'] else {'t': it['t'], 'id': it['folder']})
    return node
tree = walk(ROOT, 0, [])
json.dump(tree, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('requests:', n_req)
