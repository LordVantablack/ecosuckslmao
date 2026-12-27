# Decisions

What has been decided about the app, and why. Newer lines win over older ones. When something new is decided, change the line here in the same branch as the code.

Marks: **V** Vanta decided it. **V, our idea** we suggested it and Vanta said yes. **Ours** we chose it, and it's easy to change. Dates are 2026, India time.

## What the app is
- **V** Goa campus only, academics only. No mess menu, buses or buggy tracker. A few useful links (Quanta, ERP, library, Wi-Fi login) sit in More.
- **V** Phone first, and a proper laptop layout. It's a website people can install, not a store app.
- **V** Noncommercial, under PolyForm Noncommercial 1.0.0. Public on GitHub.
- **V** The name is ecosuckslmao. (Early files say CG.)
- **V, 27 Dec** A credits page in More says the app was made by LordVantablack, 2024B3A71053G. Vanta asked for their own ID to be there. **V:** Pointer is credited for the course data only.
- **V** The feature list is closed. Two things were added on 27 Dec after comparing with Pointer: degree progress with minors, and moving your own classes. Small extras Pointer has are left out on purpose, because rarely used things are what made it clunky.
- **V** The comparison with Pointer is about Goa students only. Grades not syncing between phones is an accepted choice, not a gap.
- **V** Course lists come fresh every semester from Vanta. Until then, the lists and the timetable are placeholders.
- **V** The material Pointer's users uploaded is not copied.
- **V** An early idea, letting someone in your hostel wake you for an exam, was put off to "the end" and isn't planned.

## Getting around
- **V** Five places: Home, Academics (CGPA, Marks, Target), Calendar, Materials (Files, Courses, Professors, Evals), More. A bar along the bottom on phones, the same five down the left on laptops.
- **V** Everything needs a BITS Goa Google sign-in, once per device, including the CGPA calculator. After that the app opens offline.
- **V, 27 Dec** When the app needs something from someone, it tells them plainly, with a button that says it. "The app flow should be very easy to understand."
- **V, 27 Dec** No filler text anywhere. Sign-in has "Sign in to use the app" and the button.

## Opening, sign-in and setup
- **V, 27 Dec** Pilani mails can sign in too, for now. Vanta will change it later. The content stays Goa's.
- **V** The opening is the campus library drawing itself in pen, one colour, detailed, with no lamp posts, and the app's name under it. It plays in full the first time, and in about a second after that. Tap to skip.
- **V, 27 Dec** The full opening should be shorter and much cleaner than it was. It felt clunky. **Ours:** it now takes about 2 seconds, draws outwards from the door in one sweep, and lights the windows in the three colours. The cat and dog on its steps are gone.
- **V** The app icon is a simpler version of the same library, with no animals.
- **V, 27 Dec** No cats or dogs on the first page or sign-in. A version with a cat is kept on the branch `sign-in-with-cat`.
- **V, 27 Dec** Setup needs splashes of the theme's colours, and it must be obvious where each button leads.
- **V** Setup is two steps. "Is this you?" has an optional nickname, the branch, and the ID worked out from the mail. "Your courses" has the usual courses for that branch and year already ticked, and a search for electives.
- **V, 27 Dec** When someone first starts, the usual courses from all their earlier semesters are added too, each with an expected A they can change. A third-year gets first and second year filled in. They add, delete and change until it's their real CGPA. It must read as a starting guess, and never overwrite a grade that's already there.
- **Ours, 27 Dec** The sign-in panel and "Is this you?" are yellow, because they're about the person. Every button before Home names what comes next.
- **V, 27 Dec** The first page and About say "Made by LordVantablack, 2024B3A71053G". Vanta asked for their own ID to be there. It's the only real one allowed in this repo.
- **V, 27 Dec** People can skip setup or do it later. **Ours:** it's one button, "Set up later", on both steps, because skipping and doing it later are the same thing. It keeps what they've filled in. Until there are courses and a branch, "Finish setup" shows on Home, in Calendar, in Academics and in More.
- **V** Setting up the timetable isn't part of setup, because it can be done later. **Ours, 27 Dec:** if the timetable is out and a course has sections to choose from, setup's last button leads straight to choosing them.
- **Ours, 27 Dec** Changing semester has Undo, any semester can be made the current one, and an empty semester on Home has a button back to the last one with courses.
- **V, our idea** After the last exam, within two weeks of the next semester, Home shows "New semester? Check your courses" with the usual ones ticked. The old semester stays in Academics untouched.

