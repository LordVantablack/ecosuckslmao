# ecosuckslmao

One place for academics at BITS Goa: classes, evals, CGPA, marks, notes, past papers and course reviews. Made for phones, works on laptops, and opens without internet. Free, and made by students. It isn't an official BITS Pilani app.

- [Use it](#use-it)
- [Your grades stay with you](#your-grades-stay-with-you)
- [Run it on your computer](#run-it-on-your-computer)
- [Help build it](#help-build-it)
- [Put it online](#put-it-online)
- [When something breaks](#when-something-breaks)

## Use it
1. **Open https://ecosuckslmao.ecosuckslmao.workers.dev and sign in** with your BITS mail. Goa and Pilani mails work for now, but the timetable and courses are Goa's. Once per device is enough.
2. **Check your details and courses.** The usual courses for your branch and year are already ticked.
3. **Choose your sections**, once the timetable is out.

On a phone, add it to your home screen. On an iPhone, open it in Safari, tap Share, then Add to Home Screen. Notifications only work there after that.

| Where | What it's for |
|---|---|
| **Home** | Your next class or eval, the rest of today, and what's coming up |
| **Academics** | CGPA and SGPA, marks in each course, what your target takes, and how far along your degree and minor are |
| **Calendar** | Classes, evals and your own reminders, by day, week or month |
| **Materials** | Notes, past papers, course reviews and professors |
| **More** | Notifications, import from ERP, moving grades to a new phone, light or dark, your account |

**CGPA:** your earlier semesters start as all A's. Change them to your real grades in Academics, or import your performance sheet from ERP.

**New phone:** courses and evals follow your account. Grades don't, so move them with a file, in More.

**Evals for everyone** are added by whoever looks after a course. If nobody does, take it on yourself in More, under Look after a course.

## Your grades stay with you
**Grades, marks, expected grades and CGPA never leave your device.** They aren't sent to the server, so whoever runs it can't see, store or share them. The server refuses anything with a grade in it, and [tests](tests/account.test.ts) check that.

It does save your courses, sections, own evals and profile, so they're there on every device. The [privacy page](public/privacy.html) lists everything, and you can delete your account in More.

## Run it on your computer
Nothing here needs an account, a password or a key. You sign in as a pretend person.

**With Docker.** Install [Docker Desktop](https://www.docker.com/products/docker-desktop/), start it, then:

    git clone https://github.com/LordVantablack/ecosuckslmao
    cd ecosuckslmao
    docker compose up --build

**Or with [Node.js](https://nodejs.org) 22 or newer:**

    git clone https://github.com/LordVantablack/ecosuckslmao
    cd ecosuckslmao
    npm install
    npm run server

Open **http://127.0.0.1:8787** and choose who to be. "Arjun Mehta" is a new student. To be two people at once, open the second in a private window.

- **Update it:** Ctrl+C, `git pull`, then the last command again.
- **Stop it:** Ctrl+C. What you did is kept. `docker compose down -v` erases it.
- **Try it on a phone:** `docker compose --profile phone up --build`, then open the `trycloudflare.com` address it prints. Anyone with that address can sign in as anyone, so stop it when you're done.

Classes are made up when it runs this way and the real timetable has ended. The app says so.

## Help build it
Found something wrong, or have an idea? [Tell us here](https://github.com/LordVantablack/ecosuckslmao/issues/new/choose). You don't need to code.

To change something, follow [CONTRIBUTING.md](CONTRIBUTING.md). It takes you from downloading the code to sending your change, with or without AI.

| Read | For |
|---|---|
| [docs/status.md](docs/status.md) | What's unfinished and what's broken |
| [docs/code.md](docs/code.md) | How each part works |
| [docs/decisions.md](docs/decisions.md) | What's been decided, and why |
| [docs/design](docs/design/README.md) | How it should look and move |
| [docs/testing.md](docs/testing.md) | How to check it properly |
| [AGENTS.md](AGENTS.md) | The rules, for people and AI. Claude Code and most coding agents read it by themselves |

## Put it online
For whoever runs the app. It fits Cloudflare's free plan. You need Node.js 22 or newer.

1. **Make a [Cloudflare account](https://dash.cloudflare.com/sign-up).**
   The free one is enough, and it doesn't need a card.
2. **Set up [Google sign-in](https://console.cloud.google.com/auth/overview).** Make a project, choose External, and give it a name and a contact mail. Everyone who signs in can see that mail. Leave the permissions list empty, because name and mail need nothing extra. Google only lets you publish it once the app has an address, so that comes in the next step.
3. **In this folder, run:**

        npm install
        npm run host

    It signs you in to Cloudflare, makes the database, puts the app online, and shows the addresses Google needs before you can press Publish app. Then it asks for two things: the Google Client ID, after showing you exactly how to make it, and your BITS mail. It makes the secret keys itself and sends them straight to Cloudflare.
4. **Copy `private/keys.txt` somewhere safe.** Never share or commit it. Without `REVIEW_KEY`, every review pass stops working.
5. **Commit `wrangler.jsonc`.** Nothing in it is secret.

**To update it later:** `git pull`, then `npm run host` again.

**If uploads fill up:** the free storage holds 1 GB, and uploads stop just before it. Links still work. For 10 GB, turn on [R2](https://dash.cloudflare.com/?to=/:account/r2/overview), which is also free but asks for a card, then follow the note in `wrangler.jsonc`.

**If BITS blocks it:** some places stop their accounts from signing in to outside apps. Google then shows "Access blocked: Your institution's admin needs to review ecosuckslmao". To find out early, ask a few friends from different batches to sign in on the first day. Only BITS's Google admin can allow it. They need the Client ID, and to know that the app asks for name and mail only.

**Before each semester,** load the new timetable: [docs/code.md](docs/code.md#swapping-in-a-new-timetable).

**Professors' mails and rooms** aren't in this public repo. Run `python3 scripts/professors.py` before `npm run host` to include them. The app works without them.

## When something breaks
**Finding out.** In the repo's Settings, under Secrets and variables, Actions, Variables, add `SITE` with the app's address. GitHub then checks the app every hour and mails you if it's down. The app's own check is at `/api/health`.

| What happened | What to do |
|---|---|
| An update doesn't show | Open the app, wait ten seconds, then open it again. Copies from before 27 December 2026 need this once. On a laptop, Cmd+Shift+R shows it at once |
| An update broke the app | `npm run undo` puts the version before it back in under a minute. It doesn't change the database |
| Data was lost or damaged | `npx wrangler d1 time-travel restore cg --timestamp=2027-01-20T10:00:00+05:30` puts the database back to that minute. It goes back 7 days on the free plan, and everything saved since then is lost |
| It stops for everyone until 5:30 AM | The day's free limit ran out. The app still opens, but can't sync. Cloudflare's $5 a month plan lifts it |

**Backups:** `npm run backup` saves the online database to `private/backups`. Do it before big changes. It holds people's names, mails and courses, so keep it private and delete old copies. Uploaded files aren't in it.

## Licence
[PolyForm Noncommercial 1.0.0](LICENSE): the code is public, and anyone can use, change and share it for anything that isn't commercial. Keep the lines in `NOTICE`.

The font is [Gabarito](https://github.com/naipefoundry/gabarito), under the SIL Open Font License. The app's name is drawn from [Inter](https://github.com/rsms/inter), under the same licence.

Course names, units and timings: Tabulr, ChronoFactorem and timetable-generator-bits-goa-data, under the MIT License. Some course names and units: Pointer, under PolyForm Noncommercial. Their notices are in `src/data/credits.txt`.
