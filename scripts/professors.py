"""Refreshes src/data/professors.json from the public profile pages on bits-pilani.ac.in.

    python3 scripts/professors.py

Run it after scripts/timetable.py each semester. It keeps a person's mail name and office room and
nothing else: no phone numbers and no personal mail. It lists every teacher it found no page for. If
the site spells one differently, add them to "people" by hand with the last part of their page's
address as "page", then run it again. "same" joins two spellings of one person in the timetable.
"""
import html, json, re, time, urllib.error, urllib.request
FILE = 'src/data/professors.json'
SITE = 'https://www.bits-pilani.ac.in/goa/'
# 'NAB, Chamber 308/15', 'D-161', 'A 313/7', 'CC-107', 'A EX-4'
ROOM = re.compile(r'(?<![A-Za-z0-9#])(NAB,? (?:Chamber )?\d{3}/\d{1,3}|(?:[A-F]|CC)[ -]{0,3}\d{3}(?:\s?/\s?\d{1,3})?|[A-F][ -]?E[xX][ -]{0,3}\d)(?!\d)')

def page(slug):
    try:
        with urllib.request.urlopen(urllib.request.Request(f'{SITE}{slug}/', headers={'user-agent': 'Mozilla/5.0'}), timeout=30) as r:
            if '/goa/' not in r.url: return None  # sent to a photo or a research scholar instead
            s = r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise
    s = re.sub(r'(?s)<(script|style).*?</\1>|<!--.*?-->', '', s)
    s = re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', s))).split('☰')[0].split('K K Birla Goa', 1)[-1]
    mail = re.search(r'([\w.-]+)@goa\.bits-pilani\.ac\.in', s)
    room = ROOM.search(re.sub(r'(?i)NH[ -]*17 ?-?[AB]?', '', s))
    if not mail: return None
    out = {'page': slug, 'mail': mail[1]}
    if room:
        r = re.sub(r'\s*([-/])\s*', r'\1', room[1])
        if r.startswith('NAB'): r = 'NAB ' + r.split()[-1]
        out['room'] = re.sub(r'^([A-F]) ?EX[ -]*(\d)$', r'\1 EX-\2', r.upper()) if 'EX' in r.upper() else r if r.startswith('NAB') else re.sub(r'^([A-Z]+) ?(\d)', r'\1-\2', r)
    return out

data = json.load(open(FILE))
names = sorted({s[2] for c in json.load(open('src/data/timetable.json'))['courses'].values() for s in c['s'] if s[2]} - set(data['same']))
people, missing = {}, []
for n in names:
    old = data['people'].get(n)
    new = page(old['page'] if old else re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-'))
    if new: people[n] = new
    elif old: people[n] = old; missing.append(f'{n} (kept what we had)')
    else: missing.append(n)
    time.sleep(0.2)
rows = ',\n'.join(f'  {json.dumps(n)}: {json.dumps(p)}' for n, p in people.items())
open(FILE, 'w').write('{\n "same": ' + json.dumps(data['same']) + ',\n "people": {\n' + rows + '\n }\n}\n')
print(len(people), 'found. No page:', *missing, sep='\n  ')
