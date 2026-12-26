# CG (working name)

Grades, targets and timetable for BITS Goa. Academics only. Phone first, works offline, no login.

    npm install
    npm run dev      # http://localhost:5173
    npm test
    npm run build    # static site in dist/, for Cloudflare Pages

| Folder | Holds |
|---|---|
| `src/core` | Grade rules and planner. No UI code. Every rule has a test. |
| `src/data` | Saving, backup, course list |
| `src/ui`, `src/screens` | What you see |
| `src/tokens.css` | Colours, spacing, type, motion: put the Figma variables here |

## Rules it follows
- A 10, A- 9, B 8, B- 7, C 6, C- 5, D 4, E 2 (Academic Regulations, April 2023, 4.11).
- NC, W, RC, I, GA, GD, PR and CLR never affect SGPA or CGPA.
- A repeat's new letter grade replaces the old one, even if lower. A later NC or W leaves the old one.
- A semester's SGPA keeps every letter grade earned in it, including ones repeated later. **Check against a real sheet.**

## Swapping in a new timetable
Put `timetable.csv` (and `midsem.csv`, `compre.csv` if you have them) in a folder, then:

    python3 scripts/timetable.py <folder> "2026-27, second semester"

It lists any row it can't read. Columns: COURSE NO, COURSE TITLE, L P U, STAT, SEC, INSTRUCTOR IN CHARGE/Instructor, DAYS/HR, ROOM, COMPRE DATE, "MIDSEM DATE,DAY", MIDSEM TIME.

## Evals and calendar
Midsems and compres come from the timetable automatically. Anything added by hand is stored on the device (`src/core/evals.ts`, `src/screens/Calendar.svelte`). Adding details to a timetable exam replaces that row through its `exam` key; shared posts from branch presidents should use the same shape. Sharing and push notifications need a server and sign-in, which don't exist yet.

## Assumptions to check
- Classes are hidden from the first compre to the last. Holidays aren't known.
- Hour 1 starts at 8:00 AM. A forenoon compre is 10 to 1, an afternoon one 2 to 5.
- ERP import has only been tested on made-up sheets, not a real one.
- The Wi-Fi login address, on campus.

Course names, units and timings: Tabulr, ChronoFactorem and timetable-generator-bits-goa-data, all MIT. Notices are in `src/data/credits.txt`.
