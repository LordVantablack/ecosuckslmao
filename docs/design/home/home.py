"""Home and "Set up timetable", black ink theme. Usage: python3 home.py OUT_DIR
Writes one .dc.html per screen plus canvas.json. Only PAL holds colours; they are the Ink theme from design/themes/gen.py."""
import sys, os, re, json, datetime
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
PAL = dict(
 light=dict(bg='#ffffff', panel='#f2f2f0', strong='#dadad7', scrim='rgba(0,0,0,.45)', ink='#131313', soft='#5c5c5a', line='#dadad7', cls='#5ccae8', oncls='#131313', ev='#cf2027', onev='#ffffff', rem='#ffe275', onrem='#131313'),
 dark=dict(bg='#0f0f0f', panel='#1d1d1c', strong='#3d3d3a', scrim='rgba(0,0,0,.6)', ink='#f4f4f0', soft='#a8a8a3', line='#353533', cls='#5ccae8', oncls='#131313', ev='#cf2027', onev='#ffffff', rem='#ffe275', onrem='#131313'))
PAT = {
 'ds': '<path d="M0 0h14a14 14 0 0 1-14 14zM40 0v14a14 14 0 0 1-14-14zM40 40H26a14 14 0 0 1 14-14zM0 40V26a14 14 0 0 1 14 14zM20 9l11 11-11 11L9 20z"/>',
 'mp': '<path d="M20 20C6 20 2 12 2 2c10 0 18 4 18 18zM20 20C20 6 28 2 38 2c0 10-4 18-18 18zM20 20c14 0 18 8 18 18-10 0-18-4-18-18zM20 20c0 14-8 18-18 18 0-10 4-18 18-18z"/>',
 'ec': '<path fill-rule="evenodd" d="M20 0l20 20-20 20L0 20zM20 8L8 20l12 12 12-12zM20 15l5 5-5 5-5-5z"/>',
 'db': '<path d="M0 0h20v20zM40 0v20H20zM40 40H20V20zM0 40V20h20z"/>',
 'lo': '<path fill-rule="evenodd" d="M20 3a17 17 0 1 1 0 34 17 17 0 0 1 0-34zM20 10a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM20 16a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/>',
 'ma': '<path d="M20 1l5 14 14 5-14 5-5 14-5-14-14-5 14-5zM0 0h8L0 8zM40 0v8l-8-8zM40 40h-8l8-8zM0 40v-8l8 8z"/>',
}
NAME = dict(ds='Data Structures', mp='Microprocessors', ec='Economics', db='Databases', lo='Symbolic Logic', ma='Mathematics III')
CODE = dict(ds='CS F211', mp='CS F241', ec='ECON F211', db='CS F212', lo='HSS F236', ma='MATH F211')
def mark(c, s=36, bg='$cls', fg='$oncls'): return f'<svg aria-hidden="true" width="{s}" height="{s}" viewBox="0 0 40 40" style="flex:none;display:block;background:{bg}" fill="{fg}">{PAT[c]}</svg>'
def ic(p, s=20, w=2): return f'<svg aria-hidden="true" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" style="flex:none;display:block">{p}</svg>'
WARN, OFF, TICK, GO = '<path d="M12 3 2.5 20h19zM12 10v4.5M12 17.3v.1"/>', '<path d="M3 3l18 18M8.5 8.2A9.6 9.6 0 0 0 5 10.5M2 7.4A14 14 0 0 1 5 5.4M12 5c3.800 0 7.300 1.400 10 3.600M16 11.500c1.100.500 2.100 1.200 3 2M9 15.500a5 5 0 0 1 5.500-.6M12 19h.01"/>', '<path d="M4 12.5l5.500 5.500L20 7"/>', '<path d="M9 5l7 7-7 7"/>'
ICONS = [('Home', '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>'), ('Academics', '<path d="M5 20v-6M12 20V9M19 20V4"/>'), ('Calendar', '<path d="M4 7h16v13H4zM4 11.5h16M8.5 4v4M15.5 4v4"/>'), ('Materials', '<path d="M6 4h9l4 4v12H6zM14.5 4v4.5H19M9.5 13h6M9.5 16.5h6"/>'), ('More', '<path d="M5 12h.01M12 12h.01M19 12h.01"/>')]
def navic(n, p): return ic(p, 24, 4 if n == 'More' else 2.4 if n == 'Home' else 1.8)
NAV = '<nav aria-label="Sections" style="flex:none;height:76px;box-sizing:border-box;display:flex;align-items:center;padding:0 6px;background:$bg;border-top:1px solid $line">' + ''.join(
  f'<button type="button"{" aria-current=" + chr(34) + "page" + chr(34) if n == "Home" else ""} style="flex:1 1 0;min-width:0;height:60px;padding:0;border:0;background:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:inherit;font-size:13px;color:{"$ink" if n == "Home" else "$soft"};font-weight:{700 if n == "Home" else 500}">{navic(n, p)}<span>{n}</span></button>' for n, p in ICONS) + '</nav>'

