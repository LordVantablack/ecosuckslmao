# How the code works

Every part of the app, for whoever is changing it. How to run it and help is in the [README](../README.md), and why things are the way they are is in [decisions.md](decisions.md).

| Folder | Holds |
|---|---|
| `src/core` | Grade rules and planner. No UI code. Every rule has a test. |
| `src/data` | Saving, backup, course list |
| `src/ui`, `src/screens` | What you see |
| `server` | Sign-in, accounts, shared posts, roles and the change log. A Cloudflare Worker with a D1 database |
| `src/tokens.css` | Colours, spacing, type, motion |

## Look and motion
Colours, sizes, curves and durations are in `src/tokens.css`, and nothing else should hold its own. `src/base.css` styles buttons, fields and the coloured blocks.
- **Colour says what something is:** `.block.class` is blue, `.block.eval` red, `.block.reminder` yellow, and adding `.done` softens each one once it's over. Never colour text, links, buttons or errors.
  - Blue is classes and courses: a course's pattern sits on blue (`<Mark code>`), and so does the top of its page. Patterns tell courses apart, not colours.
  - Red is evals and nothing else.
  - Yellow is the student's own things: reminders, their name, CGPA and target. Use `.mine` for a yellow area, and what's inside keeps using the same tokens.
  - A screen with nothing on it yet gets `<Quilt>`, a few patterns in all three colours. It's decoration, so never use it to mean something, and use it once on a screen.
- **Light and dark:** both follow the phone, unless someone picks one in More (`src/data/look.svelte.ts`, kept on the device). Check every new screen in both.
- **Corners:** buttons are 10px, the tray behind joined buttons 14px, everything else is square.
- **Buttons:** `btn`, `btn main`, `btn chip` for one of a few, `icon` for a bare icon.
- **Pressing:** `.btn` and any `button` shrink a little. A row as wide as the screen gets `.flat`, which dims instead.
- **Shared pieces** in `src/ui`: `Page` (a whole screen on top; its options are listed in the file, like `nav` to keep the bottom bar and `foot` for a pinned button), `Sheet` (one quick choice), `Tray` (pick one of a few), `Switch`, `Key` (show or hide a kind), `Mark`, `Icon`, `Toast`, `Count` (a number that moves to its new value).
- **Motion:** `src/ui/motion.ts` has `open`, `page`, `sheet`, `place`, `grow` (something opening in the page), `fade`, `turn` (next or previous day), `rise` and `shuffle` (for `animate:flip`). Each becomes a short fade, or nothing, for people who ask for less motion.
- **Pages open out of what was tapped:** a `Page` with a coloured `kind` grows out of the tile or block of the same colour that was tapped, and goes back into it when closed. It finds it by itself: the button, or the `.block` it's in. If the tile is beside the button and not inside it, put `data-opens` on what holds both. With nothing of its colour to come from, it slides in like any other page.
- **Getting around:** `nav.go('calendar')` changes place (`src/data/nav.svelte.ts`). `Page` and `Sheet` add themselves to the phone's back button, so don't touch `history` in a screen. Show them with `{#if}` and take them away in `onclose`; they play their own exit. Going to a place closes whatever is open.

## Home
`src/core/home.ts` works out what Home shows from the week, the evals and the time: what leads, the rest of the day, free hours, clashes and what's coming up. The next class leads, unless an eval comes first or shares its day. `src/core/sections.ts` does the same for "Set up timetable" (`src/screens/Sections.svelte`), which only asks about classes with more than one section. A timetable counts as out when its term matches the student's semester and its last compre hasn't passed. Classes with one section show without asking, and Home and Calendar ask people to choose the rest.

