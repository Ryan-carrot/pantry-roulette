<h1 align="center"><img src="design/brand/readme-banner.png" alt="Pantry Roulette" width="100%"></h1>

Tell it what's in your fridge, pick a vibe, and let it spin up a meal you can actually make tonight.

**[pantryroulette.com](https://pantryroulette.com)**

A product of [Hexry Development](https://hexry.dev).

## What it does

Type the ingredients you have, separated by commas, set the vibe dial (Lazy, Simple, Comfort, Hearty, Healthy, Fun, Classic, Fancy, Elegant, Impressive) and hit Spin. The reel runs through real recipes from [TheMealDB](https://www.themealdb.com) that use your ingredients and lands on the one that best fits both your pantry and your mood. Open it and you get everything you need to cook from your phone: ingredients you can tick off as they go in the pan, numbered steps in large type, a rough cook-time estimate, and Save, Print and Close within reach of your thumb. It won't show you the same recipe twice until you clear your history, and "Surprise me" skips the typing altogether. Saved recipes and your recent picks stay on your device; there is no account.

**Leftover Roulette** is the second game, at [pantryroulette.com/leftovers.html](https://pantryroulette.com/leftovers.html). Type what is left in the fridge and deal it out under pot lids. In Serve, each pot holds one leftover: everyone lifts a lid and eats what is under it. In Remix, each pot hides a new meal made from what you typed, with steps written for food that is already cooked and a recipe sheet to cook from. Finished meals such as lasagna come back as they are, and a food safety note sits beside the pots. Nothing you type leaves your browser.

## Privacy

Pantry Roulette counts page visits and ten events (spin, surprise, exhausted, view recipe, save, print, and in Leftover Roulette deal serve, deal remix, pots done and view dish) through [GoatCounter](https://www.goatcounter.com), and only on pantryroulette.com. Each event is a name and nothing more: no ingredients, recipes, leftovers or anything you type, and no identifier for you or your device. There are no cookies. Your ingredients go to TheMealDB to find recipes and nowhere else, and saved recipes, your history and your last list of leftovers stay in your browser. Browsers that send Global Privacy Control or Do Not Track are never counted and never contact GoatCounter, and you can turn counting off for your device on the [privacy page](https://pantryroulette.com/privacy.html).

## How this was built

I built the first version of Pantry Roulette by hand in vanilla JavaScript, because I needed to understand the problem before I could specify it. A code review of that version found 24 bugs. For version 2, I wrote the design brief and the spec, then directed AI agents (Claude Code) through a phased rebuild in TypeScript, with tests written at every phase and manual QA on a real phone between passes. The agents typed the code. I made the decisions, and I can explain every one of them.

Leftover Roulette started differently: as a prototype built with another AI tool. I did not ship that prototype. I had it ported into this codebase in TypeScript, then tested and reworked through the same reviewed process as everything else here: written briefs, tests first, a sweep that deals thousands of rounds and checks every dish against the rules, a review file of every dish it can make, and my review of every change.

The process is all in this repo: my brief, the three design directions I chose between and the resulting design system in [`design/`](design/); the decision log and manual test rounds in [`docs/`](docs/); every v1 bug and the commit that fixed it in [`BUGS_RESOLVED.md`](BUGS_RESOLVED.md); and the commit history itself. My next step is rewriting the core logic modules by hand, with the test suite as the contract.

## Stack

- [Vite](https://vite.dev) with vanilla TypeScript in strict mode (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)
- [Vitest](https://vitest.dev) for unit tests, with happy-dom for the DOM tests
- No UI framework, component library or CSS framework
- Google Fonts: Bricolage Grotesque (display) and Archivo (body)
- Static build, hosted on GitHub Pages

## Architecture

```
src/
  main.ts                 wires storage, API, analytics and UI together; the spin and surprise flows
  privacy.ts              the privacy page: the opt-out box and analytics
  leftovers.ts            the Leftover Roulette page: storage, analytics and the game
  spinFlow.ts             one spin's decisions (search, load, pick) and the count for its outcome
  analytics.ts            GoatCounter loader: refuses on other hosts, GPC, DNT or opt-out; ten named events
  browserStorage.ts       localStorage or sessionStorage, with an in-memory fallback when blocked
  types.ts                Recipe, ScoredRecipe, VibeKey, VibeProfile, MealDB shapes
  api/mealdb.ts           fetch client (15s timeout), interleave, dedup, cap
  api/loadRecipes.ts      candidates → recipes via the session cache
  api/surprise.ts         one random recipe, re-rolled past ones you've seen
  core/normalize.ts       MealDB meal → Recipe
  core/vibes.ts           the ten vibe profiles and the vibe score
  core/scoring.ts         ingredient overlap, blend, seen exclusion, tiebreak, pick
  core/identity.ts        recipe identity by id, with a name fallback for old saves
  core/cookTime.ts        instruction text → under 30 / 30–60 / over 60 min estimate
  core/measurements.ts    measure string → quantity and unit (groundwork for servings)
  core/leftovers/         Leftover Roulette's model: parse, classify, archetypes, serve and remix deals
  storage/                localStorage and sessionStorage wrappers; every read guarded and validated
  ui/                     dial, reel, result card, recipe sheet and its shell, saved, recent, print,
                          privacy opt-out, and the Leftover Roulette pots and game
  styles/tokens.css       every colour, size, radius and motion value
  styles/*.css            one file per component
tests/                    one file per module
```

Everything under `core/` and the merge logic in `api/` is pure: no DOM, no storage, no network. Nothing in `src/` uses `innerHTML`. The design system behind `styles/` is documented in [`design/SYSTEM.md`](design/SYSTEM.md).

Storage keys are unchanged from v1, so existing favourites carry over:

| Key | Holds | Cap |
|---|---|---|
| `pantryRouletteFavorites` | saved recipes | 50 |
| `pantryRouletteSeenRecipes` | ids of recipes already shown | 20 |
| `pantryRouletteRecentlyViewed` | the last picks, newest first | 5 |
| `pantryRouletteNoAnalytics` | `true` when this device opted out of counting | |
| `pantryRouletteLookup:<id>` (session) | one cached recipe per TheMealDB id | cleared with the tab |

## Running locally

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # vitest run
npm run typecheck  # tsc --noEmit
npm run build      # typecheck, then vite build → dist/
npm run preview    # serve dist/ on http://localhost:4173
```

The manual test rounds, with expected results, are in [`docs/MANUAL_TEST.md`](docs/MANUAL_TEST.md). What changed in each release is in [`CHANGELOG.md`](CHANGELOG.md) and what comes next is in [`ROADMAP.md`](ROADMAP.md).

## License

Source is public for reference and portfolio purposes. All rights reserved; see [LICENSE](LICENSE).

## Contact

Built by Ryan Christian @ [Hexry Development](https://hexry.dev). Questions and feedback: [support@pantryroulette.com](mailto:support@pantryroulette.com).