BTN = 'height:46px;box-sizing:border-box;padding:0 14px;border:0;border-radius:10px;font:inherit;font-size:16px;font-weight:700;display:flex;align-items:center;justify-content:center;text-decoration:none'
def btn(t, to='', style='', bg='$ink', fg='$bg'):
    s = f'{BTN};background:{bg};color:{fg};{style}'
    return f'<a href="{to}.dc.html" style="{s}">{t}</a>' if to else f'<button type="button" style="{s}">{t}</button>'
def link(t, to=''):
    s = 'height:44px;padding:0;border:0;background:none;color:$ink;font:inherit;font-size:15px;font-weight:700;display:flex;align-items:center;text-decoration:underline;text-underline-offset:4px'
    return f'<a href="{to}.dc.html" style="{s}">{t}</a>' if to else f'<button type="button" style="{s}">{t}</button>'
def head(t, aside='', icon=''):
    a = f'<span style="display:flex;align-items:center;gap:7px;font-size:15px;color:$soft">{icon}{aside}</span>' if aside else ''
    return f'<header style="flex:none;height:56px;padding:0 20px;display:flex;align-items:center;justify-content:space-between"><h1 style="margin:0;font-size:20px;font-weight:700">{t}</h1>{a}</header>'
def h2(t, right=''): return f'<div style="flex:none;height:44px;padding:0 20px;display:flex;align-items:center;justify-content:space-between"><h2 style="margin:0;font-size:16px;font-weight:700">{t}</h2>{right}</div>'

def hero(c, status, name, time, room, kind='cls', acts=(('Course page', ''), ('Add eval', '')), was='', live='', m='0 20px'):
    """The one highlighted thing: the next class (blue) or exam (red). Time and room are the biggest words on Home."""
    fg = '$on' + kind; tint = 'color-mix(in srgb,#000000 20%,transparent)' if kind == 'ev' else f'color-mix(in srgb,{fg} 14%,transparent)'
    t, ap = (time.split(' ') + [''])[:2]
    big = 'font-size:52px;line-height:.95;font-weight:700;letter-spacing:-.025em;white-space:nowrap'
    ch = f'<div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between"><span style="padding:4px 8px;background:$onclsink;color:#ffffff;font-size:15px;font-weight:700">Room changed</span><s style="font-size:24px;font-weight:500">{was}</s></div>' if was else ''
    mid = f'<span style="margin-top:6px;padding-right:56px;font-size:27px;line-height:1.1;font-weight:700;letter-spacing:-.01em">{name}</span>{ch}<div style="margin-top:auto;padding-top:14px;display:flex;justify-content:space-between;align-items:baseline"><span style="{big}">{t}<span style="font-size:22px;letter-spacing:0;margin-left:6px">{ap}</span></span><span style="{big}">{room}</span></div>'
    bar = f'<div role="img" aria-label="{live}% of the class is over" style="flex:none;margin-top:12px;height:8px;background:{tint}"><div style="width:{live}%;height:8px;background:{fg}"></div></div>' if live else ''
    ac = '<div style="flex:none;margin-top:16px;display:flex;gap:8px">' + ''.join(btn(a, to, 'flex:1 1 0', tint, fg) for a, to in acts) + '</div>' if acts else ''
    return f'<section style="position:relative;flex:none;min-height:{244 if not was else 270}px;box-sizing:border-box;margin:{m};padding:18px 20px 16px;background:${kind};color:{fg};display:flex;flex-direction:column"><span style="font-size:17px;font-weight:600">{status}</span><span style="position:absolute;right:18px;top:18px">{mark(c, 46, "transparent", fg)}</span>{mid}{bar}{ac}</section>'

def row(c, t, room, extra='', to='', was='', h=48, sub=''):
    old = f'<s style="font-weight:500;color:$soft;margin-right:8px">{was}</s>' if was else ''
    inner = f'{mark(c)}<span style="flex:1;min-width:0;font-size:17px;line-height:1.2;font-weight:600">{NAME[c]}{extra}{sub}</span><span style="flex:none;font-size:15px;color:$soft">{t}</span><span style="flex:none;min-width:46px;text-align:right;font-size:16px;font-weight:700">{old}{room}</span>'
    s = f'flex:none;width:100%;box-sizing:border-box;height:{h}px;padding:0 20px;display:flex;align-items:center;gap:12px;border:0;background:none;color:$ink;text-align:left;text-decoration:none;font:inherit'
    return f'<a href="{to}.dc.html" style="{s}">{inner}</a>' if to else f'<button type="button" style="{s}">{inner}</button>'
