# Where the work stands

Last updated 27 December 2026, 9 AM India time. Update this in every pull request: move lines, don't pile them up.

## On main
The whole app runs, with its server: opening, sign-in, setup, Home, Academics, Calendar and evals, Materials, course pages, uploads, reviews, seating plans, roles, the change log, account sync, notifications, ERP import, moving grades by file, days with no classes, moving a class, dropping a course, volunteering for a course, classes with one section showing by themselves with a button for choosing the rest, earlier semesters filled in with an expected A on first start, and a made-up timetable when it's run locally (`npm run build:try`, never in a real build). Every screen has been matched to its drawing. All tests passed on 27 December.

It isn't hosted anywhere. People run it on their own computer with Docker.

## Half done, on branches
Check for newer work first: `git fetch`, then `git branch -r --sort=-committerdate`.

| Branch | What it is | What's left |
|---|---|---|
| `setup-screens` | The shorter opening, colours in setup and going straight to choosing sections are on main | A line on setup's courses step saying earlier semesters are filled in |
| `claude/project-thread-6c8dj7` | More of the three colours across the app, starting with empty screens | In progress. Show Vanta real before and after pictures before merging. The rule is in `decisions.md` under Look |

Smaller things left:
- Setup has no usual courses for Environmental (AJ) or Semiconductor (B7). They go in `src/core/setup.ts`.
- A named review can say who wrote it and then "Didn't say who or when".
- Once the colour branch is in, check the course list in setup.

## Waiting for Vanta
1. **Degree progress with minors:** drawn, not built. Are the drawings right, and should Degree be a fourth button beside CGPA, Marks and Target? We recommend the button. Build it only after a yes. It needs a "counts as" field on each course, and the ERP import has to keep the HEL, DEL and EL tags it now drops.
2. **The colour rule** above, once there are pictures.
3. **The black panel's movement in setup:** does it feel right? If so, other screens can use the same idea.
4. **The 300 MB limit** on uploads per person. Built, never confirmed.
5. **The calmer look** on the change log, My courses, Account, Notifications, Import from ERP and Move grades. Built to match More, not commented on yet.
6. **At most three volunteer roles each**, and nobody removed by someone else can volunteer until they're added back. Our choices, easy to change.

## Needed from Vanta
- What first-years take in their second semester. Until then setup lists the new courses for them to tap.
- The second semester 2026-27 timetable and course lists. The README says how to load them.
- One real ERP performance sheet as a PDF, with the name and ID removed. The import has only seen made-up ones. **Never commit it.**
- A Cloudflare account and a Google sign-in ID, when it's time to go online. The README's Server section has the steps.

## Before it goes online
- `npm run deploy` needs what the README's Server section lists: a D1 database, the `cg-files` R2 bucket, the `cg-jobs` queue, `GOOGLE_CLIENT_ID`, `VAPID_PUBLIC_KEY`, `SITE` and the real `database_id` in `wrangler.jsonc`, and `ADMIN_EMAILS`, `VAPID_PRIVATE_KEY` and `REVIEW_KEY` as secrets. Cloudflare may ask for a card before it turns R2 on, even on the free plan.
- Keep `REVIEW_KEY` somewhere safe. Changing it cancels every review pass.
- `private/professors.sql` isn't in the repo. Run `python3 scripts/professors.py` to make it again.
- Never tried: real BITS sign-in, notifications on a real phone, Cloudflare's own limits.

## Known problems
- On Vanta's Mac, `http://localhost:8787` showed nothing while `http://0.0.0.0:8787` worked. Nobody knows why yet. Try `http://127.0.0.1:8787`. The app and its messages now point there.
- A class whose room changed is drawn for Home but not built, because nothing tells the app about class rooms changing. Evals that change are marked.
- Earlier semesters aren't filled in for electives, 1-2 for people who joined in 2026, thesis, PS-II, and later years of branches with no chart.
- 699 courses in the list have no units, so people type them in.
- Someone who drops a course on one device keeps it on another if that one has marks or an expected grade for it. That's on purpose, so nothing typed is lost, but nothing tells them.

What only a person can check is in `testing.md`.
