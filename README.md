<a name="readme-top"></a>

# Solitaire

Play it here: <https://bell-kevin.github.io/solitaire/>

Klondike, FreeCell and Spider solitaire in your browser on a phone, tablet or computer. Drag cards or tap them, undo as far as you like, ask for a hint, and let the game finish itself once the last card is turned. Nothing to install, no account, no ads, and the whole thing is free and open source.

## What's in it

- **Three games.** Klondike with draw 1 or draw 3, FreeCell, and Spider with 1, 2 or 4 suits.
- **Winnable deals.** In Klondike you can ask for deals a solver has already won, so every game can be beaten. FreeCell deals match the classic numbered deals, and the one unwinnable deal among the first 32,000 is skipped.
- **Drag or tap.** Drag a card or a run where you want it, or tap it to send it to the best place. Prefer to pick a card up and tap where it goes? That's a setting.
- **Undo, hints and auto-finish.** Undo goes back as far as you like, hints step through useful moves, and Finish appears once the rest of the game can play itself. Cards that nothing still needs go home by themselves (or never, or always, by setting).
- **Readable on a phone.** Every card shows a large rank and suit in its corner, and long columns squeeze so those corners stay visible. Four-colour suits are an option.
- **Made for every screen.** The cards size to the space available, from a 360 px phone held upright or sideways to a desktop. Swap sides for left-handed play.
- **Replay any deal.** Every deal has a number. Enter it in the new-game sheet to play the same deal again or to share it.
- **Your records.** Wins, best times, fewest moves and streaks for each game and setting, kept on your device.
- **Saves as you play,** so closing the tab doesn't lose your game.
- **Light and dark themes,** card backs in four colours, keyboard play, screen reader labels, and reduced motion when your device asks for it.
- **Installable:** add it to your home screen and it opens full screen like an app.

## How to play

### Klondike

1. **Goal:** move all 52 cards to the four foundations, one pile per suit, from ace up to king.
2. **Columns:** build down in alternating colours, a red 6 on a black 7. Move any face-up run together. An uncovered card turns over. Only a king goes into an empty column.
3. **Stock:** tap it to turn over one card (or three). Only the top one is in play. When it runs out, tap again to turn the waste back over, as often as you like.

### FreeCell

1. **Goal:** the same four foundations, ace to king.
2. **Everything is face up** in eight columns, and four free cells each hold one card.
3. **Columns:** build down in alternating colours. Any card goes into an empty column. A run can move at once if there's room to move it card by card through the free cells and empty columns.

### Spider

1. **Goal:** build eight runs from king to ace in one suit. Each finished run leaves the table.
2. **Columns:** any card goes on one a rank higher, whatever the suit, but only a run in one suit moves together. Anything goes into an empty column.
3. **Stock:** tap it to deal one card onto every column, once no column is empty.

The in-game help (the question mark) has the full rules for each game.

## Controls

- **Touch or mouse:** drag a card, or tap it. Tap the stock to turn or deal cards.
- **Keyboard:** Z or Ctrl+Z undo, H hint, Space or D uses the stock, F finish, N new game. Tab moves between cards and Enter taps one.

## Running it yourself

You need Node.js 22.18 or newer.

```bash
npm ci          # install exactly what package-lock.json lists
npm run dev     # start a local server with live reload
npm test        # run the rules, solver and layout tests
npm run build   # type check, then build the site into dist/
npm run deals   # rebuild the list of winnable Klondike deals (takes a few minutes)
```

Every pull request runs the lint, type check, tests and build. Every push to `main` runs the tests and the build, then deploys the site to GitHub Pages.

### How the code is laid out

- `src/engine`: the rules, with no browser code. `rules.ts` deals and plays all three games, `cards.ts` has the seeded shuffle and the numbered FreeCell deals, `solver.ts` the Klondike solver, and `winnableDeals.ts` the checked list of winnable deals. Every move returns a new game state, so undo, the solver and the tests all share one set of rules.
- `src/lib/layout.ts`: where every pile and card sits for a given screen size.
- `src/hooks/useGame.ts`: runs a game in the browser: moves, undo, auto-moves, hints, auto-finish, the timer, records and saving.
- `src/components`: the table and cards, and the new-game, rules, settings and win dialogs.
- `tests`: the rules, solver, layout and random-play tests, run with Node's built-in test runner.

Built with React, TypeScript, Vite and Tailwind CSS.

## License

Copyright (C) 2026 Kevin Bell. Free software under the [GNU Affero General Public License v3.0](LICENSE): you may use, study, share and change it, and if you run a changed version for others, you share your changes under the same license. The card faces and backs are original to this project.

--------------------------------------------------------------------------------------------------------------------------
== We're Using GitHub Under Protest ==

This project is currently hosted on GitHub.  This is not ideal; GitHub is a
proprietary, trade-secret system that is not Free and Open Source Software
(FOSS).  We are deeply concerned about using a proprietary system like GitHub
to develop our FOSS project. I have a [website](https://bell-kevin.github.io/) where the
project contributors are actively discussing how we can move away from GitHub
in the long term.  We urge you to read about the [Give up GitHub](https://GiveUpGitHub.org) campaign 
from [the Software Freedom Conservancy](https://sfconservancy.org) to understand some of the reasons why GitHub is not 
a good place to host FOSS projects.

If you are a contributor who personally has already quit using GitHub, please
email me at **bellKevin@pm.me** for how to send us contributions without
using GitHub directly.

Any use of this project's code by GitHub Copilot, past or present, is done
without our permission.  We do not consent to GitHub's use of this project's
code in Copilot.

![Logo of the GiveUpGitHub campaign](https://sfconservancy.org/img/GiveUpGitHub.png)

<p align="right">(<a href="#readme-top">back to top</a>)</p>
