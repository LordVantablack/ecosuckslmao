# Home and "Choose your sections": the drawings

`home.py` draws every screen as a 390 by 844 page (the laptop one is 1280 by 800): `python3 docs/design/home/home.py some-folder`. It is the source of the design canvas, so change a screen here first, get it approved, then change the app to match it exactly.

`compare/run.sh` checks that. It opens the built app in the same state as each drawing and prints how much differs. Name screens to check only those: `compare/run.sh Main Sections`. `compare/side_by_side.py out.png Main Sections` puts them next to each other.

Everything should print 0.00% except:
- FirstHome: the app lists courses in the order they were added, so the sample order differs.
- MidsemSheet: the app's sheets have square corners.
- Laptop: the app's name is drawn as shapes, a fraction of a pixel off.

A class whose room changed (`RoomChanged`) is drawn but not built, because nothing tells the app about class room changes. Evals that change are marked.
