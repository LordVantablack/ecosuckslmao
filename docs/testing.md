# Checking the app

## Every change
`npm test`, `npm run check` and `npm run build`, then use the screen you changed in a real browser. Passing tests don't show that a screen looks or feels right.

Look at it at 390 by 844 and 320 wide, on a laptop, in light and dark, and with reduced motion. Put the screenshot next to its drawing from `design/screens`. Try the awkward states too: nothing added yet, eight courses, a very long course name, offline, a class and an exam at the same time.

## Before launch, and after anything big
Run `npm run server` and go through it as each pretend person:
- **New student** (Arjun Mehta): opening, sign-in, setup, sections, first eval, notifications.
- **Student:** grades, marks, a goal, target, degree and a minor, move a class, drop a course and undo it, upload a PDF, report one, write a review both ways, add a seating plan, days off, move grades with a file, delete the account.
- **President and reps** in private windows: post an eval, change its room, and check the student sees the change marked, on Home and when opening it from its notification (`/?eval=<id>`). Take down an upload. Approve a review.
- **Admin:** add and remove people, days with no classes, the change log.
- **Two browsers as one person:** courses, evals, moves and drops reach the other one, and no grade does.
- **Offline and back.**
- **Straight at the server,** as each role: try what that role shouldn't be able to do.

Watch the network tab while adding grades and marks. Nothing about them should be sent.

## Scripts that do some of this
`npm run load` checks a campus-sized day against Cloudflare's free limits. It makes its own database, so it's safe to run any time.

In `scripts/checks`. **Only run them against your own computer: they create, change and delete accounts and data.** Start the app with `npm run server`, then from that folder:
- `node roles.mjs`: about 345 permission and bad-input checks. On a second run, "scheme rep2 got 409" is expected.
- `node vol.mjs` and `node vol2.mjs`: volunteering, its limits, and two people taking the same course at once.
- `node m2.cjs`: a room change reaching a student, and seating plans. "home marks other change" can fail once many test evals have piled up.
- `node mv.cjs`: moving a class and dropping a course, on two devices. Its "gone from" lines can fail because the message still names the course.
- `node race.cjs`: setup finishing on two devices at the same moment.
- `node wipe.mjs student rep1`: clears those pretend accounts first.

The `.cjs` ones need Playwright with Chromium, which isn't in `package.json`.

### Many people at once
`npm run load` puts a campus-sized day through the real server code and compares it with Cloudflare's free limits. It uses a throwaway database. It shows counts, not Cloudflare's real speed or how strictly it applies its processor limit.

## Passed on 27 December 2026
On a0f0d2b:
- 345 direct calls to the server as every role, with hostile files, bad links and junk, and 20 attempts to get round the volunteering limits.
- CGPA for 30,000 made-up students and 20,000 marks cases, against a separate calculation and [the BITS regulations](https://www.bits-pilani.ac.in/wp-content/uploads/AR_28_04_2023.pdf).
- The journeys above, on phone and laptop sizes, light and dark, including dark at 320 wide.
- The new opening, setup as a second and third year, choosing sections, and earlier semesters starting at an A.
- Moving a class once and every week, dropping a course and Undo, the volunteering screens, the grades file reminder, and the light and dark switch.
- 400 new students joining, 100 at a time, 60 uploads at once, 40 saves at once from one account, and 20 people sending the same file. Nothing was lost.
- 1,500 files and 1,100 evals on a slowed-down phone: every screen opened in under 0.2 seconds.
- A connection dropped partway through loading, and the server refusing everything, as it would once Cloudflare's free limit is used up. People already signed in keep using the app.

## Not checked yet
- The timetable changing after someone has moved a class in it.
- Volunteers on the owner's People page.

## Only a person can check these
- Real BITS sign-in, and whether BITS lets its accounts sign in to outside apps.
- Notifications arriving on a real phone. On an iPhone they need the app on the Home Screen.
- iPhones and Safari in general, including whether Safari deletes saved grades after a week without a visit.
- A real ERP performance sheet.
- A real sheet with a repeated course: does the old semester's SGPA still include the old grade? The app assumes so.
- The Wi-Fi login address, on campus. Whether hour 1 starts at 8:00 AM.
- Screen readers.
- Cloudflare's real speed and limits with many people at once.
