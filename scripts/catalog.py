"""Builds src/data/catalog.json: [code, title, units or null].

    python3 scripts/catalog.py <tabulr clone> <full chronofactorem-rewrite clone> <Pointer's assets/catalog.json>

Titles come from Tabulr (MIT, Aryan Dalmia), units from every timetable in
ChronoFactorem's git history (MIT, CRUx). Run timetable.py first: Goa's own units win. If another course's units ever changed, or
are listed as 0, they are left null so the app asks instead of guessing.
Pointer's list (PolyForm Noncommercial, notice in NOTICE and credits.txt) fills units nobody else has and finishes names that Tabulr's copy
of the bulletin cut off. It never overrides a unit found elsewhere.
"""
import json, re, subprocess, sys
tabulr, chrono, pointer = sys.argv[1:4]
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
# Tabulr's bulletin copy cuts long names at the column's edge ("Algo-", "Engi-3"), leaves units in some, and runs a few into the next course.
extra = {}
for part in json.load(open(pointer)).values():
    for code, title, u, *_ in part if isinstance(part, list) else []: extra.setdefault(code, []).append((title, u))
letters = lambda t: re.sub(r'[^a-z]', '', t.lower().replace('&', 'and'))
for code, t in names.items():
    stem = re.sub(r'\s*(-\s*\d?|\(\d\*\)|\d \*|\d -)$', '', re.sub(r' \d( \d \d)? [A-Z]+ [FG]\d{3} .*', '', t))
    longer = [x for x, _ in extra.get(code, []) if len(letters(x)) > len(letters(stem)) and letters(x).startswith(letters(stem))]
    if longer: names[code] = longer[0]
    elif re.search(r' \d( \d \d)? [A-Z]+ [FG]\d{3} |\(\d\*\)$|\d \*$|\d -$', t): names[code] = stem
# Cut names that Pointer lacks or words differently. Only the cut word is finished; where that would be a guess, the name stops before it.
names.update({
    'BIO F216': 'Water, Sanitation and Solid Waste Management', 'BITS F240': 'Introduction to Environmental and Sustainable Systems Engineering',
    'BITS F313': 'Multicriterion Decision Making in Engineering and Management', 'BITS F322': 'Venture Team Development and Organisation',
    'BITS F444': 'Artificial Intelligence Applications', 'BITS G612': 'Methods and Techniques of Systems Engineering',
    'BITS G654': 'Advanced Instrumentation Techniques', 'BITS G639': 'Practice School', 'BITS G644': 'Development and Use of Computer Software', 'CE G522': 'Pavement Design, Maintenance and Management',
    'CE G523': 'Transportation Systems Planning and Management', 'CE G547': 'Pavement Failures, Evaluation and Rehabilitation',
    'CE G552': 'Advanced Structural Mechanics and Stability', 'CE G631': 'Selected Topics in Soil Mechanics',
    'CHE G512': 'Petroleum Refining and Petrochemicals', 'CHE G561': 'Nuclear Reactor Control and Instrumentation',
    'CS G622': 'Local Area Networks: Design and Implementation', 'INSTR F311': 'Electronic Instrumentation & Instrumentation Technology',
    'INSTR F423': 'Electronic Material Design and Simulation Laboratory', 'MBA G565': 'Information & Knowledge Management Systems',
    'MBA G568': 'International Business Strategy & Operations', 'MBA G582': 'Creating & Leading Entrepreneurial Organisations',
    'ME F423': 'Microfluidics and Its Application', 'MEL G512': 'Optoelectronic Devices, Circuits and Systems', 'MGTS G511': 'Advanced Marketing Theories and Advertising',
    'MGTS G521': 'Business Policy-Structure and Organisation', 'MGTS G531': 'Recent Advances in Organisation Behaviour',
    'MPBA G515': 'Prescriptive Analytics', 'MPBA G516': 'Advanced Spreadsheet & Macro Programming',
    'MPBA G519': 'Natural Language Processing for Business', 'MPH G539': 'Inter-sectoral Co-ordination in Health Services',
    'PHA G534': 'Separation and Structure Elucidation Techniques', 'PHA G540': 'Modern Pharmaceutical Analytical Techniques',
    'PHA G545': 'Intellectual Property Rights and Pharmaceuticals', 'PHA G616': 'Pharmaceutical Administration and Management',
    'PHA G619': 'Screening Methods and Techniques', 'PHA G622': 'Chemistry of Natural Drugs & Macromolecules',
    'SAN G514': 'Sanitation Financing and Project Management', 'SKILL G611': 'Computer Operation and Software Development',
    'SKILL G612': 'Computer Operation and Software Development', 'SS G516': 'Computer Organization & Software Systems',
    'SS G521': 'Fourth Generation Languages and Applications', 'SS G641': 'Management Information and Decision Support Systems',
})
def spare(c):
    found = {u for _, u in extra.get(c, [])}
    return found.pop() if len(found) == 1 and isinstance(min(found), int) and len(units.get(c, set()) - {0}) < 2 else None
# Goa's own timetable wins on units, and fills in courses the others lack.
goa = json.load(open('src/data/timetable.json'))['courses']
for code, v in goa.items(): names.setdefault(code, v['t'])
# Courses of the 2026 curriculum count credit hours, not units, so the lists above are wrong for them. From BITS's registration package of
# 31 July 2026, and MATH U113 from the B.E. Pharma chart. ME U103 is Goa's code for BITS U103. No figure found for CHEM U102.
HOURS = {"BIO U101": 9, "BITS U103": 12, "BITS U104": 6, "CHEM U101": 7, "CHEM U110": 3, "CS U111": 12, "EEE U111": 10, "MATH U101": 10, "MATH U110": 10, "MATH U113": 12, "ME U103": 12, "MGTS U102": 3, "PHY U101": 7, "PHY U102": 7, "PHY U110": 3, "CHEM U102": None}
# The newer branches, from the 2025-26 bulletin's charts (pages IV-13 and IV-26), where the lists above are missing courses or out of date.
names.update({
    'ENVS F212': 'Environmental Chemistry and Biotechnology', 'ENVS F221': 'Water and Wastewater Treatment and Management',
    'ENVS F222': 'Transport Phenomena for Environmental Systems', 'ENVS F311': 'Environmental Modelling', 'ENVS F322': 'Solid and Hazardous Waste Management',
})
HOURS |= {'ENVS F221': 3, 'ENVS F222': 3, 'SNS F243': 4, 'SNS F313': 4}
rows = [[c, names[c], HOURS[c] if c in HOURS else goa.get(c, {}).get('u') or sure(c) or spare(c)] for c in sorted(names)]
json.dump(rows, open('src/data/catalog.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'courses,', sum(r[2] is not None for r in rows), 'with units')
# Goa's timetable cuts a few names too ("Logic in Computer Sc"), so those get the full one.
table = json.load(open('src/data/timetable.json'))
for code, v in table['courses'].items():
    v['t'] = v['t'].strip(' `')
    if letters(names[code]).startswith(letters(v['t'])) and len(letters(names[code])) > len(letters(v['t'])) + 1: v['t'] = names[code]
json.dump(table, open('src/data/timetable.json', 'w'), ensure_ascii=False, separators=(',', ':'))
