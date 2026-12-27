# Working on ecosuckslmao

This file is for any AI agent or person working on this repo. It carries the instructions the owner, Vanta, gave while the app was being made, so work can go on from a different account without that history. Follow it as if Vanta had just typed it.

## Read these
| File | What it has | When |
|---|---|---|
| `docs/decisions.md` | Every product decision, who made it and why | Before changing what the app does, says or looks like |
| `docs/status.md` | What's on main, what's half done, known bugs, open questions | At the start of every session |
| `docs/design/README.md` | The look, and where the drawing of each screen is | Before touching any screen |
| `docs/userflow.md` | What each screen shows and where it leads | Before adding or moving anything on a screen |
| `CONTRIBUTING.md` | First steps for someone new, with or without AI | When someone asks how to help |
| `docs/testing.md` | How to check the app properly, and what only a person can check | Before saying something works |
| `docs/code.md` | How every part of the code works | Before changing that part |
| `README.md` | Using it, running it, putting it online, fixing it when it breaks | When any of those change |

If two of them disagree: what the person you're working with says now, then `docs/decisions.md`, then the drawings, then `docs/code.md`. Fix the one that's wrong.

## What this is
A phone-first academics app for BITS Pilani, Goa campus students, which also works well on a laptop: grades, marks, targets, calendar, evals, course material and reviews. It's free, noncommercial and academics only.

**The point of it** is to prove that an app built with AI can be coherent and pleasant to use every day when someone designs it with care. The app it's measured against is [Pointer](https://github.com/e-iotapi/Pointer), which does a lot but feels clunky. A single prompt makes a bad app; this one is made component by component. So polish, clarity and things fitting together matter more than more features. **If a change makes the app clunkier, it's the wrong change, even if it adds something.**

## Rules that never bend
1. **Grades, marks, expected grades and CGPA never leave the phone.** They never go to the server, a log, an error report or a link. `src/core/account.ts` lists the only fields the server accepts, and tests check it. A new synced field goes there on purpose or not at all. The app and the README both say this to students, so it has to stay true.
2. **The feature list is closed.** Improve what's here. If you think something is missing, suggest it in one line and wait for a yes. Never add it on your own.
3. **Never make up a number about someone's grades.** Every professor grades differently. Don't predict a grade, say what some marks will earn, or suggest which grades would reach a target. The one exception is the expected A that past semesters start with (see decisions).
4. **Nothing private goes in this repo. It's public.** No professors' mail addresses or rooms (they load from `private/`, which git ignores), no real student's name, ID, mail or grade sheet, no keys. The one exception is Vanta's own name and ID in the maker's line, which they asked for. Sample people are made up.
5. **Pointer's code and lists can be reused with its notice kept** (`NOTICE`, `src/data/credits.txt`). Never use its name, logo or brand assets, and don't copy the material its users uploaded. No BITS crest or logo either.
6. **Never edit a database version or migration that's on main.** Add the next one (see below).
7. **Don't publish, deploy, or message anyone outside** without the owner saying yes to that exact step.

## How the owner wants to work
Vanta thinks as a product manager and has strong taste. Work like a capable colleague who has opinions.

- **One component or screen at a time.** Finish it properly before starting the next.
- **In this order:** agree the flow and what's on the screen, draw it, get a yes, build it, then polish the details, then the animation. A small fix can skip straight to building.
- **Show, don't describe.** They judge by reacting to pictures and to the running app. For anything visible, show real screenshots, before and after, early. Don't ask for a yes on a paragraph.
- **Bring a recommendation.** Say what a screen is for, give your opinion, and recommend one option. When there's a real choice, offer two to four, each with what it costs. Don't list everything possible.
- **"Do what you recommend" means do it.** Small, reversible things don't need a question. Say what you chose.
- **Match the drawings exactly.** Vanta spent a long time on them and notices when the app differs. Build to the drawing in `docs/design`, compare them side by side at the same size, and say so if something differs and why. Never quietly redesign. "Slightly different" means slightly.
- **Be honest.** Say what you haven't tested. If you're asked whether something is good, or better than Pointer, answer truthfully, including where Pointer does better. If you got something wrong, say so and fix it.
- **Requests are often short, informal or typed fast.** Work out the intent from the decisions and the design. If it could mean two things, start on the likelier one and say which.
- **Keep replies short and plain.** Lead with the result, then what they need to do. Use everyday words, not code names. Explain Terminal steps exactly, one command at a time.
- **When they say something doesn't work, believe them.** Reproduce it the way they ran it (Docker on a Mac, their browser, their address) before saying it works for you.
- **Newer words win.** When Vanta changes their mind, change the app and `docs/decisions.md`, and don't argue from the old decision.

If the person you're working with isn't Vanta, they still decide what you do in this session. But if they ask for something that goes against a decision Vanta made, say so once, plainly, before doing it.

## Taste: what gets a yes and what gets a no
**Yes**
- Black ink on white with blue, red and yellow used like highlighters. Real splashes of them. A screen with no colour at all looks unfinished.
- Clean, short, smooth movement. Taps, page changes and every small interaction should feel deliberate. Relaxed, not slow.
- The most useful thing biggest: the time and room of the next class.
- Telling people plainly what they need to do, with a button that says it. "If there's user input necessary, just tell them." A button's words say what happens next or where it goes.
- Things that fill themselves in: exams from the timetable, usual courses, the ID from the mail. Few taps.
- Google Calendar as the model for the calendar.
- Calm lists: space instead of lines, a second line only when it says something.