def free(t): return f'<p style="flex:none;margin:0 20px 0 68px;height:28px;display:flex;align-items:center;gap:10px;font-size:14px;color:$soft">{t}<span style="flex:1;height:1px;background:$line"></span></p>'
def done(t): return f'<button type="button" style="flex:none;height:44px;padding:0 20px;border:0;background:none;color:$soft;font:inherit;font-size:15px;display:flex;align-items:center;gap:12px"><span style="width:36px;display:flex;justify-content:center">{ic(TICK)}</span>{t}</button>'
def card(kind, when, title, detail): return f'<button type="button" style="min-width:0;min-height:104px;box-sizing:border-box;padding:12px;border:0;font:inherit;text-align:left;background:${kind};color:$on{kind};display:flex;flex-direction:column"><span style="font-size:15px">{when}</span><span style="margin-top:3px;font-size:17px;line-height:1.15;font-weight:700">{title}</span><span style="margin-top:auto;padding-top:6px;font-size:14px">{detail}</span></button>'
def cards(*cs): return '<div style="flex:none;padding:0 20px 14px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">' + ''.join(cs) + '</div>'
def panel(inner, m='0 20px', bg='$panel'): return f'<section style="flex:none;margin:{m};padding:16px;background:{bg};display:flex;flex-direction:column">{inner}</section>'
def scroll(x): return '<main style="flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column">' + x + '</main>'
def blue(title, line, b='', m='0 20px'): return panel(T(title).replace('font-weight:700"', 'font-weight:700;color:$oncls"') + P(line).replace('$soft', '$oncls') + b, m, '$cls')
ADD = link('Add')
quiz = card('ev', 'Tomorrow', 'Data Structures quiz 2', '4:00 PM, DLT5')
lab = card('ev', 'In 3 days', 'Microprocessors lab test', '5:30 PM, D102')
rec = card('rem', 'Wednesday', 'Submit lab record', 'Your reminder')
mp, ec, dbl, ma = row('mp', '11:00 AM', 'C305'), row('ec', '12:00 PM', 'DLT7', to='ClassOpen'), row('db', '2:00 PM', 'D101', ' lab'), row('ma', '5:00 PM', 'LT2')
FREE = free('Free 1:00 to 2:00 PM')

S = {}  # file: (title, body, dark?)
def ordinary(aside='', icon='', **k): return head('Monday, 15 March', aside, icon) + scroll(hero('ds', 'Starts in 12 minutes', 'Data Structures', '10:00 AM', 'C302', **k) + h2('Later today') + mp + ec + FREE + dbl + ma + h2('Coming up', ADD) + cards(quiz, rec)) + NAV
S['Main'] = ('Before a class', ordinary(), 0)
S['InClass'] = ('During a class', head('Monday, 15 March') + scroll(hero('mp', 'On now, 25 minutes left', 'Microprocessors', '11:00 AM', 'C305', live=50) + h2('Later today') + ec + FREE + dbl + ma + done('1 class done') + h2('Coming up', ADD) + cards(quiz, rec)) + NAV, 0)
opened = '<div style="flex:none;margin:2px 0 6px;background:$panel;padding-bottom:14px">' + row('ec', '12:00 PM', 'DLT7', to='Main') + '<p style="margin:0 20px 12px 68px;font-size:15px;line-height:1.4;color:$soft">Lecture L1, until 12:50 PM</p><div style="padding:0 20px;display:flex;gap:8px">' + btn('Course page', '', 'flex:1 1 0', '$bg', '$ink') + btn('Add eval', '', 'flex:1 1 0', '$bg', '$ink') + '</div></div>'
S['ClassOpen'] = ('Tap a class: it opens right there', head('Monday, 15 March') + scroll(hero('ds', 'Starts in 12 minutes', 'Data Structures', '10:00 AM', 'C302') + h2('Later today') + mp + opened + FREE + dbl + ma + h2('Coming up', ADD) + cards(quiz, rec)) + NAV, 0)
S['RoomChanged'] = ('A room changed', head('Monday, 15 March') + scroll(hero('ec', 'Starts in 5 minutes', 'Economics', '12:00 PM', 'DLT5', was='DLT7') + h2('Later today') + FREE + dbl + row('ma', '5:00 PM', 'LT1', was='LT2') + done('2 classes done') + h2('Coming up', ADD) + cards(quiz, rec)) + NAV, 0)
EVA = (('Syllabus', ''), ('Seating plans', ''))
S['DayDone'] = ('Classes over, quiz tomorrow', head('Monday, 15 March', 'Classes over') + scroll(hero('ds', 'Tomorrow', 'Data Structures quiz 2', '4:00 PM', 'DLT5', 'ev', EVA) + h2('Tomorrow’s classes') + row('db', '9:00 AM', 'C304') + row('lo', '10:00 AM', 'DLT8') + h2('Coming up', ADD) + cards(rec, lab)) + NAV, 0)
S['Dark'] = ('Before a class, dark', ordinary(), 1)

