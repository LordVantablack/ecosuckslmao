"""Reads each professor's BITS mail name and office room from their public page on bits-pilani.ac.in.

    python3 scripts/professors.py

Run it after scripts/timetable.py each semester. It writes two files into private/, which git ignores:
professors.json, which it starts from next time, and professors.sql, which goes into the database. The
list must never be committed, because the repo is public and a ready-made list of mails invites spam.
It keeps no phone numbers and no personal mail. It lists every teacher it found no page for. If the
site spells one differently, add them to professors.json by hand with the last part of their page's
address as "page", then run it again.
"""
import html, json, os, re, time, urllib.error, urllib.request
FILE = 'private/professors.json'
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

old_list = json.load(open(FILE)) if os.path.exists(FILE) else {}
names = sorted({s[2] for c in json.load(open('src/data/timetable.json'))['courses'].values() for s in c['s'] if s[2]})
people, missing = {}, []
for n in names:
    old = old_list.get(n)
    new = page(old['page'] if old else re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-'))
    if new: people[n] = new
    elif old: people[n] = old; missing.append(f'{n} (kept what we had)')
    else: missing.append(n)
    time.sleep(0.2)
os.makedirs('private', exist_ok=True)
json.dump(people, open(FILE, 'w'), indent=1)
q = lambda x: 'NULL' if x is None else "'" + x.replace("'", "''") + "'"
with open('private/professors.sql', 'w') as f:
    f.write('DELETE FROM professors;\n')
    for n, p in people.items(): f.write(f"INSERT INTO professors VALUES ({q(n)}, {q(p['page'])}, {q(p['mail'])}, {q(p.get('room'))});\n")
print(len(people), 'found. No page:', *missing, sep='\n  ')