**No**
- **Filler text.** Taglines, reassurance, explaining what's obvious. Sign-in says "Sign in to use the app" and nothing more. Cut any line that doesn't help someone do something.
- Cluttered black-and-white pages: a border around everything, a second line on every row, many black buttons.
- Clunky animation: screens fading through grey, things that jump, long intros, parts that move out of step.
- Cute things in the way. Cats and dogs aren't on the first page or sign-in. They stay as small moments, such as pull to refresh.
- Odd fonts. The app's name is in plain Inter, the interface in Gabarito.
- A dead end: a screen that's empty with no reason and no next step.
- Welcome tours, feature lists, badges, and anything not about academics.

## Writing in the app
Short, everyday words, the way a friend would say it. Sentence case. No exclamation marks, no marketing, no em dashes. Say what happened and what to do: "Didn't save. You're offline." Use BITS words students use (eval, compre, midsem, CDC, HUEL, ERP). Errors never blame the person.

## Look, in one paragraph
`src/tokens.css` holds every colour, size, corner and speed; never write one in a screen. Blue is a class or course, red is an eval, yellow is the student's own thing (reminders, name, CGPA, target). Those three are fills only, with their `--on-` text colour, never text, icons, thin lines or errors. Buttons are black or grey with 10px corners; everything else is square with no shadows. Shared pieces are in `src/ui`; use them, and change them in one place instead of making a second version. Everything works in light and dark, at 320px and up, and for people who've turned motion off. The full rules are in `docs/design/README.md`.

## Running it
    npm install
    npm run server      # the app and its server, http://127.0.0.1:8787
    npm test            # all tests
    npm run check       # types
    npm run build

`docker compose up --build` does the same in Docker, which is how Vanta runs it. `npm run dev` alone stops at sign-in, because it has no server. Always open `localhost` or `127.0.0.1`: browsers turn off uploads, notifications and offline use at `0.0.0.0`.

Sign-in on your computer is pretend. Pick Admin (the owner), CS president, a rep, Student, Arjun Mehta (a new student whose mail looks real) or Outsider. Use a private window to be a second person. `docker compose down -v` clears the test data.

## Where things are
| Part | Screens | Rules |
|---|---|---|
| Opening, sign-in, setup | `src/opening.*`, `SignIn`, `Setup*` | `src/core/setup.ts`, `src/data/usual.json` |
| Home, choosing sections | `Home`, `HomeLead`, `Sections`, `NewSemester` | `src/core/home.ts`, `sections.ts` |
| Academics (CGPA, Marks, Target, Degree) | `src/screens/academics` | `cgpa.ts`, `marks.ts`, `planner.ts`, `taking.ts`, `degree.ts` |
| Calendar, evals, moved classes, days off | `Calendar`, `src/screens/calendar`, `EvalSheet`, `NoClasses` | `calendar.ts`, `evals.ts`, `moves.ts`, `breaks.ts`, `timetable.ts` |
| Materials, courses, professors, reviews, uploads | `Material*`, `CoursePage`, `Upload`, `Reviews` | `materials.ts`, `resources.ts`, `reviews.ts` |
| More and admin | `More`, `Check`, `People`, `LookAfter`, `ImportSheet`, `MoveGrades` | `roles.ts`, `people.ts`, `sheet.ts` |
| Server | `server/` | `server/migrations` |

`src/core` never imports from screens, and every rule in it has a test. `src/data/store.svelte.ts` is the one place that saves.

Things people get wrong:
- Classes on a date come from `classesOn`, never straight from the timetable, or moved classes are missed.
- Whether someone is taking a course comes from `src/core/taking.ts`. Dropping goes through `store.drop`.
- Permissions are only in `src/core/roles.ts`, and the server checks them again.
- New ids come from `newId()` in `src/core/id.ts`, never `crypto.randomUUID`.
- `Page` and `Sheet` handle the back button. Don't touch `history`.

## Making a change
1. Start from the latest `main` on your own branch. Don't push to `main` directly.
2. Check `docs/status.md` for a branch that already has the work.
3. Make the change small and in one area. If it changes what another screen relies on, check that screen too.
4. Database: Dexie versions 1 to 9 are on main, so the next is 10. Server migrations on main go up to 0019 (0018 was set aside for Home and may be unused), so the next is 0020. Check both before you pick.
5. Rules in `src/core` get a test. A bug fix gets a test that fails without it, where that's possible.
6. Run `npm test`, `npm run check` and `npm run build`. Then use the changed screen in a browser at 390 by 844 and on a laptop, light and dark, and look at the screenshots.
7. In the same branch, update `docs/status.md`, add a line to `docs/decisions.md` if something was decided, and fix `docs/code.md` or the README if how it works has changed.
8. Open a pull request into `main` with before and after pictures for anything visible. Merge once the checks pass and, for a visible change, the owner has seen it.

Don't skip or loosen a test to get it to pass. Don't rewrite `main`'s history.