## Home
- **V** Today's classes lead, with the next class or exam highlighted.
- **V** In the top block the time and room are the biggest words, and the course name is smaller above them. People check it while walking.
- **V** Before the timetable is out, Home shows only a line saying so. The button for choosing sections appears once it is.
- **V, 27 Dec** Where classes would be, on Home and in an empty Calendar, a button tells people to choose their sections. The app never guesses a section. A class with only one section just shows.
- **Ours** On a day with no classes in exam time, Home leads with the next exam. A changed room or time shows the old one crossed out.

## Calendar and evals
- **V** Works like Google Calendar: schedule, day, 3 days, week and month, a line for the time now, a round + to add. Time views run through all 24 hours.
- **V** Classes, evals and reminders can each be shown or hidden in any view. **Ours:** Month starts with classes hidden, so evals stand out.
- **V** Midsems and compres come from the timetable by themselves. Presidents and reps add the rest and correct changes. Anyone can add evals and reminders for themselves.
- **V** An eval can have the syllabus, the professor's mail as text, link or photo, the room, and seating plans, so nobody has to look anywhere else.
- **V** Days with no classes are one record: a name, a first and last day, and who it's for. Vanta sets it for everyone; anyone can set one for themselves. Classes are hidden, never deleted, and their notifications pause. Evals and reminders stay. "Show my classes anyway" is saved for that student and wins.
- **V** A student can move a class to another day, time or room, for one date or every week, only for themselves. The timetable never changes; the moves sit on top. If the timetable later changes for a class they moved, the app asks which to keep.
- **V, 27 Dec** Dropping means the whole course, never one class. It leaves the timetable, Home, Calendar, course list, Marks and Target, and gets a W in CGPA. There's an Undo. The W stays on the phone; the account only sees that the course is gone.
- **V, 27 Dec** A course can be removed wherever it can be added: Home, Calendar, CGPA, setup and My courses. Removing is not dropping: it's gone everywhere, CGPA too, with no W, along with its own evals. Undo brings all of it back. **Ours:** Home, CGPA and My courses share one sheet, "Add or remove courses", which starts with the courses already in, each with a Remove button. **V:** the way to remove one has to be easy to see, so "Add or remove courses" is always on the screen on Home, Calendar and CGPA, never only behind a tap on a class ([pictures](design/courses/before-after.webp)).
- **V, 27 Dec** A semester holds at most 25 units, as in ERP. **Ours:** it's a firm stop, for this semester and later ones. Past semesters and ERP imports are never turned away. Credit-hour courses (codes with a U) aren't counted, because BITS publishes no limit for them. The regulations say 20 for higher degrees, which the app doesn't check.
- **V, 27 Dec** People set up one course list. The timetable and CGPA always share it, so nothing is typed twice.
- **V** Anyone signed in can add a seating plan, and an eval can have several. They're deleted a day after the exam, because they hold names and IDs.
- **V** Notifications are asked for once, after someone's first eval, never on first open.
- **Ours, 27 Dec** Vanta asked for places where something was missing, like removing an eval. Remove sits at the top of an eval's or reminder's own page, not inside Edit. Anything that goes for everyone (a posted eval, days off, a seating plan) asks first. Anything only for you has Undo instead.
- **Ours, 27 Dec** The app warns but never blocks for exam clashes, dates that have passed and dates outside the semester. The same eval can't be added or posted twice: the button opens the one that's there. Giving it a name makes it a different one.

## Grades, marks and target
- **V** Grades never leave the phone, and the app and the README both say so. People can move them to a new phone with a file they save.
- **V** One expected grade per course, shared by CGPA, Marks and Target. It's the student's own pick and sits small beside the actual one. Apart from the starting A for past semesters, the app never picks it. "Don't hallucinate some expected target, since every prof has their own grading rubric."
- **V** A course goal is a total the student sets. Write "14/20 for your goal of 140", never "14/20 keeps an A−". With no goal, show nothing.
- **V** Marks has a type (or your own), your score, an optional class average, a recheck you've applied for, and how far above average you are out of the course's total.
- **V, our idea** Target plans this semester first, then says what later ones would need. The goal is never quietly lowered.
- **V, 27 Dec** Target gives the SGPA needed and adds up the student's own picks. It gives no example grades, because what's possible depends on their marks.
- **V** Importing from ERP is an option, never something the app depends on. It checks its answer against the CGPA on the sheet and lists what it couldn't read. **Ours, 27 Dec:** an import also removes every course that still has only the starting A, in any semester, because the sheet is the whole history. Anything typed stays, and Undo brings them back.
- **V, 27 Dec** More has a short reminder at the top to save a copy of the grades. It goes away once they do.
- **V, 27 Dec** Degree progress is a fourth button beside Target, built as drawn. It counts units, never grades. The student can change what any course counts as, and their ERP sheet wins over the bulletin.
- **Ours, 27 Dec** Degree's top is yellow, like CGPA and Target. Tapping a minor picks it, and "Change" on its page switches or removes it. The minor and what a course counts as stay on the phone and go in the grades file.

