# How it looks

The rules for every screen. The theme is **black ink on white, with the BITS colours as highlighters**, which Vanta approved on 26 December 2026.

In the code, the tokens are in `src/tokens.css`, the shared pieces in `src/base.css` and `src/ui`, and movement in `src/ui/motion.ts`. "Look and motion" in `docs/code.md` says how to use them. Where a number here and the code differ, the code wins.

## The drawings
`screens/` has the drawing of each screen, by part of the app. **They are the target: build to them.** Some decisions came after a drawing was made, and those win. Known differences are listed in `screens/README.md`.

## Colour
- **A colour says what something is.** Vanta approved this on 27 December ("yes i love this"), from [these](colour/before-after-1.webp) [pictures](colour/before-after-2.webp).
  - **Blue** (`--class`) is classes and courses: a class, a course's pattern tile, the top of a course page.
  - **Red** (`--eval`) is evals and nothing else, including "14/20 for your goal of 140", a total the student sets.
  - **Yellow** (`--reminder`) is the student's own things: reminders, their name, CGPA and target. Use `.mine` for a yellow area.
  - **An empty screen gets one quilt** of course patterns in all three colours (`src/ui/Quilt.svelte`). It's decoration and means nothing.
- **Use them as fills only**, with their `--on-` text colour. Never as text, icons, outlines or thin lines: they are too weak on white or on black.
- **Buttons, text, errors, selected, today and the time now are ink,** black in light and white in dark. Errors have an icon and words. Red always means an eval.
- The next class is a big blue block; if an eval comes first, it's a big red one.
- **Light and dark** follow the phone unless someone picks one in More.
- **Never rely on colour alone.** Say "quiz", "reminder" or the room in words too. Calendar views carry the Classes, Evals, Reminders key, and tapping one shows or hides that kind (`src/ui/Key.svelte`). 
- **Finished classes** go grey (`--panel`) and shrink to a thin strip.
- The brass nametags on the animals and the drawings of the animals keep their own colours.

If a drawing can't use CSS variables, copy these:

| Token | Light | Dark |
|---|---|---|
| bg | #ffffff | #0f0f0f |
| panel | #f2f2f0 | #1d1d1c |
| panel-strong | #dadad7 | #3d3d3a |
| ink | #131313 | #f4f4f0 |
| ink-soft | #5c5c5a | #a8a8a3 |
| line | #dadad7 | #353533 |
| edge | #767673 | #8a8a85 |
| class, text on it | #5ccae8, #131313 | same |
| eval, text on it | #cf2027, #ffffff | same |
| reminder, text on it | #ffe275, #131313 | same |

## Courses
- Courses are told apart by **pattern, not colour**. Every pattern sits on blue. A course keeps the same one on every screen. Patterns go in the order courses are added: `course-1` to `course-8`, then start again.
- Show it at 36px beside the name in lists, and larger in the corner of the big block on Home. Leave it out where there's no room, such as calendar blocks. The name always does the real work.
- In samples: Data Structures 1, Microprocessors 2, Economics 3, Databases 4, Symbolic Logic 5, Mathematics III 6.

## Shape and type
- **Buttons have 10px corners** (`--r-button`): main and quiet actions, chips, picker tiles, plus and minus, and the round-looking + on Calendar. The tray behind joined buttons is 14px (`--r-tray`) with 4px padding.
- **Everything else is square**, with no shadows: blocks, calendar days, fields, course patterns. Stacked blocks sit 5px apart. Side margin 20px.
- **Type:** Gabarito 500, 700, 800, tabular figures. Sizes are the `--t-` tokens. Use those, never a number. Nothing smaller than 12, and 12 only in the week view.
- **Changed room or time:** old value struck through, the new one beside it, and the words "Room changed" on a black tag.
- **Grade marks:** earned = big plain letter; not in yet = dashed box with a plus; expected = outlined box, always the student's own pick and never the app's; NC, W and so on = small plain text.
- **Room is as prominent as the time** on the current or next class.

## How the screens connect
- Five places: **Home, Academics, Calendar, Materials, More.** A bar along the bottom on phones, the same five down the left on laptops.
- Academics holds CGPA, Marks, Target and Degree in one tray at the top.
- Any eval, anywhere, opens the same details. "14/20 for your goal of 140" opens the course in Marks. If no goal is set, that line isn't there.
- First open: library, sign-in, "Is this you?", "Your courses", then Home. Sign-in is needed for everything.
- **Sheet or page:** a sheet for one quick choice (grade picker, sections, reminder). A full page for anything you read or fill in.
- Say near the grades that they never leave the phone.

## Motion
- One relaxed speed for the whole app, from the tokens: a sheet opens in about half a second, a place changes in a third.
- Parts that belong together move on one clock. Hanging things swing and settle as if they had weight.
- What you tap becomes what you see: a course's blue tile or block opens into its page, and a red eval block into its details. Closing puts it back. A page with no coloured top slides in from the right.
- Nothing fades through grey or white, jumps, or moves twice.
- With reduced motion on, everything becomes a short fade or happens at once.

## Artwork
- **Name:** ecosuckslmao, in Inter SemiBold when it stands as a wordmark. The interface is in Gabarito.
- **Opening:** the library drawing itself in pen (`src/opening.html`, `src/assets/library.svg`).
- **App icon:** the library alone, `public/icon-512.png`.
- **Animals:** each has a small rounded brass nametag. They're for small moments: refreshing, slow loading, errors. Never on the first page or sign-in.

Home's drawings can be made again from code and compared with the app automatically: see [home/README.md](home/README.md).