# right after setup
def courses(names=NAME, codes=CODE, order=('ds', 'db', 'mp', 'ec', 'lo', 'ma')): return h2('Your courses') + ''.join(f'<button type="button" style="flex:none;width:100%;height:46px;padding:0 20px;border:0;background:none;color:$ink;font:inherit;text-align:left;display:flex;align-items:center;gap:12px">{mark(c, 34)}<span style="flex:1;font-size:17px;font-weight:600">{names[c]}</span><span style="font-size:15px;color:$soft">{codes[c]}</span></button>' for c in order)
P = lambda t: f'<p style="margin:6px 0 0;font-size:16px;line-height:1.35;color:$soft">{t}</p>'
T = lambda t: f'<b style="font-size:22px;line-height:1.15;font-weight:700">{t}</b>'
noev = h2('Coming up', ADD) + '<p style="flex:none;margin:0 20px 16px;font-size:16px;line-height:1.35;color:$soft">No evals yet. New ones will show up here.</p>'
def first(cardx, c=True): return head('Hi Arjun', 'Monday, 4 January') + scroll(cardx + (courses() if c else '') + noev) + NAV
S['FinishSetup'] = ('Setup left for later', first(blue('Finish setting up', 'Add your branch and courses, and your day shows here.', btn('Finish setup', '', 'margin-top:14px')), False), 0)
S['FirstHome'] = ('First Home, timetable not out yet', first(blue('Your classes will show here', 'The second semester 2026-27 timetable isn’t out yet. Set it up here once it is.')), 0)
S['FirstHomeOut'] = ('The timetable is out', head('Monday, 11 January') + scroll(hero('mp', 'Starts in 1 hour 12 minutes', 'Microprocessors', '11:00 AM', 'C305') + blue('Choose your sections', '3 of your classes have more than one section. Choose yours to see them here.', btn('Choose sections', 'Sections', 'margin-top:14px'), '10px 20px 0') + h2('Later today') + row('ec', '12:00 PM', 'DLT7') + ma + noev) + NAV, 0)
# exams over, the next semester within two weeks: this takes the place of the "Your classes will show here" card
OLD = dict(ds='Mathematics III', mp='Object Oriented Programming', ec='Logic in Computer Science', db='Digital Design', lo='Discrete Structures', ma='Environmental Studies')
OLDC = dict(ds='MATH F211', mp='CS F213', ec='CS F214', db='CS F215', lo='CS F222', ma='BITS F225')
S['NewSemester'] = ('A new semester is about to start', head('Monday, 28 December') + scroll(panel(T('New semester? Check your courses') + P('The usual ones for 2-2 are ticked already. 2-1 stays in Academics with its grades.') + btn('Check courses', '', 'margin-top:14px')) + courses(OLD, OLDC, tuple(OLD)) + noev) + NAV, 0)
todo = f'<a href="Sections.dc.html" style="flex:none;height:48px;padding:0 20px;display:flex;align-items:center;gap:12px;color:$ink;text-decoration:none">{mark("db")}<span style="flex:1;font-size:17px;font-weight:600">Databases lab</span><span style="font-size:15px;font-weight:700;text-decoration:underline;text-underline-offset:4px">Choose section</span></a>'
S['HomeReady'] = ('Back on Home, one section skipped', head('Monday, 11 January') + scroll(hero('ds', 'Starts in 12 minutes', 'Data Structures', '10:00 AM', 'C302') + h2('Later today') + mp + row('ec', '12:00 PM', 'DLT7') + ma + todo + noev) + NAV, 0)

# other days
S['FreeDay'] = ('No classes today', head('Sunday, 14 March', 'No classes today') + scroll(hero('ds', 'Next class, tomorrow', 'Data Structures', '10:00 AM', 'C302') + h2('Also tomorrow') + mp + row('ec', '12:00 PM', 'DLT7') + FREE + dbl + ma + h2('Coming up', ADD) + cards(card('ev', 'In 2 days', 'Data Structures quiz 2', '4:00 PM, DLT5'), rec)) + NAV, 0)
def strip(t, to=''):  # same strip as Calendar's: tapping it opens the dates
    s = 'flex:none;min-height:44px;margin:10px 20px 4px;padding:0 14px;box-sizing:border-box;border:0;display:flex;align-items:center;justify-content:space-between;background:$strong;color:$ink;font:inherit;font-size:16px;font-weight:700;text-decoration:none'
    return f'<a href="{to}.dc.html" style="{s}">{t}{ic(GO, 18, 2.4)}</a>' if to else f'<button type="button" style="{s}">{t}{ic(GO, 18, 2.4)}</button>'
