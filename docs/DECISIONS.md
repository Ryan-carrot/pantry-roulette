# Decisions

Every design decision behind 2.0, one per line, with the reasoning, grouped by module and in the order the work happened. Commit hashes are from the rebuild history in this repo. The early sections describe a phase when the rebuild was a local experiment that was not expected to ship; they are kept as written because they explain why things are the way they are. New decisions go at the end.

## Project and repository

- **Branch, not `git init`.** The directory was a clone with history and a push-disabled remote, not a fresh folder, and the session could not delete files. Built on `rebuild/v2` instead; history preserved. (Pass 1.)
- **Vite vanilla-ts, strict TypeScript, Vitest.** Fixed by the brief. `exactOptionalPropertyTypes` added on top because it caught a real mistake in a test on day one; kept after review.
- **happy-dom as a dev dependency.** The brief listed only pure-module tests; the modal focus logic and the `el()` helper are where the v1 bugs lived, so DOM tests were worth one more dev dependency. `css: true` in the Vitest config is needed only so the `print.css?raw` import resolves in tests.
- **Old v1 sources left in place, then removed by Ryan** (`1a1f2f8`). The session's permission rules blocked deletion; flagging beat working around it.
- **Deploy workflow added (`51503cb`) then removed (`64b9a10`).** Added when the rebuild was framed as a production candidate; removed when the rebuild was reframed as a local experiment that would never deploy. `CNAME`, sitemap, OG image and social meta removed for the same reason (`0d00276`). Favicons stay because the local build still opens in a browser tab.
- **Remote removed by Ryan** before the reframe pass. The sandbox never pushes.

## Data model (`src/types.ts`, `src/core/normalize.ts`)

- **`Recipe` holds only facts about the meal.** Spin scores live in a `ScoredRecipe` wrapper `{ recipe, matchedCount, ingredientMatch, vibeScore, blendedScore, seen }`, never spread onto the recipe. Stops v1's score fields leaking into favourites (bug 20) without a strip step at every write.
- **`instructions` kept as the raw string next to `steps`.** The vibe engine reads text and length; the UI reads steps. Re-joining steps would guess at newlines the length thresholds were tuned against (bug 1).
- **`id` and `area` captured.** `id` for identity (bug 19); `area` because it costs nothing and fills the modal meta row where the fake time was.
- **No `time` field.** TheMealDB has none; v1's constant 30 was the one untrue thing on the card (bug 8). Estimation deferred to its own experiment so the parser gets its own tests.
- **Optional fields are `null`, never `undefined`.** Survives `JSON.stringify` unchanged and reads the same from storage as from the API.
- **Description = first 120 chars of step one + "...", exactly as v1.** Derived from real data, so kept. Fallback changed from "A delicious meal worth trying." to "No description available." on Ryan's decision: the old line was filler shown as a blurb.

## API layer (`src/api/mealdb.ts`, `src/api/loadRecipes.ts`)

- **`encodeURIComponent` only, no underscore conversion.** Checked against the live API: `%20`, `_` and `+` all return the same meals for `chicken breast`. The scout's handoff said this was undeterminable; it was a thirty-second curl.
- **Injected `fetch`.** The client takes a `fetch`-shaped function so tests pass a fake and count calls. No mocking library.
- **Non-ok responses and malformed bodies throw.** v1 swallowed everything into `[]`, so "offline" looked like "no results" (bug 15). `{ meals: null }` is the API's real empty answer and stays a successful `[]`.
- **`Promise.allSettled` over per-ingredient calls, with `failedIngredients` reported.** One bad request must not sink three good ones. Results are read by index so order is input order.
- **Round-robin interleave, then dedup, then cap at 30.** v1's input-order concatenation starved the fourth ingredient (bug 13). Dedup before the cap so a meal under two ingredients does not use two slots. Per-ingredient cap of 10 kept from v1.
- **15 s `AbortSignal.timeout` on every request.** A five-ingredient spin hung past 30 s once in testing (throttling, probably). With the button disabled during a spin, no timeout means a dead page.
- **Session cache of normalised recipes, one `sessionStorage` key per id.** Cuts a repeat spin from about 28 lookups to 0 and removes the request burst. Normalised rather than raw so cache reads feed scoring directly. Per-id keys rather than one blob so a write is a few KB, not the whole cache. Tab lifetime is the TTL; nothing to invalidate. Failed lookups are not cached so a later spin retries.
- **Results kept in candidate order on both the cold and cached paths.** `allSettled` plus an index loop. Pinned by tests after the tiebreak bug made order matter.
- **`fetchRecipeDetails` removed** once `loadRecipes` existed; one detail path only.

## Scoring (`src/core/vibes.ts`, `src/core/scoring.ts`, `src/core/identity.ts`)

