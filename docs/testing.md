# Checking the app

## Every change
`npm test`, `npm run check` and `npm run build`, then use the screen you changed in a real browser. Passing tests don't show that a screen looks or feels right.

Look at it at 390 by 844 and 320 wide, on a laptop, in light and dark, and with reduced motion. Put the screenshot next to its drawing from `design/screens`. Try the awkward states too: nothing added yet, eight courses, a very long course name, offline, a class and an exam at the same time.

## Before launch, and after anything big
Run `npm run server` and go through it as each pretend person:
- **New student** (Arjun Mehta): opening, sign-in, setup, sections, first eval, notifications.
- **Student:** grades, marks, a goal, target, move a class, drop a course and undo it, upload a PDF, report one, write a review both ways, add a seating plan, days off, move grades with a file, delete the account.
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
- `node vol.mjs` and `node vol2.mjs`: volunteering. Lines starting BYPASS are the open problems in `status.md`.
- `node m2.cjs`: a room change reaching a student, and seating plans. "home marks other change" can fail once many test evals have piled up.
- `node mv.cjs`: moving a class and dropping a course, on two devices. Its "gone from" lines can fail because the message still names the course.
- `node wipe.mjs student rep1`: clears those pretend accounts first.

The `.cjs` ones need Playwright with Chromium, which isn't in `package.json`.

## Passed on 27 December 2026
- 345 direct calls to the server as every role, with hostile files, bad links and junk.
- CGPA for 30,000 made-up students and 20,000 marks cases, against a separate calculation and [the BITS regulations](https://www.bits-pilani.ac.in/wp-content/uploads/AR_28_04_2023.pdf).
- The journeys above, on phone and laptop sizes, light and dark, up to the features added that morning.

## Not checked yet
- Moving a class every week, and Undo after dropping a course.
- The volunteering screens and the grades file reminder. Only the server side of volunteering was tested.
- Dark mode at 320 wide.

## Only a person can check these
- Real BITS sign-in, and whether BITS lets its accounts sign in to outside apps.
- Notifications arriving on a real phone. On an iPhone they need the app on the Home Screen.
- iPhones and Safari in general, including whether Safari deletes saved grades after a week without a visit.
- A real ERP performance sheet.
- A real sheet with a repeated course: does the old semester's SGPA still include the old grade? The app assumes so.
- The Wi-Fi login address, on campus. Whether hour 1 starts at 8:00 AM.
- Screen readers, and many people at once.