## Rules it follows
- A 10, A- 9, B 8, B- 7, C 6, C- 5, D 4, E 2 (Academic Regulations, April 2023, 4.11).
- NC, W, RC, I, GA, GD, PR and CLR never affect SGPA or CGPA.
- A repeat's new letter grade replaces the old one, even if lower. A later NC or W leaves the old one.
- On first start, the usual courses of every finished semester are filled in (`usualBefore` in `src/data/usual.ts`), each with an expected A marked `guess`. They count in CGPA, which says it is a guess, until the real grades are in. Nothing already there is touched.
- Dropping a course gives it a W. It leaves the schedule, course lists, Marks and Target and stays in CGPA (`src/core/taking.ts`). The account only sees that the course is gone.
- Removing one (`store.remove`) takes it off everywhere, with its own evals, and leaves no W. `CourseSheet` adds and removes, and opens from Home, CGPA and My courses.
- Changing semester goes through `store.goTo`, which says so with Undo. When this semester is empty, Home offers the way back to the last one with courses.
- Exams that clash (`examClashes` in `src/core/timetable.ts`, worded by `src/data/clashes.ts`) show while adding courses. They never stop anyone.
- Updates: the service worker takes over as soon as it has fetched a new version (`skipWaiting` in `vite.config.ts`), and `src/data/update.ts` reloads the page when nothing can be lost: before the first tap or once the app is out of sight, never with a sheet open, a box being typed in or setup under way.
- The 25 unit limit is in `src/core/load.ts`. Screens ask `store.full(course)` before adding, and show what it says. Undo, sync and ERP imports skip it, so nothing already there is lost.
- A semester's SGPA keeps every letter grade earned in it, including ones repeated later. **Check against a real sheet.**

## Swapping in a new timetable
Put `timetable.csv` (and `midsem.csv`, `compre.csv` if you have them) in a folder, then:

    python3 scripts/timetable.py <folder> "2026-27, second semester"
    python3 scripts/professors.py

It lists any row it can't read. Columns: COURSE NO, COURSE TITLE, L P U, STAT, SEC, INSTRUCTOR IN CHARGE/Instructor, DAYS/HR, ROOM, COMPRE DATE, "MIDSEM DATE,DAY", MIDSEM TIME.

When the timetable in the app has run out, `npm run server` and Docker show a made-up one instead (`src/data/sample.ts`), and Home and Calendar say so. `npm run build` and `npm run deploy` never include it.

## Evals and calendar
Midsems and compres come from the timetable automatically. Anything added by hand is stored on the device (`src/core/evals.ts`, `src/screens/Calendar.svelte`). Adding details to a timetable exam replaces that row through its `exam` key; shared posts use the same shape.

`isSame` in `src/core/evals.ts` says when a new eval is one that's there already: the form then opens that one, and the server refuses a second post. A name of its own makes it a different one. `dateNote` warns about a date that has passed or is outside the semester, without stopping anyone. Remove is on the eval's own page. What goes for one person has Undo; what goes for everyone asks first, with `ConfirmSheet`.

## Server
- Sign-in is a Google account on one of the domains in `ALLOWED_DOMAIN` (`wrangler.jsonc`). It lasts as long as the app is used at least once every 400 days.
- Who can do what is all in `src/core/roles.ts`, limits included. The owner (`ADMIN_EMAILS`) does everything and picks one president per branch. A president looks after third-year courses and up, approves reviews, and picks a second-year and a first-year rep, who look after their own year. First-year reps of any branch can update first-year courses. The owner can also put someone on a single course, such as MATH F211.
- Every change by these people goes in a change log (`server/log.ts`) that the database refuses to edit or erase. Presidents see their branch's, the owner sees all of it. It never says who wrote a review.
- Account sync (`server/account.ts`, `src/data/account.ts`): each device sends what it changed and fetches what others did. If two devices change the same thing, the later save wins. A course with a grade or marks on a device is never removed from it by another device. `store.profile` and `store.setProfile` hold the nickname, degrees, BITS ID, joining year and whether setup is done.
- Phones download every changed post and pick out their own courses. Account sync, notifications and review passes do tell the server someone's courses, but never their grades or marks.
- For screens: `src/data/remote.ts` has sign-in, sync, post, edit, remove and flag. `withShared` in `src/core/shared.ts` joins shared posts with your own evals.
- Notifications (`server/notify.ts`): a new, moved or removed eval is announced 2 minutes later, so a typo fixed in that time is never sent. Reminders run every 5 minutes, and cover timetable exams too. Evals and reminders someone added for themselves go only to their own devices, at the times they chose for each. Jobs of up to 15 phones go through a queue to fit the free plan. Phones send their courses again only when something changed, or once a week.
- Shared handouts (`src/core/scheme.ts`, `server/schemes.ts`): someone who can post for a course shares their own tracker, without scores, as its marking scheme and class averages. One per course per semester. `store.pull()` fetches everything shared and fills in this semester's trackers. A tracker the student changed keeps its parts and only gets averages, and a score is never dropped without asking.
- The marks screen offers a shared setup that differs from the student's own, listing scores that wouldn't fit, and lets people who can post share or remove one (`store.share`, `store.unshare`). It appears once `store.pull()` has run, which also sets `store.me`. Average notifications open `/?marks=<course>`.
- Schemes can't be flagged yet, only posts can.
- For screens: `src/data/push.ts` has `pushState`, `turnOn`, `refresh` and `turnOff`. `pushKey` comes from `me()`. A tapped notification opens `/?eval=<id>`, or posts `{ type: 'open', url }` to the app if it's already open.
- Not built: file uploads for shared evals.
- Professors' mails and rooms are kept out of this repo, because it's public. `scripts/professors.py` writes them to `private/`, which git ignores. `npm run server` and `docker compose up` load them by themselves, and they never go into the Docker image. On Cloudflare, run `npx wrangler d1 execute cg --remote --file private/professors.sql`. The app shows them only after sign-in, and works without them.