S['ExamDay'] = ('Exam day', head('Monday, 3 May') + scroll(hero('ds', 'Starts in 1 hour 30 minutes', 'Data Structures compre', '10:00 AM', 'DLT5', 'ev', EVA) + strip('Compres, no classes') + h2('Coming up', ADD) + cards(card('ev', 'In 2 days', 'Economics compre', '2:00 PM, no room yet'), card('ev', 'In 4 days', 'Microprocessors compre', '10:00 AM, no room yet'), card('ev', 'In 7 days', 'Databases compre', '10:00 AM, no room yet'), card('ev', 'In 9 days', 'Symbolic Logic compre', '2:00 PM, no room yet'))) + NAV, 0)
mids = lambda *c: h2('Coming up', ADD) + cards(*c)
mid = lambda n, t, d: card('ev', n, t, d)
sheet_ = strip('Midsems, no classes', 'MidsemSheet')
S['MidsemDay'] = ('Midsem week, exam today', head('Monday, 5 April') + scroll(hero('ds', 'Starts in 1 hour 30 minutes', 'Data Structures midsem', '9:30 AM', 'DLT5', 'ev', EVA) + sheet_ + mids(mid('Tomorrow', 'Economics midsem', '2:00 PM, DLT7'), mid('In 2 days', 'Microprocessors midsem', '9:30 AM, C305'), card('rem', 'Thursday', 'Print formula sheet', 'Your reminder'), mid('In 4 days', 'Databases midsem', '9:30 AM, no room yet'))) + NAV, 0)
S['MidsemGap'] = ('Midsem week, nothing today', head('Thursday, 8 April') + scroll(hero('db', 'Tomorrow', 'Databases midsem', '9:30 AM', 'C304', 'ev', EVA) + sheet_ + mids(card('rem', 'Today', 'Print formula sheet', 'Your reminder'), mid('In 2 days', 'Mathematics III midsem', '2:00 PM, LT2'))) + NAV, 0)
S['MidsemSheet'] = ('Tapping the label', S['MidsemDay'][1].replace('MidsemSheet.dc.html', '#') + '<a href="MidsemDay.dc.html" aria-label="Close" style="position:absolute;inset:0;background:$scrim"></a><div role="dialog" aria-label="Midsems, no classes" style="position:absolute;left:0;right:0;bottom:0;padding:22px 20px 20px;border-radius:14px 14px 0 0;background:$bg"><h2 style="margin:0;font-size:28px;line-height:1.1;font-weight:700">Midsems, no classes</h2><p style="margin:4px 0 0;font-size:17px">Monday 5 to Saturday 10 April</p><p style="margin:14px 0 0;font-size:16px;line-height:1.4;color:$soft">Set for everyone in Goa. Your classes come back on Monday 12 April. Evals and reminders stay where they are.</p><div style="margin-top:20px;display:flex;flex-direction:column;gap:8px">' + btn('OK', 'MidsemDay', 'height:52px;font-size:17px') + btn('Show my classes anyway', '', 'height:52px;font-size:17px', '$panel', '$ink') + '</div></div>', 0)
S['Holiday'] = ('A holiday, no exam near', head('Wednesday, 14 April') + scroll(hero('mp', 'Next class, tomorrow', 'Microprocessors', '11:00 AM', 'C305') + strip('Ambedkar Jayanti, no classes') + h2('Also tomorrow') + row('lo', '2:00 PM', 'DLT8') + mids(card('rem', 'Friday', 'Submit lab record', 'Your reminder'), mid('In 8 days', 'Economics quiz 3', '12:00 PM, DLT7'))) + NAV, 0)
S['MidsemDark'] = ('Midsem week, dark', S['MidsemDay'][1], 1)
clash = f'<div style="flex:none;margin:4px 20px;padding:4px 0 4px;border:2px solid $ink"><div style="height:44px;padding:0 14px;display:flex;align-items:center;gap:10px;font-size:16px;font-weight:700">{ic(WARN, 22)}<span style="flex:1">These two clash</span>{link("Change section", "Sections")}</div>' + re.sub('padding:0 20px', 'padding:0 14px', row('ec', '12:00 PM', 'DLT7') + row('ma', '12:00 PM', 'LT2')) + '</div>'
S['Clash'] = ('Two classes at once', head('Monday, 15 March') + scroll(hero('mp', 'Starts in 5 minutes', 'Microprocessors', '11:00 AM', 'C305') + h2('Later today') + clash + FREE + dbl + done('1 class done') + h2('Coming up', ADD) + cards(quiz, rec)) + NAV, 0)
S['Offline'] = ('No internet', ordinary('Offline, saved 8:10 AM', ic(OFF, 18)), 0)
ask = panel('<b style="font-size:17px;line-height:1.3">Want a reminder before evals?</b><div style="margin-top:12px;display:flex;gap:8px">' + btn('Turn on', '', 'flex:1 1 0') + btn('Not now', '', 'flex:1 1 0', '$bg', '$ink') + '</div>', '0 20px 14px')
S['AskReminders'] = ('Asked once, after the first eval', head('Tuesday, 9 March') + scroll(hero('db', 'Starts in 12 minutes', 'Databases', '9:00 AM', 'C304') + h2('Later today') + row('lo', '10:00 AM', 'DLT8') + h2('Coming up', ADD) + cards(card('ev', 'In 7 days', 'Data Structures quiz 2', '4:00 PM, DLT5')).replace('repeat(2,minmax(0,1fr))', 'minmax(0,1fr)') + ask) + NAV, 0)

