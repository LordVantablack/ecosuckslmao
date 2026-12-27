# Where the work stands

Last updated 27 December 2026, 3 PM India time. Update this in every pull request: move lines, don't pile them up.

## On main
The whole app runs, with its server: opening, sign-in, setup (which can be put off), Home, Academics, Calendar and evals, Materials, course pages, uploads, reviews, seating plans, roles, the change log, account sync, notifications, ERP import, moving grades by file, days with no classes, moving a class, dropping or removing a course, a 25 unit limit each semester, colour across the app, a light and dark switch in More, volunteering for a course, classes with one section showing by themselves with a button for choosing the rest, earlier semesters filled in with an expected A on first start, degree progress with minors, a privacy page, credits, and a made-up timetable when it's run locally (`npm run build:try`, never in a real build). Every screen has been matched to its drawing. All tests passed on 27 December.

It's online at https://ecosuckslmao.ecosuckslmao.workers.dev, on Vanta's free Cloudflare account, since 27 December. Vanta signed in there with a BITS mail. `wrangler.jsonc` on Vanta's Mac holds the IDs of the live database and storage, and **isn't in the repo yet**. Until it is, only that folder can update the app.

## Half done, on branches
Check for newer work first: `git fetch`, then `git branch -r --sort=-committerdate`.

| Branch | What it is | What's left |
|---|---|---|
| None | | |

## Waiting for Vanta
1. **Degree's yellow top.** The drawings had it in black and white. We made it yellow like CGPA and Target, because Vanta's colour rule came later. Is that right?
2. **Pages opening out of what you tap, and colour in Professors:** built from Vanta's yes to using setup's movement elsewhere. The result hasn't been commented on yet.
3. **The 100 MB limit** on uploads per person (300 MB with R2). Built, never confirmed.
4. **The calmer look** on the change log, My courses, Account, Notifications, Import from ERP and Move grades. Built to match More, not commented on yet.
5. **At most three volunteer roles each**, and nobody removed by someone else can volunteer until they're added back. Our choices, easy to change.
6. **Undo, Remove and warnings** (27 Dec): pictures in `docs/design/gaps`. Also suggested, not built: hiding a posted eval just for yourself, and changing your name or ID after setup.

## Needed from Vanta
- What first-years take in their second semester. Until then setup lists the new courses for them to tap.
- The second semester 2026-27 timetable and course lists. `docs/code.md` says how to load them.
- One real ERP performance sheet as a PDF, with the name and ID removed. The import has only seen made-up ones. **Never commit it.**
- Pilani mails can sign in for now (Vanta, 27 Dec), which Vanta will change later: take them out of `ALLOWED_DOMAIN` in `wrangler.jsonc` and run `npm run host`. People already signed in stay in.
- The live `wrangler.jsonc`, to commit here. Nothing in it is secret.
- `SITE` set in the repo's Actions variables, so GitHub checks the app every hour. The README's "When something breaks" says where.

## Before many people join
- Vanta has to approve the words on `public/privacy.html`.
- Never tried: sign-in from many different BITS accounts, notifications on a real phone, uploads on the live app, Cloudflare's own limits.
- `npm run load` says about 700 new people can join in one day on the free plan, and 2,500 can use it 4 times a day. If a launch might pass that, invite people branch by branch.

## Known problems
- Until the version of 27 December evening is online, an update stays hidden on any device that keeps the app open. Fixed in `src/data/update.ts`; older copies must be opened twice, once.
- Degree's lists come from BITS's 2025-26 bulletin. No student has checked them against their own ERP sheet yet.
- On Vanta's Mac, `http://localhost:8787` showed nothing while `http://0.0.0.0:8787` worked. Nobody knows why yet. Try `http://127.0.0.1:8787`. The app and its messages now point there.
- A class whose room changed is drawn for Home but not built, because nothing tells the app about class rooms changing. Evals that change are marked.
- Earlier semesters aren't filled in for electives, 1-2 for people who joined in 2026, thesis, PS-II, and later years of branches with no chart.
- The usual lists for some dual degrees with ECom or MnC in 3-2 come to 26 to 29 units, so setup asks those students to take something off. Someone should check them against the real charts.
- 699 courses in the list have no units, so people type them in.
- Someone who drops a course on one device keeps it on another if that one has marks or an expected grade for it. That's on purpose, so nothing typed is lost, but nothing tells them.

What only a person can check is in `testing.md`.
