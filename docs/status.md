# Where the work stands

Last updated 27 December 2026, 9 AM India time. Update this in every pull request: move lines, don't pile them up.

## On main
The whole app runs, with its server: opening, sign-in, setup, Home, Academics, Calendar and evals, Materials, course pages, uploads, reviews, seating plans, roles, the change log, account sync, notifications, ERP import, moving grades by file, days with no classes, moving a class, dropping a course, volunteering for a course. Classes with one section show by themselves, and Home and Calendar have a button for choosing the rest. The app on your own computer has a made-up second-semester timetable, labelled as a sample; a real build never has it. Every screen has been matched to its drawing. All tests passed on 27 December.

It isn't hosted anywhere. People run it on their own computer with Docker.

## Half done, on branches
Check for newer work first: `git fetch`, then `git branch -r --sort=-committerdate`.

| Branch | What it is | What's left |
|---|---|---|
| `setup-screens` | Opening and setup: a shorter, cleaner opening, buttons that say where they lead, splashes of colour, and straight to choosing sections if the timetable is out | Finished, ready to merge. Not tried on a real phone |
| `claude/project-thread-xwfglg` | Earlier semesters filled in with an expected A on first start, marked as a guess until real grades are in | Try setup from start to finish signed in, run all the tests, merge. Then add a line about it on setup's courses step. Electives, 1-2 for 2026 joiners, thesis, PS-II and later years of branches with no chart aren't known, so they aren't filled in |
| `claude/project-thread-xgjz9z` | Closes the four volunteering holes below. Three things at most each, only real courses, nobody who was removed by someone else, and deleting an account frees its roles | Finished, ready to merge |
| `claude/project-thread-6c8dj7` | More of the three colours across the app, starting with empty screens | Show Vanta real before and after pictures before merging. The rule is in `decisions.md` under Look. Once it's in, check the course list in setup |

Smaller things left:
- Setup has no usual courses for Environmental (AJ) or Semiconductor (B7). They go in `src/core/setup.ts`.
- A named review can say who wrote it and then "Didn't say who or when".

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

## Fix before anyone hosts it
Fixed on `claude/project-thread-xgjz9z`, which has to be merged first.
Volunteering hands out permissions, and these are open. `volunteer` in `server/roles.ts`:
1. Someone removed from a role can get the same powers back through single courses or another branch.
2. One person can take on any number of things. There's no limit.
3. Courses that don't exist can be taken on.
4. Deleting an account doesn't give up its roles.

## Known problems
- On Vanta's Mac, `http://localhost:8787` showed nothing while `http://0.0.0.0:8787` worked. Nobody knows why yet. Try `http://127.0.0.1:8787`. The app and its messages now point there.
- A class whose room changed is drawn for Home but not built, because nothing tells the app about class rooms changing. Evals that change are marked.
- 699 courses in the list have no units, so people type them in.
- Someone who drops a course on one device keeps it on another if that one has marks or an expected grade for it. That's on purpose, so nothing typed is lost, but nothing tells them.

What only a person can check is in `testing.md`.