# laptop: the same five places down the left, today on one side and what's coming on the other
side = '<nav aria-label="Sections" style="flex:none;width:224px;box-sizing:border-box;padding:28px 16px;border-right:1px solid $line;display:flex;flex-direction:column;gap:4px"><span style="padding:0 12px 24px;font-family:Inter,system-ui,sans-serif;font-size:21px;font-weight:600;letter-spacing:-.02em">ecosuckslmao</span>' + ''.join(f'<button type="button" style="height:48px;padding:0 12px;border:0;border-radius:10px;font:inherit;font-size:17px;display:flex;align-items:center;gap:14px;background:{"$panel" if n == "Home" else "none"};color:{"$ink" if n == "Home" else "$soft"};font-weight:{700 if n == "Home" else 500}">{navic(n, p)}{n}</button>' for n, p in ICONS) + '</nav>'
col = lambda x: x.replace('padding:0 20px', 'padding:0').replace('margin:0 20px 0 68px', 'margin:0 0 0 48px')
S['Laptop'] = ('On a laptop', side + '<main style="flex:1;min-width:0;padding:28px 40px;display:flex;flex-direction:column"><h1 style="margin:0 0 20px;font-size:26px;font-weight:700">Monday, 15 March</h1><div style="display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:48px"><div style="display:flex;flex-direction:column">' + hero('ds', 'Starts in 12 minutes', 'Data Structures', '10:00 AM', 'C302', m='0') + '<div style="height:8px"></div>' + col(h2('Later today') + mp + ec + FREE + dbl + ma) + '</div><div style="display:flex;flex-direction:column;margin-top:-10px">' + col(h2('Coming up', ADD)) + '<div style="display:flex;flex-direction:column;gap:10px">' + quiz + rec + lab + '</div></div></div></main>', 0)

# Set up timetable: only the classes with a choice. Picking a line highlights it blue, the colour of a class.
D = dict
OPT = [D(key='dsL', t='Data Structures', kind='Lecture', o=[D(n='L1', d=[1, 3, 5], h=10, l=1, r='C302'), D(n='L2', d=[2, 4, 5], h=11, l=1, r='C303')]),
 D(key='dsP', t='Data Structures', kind='Lab', o=[D(n='P1', d=[2], h=14, l=2, r='D101'), D(n='P2', d=[4], h=14, l=2, r='D101')]),
 D(key='dbP', t='Databases', kind='Lab', o=[D(n='P1', d=[1], h=14, l=2, r='D101'), D(n='P2', d=[3], h=14, l=2, r='D101'), D(n='P3', d=[5], h=14, l=2, r='D101')])]
