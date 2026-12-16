#!/usr/bin/env python3
"""Extract a high-yield analysis PDF (qe-analysis/<slug>/*.pdf) into hy.json.

    python3 tools/hy/extract.py <slug> [--print]

Reads `pdftotext -layout` output and keeps PARTIE 3 (lessons in rank order):
  lesson  [RANG n] TITLE  ·  Pr …  ·  ~x Q/examen  ·  📖 source
  block   a heading ending with ":" then its bullets
  bullet  "• text" (continuation lines indented); "⚠ …" bullets are traps
  vu      "📋 Vu : Ratt2025 Q30, Norm2025 Q31 …" (where the concept was asked)
Writes qe-analysis/<slug>/hy.json — the hand-editable source that
tools/build-hy.js turns into data/<slug>.hy.js. Re-running overwrites it: once
hy.json has been hand-edited, edit it rather than re-extracting.
"""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def pdf_text(slug):
    d = os.path.join(ROOT, 'qe-analysis', slug)
    pdfs = sorted(f for f in os.listdir(d) if f.lower().endswith('.pdf'))
    if not pdfs:
        sys.exit(f'{slug}: no PDF in {d}')
    out = subprocess.run(['pdftotext', '-layout', os.path.join(d, pdfs[0]), '-'], capture_output=True, text=True, check=True).stdout
    return pdfs[0], out


def clean(s):
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'^(⚠\s*)+', '⚠ ', s)
    return s


RANG = re.compile(r'^\s*\[RANG\s+(\d+)\]\s*(.*)$')
STOP = re.compile(r'^\s*(\*\*|PARTIE\s+[4-9]|AIDE[- ]MÉMOIRE|Généré par Claude|Améliorations Version)', re.I)
BULLET = re.compile(r'^(\s*)[•\-–▪◦]\s+(.*)$')
HEADING_NOISE = re.compile(r'^\s*(Format\s*:|Rang\s+Leçon|Leçon officielle|PARTIE\s+3)', re.I)


def parse(text):
    lessons, L, B = [], None, None
    cur = None            # the bullet being continued: (list, index)
    in_vu = False
    pending_head = []     # heading lines not yet closed by ":"
    started = False
    lines = text.replace('\f', '\n').split('\n')
    i = 0
    while i < len(lines):
        raw = lines[i]; i += 1
        line = raw.rstrip()
        if not started:
            if RANG.match(line): started = True
            else: continue
        if STOP.match(line) and L is not None:
            break
        m = RANG.match(line)
        if m:
            title = m.group(2).strip()
            # a title wrapped inside its parentheses: "CANCÉROLOGIE (rein • vessie •" + "VES • prostate)"
            while title.count('(') > title.count(')') and i < len(lines):
                if lines[i].strip(): title += ' ' + lines[i].strip()
                i += 1
            # wrapped title: next non-empty line(s) before the "Pr …" / "~x Q/examen" line
            while i < len(lines) and lines[i].strip() and not re.search(r'Pr\b|Q/exam|📖|•', lines[i]) and not lines[i].strip().endswith(':'):
                title += ' ' + lines[i].strip(); i += 1
            L = {'r': int(m.group(1)), 'title': clean(title), 'meta': '', 'src': '', 'blocks': []}
            lessons.append(L); B = None; cur = None; in_vu = False; pending_head = []
            continue
        if L is None:
            continue
        s = line.strip()
        if not s:
            cur = None if in_vu else cur
            in_vu = False
            continue
        if HEADING_NOISE.match(s):
            continue
        if re.search(r'Q/exam', s) and not L['blocks'] and B is None:
            L['meta'] = clean(s); continue
        if s.startswith('📖'):
            L['src'] = clean(s[1:]); cur = ('src', None); continue
        if cur and cur[0] == 'src' and not BULLET.match(line) and not s.endswith(':') and B is None and not s.startswith('📋'):
            L['src'] += ' ' + s; continue
        if s.startswith('📋'):
            tgt = B if B is not None else (L['blocks'][-1] if L['blocks'] else None)
            if tgt is None:
                B = {'h': '', 'facts': [], 'traps': [], 'vu': ''}; L['blocks'].append(B); tgt = B
            tgt['vu'] = (tgt['vu'] + ' ' + clean(s.lstrip('📋'))).strip()
            in_vu = True; cur = None; continue
        if in_vu and not BULLET.match(line) and not s.endswith(':'):
            tgt = B if B is not None else L['blocks'][-1]
            tgt['vu'] += ' ' + s; continue
        in_vu = False
        bm = BULLET.match(line)
        if bm:
            if pending_head:   # a heading that never got its ":" — treat as heading anyway
                B = {'h': clean(' '.join(pending_head)), 'facts': [], 'traps': [], 'vu': ''}; L['blocks'].append(B); pending_head = []
            if B is None:
                B = {'h': '', 'facts': [], 'traps': [], 'vu': ''}; L['blocks'].append(B)
            t = bm.group(2).strip()
            if t.startswith('⚠'):
                B['traps'].append(t); cur = ('traps', len(B['traps']) - 1)
            else:
                B['facts'].append(t); cur = ('facts', len(B['facts']) - 1)
            continue
        indent = len(line) - len(line.lstrip())
        # continuation of the current bullet (indented text, not a new heading)
        if cur and cur[0] in ('facts', 'traps') and B is not None and indent >= 4 and not s.endswith(' :') :
            B[cur[0]][cur[1]] += ' ' + s; continue
        if cur and cur[0] in ('facts', 'traps') and B is not None and indent >= 4 and s.endswith(':') and indent >= 6:
            B[cur[0]][cur[1]] += ' ' + s; continue
        # heading (possibly wrapped over several lines, closed by ":")
        pending_head.append(s); cur = None
        if s.endswith(':'):
            B = {'h': clean(' '.join(pending_head)).rstrip(':').strip(), 'facts': [], 'traps': [], 'vu': ''}
            L['blocks'].append(B); pending_head = []
    for L in lessons:
        for B in L['blocks']:
            B['h'] = clean(re.sub(r'📎[^↗]*↗', ' ', B['h']))
            B['facts'] = [clean(x) for x in B['facts'] if clean(x)]
            B['traps'] = [clean(x) for x in B['traps'] if clean(x)]
            B['vu'] = clean(B['vu'])
        L['blocks'] = [B for B in L['blocks'] if B['facts'] or B['traps']]
        L['src'] = clean(L['src'])
    return lessons


def main():
    slug = sys.argv[1]
    pdf, text = pdf_text(slug)
    lessons = parse(text)
    out = {'slug': slug, 'pdf': pdf, 'lessons': lessons}
    if '--print' in sys.argv:
        for L in lessons:
            print(f"[{L['r']}] {L['title']} | {L['meta']} | blocks={len(L['blocks'])}")
            for B in L['blocks']:
                print(f"    - {B['h'][:70]!r} f={len(B['facts'])} t={len(B['traps'])} vu={'y' if B['vu'] else '-'}")
        return
    path = os.path.join(ROOT, 'qe-analysis', slug, 'hy.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    nb = sum(len(L['blocks']) for L in lessons)
    nf = sum(len(B['facts']) for L in lessons for B in L['blocks'])
    nt = sum(len(B['traps']) for L in lessons for B in L['blocks'])
    print(f'{slug}: {len(lessons)} lessons · {nb} blocks · {nf} facts · {nt} traps → {os.path.relpath(path, ROOT)}')


if __name__ == '__main__':
    main()