## Staying inside the free plan
Cloudflare's free plan allows 100,000 requests, 5 million database rows read and 100,000 written a day, and about 10 ms of processing per request. Past a daily limit the server stops answering until midnight UTC (5:30 AM in India), while the app keeps working offline.

`npm run load` runs the real server against a throwaway database with 2,500 students and prints how close a busy day gets. Run it after changing a query. On 27 December 2026 it read 1.4 million rows for 10,000 opens. Joining costs the most: about 140 rows written each, so roughly 700 people can join in one day.
- `own_alerts` and `ratings` exist for this. They're worked out when something is saved, so nothing scans every eval or review (`server/migrations/0020_free_plan.sql`).
- Avoid `OR` in a join: it reads every row of the other table for each one.

## Course reviews, anonymous or named
`server/reviews.ts`, `src/data/passes.ts` and `src/screens/Reviews.svelte`, which takes a course `code` and works for any course. `ReviewQueue.svelte` is where reviews are approved.

- Each review waits until it's approved, and again after every edit. A branch's president does its courses. Any president can do first-year courses, and ones whose code has no president, such as HUELs. The owner can do all of them. Students can report one. The change log records who approved or hid a review, never who wrote it.
- **One each, without names.** Signed in, the phone gets one pass for each of its courses. The server stamps it without being able to read it (a blind token, RFC 9497). The review is sent later with that pass and no sign-in cookie, so the server can tell the pass is real but not whose it is. Passes are fetched for every course as soon as it's added, so having one doesn't mean someone wrote a review.
- **With a name, if the writer wants.** The same pass is sent signed in, and the name and ID come from the BITS account. An anonymous review can get a name later. A named one can never become anonymous, even by deleting it and writing again, because the server has seen whose pass it is (`review_named`).
- The database keeps no time or order for any review, and no author for an anonymous one. Request logs are off in `wrangler.jsonc`. Keep both that way, and never send a pass with anything that says who someone is.
- A pass lives on the device that first signed in, and in its backup. Without either, that person can't edit their review or write one for those courses, because the server can't tell which review was theirs. Changing `REVIEW_KEY` cancels every pass.

What this can't hide:
- Whoever runs the server could change the code, or watch live traffic, and see the internet address a review comes from.
- Someone could be guessed from their writing, or because few people took the course. The app warns the writer when fewer than 5 people have it.
- Cloudflare can restore old copies of the database. If someone signs up and writes a review within minutes, comparing copies could suggest who it was.
- An approver can't tell when an anonymous review is their own.
- Adding a name later says who wrote the earlier anonymous version too, to anyone who saw it.

## Notes and papers
Handouts, notes and past papers by course (`src/core/resources.ts`, `server/resources.ts`). Files are in Cloudflare KV, or R2 once that's set up (`server/files.ts`), and need sign-in to open.
- **Who:** anyone signed in can add one, and it's public to everyone signed in as soon as it passes the checks. They can take it back at any time. People who look after its course (`canManageUploads`) can see who sent it, get reports about it, fix its details, take it down or put it back. Those go in the change log. Something taken down can't be sent again by anyone else.
- **What:** PDFs up to 10 MB, photos (made into one PDF) and links. The phone redraws big scans at about 140 dots per inch before sending, which is what makes the storage last.
- **Checks:** the phone opens each PDF and refuses ones with a password, a script, files packed inside, over 400 pages, or that take over 20 seconds. Someone could skip the phone's checks, so the server also checks both ends of the file, its hash, and the raw bytes for scripts, embedded files and commands that open programs. It never unpacks anything, so **a script or file hidden in a compressed part can get past it**. When someone who looks after the course opens an upload from About, their phone runs the full check again. Links aren't checked beyond their address.
- **Repeats:** exact copies, a shrunk copy of the same original, and the same link written differently are blocked. A PDF whose text nearly matches another is questioned, not blocked.
- **Search:** every phone holds the list, with up to 80 main words from each PDF, so search works offline and the server isn't told what anyone looks for. Scans have no text, so they're found only by their details.
- **Limits:** each person can hold 100 MB, or 300 MB with R2 (`eachLimit` in `server/files.ts`), and add 30 a day, or 300 for the courses they look after. The owner has no storage limit of their own. All uploads stop at 950 MB, under KV's free 1 GB, or at 9.5 GB with R2. KV also takes 1,000 new files a day. `FILE_LIMIT_MB` lowers the total. Cloudflare counts everything in the account, so don't share it with other projects. A file that's taken down can be put back for 30 days, then it's deleted.
- Branch filters use the placeholder charts in `src/data/usual.json`, plus every course with the branch's own code.