- **`vibeProfiles` reproduced from v1; one weight retuned.** `simple.lengthWeight` 0.2 → 0.3 so all ten profiles sum to 1.0 (`b3a6802`, Ryan's decision after the first pass flagged it). v1's `simple` could never score above 0.9. Everything else, including substring keyword matching and the exact thresholds, is untouched so behaviour is comparable rather than redesigned.
- **`scoreRecipeForVibe` returns 0 for an unknown vibe**, as v1 did, rather than throwing; the select value is user-controlled at runtime.
- **Ingredient match stays exact string equality.** Fuzzy matching is a separate experiment; changing it here would have muddied the comparison with v1.
- **Blend is `ingredient × 0.5 + vibe × 0.5`, then `× 0.3` if seen**, exactly v1. The fix was in what gets displayed, not the formula (bug 3).
- **`ingredientMatch` is 0, not NaN, for a recipe with no ingredients.** Guard the division.
- **Deterministic comparator: blended desc, matched count desc, name asc.** Ties are common with zero overlap; pool order differs between cold and cached spins; manual testing saw two different picks for one input (bug 24, `2db8941`). Name comparison is lowercased `<`/`>`, not `localeCompare`, so it does not depend on the user's locale.
- **`pickRecipe` returns `null` on an empty pool; random fallback takes an injected RNG.** v1 indexed an empty array and threw silently (bug 14). Injection makes the fallback testable and keeps `Math.random` out of the primary path.
- **Seen check: `seen.has(id) || seen.has(name)`.** Ids for new entries, names for lists the current production app wrote. No migration.
- **Seen penalty stays a multiplier in this build.** Manual round 2 asked for exclusion with a "you've seen everything" message; recorded in `ROADMAP.md` as the next logic experiment rather than changed mid-pass.
- **`parseIngredients` lives with scoring, not fetch.** Both need the cleaned list; the parser is pure.

## Storage (`src/storage/*`)

- **Same key names as v1.** Users keep their favourites, seen list and recently viewed with no migration (bug 6 context).
- **Every read is try/catch, including `getItem` itself; every write too.** Storage is best-effort. A corrupt value yields an empty list, not a dead page (bug 6).
- **Shape validation on read; v1 entries upgraded on the fly.** `name` is the only hard requirement; `id` defaults to `null`, `instructions` is derived from `steps`, score fields dropped. Discarding a bad entry beats crashing on it.
- **`toStoredRecipe` strips to the `Recipe` shape on write.** Belt and braces with the wrapper type; guarantees nothing contextual persists (bug 20).
- **Favourites cap 50, `add()` returns `'added' | 'exists' | 'full'`.** v1 had no cap (bug 9). Refusing the 51st with a message beat silently dropping a saved recipe. A string return, not a boolean, so the UI can tell "full" from "already saved".
- **Seen cap 20 FIFO, recently viewed cap 5 newest-first**, both exactly v1.
- **Identity by `id ?? name`.** Ryan's decision after the first pass kept name-only for carry-over. `sameRecipe` compares ids when both exist, names otherwise; `recipeKey` is what the remove button carries. Never `a.id === b.id` alone, because `null === null`.
- **Seen list stores `recipeKey`** (ids for new spins). Legacy names remain and age out of the 20-slot FIFO.
- **In-memory fallback when web storage throws.** Private windows. The stores take any object with `getItem`/`setItem`/`removeItem`, which is also what makes them testable.
- **Lookup cache in `sessionStorage`, same helpers as the other stores.** See API layer.

## UI (`src/ui/*`, `src/main.ts`, `index.html`)

- **No `innerHTML` with interpolated strings; a typed `el()` helper instead** (bug 7). Recipe names from the API break attributes and inject markup. The helper keeps call sites short; SVG icons via `createElementNS`.
- **Result card pills: "X/Y ingredients", "N% score", "N% vibe".** The blend is never called "match" (bug 3). The "% vibe" pill kept because it is true and useful.
- **Cook-time pill removed everywhere; modal meta shows ingredient count and cuisine instead** (bug 8). Both are real data.
- **Modal `open(recipe, trigger)` records the trigger explicitly and `close()` focuses it on all three paths** (bug 5). Explicit beats reading `activeElement` after a click has already moved focus. Skip the focus if the trigger left the DOM.
- **Escape listener added on open, removed on close.** Not a permanent global.
- **Focus trap recomputes focusables on each Tab.** Cheap, and correct if the modal's buttons change.
- **Recently viewed cards are `<button>`s with CSS resets** (bug 18). Free keyboard handling beats re-implementing it on a div.
- **Favourites remove reads `event.currentTarget.dataset.key`; the `pointer-events: none` rule is gone** (bug 4).
- **Spin button `disabled` plus an `inFlight` flag, reset in `finally`** (bug 16). `pointer-events: none` does not stop Enter.
- **Spin idle label read from the HTML at startup** (bug 11). One source of truth. The 🎰 is in the HTML.
- **Save button copy unified to "Saved to Favorites" with a filled heart** in both the pre-saved and just-saved states (bug 11). v1 had two different strings.
- **"Reset Suggestions" → "Clear seen history"** with a hint and a two-second "History cleared" swap of the text span only (`a5c0873`, Ryan's decision after manual testing). The button never generated suggestions; the name made a tie look like a bug. Swapping a span keeps the SVG and the accessible name stable.
- **Enter in the ingredients input spins.** Small addition; Ryan kept it.
- **Partial-failure line under the result, `role="status"`.** Says which ingredient could not be searched when the spin still succeeded. A misspelling is an empty result, not a failure, and gets no line.
- **Four distinct empty-result messages**: blank input, nothing found, service unreachable, details failed. Each maps to something the user can do.
- **Print: new window, DOM-built, null-window guard, `afterprint` close** (bug 17). The brief fixed the new-window approach; a print stylesheet on the modal is the noted alternative. Built from the `Recipe`, not the modal's markup, so it is independent of what the modal shows.
- **Print document carries its own small token set** (`--print-brand` etc.) because it cannot read the page's custom properties.
- **Fazier badge link gets `rel="noopener"` and the doubled slash removed** (bug 21). Google Fonts `preconnect` and a `<noscript>` line added (bug 22).
- **`aria-label` on `#vibe` and `aria-describedby="modal-body"` removed.** Label-in-name mismatch, and a description that reads the buttons. `aria-labelledby="modal-title"` is enough.
- **No `inert` behind the modal.** Would need the modal moved out of `.container`; `aria-modal` plus the trap covers it. Left as is on Ryan's decision.

## Styles (`src/styles/*`)

- **Every value a custom property in `tokens.css`; component files use no raw hex.** The v1 stylesheet had 21 copies of the orange. (Production issue #34.)
- **`--color-on-accent: #1a1a2e`** as the foreground on orange: 6.02:1 on brand, 4.73:1 on the pulse end; white was 2.84:1 and 3.61:1 (`97d37d2`, Ryan's decision: fix the foreground, not the orange).
- **`#5a6a8a` → `#8292ac` for dim text, `#a0a0c0` for placeholders.** 2.92:1 and 2.30:1 became 5.04:1 and 4.93:1.
- **`prefers-reduced-motion` targets the specific animated selectors**, not `*`. Readable, and does not catch a future functional animation.
- **`--font-display` falls back to Nunito, not `cursive`.** v1's `cursive` fallback rendered Comic Sans if the webfont failed.
- **The 320 / 400 / 600 breakpoints are each declared once**, in `responsive.css`; v1 declared two of them twice with a "targeted fixes" override block at the end.
- **Visual identity otherwise reproduced exactly** (navy surfaces, orange, Fredoka One + Nunito, pill row, bottom-sheet modal) so behaviour could be compared like for like. The redesign is a separate experiment with its own brief.

## Testing

- **Tests before code for every behavioural change**, and the project suite run before every commit. One slip (a commit made while another item's test was red) was reset and recommitted in the right order.
- **Pure modules tested with plain data; fetch and storage injected.** No mocking library, no network, no real `localStorage`.
- **Headless smoke script in the scratchpad, not the repo.** Drove the built site through spins, keyboard paths, print, corrupt storage and breakpoints. Not committed because it depends on a locally installed Chromium and is not part of the deliverable.

## UI rebuild against the chosen design (`src/ui/*`, `src/styles/*`, `index.html`)

- **C's skeleton, B's sheet structure, nothing from A** (Ryan's decision after phone-testing `design/mockups/`). B's structure is rendered in C's type and colour: the 18px sheet body and the density carry over; IBM Plex Sans and the cool greys do not.
- **Every motion value is a token** (`--reel-spin`, `--reel-land`, `--reel-max`, `--card-tip`, `--sheet-rise`, `--sheet-delay`, `--save-glow`, `--quick`) and the reel reads them from `getComputedStyle` at startup, so timing is tuned in `tokens.css` alone.
- **An amber `--estimate` token for the cook-time pill**, not coral. The brief said "amber-adjacent warning token"; C's only warning colour is coral, and coral on an estimate reads as an error. Amber at 9.9:1 on surface is a fourth hue with one job.
- **The dial is a fieldset of radio inputs**, not buttons with ARIA. Radios give the group semantics, the checked tab stop and screen-reader announcement for free; the label's `:checked + span` carries the gold state. Arrow keys are intercepted with `preventDefault` so the browser's own stepping does not double-move, and selection does not wrap at the ends.
- **The dial centres its set item with `rail.scrollTo`, never `scrollIntoView`.** `scrollIntoView` on load moved the page's focus starting point past the skip link and the input (found by the headless keyboard walk).
- **The reel never lands before `--reel-spin`**, even when the pick is instant, so a fast cache hit still feels like a spin. **Past `--reel-max` it skips the landing** and reports `'pulsed'` so the card pulses instead; a 4 s spin would feel like a hang. **Reduced motion means no reel movement at all.**
- **The reel is hidden until the first spin.** An empty 228px window with a payline before any spin was the first thing on the page and said nothing.
- **The reel's landing freezes the loop by reading the computed `matrix()`** and continues from there, so the deceleration is continuous with the loop.
- **Reel rows are built from the filter stubs** (name and thumbnail arrive before details), so the reel shows real candidates while the lookups load.
- **The Save lamp is `aria-pressed` plus `box-shadow`**, no `filter: blur`. Blur repaints the layer every frame of the glow transition; a shadow does not.
- **The saved card's lamp is always lit.** It is in the Saved list, so it is saved; the dot says so without a second toggle.
- **Ticks in the sheet live only while it is open.** Persisting them would need a key per recipe and a reset affordance; for "what have I added to the pan" the open session is the right lifetime.
- **Save, Print, Close are a flex-column footer, not `position: sticky`.** The sheet is a fixed flex column with `min-height: 0` on the scroll area; sticky inside an overflow container behaves differently across mobile browsers.
- **The sheet becomes a centred panel at 1024px** (the brief) rather than 720px (the mockup).
- **The card tip is applied to the result region, passed in by the caller**, so opening the sheet from a saved or recent card tips nothing.
- **Cook time: largest single duration plus three minutes per step**, bucketed; never a number. Ranges take the larger end, "overnight" is 12 hours, "half an hour" is 30. No duration at all gives null and the sheet shows a dash rather than a guess.
- **The estimate is derived in `normalizeMeal` and carried by the storage codec**, so it is cached with the recipe and v1 entries read back as null.
- **`main` has `tabindex="-1"`** so the skip link actually moves focus in every browser.
- **Emoji are gone.** Messages are plain text; failures are coral.
- **Out of scope and not built**: Surprise Me, exclusion instead of penalty, servings scaling, equipment inference, a real logo.

## Final sandbox pass (scroll, exclusion, surprise me, servings spike)

- **Scroll after focus, with `preventScroll` on the focus call.** Focus first so the ring is on the card, then scroll so the ring is on screen; the other order scrolls to the region's top and can leave the buttons clipped again.
- **One computed scroll, measured on the result region, with a `--card-scroll-margin` token.** The first version called `scrollIntoView({ block: 'nearest' })` and then nudged by the overflow; on a phone the two smooth scrolls interrupted each other and the nudge measured the card before it had moved, leaving "Spin again" flush with the bottom edge (manual round 4). The card's arrival animation also transforms it, which shifts its rect but not its layout, so the region (untransformed) is what gets measured. For a card taller than the viewport the bottom wins, accepting that the image's top goes off screen. The buttons matter more than the photo right after a spin.
- **Never scroll for a notice.** A one-line message does not need the page to move.
- **Exclusion, not a penalty.** The 0.3× multiplier let a seen recipe win a small pool, which made "clear history" feel broken (Ryan, manual round 2). Seen recipes leave the ranked pool; `scoreRecipe` still reports `seen` so the card could show it.
- **`pickRecipe` returns a tagged result** (`pick` / `exhausted` / `empty`) instead of `ScoredRecipe | null`. The three outcomes need three different messages, and a null cannot say which.
- **The exhausted notice carries the clear action inline and spins again on click.** The message says "Clear history to start over.", two sentences with a full stop rather than a dash (Ryan, round 4); making the user find the button at the bottom of the page would be a second step for no reason. The main "Clear seen history" button stays for the deliberate case.
- **The random fallback draws from unseen candidates only.** Otherwise a pool where every unseen candidate scores zero could re-show a seen one.
- **Surprise me is a text link, not a second gold button.** Gold is for the machine; a random roll is a shortcut.
- **Surprise me re-rolls at most three times and then returns the last roll even if seen.** Three `random.php` calls is the cost ceiling; after that, showing something beats showing nothing.
- **Every surprise roll is cached by id**, so a later ingredient spin that lands on it skips the lookup.
- **Surprise results score with an empty ingredient list** (`ingredientMatch` 0, so the blend is half the vibe score) and the card shows "— ingredients". The score pill stays because the vibe half is real.
- **Surprise and Spin share `showPick`** so the reel, seen list, recently viewed, card and scroll behave identically; "Spin again" on a surprise card rolls again rather than spinning with an empty input.
- **The measure parser canonicalises units but drops vague ones** (pinch, sprig, dash, handful) to null while keeping the quantity, so a scaler can multiply "2 sprigs" without a weight.
- **Ranges take the low end** ("1-2 cloves" → 1). Scaling the low end is the conservative choice; the high end can be reintroduced later as a second field.
- **The spike's bar was quantity rate, not unit rate.** Scaling needs a number; a unit is only needed for conversion, which a servings control does not do. 90.8% clears the 85% bar; the misses are strings that should not scale anyway.
- **No servings control**, per the brief. The real question the spike surfaced is that MealDB has no base servings, so any control is a multiplier with an assumed base; that is design work for the production app, not the sandbox.

## Publication as 2.0.0

- **The rebuild ships as 2.0.0, with its commit history.** It replaces the v1 app at pantryroulette.com. The history shows how it was built, which is part of the point of publishing it. Ryan's decision.
- **Proprietary, not MIT.** The source is public for reference and portfolio purposes; `LICENSE` reserves all rights. v1's `package.json` said MIT; that field is removed rather than changed to a licence identifier, since npm publishing is not a use.
- **Private planning lives outside the repo.** The hand-code spec, its issue drafts, the reference map, the rebuild report and the internal roadmap are kept outside this repo.
- **The hand-code plan is retired.** `core/` and `api/` will be rewritten by hand after launch, as ownership work, with the existing tests as the contract.
- **A public `ROADMAP.md`** in plain language for people who use the app, not the internal experiment list.
- **The design brief stays public** as `design/brief/DESIGN_BRIEF.md`; it is the first artifact of the process the README describes.
- **Social and search tags restored** (`og:*`, `twitter:*`, canonical, sitemap, `CNAME`) now that this is the public site. The `og:image` URL points at a PNG Ryan adds himself.
- **Agents commit on branches; Ryan pushes.** The AI agents that write the code commit their work on feature branches. They never push, release or deploy. Ryan reviews every branch and pushes it himself.

## Hermetic tests

- **happy-dom never loads files, set once in the Vitest config.** `tests/footer.test.ts` parses the shipped `index.html`, and happy-dom fetched its Google Fonts stylesheet even through `DOMParser`; the request was aborted at teardown and printed errors after the summary. `environmentOptions.happyDOM.settings` turns off CSS, JavaScript and iframe loading for every test, so no future test can reach the network this way, and `handleDisabledFileLoadingAsSuccess` keeps a skipped load from firing an `error` event. `CLAUDE.md` states the rule: tests are hermetic.

## Logo (issue #70)

- **The header shows the wheel beside a live `<h1>`, not the lockup image.** Live text stays sharp at any zoom, reads as the page heading to screen readers and search engines, and keeps the display face. The lockup's tagline would repeat the tagline below it, at a size too small to read.
- **The wheel goes inside the `<h1>`, with `alt=""`.** One flex row lines it up with the text, and an empty alt adds nothing to the heading's name, which stays exactly "Pantry Roulette".
- **The wheel is an `<img>` of `/icon.svg`, not inline path data.** The browser caches it, and 8 KB of path data stays out of `index.html`.
- **`width` and `height` match `--logo-size` (32px).** The attributes reserve the space before the file loads, so nothing shifts; the token sets the size in CSS. A test keeps the two in step.
- **App icons are `"purpose": "any"`, not maskable.** The wheel runs close to the edge of its tile, and Android's mask keeps only a central circle, so a mask would clip the rim.
- **`display` is `"browser"`.** There is no service worker and no offline mode, so a standalone window would only hide the address bar and the back button. Add to Home screen still makes a shortcut that opens the site.
- **`start_url` and `scope` are both `/`.** A home-screen shortcut opens the home page whichever page it was added from, and every page of the site counts as part of the app.
- **`short_name` is the full name.** The kit's "PR" means nothing on a home screen. If Android truncates "Pantry Roulette" under the icon, that is a manual check, not a reason to abbreviate in advance.
- **The manifest is written by hand, not copied from the kit.** The kit's copy had `short_name` "PR", a gold `theme_color` and maskable icons; all three differ from the brief.
- **The v1 16px and 32px favicons are deleted.** The svg, 96px png and ico cover every browser that used them.
- **No logo on the print document.** A printed recipe is for cooking from.
- **The social preview shows the product, as a JPEG.** A logo alone gives nobody a reason to click; a phone showing the app does. JPEG keeps it at about 136 kB, well under the size at which some messaging apps drop preview images (the logo-only PNG it replaces was 94 kB, the v2.0 one 798 kB).

## Usage analytics (issue #48)

- **GoatCounter, hosted** (Ryan's decision). Its privacy policy says it keeps only daily and hourly totals, never stores IP addresses or the full User-Agent, and stores nothing in the browser: no cookies, localStorage or cache. That matches the app's promise that your data stays on your device. It counts named events as well as visits, and publishes a pinned script with an SRI hash.
- **The opt-out lives in our loader, not in GoatCounter.** count.js ignores Do Not Track (its FAQ says so) and its docs do not mention Global Privacy Control. `shouldTrack()` runs before the script is added, so a browser that opts out never contacts GoatCounter at all, rather than contacting it and being ignored.
- **Events carry a name and nothing else.** The six names are a const union, so anything else fails to compile, and `track()` drops unknown names at run time too. Ingredient text, recipe names, ids and vibes would say what someone cooks; the counts are there to learn whether the app is used before investing more in it, and that needs how often, not what.
- **Counting only on pantryroulette.com and www.** Anything else (localhost, a LAN or Tailscale address, a github.io preview) is development or a copy, and would pollute the numbers. count.js skips localhost on its own, but not other hosts.
- **Pinned `count.v5.js` with its SRI hash, not `count.js`.** The brief said to use one if offered. The hash in `src/analytics.ts` matches both the docs and the SHA-384 of the file served on 2026-12-04. The trade-off: no automatic updates. Moving to a new version means changing the URL and the hash together.
- **The automatic visit count stays on.** Visits are one of the things to count, and the script only loads when counting is allowed, so `no_onload` would add a manual call for nothing.
- **Our own queue, flushed on the script's `load` event.** count.js has no queue (its docs suggest polling for `goatcounter.count`). It defines `count` while it runs, so `load` is the first moment it can take calls. A failed load (blocked, offline, SRI mismatch) drops the queue and turns counting off for the page. The queue is capped at 20.
- **Storage that cannot be read counts as opted out.** If the flag cannot be read it might be set, and a guess should not count as consent.
- **The flag is JSON `true` or `false`, written with the existing `readJson`/`writeJson` helpers.** Unticking writes `false` rather than removing the key, because the storage helpers have no remove, and `storage.ts` is a hand-rewrite file (#63) that this change leaves alone.
- **The spin's decisions moved to `src/spinFlow.ts`.** `main.ts` cannot be imported by tests, and the brief asks for tests that a pick counts once and a failed or empty spin counts nothing. `runSpin` returns the outcome and counts it; `main.ts` still owns the reel, card and messages.
- **Each event fires where its outcome is decided.** `spin` and `exhausted` in `runSpin`; `surprise` when a surprise recipe arrives; `view-recipe` in `openRecipe`, the only way into the sheet; `save` in one `saveRecipe` shared by the card and the sheet, only when the save is added; `print` only when the print window opened.
- **The privacy page keeps the main page's header, `<h1>` included, and puts "Privacy" in an `<h2>`.** The brief asked for the same header; a test compares the two. A "Back to Pantry Roulette" link at the end of the content leads home.
- **The privacy page says what GoatCounter notes with each count** (page, referrer, browser, system, language, screen width, country from IP), from its privacy policy. Saying "only a name" without that would not be the whole truth. It also says ingredients go to TheMealDB, so that "never collected" is not read as "never leaves the device".
- **`resolveStorage` moved from `main.ts` to `src/browserStorage.ts`** so both pages share one fallback. It is outside `storage/` so it does not touch the hand-rewrite files.

## Step labels (brief A)

- **A census came before the fix.** 790 meals from TheMealDB, every line classified (`docs/STEP_LABELS.md`). 240 meals have a label on a line of its own, so the fix is sized to real data, not to the one reported recipe.
- **Cleaning lives in its own module, `src/core/steps.ts`.** Normalizing a meal and reading a stored recipe both need it, and the label rules are the part most likely to grow. Alone, they are pure and tested against census fixtures without building a whole meal.
- **Label-only lines are dropped and leading labels stripped.** "1", "2.", "step 1", "STEP 2:" are dropped; "1. Preheat", "13) Add", "STEP 1 - SAUCE" lose the label. Lines with no letter or digit (a check-box glyph, a zero-width space) are dropped too: the census found 100 of them showing as empty steps.
- **A bare number with no punctuation is left alone.** "1 Preheat the oven" is a label but "5 Tbs. Cornstarch" and "2 tablespoons of oil" are not, and line by line they look the same. Only "Step N" or "N." or "N)" counts as a label. "1.5 cups" keeps its number.
- **Short headings and notes stay.** "Cooking" and "Pro Tips:" carry meaning, and telling them from a short real step needs guessing.
- **If cleaning would leave nothing, the original lines come back.** A recipe whose instructions are all labels still shows something rather than an empty method.
- **Clean on read, in the recipe codec.** Favourites, recently viewed and the lookup cache all pass through `toRecipe`, so every stored copy heals the next time it is read, with no migration step and no version key. Writing back is not needed: the cleaning is cheap and idempotent.
- **Description and cook time are re-derived only when cleaning changed the steps.** A broken recipe's description was "1...", and its cook time counted the labels as steps (BBQ Pork Sloppy Joes read as over 60 minutes, really 30 to 60). A clean recipe keeps exactly what was stored. `describeSteps` moved into `steps.ts` so normalizing and healing derive it the same way.
- **The raw `instructions` stay as TheMealDB sent them.** The vibe engine reads the raw text, and keeping it means a better cleaner later can re-derive steps from the source rather than from an already-cleaned copy.
- **Edits to `normalize.ts` (#53) and `recipeCodec.ts` (#64)** were made by the builder agent on Ryan's say-so, as the smallest wiring the fix needs. The hand rewrites should keep both calls.

## Header lockup (brief B, 2.1.1)

Supersedes the first four Logo entries above (the small top-down wheel inside the `<h1>`, sized by `--logo-size`): the header now shows the full lockup.

- **Built from live parts, not the lockup image.** The image is drawn on the page colour; any mismatch with `--surface` (colour profiles, a future token change) would show as a box around it, while a transparent wheel on the real background cannot mismatch. The name stays a real `<h1>`: sharp at any zoom, read as the heading by screen readers and search engines, and in the display face. The tagline stays real text that scales with the user's font settings.
- **The detailed wheel, not the top-down icon.** It is the wheel in the lockup Ryan drew. The top-down `icon.svg` remains only as the source of the favicon set; its copy in `public/` was unused and is removed.
- **The wheel is 56px tall (`--lockup-wheel`), about the name plus tagline (55px measured).** Its width, 66, comes from the svg's 1032×880 viewBox. The `width` and `height` attributes reserve the space before the file loads; a test checks them against the token and the viewBox.
- **The name is 30px, up from 22px.** At 30px the name and tagline balance the 56px wheel the way they do in `lockup.png`. The row is 303px wide, so it fits on one line from about 340px up.
- **At 320px the wheel stacks above the name, by wrapping, not by a breakpoint.** The name and tagline never wrap, so the flex row wraps when it runs out of room. No width is hard-coded, so a change of font or size moves the wrap point with it. Measured: one row at 390 and 1024, stacked at 320, no horizontal scroll at any of the three.
- **The tagline follows the lockup's capitals: "Spin the Wheel. Feed Yourself."** The brief gave this text. The social preview's alt text still quotes "Spin the wheel. Feed yourself." because it describes what that image shows.
- **The gold tagline is the one use of `--accent` that is not pressable.** It is the brand's colour in the drawn lockup. Recorded in `design/SYSTEM.md` so it is not copied elsewhere.

## Sheet shell (brief B, before 2.2.0)

- **The general half of the recipe sheet moved to `src/ui/sheet.ts`.** Leftover Roulette needs a sheet too, and the handoff carried its own copy of the focus trap, Escape and scroll lock, which had already drifted (its Tab trap listened on the document, ours on the sheet). One shell means one place to fix. `createModal` keeps its API and fills the content and runs Save and Print; the shell shows, hides, traps focus and returns it.
- **The shell owns behavior, not markup.** A caller's HTML holds the content and the action bar, so the recipe sheet keeps Save, Print and Close and the leftovers sheet can have Close alone. The shell needs four ids (the sheet, its scrolling body, the Close button, and an optional overlay), defaulting to the recipe sheet's, plus an `onClose` hook for the caller's own state.

## Leftover Roulette model (brief A, 2.2.0)

The pure core for the second page, in `src/core/leftovers/`. How it works and how to extend it: `docs/LEFTOVERS.md`.

- **Ported to TypeScript, not copied.** The handoff's `leftover-model.js` was written against a reconstruction of this app, in untyped JavaScript, with no tests. The planner's 4,800 simulated deals found the defects this brief names: prawns for crab, gravy in dessert, salad in a hot pan, short deals once the history filled up. Those sit in the shape of the model (longest match, category names in the copy, one bucket per sauce, history as a filter), so fixing them in place meant rewriting most of it anyway. Porting kept the vocabulary and archetype ideas and gave the result strict types, tests written first, and this repo's patterns.
- **The head noun beats the longest match.** English puts the food last: chicken stock is stock, garlic bread is bread, turkey gravy is gravy. Longest match made "chicken stock" a protein because "chicken" was the longer word. Only phrases of two or more words still win outright ("cream cheese", "mac and cheese"), which is what longest match was right about. Cuts like "steak" and "chops" lose to any other known word, so "lamb chops" is lamb.
- **Output uses the typed words.** The handoff printed its own category name, so a player who typed crab was told to cook "prawns" and "mashed potatoes" became "Potato". Steps and names now use what the player typed, minus amounts and containers. The vocabulary has no display names at all, so it cannot leak into copy. The cost is that a player's own spelling appears in the output ("Smothered Meatloaf with Chilli"), which is their word, not ours.
- **`random` is required, not defaulted to `Math.random`.** The model then never touches global state, and a test fails if anything calls `Math.random`. The page will pass `Math.random`.
- **Dishes are slots that take forms, not greedy picks by bucket.** A slot lists the forms that belong in it, so compatibility is a table you can read (and the docs table is checked against the code). Sauces got more kinds than the brief listed (meat sauce, pesto, stir-fry sauce, dressing) because a single condiment kind would let ketchup into fried rice and pesto into a curry.
- **A `raw` form for salad leaves.** Lettuce, cucumber, avocado and coleslaw are only taken by cold slots, and the sweep checks that no step naming them has heat in it. The handoff's `veg` mixed spinach (fine to cook) with lettuce (not).
- **Bakeable and fresh fruit are separate forms.** A fruit crisp with grapes or melon is not a dish.
- **Finished dishes either act as an ingredient or come back as they are.** Chili acts as a meat sauce, stuffing as bread, meatloaf as beef. Lasagna, pizza and egg rolls are never taken apart; remix returns them in `asIs`.
- **History orders, it does not filter.** Dishes not in the history go first, then the least recently dealt. The handoff dropped history entirely when too few fresh dishes were left, which is why a five-pot deal came back with three.
- **A dish claims at least two leftovers** unless only one was typed. A one-item "dish" is a leftover with a recipe attached; serve mode already covers that.
- **Archetypes kept, changed and dropped.** Kept from the handoff: fried rice, stir-fry, noodles, hash, soup, curry, pasta bake, rice bake, nachos, quesadillas, wraps, frittata, scramble, grain bowls, fritters, sheet pan, potato cakes, flatbread pizza, bread pudding (now savory and sweet), potato-topped pie, trifle, yogurt bowls. Rewritten: salad is now cold, because the handoff's hot pan cooked the leaves. Dropped: stew (the same dish as soup with less liquid, and it took a pot slot from it), slaw (raw-only needs leaves, and "veg" includes squash and eggplant), the separate veg tray (the sheet pan without meat), and toast (replaced by pressed sandwiches, so the filling gets hot through). Added: skillet pasta, open-face sandwiches with gravy, smothered meat, loaded potatoes, French toast, fruit crisp, sundaes and a snack plate, so common American fridges (Thanksgiving, taco night, spaghetti night) deal five pots.
- **Curry needs a curry sauce or a leftover curry.** Curry powder stirred into marinara with meatballs passed every rule and was still not a curry.
- **The sweep adds five fridges of its own** so every archetype is built at least once, including one typed in British English. A fridge always builds the same dish from the same archetype, so the sweep checks each distinct dish once. It still deals all 2,500 deals, and the whole sweep test runs in about 0.2 seconds.

## Leftover model follow-up (brief A2)

- **Cut at the joining word first, then look for the food.** Brief A let the longest phrase anywhere in the label win, so "rice with green beans" was green beans. Now the label is cut at the first "with", "in", "on", "and" or "&" unless a vocabulary phrase spans that word ("mac and cheese", "corn on the cob"); the longest phrase, then the last known word, decides within the part that is left. "rice with green beans" is rice and "chicken in gravy" is chicken. This replaces the order in the brief A entry above.
- **Near-identical archetypes share a family, and a deal holds one dish per family.** Yogurt bowls and trifle came up together with the same three leftovers. Eight families group 18 archetypes (listed in `docs/LEFTOVERS.md`). I grouped only pairs that make the same food from the same leftovers by a different method; quesadillas and wraps, and nachos and the snack plate, stay apart, because they eat differently and grouping them would drop the taco night fridge to 3 pots. No ordinary sweep fridge that could fill 4 pots fills fewer now.
- **No empty steps.** Oil is heated in the same step as the first thing cooked in it, and is listed as a basic only then. The sweep checks both, and checks that every basic a dish lists is used.

## Leftover model taste pass (brief A3)

- **Every archetype states the least that makes it a meal**, in words in the docs table and in code as `minUses` or `isMeal`. A fridge that falls short deals fewer pots rather than a thin dish. Soup needs three leftovers, or two and a stock; wraps two fillings, or one and a cheese or sauce; loaded potatoes a cheese or sauce; salad leaves or slaw plus a topping; sheet pan and potato-topped pie three leftovers, and the pie a real sauce or gravy instead of broth; open-face sandwiches a meat. Several sweep fridges lost dishes; the before and after are in the brief A3 report.
- **The snack plate is gone.** Chips, a dip and a cheese is a snack, and tightening it until it was a meal (a protein, a dipper, a dip) turned it into nachos or wraps, which already exist.
- **"Hot all the way through" once per dish, on the step that finishes the heating.** It had spread to 58 of 205 steps. Anything warmed before that step (rice under a curry, toast under gravy) says "until steaming". Dishes cooked from raw batter, custard or fruit never say it; they already say when they are done. Steps were reordered so the last heat comes last: wraps warm the tortillas first, curry and smothered meat reheat their base first, open-face sandwiches toast first.
- **A pot never simmers plain liquid.** Soup brings its liquid to a boil with the leftovers in it, or after vegetables have softened in the pot.
- **Fritters always bind with egg.** The flour-and-water batter was not a fritter. "1 egg" is a basic when none was typed.
- **Two fridges deal 3 pots because of families.** Since the minimums, "ham, stuffing, cranberry sauce, rolls, sweet potatoes" makes 4 dishes of which hash and potato cakes are twins, and "chicken stock, carrots, celery, noodles" makes 4 of which stir-fry and noodles are twins. I kept the families: dealing twins to reach 4 is the thing brief A2 removed. A test names both fridges, so a third one fails it.

## Leftover Roulette page (brief C, 2.2.0)

- **Four more event names, still names only: `deal-serve`, `deal-remix`, `pots-done`, `view-dish`.** They say that a game was played, in which mode, whether it was finished, and whether anyone opened a recipe. Typed leftovers, dish names, ids and pot counts would say what is in someone's fridge, so none of them is sent. The privacy page lists all four, and says the leftover list stays in the browser.
- **Serve is the default mode.** It works for any fridge, including one full of finished meals, and it is the game as people already play it at a table of leftovers: everyone takes what they get. Remix is the clever part, but it needs the right leftovers and deals fewer pots for many fridges; starting there would greet a lot of people with "not enough here".
- **Remix deals at least 2 pots or none.** One pot is not a choice, so it is not a game. Below 2 the page says there is not enough to remix, and offers "Serve them instead", which switches mode and deals the same list. When Remix makes fewer than asked but at least 2, it deals what it has and the heading and a note say how many.
- **The Games nav sits outside `<header>`.** `privacyPage.test.ts` asserts the privacy page's header matches the index page's, and that test stays as it is. A `<nav aria-label="Games">` right after the header gives the link its own landmark, and the privacy page simply has none.
- **Nothing a pot holds is in the DOM before its lid lifts.** The card is built in the lift handler from data held in a closure. Hiding it with CSS or a `hidden` attribute would let anyone read the answer in the inspector.
- **Lid timing is set by layout shift, not only by feel.** Remix cards are taller than a lid, so revealing one pushes the page down. A shift inside 500ms of a tap is not counted, so `--lid-lift` (250ms) and `--lid-stagger` (50ms) open five remix pots within 450ms. Measured on the built page at 320, 390 and 1024px: no horizontal scroll, and no layout shift after that window. Serve cards fit inside a lid, so a 12-pot serve round may take longer without moving anything.
- **The footer is one footer for all three pages.** A first line links Pantry Roulette, Leftover Roulette and Privacy; the credit line follows. A test checks it is identical on every page.
- **Sample fridges come from the sweep fixtures that deal 4 or more remix pots.** They live in `src/core/leftovers/samples.ts`, and a test fails if a model change drops one below 4.
- **`.pill`, `.btn-ghost` and `.message` moved from `result.css` to a shared `controls.css`.** Both pages need them, and Leftover Roulette should not load the result card's styles. The index page's built CSS has the same rules after the move.