## Materials, courses, professors and reviews
- **V** One place with four sections: Files, Courses, Professors, Evals, with one search and filters for branch, course and type.
- **V** A course page doesn't list files. It points to Materials, opened on that course.
- **V** Uploads are PDFs, images and links, never zip files. They go live at once if they pass the automatic checks. Repeats are blocked. Anyone can report one. Branch, course and type are asked for when uploading, so search can use them.
- **Ours** Each person can hold 100 MB, or 300 MB with R2, so storage stays free. Not confirmed by Vanta.
- **V, 27 Dec** Host without R2, because it wants a card. Files go in KV, which is free up to 1 GB. R2 can be added later without losing any.
- **V** Professors' mail and room come from BITS's public pages. Never phone numbers. They show only after sign-in and aren't in this repo.
- **V** A professor's page has no rating. Ratings stay on courses.
- **V** Reviews are anonymous or named, and wait for approval. A named one can't become anonymous later, because we already know who wrote it.
- **Ours** "Write a review" shows on a second device even though it can't be used there, because tapping it explains why.

## Roles
- **V** Vanta is the owner. The owner picks one third-year president per branch. A president looks after third year and up, and picks one second-year rep and one first-year rep, who each look after only their own year.
- **V** If a rep is missing, the branch's president covers that year.
- **V** Roles last until someone removes them.
- **V** Each president approves reviews for their own branch. Any president can approve first-year courses, HUELs and electives without a president. The owner sees everything.
- **V** Every change made with a role goes in a change log nobody can edit. It never says who wrote a review.
- **V, 27 Dec** There's a role for helping with one course. If nobody covers a course, or the first or second year of a branch, anyone signed in can take it on at once, with no approval.
- **Ours, 27 Dec** First come, first served. A volunteer stays when a rep is picked later, until someone removes them. Someone who was removed can't take on anything until they're added back. One person can have three at a time. Third year and up can be taken only course by course.
- **Ours, 27 Dec** First-year courses are shared by every branch, so a branch's first year can be taken on only while nobody covers first year in any branch.

## Look and movement
- **V** Black ink on white, with BITS's blue, red and yellow as highlighters. Blue is a class, red is an eval, yellow is the student's own reminder.
- **V, 27 Dec** Screens without classes look too plain. Add splashes of the three colours, starting with setup and empty screens, without adding clutter. Vanta saw before and after pictures and said "yes i love this": blue for classes and courses, red for evals only, yellow for the student's own things (reminders, name, CGPA, target), and one small quilt of course patterns on an empty screen. Buttons, text and errors stay black, or white in dark mode.
- **V, 27 Dec** More has a switch for the look: Same as phone, Light or Dark. It starts on Same as phone and is remembered on that device only.
- **V** Buttons have 10px corners.
- **V** The relaxed speed: a sheet opens in about half a second. Vanta tried three.
- **V, 27 Dec** The setup panel's movement is used elsewhere too: a tapped thing opens into its page. **Ours:** it's only for pages with a coloured top, coming out of a tile or block of the same colour. Everything else moves as before.
- **Ours, 27 Dec** In Professors, those who teach your courses come first, with the course's pattern, the way Courses lists yours first. Professors get no colour of their own, because blue means a course ([pictures](design/colour/professors.webp)).
- **V, 27 Dec** More and People use the calmer look: no lines between rows, a second line only when it says something, quiet group headings, grey for repeated buttons. To check keeps its boxed cards and black main buttons. **Ours:** the change log, My courses, Account, Notifications, Import from ERP and Move grades follow the calmer look too.
- **V** The animals wear small, round brass nametags with small lettering. Pull to refresh shows Chonks's collar and tag.
- **V** No BITS crest or logo, since its rules on use aren't known.

## Under the hood
- **V** Test in Docker for now. Cloudflare's free plan and a Google sign-in ID come when Vanta is ready.
- **V** Everything has to run for free.
- **V** Safe uploads matter: repeats, zip bombs and scripts are blocked.