## Seating plans
Anyone signed in can add photos or PDFs of seating plans to a timetable exam or a shared eval, several per exam (`src/core/seating.ts`, `server/seating.ts`, `src/screens/Seating.svelte`). They can hold names and ID numbers, so only signed-in students can open them, whoever looks after the course sees who added each one, and they're deleted a day after the exam. Whoever looks after the course can remove a wrong one.

## Marks
`src/core/marks.ts` has the rules and the screens are `Marks`, `MarksCourse`, `AddScore`, `GoalSheet` and `MarksSetup` in `src/screens/academics`. Marks live on the course (`course.marks`), so backups, undo and removal carry them and the database version is unchanged. For a reminder like "you need 14/20 in Quiz 2", call `needFor(course.marks, eval)`: it returns null when it can't be sure. A goal is only a total the student picks. It's never linked to a grade, because every prof grades differently. A score can go in before the weights are known (`addScore`): its part has a weight of 0, and `need` stays unknown until every part has one. `goal.total` is a percent; show it and everything else on the course's own scale with `courseTotal(marks)`. A pending recheck never changes the score until the new marks are entered.

## Target
The screen is `src/screens/academics/Target.svelte`. `src/data/academics.svelte.ts` holds which part of Academics is showing. Looking at an old semester in CGPA doesn't change `store.sem`, so classes and notifications stay on the current one.

`src/core/planner.ts` plans the current semester (`currentSem`), whichever one is open. `course.expected` is the one expected grade for a course, shared by every screen, and only the student ever sets it. `outlook` says where those picks lead, `sgpaFor` gives the SGPA a target takes, and `planBeyond` looks past this semester. The app never suggests which grades would reach a target.

## Degree
The screens are `Degree`, `DegreeKind`, `CountsAs`, `MinorPick` and `Minor` in `src/screens/academics`. `src/core/degree.ts` has the rules, and `src/data/degree.json` has each branch's core and electives, the humanities list and the 23 minors, typed in from BITS's 2025-26 bulletin. A new bulletin means changing that file. `tests/degree.test.ts` checks it against the totals the bulletin prints.

- `degree` puts every course in core, discipline, humanities, open or Practice School. Extra electives, and the second of Economics and Management, become open electives. `course.counts` wins over that: it's set by hand or by the ERP import. It stays on the device and is in backups, and so are the minor and the sheet's totals (`store.plan`).
- A total from the ERP sheet replaces the bulletin's for that kind.
- People who joined in 2026 only see their hours add up, because their rules aren't out.
- A past course with no grade counts as done. A minor's GPA uses only real grades.

## Assumptions to check
- The degree and minor lists are typed in from the bulletin, and nobody at Goa has checked them. Every core list adds up to the units the bulletin prints. For dual degrees, it's taken that each degree's courses are the other's open electives, and that they do a Practice School and a thesis.
- BITS F225 and BITS K101 have no letter grade, so earlier semesters fill them in without one.
- Google accounts are on `goa.bits-pilani.ac.in` and `pilani.bits-pilani.ac.in`, and BITS lets them sign in to outside apps.
- Every quiz that counts in a best-of-n is worth the same, as a percentage.
- Classes are hidden from the first compre to the last. Holidays aren't known.
- Hour 1 starts at 8:00 AM. A forenoon compre is 10 to 1, an afternoon one 2 to 5.
- ERP import has only been tested on made-up sheets, not a real one.
- The Wi-Fi login address, on campus.

## Trying it without Cloudflare
Pretend sign-in is in `server/local.ts`, which is never deployed. This can't test real BITS sign-in or Cloudflare's limits. Wrangler warns that scheduled Workers aren't triggered. Ignore it: `docker/start.mjs` checks for due reminders once a minute.