FIX = [D(t='Databases', d=[2, 4, 5], h=9, l=1), D(t='Microprocessors', d=[1, 3], h=11, l=1), D(t='Economics', d=[1, 3, 5], h=12, l=1), D(t='Symbolic Logic', d=[2, 4], h=10, l=1), D(t='Symbolic Logic', d=[5], h=11, l=1), D(t='Mathematics III', d=[1, 3, 5], h=17, l=1)]
SEC = f'''<header style="flex:none;padding:10px 20px 12px"><a href="FirstHomeOut.dc.html" style="width:72px;height:44px;display:flex;align-items:center;gap:6px;color:$ink;text-decoration:none;font-size:16px;font-weight:700">{ic('<path d="M15 5l-7 7 7 7"/>', 22)}Home</a><h1 style="margin:8px 0 0;font-size:32px;line-height:1.05;font-weight:700;letter-spacing:-.015em">Choose your sections</h1><p style="margin:8px 0 0;font-size:16px;line-height:1.35;color:$soft">Skip any you don’t know yet.</p></header>
<main style="flex:1;min-height:0;overflow-y:auto">
<sc-for list="{{{{ groups }}}}" as="g" hint-placeholder-count="3"><div role="group" aria-label="{{{{ g.label }}}}" style="padding:0 20px 14px"><h2 style="margin:0;height:34px;display:flex;align-items:center;gap:8px;font-size:17px;font-weight:700">{{{{ g.t }}}}<span style="font-weight:500;color:$soft">{{{{ g.kind }}}}</span></h2>
<sc-for list="{{{{ g.opts }}}}" as="o" hint-placeholder-count="2"><button type="button" onClick="{{{{ o.pick }}}}" aria-pressed="{{{{ o.on }}}}" style="width:100%;height:50px;margin-top:4px;padding:0 14px;border:0;border-radius:10px;font:inherit;text-align:left;display:flex;align-items:center;gap:12px;background:{{{{ o.bg }}}};color:{{{{ o.fg }}}}"><b style="flex:none;width:30px;font-size:18px;font-weight:700">{{{{ o.n }}}}</b><span style="flex:1;font-size:16px">{{{{ o.when }}}}</span><span style="flex:none;font-size:16px;font-weight:700">{{{{ o.r }}}}</span></button></sc-for>
<sc-if value="{{{{ g.clash }}}}" hint-placeholder-val="{{{{ false }}}}"><p role="alert" style="margin:8px 0 0;padding:10px 14px;border:2px solid $ink;display:flex;gap:10px;font-size:15px;line-height:1.35">{ic(WARN, 22)}<span>{{{{ g.clash }}}}</span></p></sc-if></div></sc-for>
<p style="margin:0 20px 16px;font-size:15px;line-height:1.4;color:$soft">Microprocessors, Economics, Symbolic Logic, Mathematics III and the Databases lecture have one section each, so they’re already in.</p></main>
<div style="flex:none;padding:12px 20px 20px;border-top:1px solid $line">{btn('{{ go }}', 'HomeReady', 'height:54px;font-size:18px')}</div>'''
SECJS = '''state = @S;
renderVals() {
  const G = @G, FIX = @F, s = this.state, D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const at = (h) => ((h + 11) % 12) + 1 + (h < 12 ? ' AM' : ' PM');
  const when = (o) => o.d.map((d) => D[d]).join(', ') + ', ' + at(o.h) + (o.l > 1 ? ' to ' + at(o.h + o.l) : '');
  const mine = G.map((g) => ({ g, o: g.o.find((x) => x.n === s[g.key]) })).filter((x) => x.o);
  const groups = G.map((g) => { const o = g.o.find((x) => x.n === s[g.key]); let clash = '';
    if (o) [...FIX, ...mine.filter((x) => x.g !== g).map((x) => ({ ...x.o, t: x.g.t + ' ' + x.g.kind.toLowerCase() }))].forEach((f) => { const d = f.d.find((x) => o.d.includes(x)); if (!clash && d && f.h < o.h + o.l && o.h < f.h + f.l) clash = 'Clashes with ' + f.t + ' on ' + D[d] + ' at ' + at(Math.max(f.h, o.h)) + '. Check your ' + o.n + ' on ERP.'; });
    return { t: g.t, kind: g.kind, when: o ? when(o) : 'Your number is on ERP', r: o ? o.r : '', label: g.t + ' ' + g.kind, clash, opts: g.o.map((x) => { const on = x === o; return { n: x.n, r: x.r, when: when(x), on, bg: on ? '$cls' : '$panel', fg: on ? '$oncls' : '$ink', pick: () => this.setState({ [g.key]: on ? '' : x.n }) }; }) }; });
  const left = G.length - mine.length;
  return { groups, go: left ? 'Show my classes, skip ' + left : 'Show my classes' };
}'''
STATE = {'Sections': dict(dsL='L1', dsP='P2', dbP=''), 'SectionsClash': dict(dsL='L2', dsP='P2', dbP='P1')}
S['Sections'] = ('Set up timetable: pick, or skip', SEC, 0)
S['SectionsClash'] = ('A pick that clashes', SEC, 0)

# the same picker for one course, opened from My courses in More
one = SEC.replace('href="FirstHomeOut.dc.html" style="width:72px', 'href="#" style="width:130px').replace('}}Home</a>', '}}My courses</a>').replace('/></svg>Home</a>', '/></svg>My courses</a>').replace('Choose your sections', 'Data Structures').replace('Skip any you don’t know yet.', 'CS F211')
a, b = one.index('<p style="margin:0 20px 16px;font-size:15px'), one.index('</main>'); one = one[:a] + one[b:]
a = one.index('<div style="flex:none;padding:12px 20px 20px;border-top')
one = one[:a] + '<div style="flex:none;padding:12px 20px 12px;border-top:1px solid $line;display:flex;flex-direction:column;gap:8px"><p style="margin:0;font-size:15px;line-height:1.35;color:$soft">Dropping it takes its classes and evals off Home and Calendar. It stays in CGPA as a W, which doesn’t count.</p>' + btn('Save', '', 'height:54px;font-size:18px') + btn('Drop this course', '', 'height:48px', '$panel', '$ink') + '</div>'
STATE['SectionsOne'] = dict(dsL='L1', dsP='P2')
S['SectionsOne'] = ('One course, opened from More', one, 0)

