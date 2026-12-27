# Contributing

You don't need Claude, or any AI, to work on this. If you do use one, open this folder in it and it will find [AGENTS.md](AGENTS.md) by itself.

## Get it running
You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22 or newer.

1. Press **Fork** at the top of the GitHub page. That makes your own copy. (Skip this if Vanta has given you write access.)
2. Download your copy: `git clone https://github.com/YOUR-NAME/ecosuckslmao`
3. Go into it: `cd ecosuckslmao`
4. Install what it needs: `npm install`
5. Start it: `npm run server`
6. Open http://127.0.0.1:8787 and pick a pretend person to sign in as. "Arjun Mehta" shows what a new student sees.

No accounts, passwords or keys are needed. If you'd rather use Docker, `docker compose up --build` does steps 4 and 5.

## Know these first
- **Grades and marks never leave the phone.** Don't send them to the server or put them in a log or a link.
- **This repo is public.** No professors' mail addresses, no real student's details or grade sheets, no keys.
- **The feature list is closed.** Fixes and improvements are welcome. For something new, open an issue and wait for a yes before building it.
- **Never invent a number about someone's grades.** Every professor grades differently.
- **Less is better.** If a change makes the app clunkier, it won't go in, even if it adds something.

## Find something to do
[docs/status.md](docs/status.md) lists what's unfinished, what's broken and what's waiting for an answer. Reporting a bug helps too: open an issue with what you did, what you expected, what happened, your phone or browser, and a screenshot without your real grades in it.

## Make a change
1. Make a branch: `git switch -c what-it-does`
2. Read the part of [docs/code.md](docs/code.md) about what you're changing. For a screen, also read [docs/design](docs/design/README.md), which has a drawing of each one, and [docs/decisions.md](docs/decisions.md), so you don't undo something on purpose.
3. Keep it to one thing. A small change gets looked at sooner.
4. Run `npm test`, `npm run check` and `npm run build`. Warnings are fine, errors aren't.
5. Look at it in the browser at phone size and laptop size, in light and dark. [docs/testing.md](docs/testing.md) says what else to try.
6. Push it and open a pull request into `main`. Say what changed and why, add before and after pictures if it's something you can see, and say what you couldn't test.

Vanta decides what goes in. The code is free for noncommercial use, under the [licence](LICENSE).
