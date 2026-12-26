"""Builds src/data/timetable.json from the Goa timetable CSVs.

    python3 scripts/timetable.py <folder with timetable.csv, midsem.csv, compre.csv> "2026-27, first semester"

For a new semester, export the same columns and run this again. It lists every
row it could not read. Current data: github.com/Aditya-00786/timetable-generator-bits-goa-data (MIT).
"""
import csv, json, os, re, sys
folder, term = sys.argv[1:3]
DAYS = {'M': 0, 'T': 1, 'W': 2, 'TH': 3, 'F': 4, 'S': 5}
SMALL = {'and','of','in','to','the','for','with','on','a','an','or','by','from'}
KEEP = {'I','II','III','IV','V','VI','VLSI','CAD','CAM','AI','ML','RF','DNA','GIS','MEMS','HVAC'}
odd = []
def rows(name):
    p = os.path.join(folder, name)
    return list(csv.DictReader(open(p, encoding='utf-8-sig'))) if os.path.exists(p) else []
def nice(t):
    return ' '.join(w if w.upper() in KEEP else w.lower() if i and w.lower() in SMALL else w[:1].upper() + w[1:].lower() for i, w in enumerate(t.split()))
def codes(s):
    """'BITS F463/ BITS U463' is one class under two codes."""
    return re.findall(r'[A-Z]{2,5} [A-Z]\d{3}[A-Z]?', ' '.join(s.upper().split()))
def slots(s, where):
    out, days, fresh = [], [], True
    if s.strip().upper() in ('', 'TBA'): return out
    for t in s.upper().replace(',', ' ').split():
        if t in DAYS:
            if not fresh: days, fresh = [], True
            days.append(DAYS[t])
        elif t.isdigit() and 1 <= int(t) <= 12 and days:
            fresh = False
            out += [[d, int(t)] for d in days]
        else:
            odd.append(f'{where}: time "{s}"'); return []
    return sorted(out)
def date(s):
    m = re.search(r'(\d{1,2})/(\d{1,2})/(\d{2,4})', s or '')
    return f'{int(m[3]) % 100 + 2000}-{int(m[2]):02}-{int(m[1]):02}' if m else None
def clock(s):
    t = re.findall(r'(\d{1,2}):(\d{2}) ([AP])M', s or '')
    return [f'{int(h) % 12 + (12 if a == "P" else 0):02}:{m}' for h, m, a in t][:2]
FN, AN = ['10:00', '13:00'], ['14:00', '17:00']
def exam(d, t):
    d = date(d) if d else None
    if not d: return None
    c = clock(t) or (FN if 'FN' in (t or '') else AN if 'AN' in (t or '') else [])
    return [d, *c]
out = {}
for r in rows('timetable.csv'):
    for code in codes(r['COURSE NO']) or odd.append(f'code "{r["COURSE NO"]}"') or []:
        c = out.setdefault(code, {'t': nice(r['COURSE TITLE']), 'u': None, 'm': None, 'c': None, 's': []})
        u = r['L P U'].split()
        n = u[-1].rstrip('*') if u else ''
        if c['u'] is None and re.fullmatch(r'\d+(\.\d+)?', n): c['u'] = float(n)
        elif n and not re.fullmatch(r'\d+(\.\d+)?', n): odd.append(f'{code}: units "{r["L P U"]}"')
        c['m'] = c['m'] or exam(r['MIDSEM DATE,DAY'], r['MIDSEM TIME'])
        c['c'] = c['c'] or exam(r['COMPRE DATE'], r['COMPRE DATE'])
        who = re.split(r'[/,]', r['INSTRUCTOR IN CHARGE/Instructor'])[0].strip()
        if r['STAT'] in 'LTP' and r['SEC'].isdigit():
            c['s'].append([r['STAT'], int(r['SEC']), who.title(), slots(r['DAYS/HR'], f'{code} {r["STAT"]}{r["SEC"]}'), r['ROOM'].strip()])
# The exam files are newer than the dates in the timetable.
for name, key, d, t in (('midsem.csv', 'm', 'MIDSEM DATE,DAY', 'MIDSEM TIME'), ('compre.csv', 'c', 'COMPRE DATE,DAY', 'COMPRE TIME')):
    for r in rows(name):
        for code in codes(r['COURSE NO']):
            if code in out: out[code][key] = exam(r[d], r[t])
for c in out.values():
    if c['u'] is not None and c['u'] == int(c['u']): c['u'] = int(c['u'])
json.dump({'term': term, 'courses': dict(sorted(out.items()))}, open('src/data/timetable.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'courses,', sum(len(c['s']) for c in out.values()), 'sections,', sum(1 for c in out.values() for s in c['s'] if not s[3]), 'without a time')
print('Could not read:', *(odd or ['nothing']), sep='\n  ')