# first years: up to 24 sections in one course, so a wall of lines becomes a grid of numbers. People know theirs from ERP.
YR1 = [('Mathematics I', 'Tutorial', 'T', 14, 4, [(d, h) for h in (8, 9, 17) for d in (1, 2, 3, 4, 5)]), ('Physics lab', 'Lab', 'P', 13, None, [(d, h) for h in (9, 14) for d in (1, 2, 3, 4, 5, 6)] + [(6, 11)]), ('Chemistry', 'Tutorial', 'T', 10, None, [(d, h) for h in (8, 17) for d in (1, 2, 3, 4, 5)])]
OPT1 = [D(key=f'g{i}', t=t, kind=k, o=[D(n=f'{p}{j + 1}', d=[c[0]], h=c[1], l=2 if p == 'P' else 1, r=('D31' + str(j % 9) if p == 'P' else 'C40' + str(j % 9 + 1))) for j, c in zip(range(n), at)]) for i, (t, k, p, n, _, at) in enumerate(YR1)]
a, b = SEC.index('<sc-for list="{{ g.opts }}"'), SEC.index('<sc-if value="{{ g.clash }}"')
many = SEC[:a] + '<div style="margin-top:4px;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px"><sc-for list="{{ g.opts }}" as="o" hint-placeholder-count="12"><button type="button" onClick="{{ o.pick }}" aria-pressed="{{ o.on }}" aria-label="{{ o.n }}, {{ o.when }}" style="height:46px;padding:0;border:0;border-radius:10px;font:inherit;font-size:16px;font-weight:700;background:{{ o.bg }};color:{{ o.fg }}">{{ o.n }}</button></sc-for></div><p style="margin:8px 0 0;min-height:22px;display:flex;justify-content:space-between;font-size:16px"><span>{{ g.when }}</span><b style="font-weight:700">{{ g.r }}</b></p>' + SEC[b:]
a, b = many.index('<p style="margin:0 20px 16px;font-size:15px'), many.index('</main>')
S['SectionsMany'] = ('First year: many sections', many[:a] + '<p style="margin:0 20px 16px;font-size:15px;line-height:1.4;color:$soft">Your lectures have one section each, so they’re already in.</p>' + many[b:], 0)
STATE['SectionsMany'] = dict(g0='T4', g1='P9', g2='')

def page(f, title, body, dark):
    lap = f == 'Laptop'; w, h = (1280, 800) if lap else (390, 844)
    js = SECJS.replace('@S', json.dumps(STATE[f])).replace('@G', json.dumps(OPT[:2] if f == 'SectionsOne' else OPT1 if f == 'SectionsMany' else OPT)).replace('@F', json.dumps([] if f == 'SectionsMany' else FIX)) if f in STATE else 'renderVals() { return {}; }'
    fam = 'family=Gabarito:wght@500;600;700' + ('&amp;family=Inter:wght@600' if lap else '')
    s = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{fam}&amp;display=swap">
<style>
body{{margin:0}}
a{{color:$ink}}a:hover{{color:$ink}}
button{{cursor:pointer}}
*{{scrollbar-width:none}}
</style>
</helmet>
<div style="position:relative;width:{w}px;height:{h}px;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:{'row' if lap else 'column'};background:$bg;color:$ink;font-family:Gabarito,system-ui,sans-serif;font-weight:500;font-variant-numeric:tabular-nums">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
{js}
}}
</script>
</body>
</html>
'''
    pal = dict(PAL['dark' if dark else 'light'], onclsink='#131313')
    s = re.sub(r'\$(' + '|'.join(sorted(pal, key=len, reverse=True)) + r')\b', lambda m: pal[m[1]], s)
    open(os.path.join(OUT, f + '.dc.html'), 'w').write(s); return w, h

ROWS = [('An ordinary day', ['Main', 'ClassOpen', 'InClass', 'RoomChanged', 'DayDone', 'Dark']),
 ('Right after setup', ['FinishSetup', 'FirstHome', 'FirstHomeOut', 'Sections', 'SectionsClash', 'SectionsMany', 'HomeReady', 'AskReminders', 'SectionsOne']),
 ('Days with no classes', ['MidsemDay', 'MidsemSheet', 'MidsemGap', 'Holiday', 'MidsemDark', 'NewSemester']),
 ('Other days, and laptop', ['FreeDay', 'ExamDay', 'Clash', 'Offline', 'Laptop'])]
PLAY = {'SectionsMany', 'Main', 'ClassOpen', 'FirstHomeOut', 'Sections', 'SectionsClash', 'SectionsOne', 'HomeReady', 'Clash', 'MidsemDay', 'MidsemSheet', 'MidsemGap'}
boards, order, notes = {}, [], {}
for r, (t, fs) in enumerate(ROWS):
    y = r * 1240; notes[f't{r}'] = dict(x=0, y=y - 250, text=t, kind='title1', maxW=3000)
    for i, f in enumerate(fs):
        w, h = page(f, *S[f]); p = f + '.dc.html'
        boards[p] = dict(x=i * 470, y=y, w=w, h=h, title=S[f][0], **({'is_interactive': True} if f in PLAY else {})); order.append(p)
notes['smp'] = dict(x=2910, y=0, w=300, fill='gray', text='Names, classes, rooms and dates are samples.\n\nTo try it, press Play on Before a class and tap Economics, or on The timetable is out and tap Choose sections.')
json.dump(dict(v=3, createdOnFiles=dict(v=1, at=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')), title='Home', launch=dict(view='canvas'), pages=[], boards=boards, order=order, notes=notes, designSystems=[]), open(os.path.join(OUT, 'canvas.json'), 'w'), ensure_ascii=False, indent=1)
