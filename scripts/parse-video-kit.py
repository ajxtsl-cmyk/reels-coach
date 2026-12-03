#!/usr/bin/env python3
"""Turns video-kit.md (5 brand kits) into js/antzy/kits-data.js. Usage: python3 scripts/parse-video-kit.py path/to/video-kit.md"""
import re, json, sys
src = open(sys.argv[1], encoding='utf-8').read()
def table(block):
    rows = [l for l in block.splitlines() if l.strip().startswith('|')]
    if len(rows) < 3: return []
    split = lambda l: [c.strip() for c in l.strip().strip('|').split('|')]
    head = split(rows[0]); return [dict(zip(head, split(r))) for r in rows[2:]]
brands = []
for sec in re.split(r'\n## ', src)[1:]:
    name, _, body = sec.partition('\n')
    name = name.strip()
    if name.startswith('How to') or name.startswith('To confirm'): continue
    parts = dict((p.partition('\n')[0].strip(), p.partition('\n')[2]) for p in re.split(r'\n### ', '\n' + body)[1:])
    intro = re.split(r'\n### ', body)[0].strip()
    hooks = []
    for r in table(parts.get('Hooks', '')):
        keys = list(r.keys()); local_key = [k for k in keys if k.startswith('Hook')][0]
        hooks.append({'code': r['Code'], 'aud': r['Audience'], 'for': r.get('For'), 'local': r[local_key], 'lang': re.sub(r'.*\((.*)\).*', r'\1', local_key) if '(' in local_key else 'EN', 'en': r.get('English', r[local_key])})
    content = []
    for m in re.finditer(r'\*\*(M\d) · ([^·]+) · ([^·]+) · ([^*]+)\*\*\n\n((?:\d+\..*\n?)+)', parts.get('Content', '')):
        content.append({'code': m.group(1), 'type': m.group(2).strip(), 'aud': [a.strip() for a in m.group(3).split(',')], 'title': m.group(4).strip(),
                        'scenes': [re.sub(r'^\d+\.\s*', '', l).strip() for l in m.group(5).strip().splitlines()]})
    ctas = []
    for r in table(parts.get('CTAs', '')):
        keys = list(r.keys()); local_key = [k for k in keys if k.startswith('CTA')][0]
        ctas.append({'code': r['Code'], 'use': [x.strip() for x in r['Use with'].split(',')], 'local': r[local_key], 'en': r.get('English', r[local_key])})
    combos = [{'n': r['#'], 'hook': r['Hook'], 'content': r['Content'], 'cta': r['CTA'], 'aud': r['Audience']} for r in table(parts.get('First 12 videos', ''))]
    brands.append({'name': name, 'intro': intro, 'hooks': hooks, 'content': content, 'ctas': ctas, 'combos': combos})
head = src.split('\n## ')[1] if '\n## How' in src else ''
out = '// Generated from video-kit.md by scripts/parse-video-kit.py. First test data: 5 brands.\nexport const KITS = ' + json.dumps(brands, ensure_ascii=False, indent=1) + ';\n'
open('js/antzy/kits-data.js', 'w', encoding='utf-8').write(out)
for b in brands: print(b['name'], len(b['hooks']), len(b['content']), len(b['ctas']), len(b['combos']))
