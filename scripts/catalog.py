"""Builds src/data/catalog.json: [code, title, units or null].

    python3 scripts/catalog.py <tabulr clone> <full chronofactorem-rewrite clone>

Titles come from Tabulr (MIT, Aryan Dalmia), units from every timetable in
ChronoFactorem's git history (MIT, CRUx). Run timetable.py first: Goa's own units win. If another course's units ever changed, or
are listed as 0, they are left null so the app asks instead of guessing.
"""
import json, subprocess, sys
tabulr, chrono = sys.argv[1:3]
git = lambda *a: subprocess.run(['git', '-C', chrono, *a], capture_output=True, text=True).stdout
SMALL = {'and','of','in','to','the','for','with','on','a','an','or','by','from'}
KEEP = {'I','II','III','IV','V','VI','VLSI','CAD','CAM','IOT','AI','ML','RF','DNA','GIS','MEMS','HVAC'}
def nice(t):
    return ' '.join(w if w.upper() in KEEP else w.lower() if i and w.lower() in SMALL else w[:1].upper() + w[1:].lower() for i, w in enumerate(t.split()))
units, names = {}, {}
for h in git('log', '--format=%h', '--', '*timetable*.json').split():
    for f in git('ls-tree', '-r', '--name-only', h).split('\n'):
        if 'timetable' not in f or not f.endswith('.json'): continue
        try: d = json.loads(git('show', f'{h}:{f}'))
        except ValueError: continue
        if not isinstance(d.get('courses'), dict) or d.get('metadata', {}).get('acadYear', 0) < 2020: continue
        for code, v in d['courses'].items():
            code = ' '.join(code.split())
            if v.get('units') is not None: units.setdefault(code, set()).add(int(v['units']))
            names.setdefault(code, nice(v.get('course_name') or code))
for title, code in json.load(open(tabulr + '/scripts/acad-drives/bulletin-titles.json')):
    names[' '.join(code.split())] = title.strip()
sure = lambda c: next(iter(units[c])) if len(units.get(c, ())) == 1 and 0 not in units[c] else None
# Goa's own timetable wins on units, and fills in courses the others lack.
goa = json.load(open('src/data/timetable.json'))['courses']
for code, v in goa.items(): names.setdefault(code, v['t'])
# Courses of the 2026 curriculum count credit hours, not units, so the lists above are wrong for them. From BITS's registration package of
# 31 July 2026, and MATH U113 from the B.E. Pharma chart. ME U103 is Goa's code for BITS U103. No figure found for CHEM U102.
HOURS = {"BIO U101": 9, "BITS U103": 12, "BITS U104": 6, "CHEM U101": 7, "CHEM U110": 3, "CS U111": 12, "EEE U111": 10, "MATH U101": 10, "MATH U110": 10, "MATH U113": 12, "ME U103": 12, "MGTS U102": 3, "PHY U101": 7, "PHY U102": 7, "PHY U110": 3, "CHEM U102": None}
rows = [[c, names[c], HOURS[c] if c in HOURS else goa.get(c, {}).get('u') or sure(c)] for c in sorted(names)]
json.dump(rows, open('src/data/catalog.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'courses,', sum(r[2] is not None for r in rows), 'with units')
