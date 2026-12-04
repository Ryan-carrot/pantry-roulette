# Round 1 - Manual Tests

## Feel checks — things the builder couldn’t see

- Do the emoji pills (⏱ 🧄 ✅ 🎭) render? The builder’s headless Chromium had no emoji font, so this is unverified.
- Does the spin button read correctly with dark navy text on orange? That contrast fix is new. If it looks wrong to your eye, say so, passing AA doesn’t mean it looks good.
- Does the modal still feel like the modal? Bottom sheet on a narrow window, centred card on wide.

### Result =>

- PASS: Emoji pills render
- PASS: The contract on the spin button looks okay
- PASS: The modal still feels like a modal

## Behaviour checks — the fixes from this pass

- Spin chicken, garlic, lemon → note the result → spin again with the same input. Second spin should be noticeably faster (lookup cache).
- Spin eggs, pasta, olivee oil (misspelled on purpose). You should get a result and a “Couldn’t search for: olivee oil” line under it.
- Save the result, then open the favourites card and confirm “Saved to Favorites” state matches on both.
- Reset suggestions, spin the same ingredients, confirm the result changes.

### Result =>

- PASS: Very slightly faster on the second spin
- N/A: spinning eggs, pasta and olivee oil yielded a result for applie pie, and no “Couldn’t search for: olivee oil” line under it.
- PASS: "Saved to Favorites" state matches
- FAIL: first spin was banana pancakes. Reset suggestions and next result was applie pie. Reset suggestions two more times and the result was stuck on apple pie.

## Keyboard-only run — no mouse

- Tab from page load: skip link → ingredients → vibe → spin → reset. Enter in the ingredients field should spin.
- Tab to a recently-viewed card, Enter opens the modal. Escape closes it and focus lands back on that card.
- Tab to “View Full Recipe” on the result, Enter, close with the X button, confirm focus returns to “View Full Recipe.”

### Result =>

- PASS: tabbing works, enter in ingredients fields spins
- PASS: worked as described
- PASS: worked as described

## Break it on purpose

- DevTools → Application → Local Storage → set pantryRouletteFavorites to the literal string garbage. Reload. Page should load clean, favourites empty, no console errors.

### Result =>

- NOT COMPLETED: "set pantryRouletteFavorites to the literal string garbage" is not a descriptive test step. Please revise this test step.

## Partial-failure test revised

- Open DevTools → Network tab → right-click any request → “Block request URL” → enter _filter.php?i=garlic_. Then spin chicken, garlic, lemon. You should get a result from chicken and lemon plus a “Couldn’t search for: garlic” line. Remove the block afterward.

### Result =>

- NOT COMPLETED: _filter.php?i=garlic_ fails to parse as a URLPattern and cannot be added as a block. Please revise this test step.

# Round 2 - Manual Tests

## Reset suggestions Diagnostic

1. Spin chicken, garlic, lemon
2. Click Reset Suggestions
3. F12 → Console tab → paste and press Enter:
   localStorage.getItem("pantryRouletteSeenRecipes")

### Result =>

- null
- UX Expectation: "Reset Suggestions" returns a different recipe every time. If there is a tie, alternate the result. After the result alternates once, and ends up on an already viewed recipe again, provide a tooltip that states: "no other recipes". Or something similar.

## Revised test steps - Corrupt storage

1. F12 → Application tab (top bar; may be under » if the window is narrow)
2. Left sidebar → Storage → Local Storage → click http://localhost:4173
3. In the table, find the row where Key = pantryRouletteFavorites
4. Double-click its Value cell, select all, type: garbage → press Enter
5. Reload the page (F5)
   Expected: page loads normally, favourites section shows empty state,
   Console tab shows zero red errors.

### Result =>

- PASS: Behaved as described

## Revised test steps - Partial failure

1. F12 → Network tab
2. Right-click any row in the request list → "Block request URL"
   (if the list is empty, spin once first to populate it)
3. In the blocking panel that opens, click the + and enter exactly:
   _filter.php?i=garlic_
4. Spin: chicken, garlic, lemon
   Expected: a result appears, with a line underneath reading
   "Couldn't search for: garlic"
5. Afterwards: uncheck or delete the pattern in the blocking panel

### Result =>

- PASS: Had to input: https://www.themealdb.com/api/json/v1/1/filter.php?i=garlic exactly, and remove all asterisks or any preceding characters. Finally got the "Couldn't search for: garlic" message

# Round 3 - Manual Tests (redesigned UI)

Run `npm run dev` and open it on your phone over Wi-Fi (`npm run dev -- --host`), then once more in a desktop window wider than 1024px. Expected results are in brackets. Record PASS / FAIL and what you saw.

## Look

- Fonts: headings and the vibes on the dial should be the sharp display face (Bricolage Grotesque), body the plainer one (Archivo). [Neither should look like the system default after the page settles.]
- The only gold things on screen before a spin: the Spin button, the notch above the dial, and the vibe you have set. [Nothing else is gold.]
- Resize to 320px wide. [No horizontal scroll; the card title wraps; the dial still shows three vibes.]

### Result =>

- PASS: Font renders great on Android, text wraps perfectly, the dial still shows 3 vibes, and everything works and feels great even at 320px wide.

## The spin

1. Type `chicken, onion, tomato`, leave the vibe on Comfort, tap Spin. [The reel appears under Spin and runs for about 1.7 s, decelerates, and stops with a recipe on the gold payline. The card pays out beneath it. The reel stays, showing the landed row.]
2. Tap "Spin again" on the card. [Same, and the previous card is replaced, not stacked.]
3. Tap Spin again immediately after a result, three or four times in a row. [Each spin runs cleanly; no card is left tipped or half-faded.]
4. Turn on airplane mode and spin. [The reel stops and a coral line reads "Couldn't reach the recipe service..."]
5. In DevTools → Network, throttle to "Slow 3G" and spin. [The reel keeps running while data loads. If the data takes longer than about 2.5 s, the reel stops without the decelerating landing and the card appears with a brief pulse instead.]

### Result =>

- PASS: the initial 1.7s spin feels just right and the other consecutive spins that spin a little faster feel right as well. Airplane mode connectivity test is a PASS, error messaging occurs as expected and explains the issue. On the 3g throttling, the paint is actually handled very well and is how I would expect a production app to work on a slow netowork.
- ADDITIONAL NOTE: when the spin is done and the result renders, the page should automatically scroll or "snap" to the recipe card so that the entire recipe card is within viewport. That way the user has access to all of the controls immediately after a spin, and can see all the initial recipe details.

## The dial

1. Swipe the dial left and right. [It snaps so one vibe sits under the notch, set in gold.]
2. Tap "See all ten". [The rail becomes a two-column grid (five columns on desktop); the set vibe is gold. Tap one: the grid closes and the dial shows it.]
3. Keyboard: Tab to the dial, press Right arrow twice, Left arrow once. [Focus and the gold move together; it does not wrap past Lazy or Impressive.]

### Result =>

- PASS: works perfectly. No additional notes.

## The sheet

1. Tap "View recipe" on the card. [The card tips away and the sheet rises from the bottom with a small overshoot. Close is focused.]
2. Check the meta row. [Ingredient count, cuisine, and an amber "~30–60 min · estimate" pill, or a dash if the recipe text mentions no times.]
3. Tap three ingredient rows. [Each ticks green with a strike-through; the count reads "3 of N".]
4. Close and reopen the same recipe. [Ticks are cleared.]
5. Scroll to the bottom of the steps. [Save, Print and Close never leave the bottom edge.]
6. Tap Save in the bar. [It turns green and reads "Saved"; close the sheet and the card's Save button is lit too, and the recipe is in Saved below.]
7. Desktop: open the sheet. [It is a centred panel, not a bottom sheet, with the bar at its foot.]

### Result =>

- PASS. ADDITIONAL NOTE: It would be nice to add a feature that allows you to adjust serving size.

## Keyboard-only walk (no mouse)

Tab from page load, then Enter / Space where noted:

1. Skip link → Enter [focus lands in the main area] → Tab → ingredients field → type → Tab → "See all ten" → Tab → the set vibe → Tab → Spin → Enter.
2. After the spin: [focus is on the result card]. Tab → View recipe → Tab → Save → Shift+Tab → Enter on View recipe.
3. In the sheet: [Close is focused]. Tab → [first ingredient checkbox]; Space ticks it. Shift+Tab, Shift+Tab → [Close again: the trap wraps].
4. Escape. [The sheet closes and focus is back on View recipe.]
5. Tab to a Recently viewed thumbnail, Enter. [Sheet opens, no card tip]. Escape → [focus back on that thumbnail].

### Result =>

- PASS: All keyboard controls operate as expected.

## Reduced motion

Turn on "Reduce motion" in the OS (Android: Settings → Accessibility → Remove animations; iOS: Accessibility → Motion). Reload and spin. [No reel movement: the rows appear settled when the pick lands. The card appears without tipping or sliding. The sheet appears in place.]

### Result =>

- PASS

## Break it on purpose

1. DevTools → Application → Local Storage → set `pantryRouletteFavorites` to `garbage` and reload. [Page loads clean, Saved is empty, no console errors.]
2. Block `https://www.themealdb.com/api/json/v1/1/filter.php?i=onion` in Network and spin `chicken, onion, tomato`. [A result appears with a coral "Couldn't search for: onion" under the card.]

### Result =>

- PASS

# Round 4 - Manual Tests (final sandbox pass)

Three changes only: scroll to the card, exclusion instead of penalty, and Surprise me. Phone first, then one check in a desktop window.

## Scroll to the card

1. Scroll the page so the Spin button is near the top of the screen, type `chicken, onion, tomato`, tap Spin. [When the reel lands the page moves so the whole card is visible, including "View recipe", Save and "Spin again"; the focus ring sits on the card.]
2. Tap "Spin again" twice. [Same each time; no jump that hides the buttons.]
3. Turn on airplane mode and spin. [The coral message appears without the page scrolling.]
4. With "Reduce motion" on, spin. [The page moves instantly rather than smoothly, and the card is still fully visible.]

### Result =>

- PASS
- NOTE: The very edge of the spin again button it butted up against the very bottom of the screen. The scroll should scroll just a few more pixels down for a tad bit of breathing room.

## Exclusion instead of penalty

1. Type `tofu, miso` (a small pool) and spin until the result stops changing. [Each spin shows a recipe you have not seen in this session; none repeats.]
2. Keep spinning. [Within a few spins the result region reads "You've seen everything for these ingredients — clear history to start over", with "clear history" as a link. No reel movement, no coral.]
3. Tap "clear history" in that message. [The reel runs and the first recipe you saw comes back.]
4. Spin once with `chicken, onion, tomato`, then tap the "Clear seen history" button at the bottom. [It reads "History cleared" for two seconds; the next spin may show the same recipe again.]

### Result =>

- PASS
- NOTE: Remove the EM dash in the "You've seen everything for these ingredients — clear history to start over" message. Replace it with a period, so it reads: "You've seen everything for these ingredients. Clear history to start over."

## Surprise me

1. Clear the ingredients field, tap "Surprise me" under Spin. [The reel runs and lands; the card shows a random recipe with "— ingredients" as the first pill and a score and vibe pill after it.]
2. Tap "Spin again" on that card. [Another random recipe, not an empty-input message.]
3. Tap Surprise me three or four times. [No recipe repeats until history runs out of unseen rolls.]
4. Open the recipe, Save it, close. [Same sheet, same lamp, same Saved card as a normal spin.]
5. Tap Spin with empty ingredients. [Still "Enter at least one ingredient."; Surprise me is the only no-input path.]
6. While a spin is running, tap Surprise me. [It is disabled until the spin finishes.]

### Result =>

- PASS

# Round 5 - Manual Tests (usage analytics, v2.1.0)

Run these on the live site after the release is deployed. Counting only happens on pantryroulette.com, so localhost and previews will show nothing. GoatCounter's dashboard is at hexrydevelopment.goatcounter.com.

## Chrome counts a visit and a spin

1. In Chrome with no privacy extensions, open https://pantryroulette.com. [The page works as before.]
2. DevTools, Network tab, filter `goatcounter`. Reload. [One request to `gc.zgo.at/count.v5.js` and one to `hexrydevelopment.goatcounter.com/count` for the visit.]
3. Type `chicken, garlic` and Spin. [A second `count` request when the card lands, with `e=true` and `p=spin` in its query string.]
4. Open the GoatCounter dashboard. [The visit to `/` and a `spin` event are listed. They can take a minute to appear.]

### Result =>

- PASS

## Brave counts nothing

1. In Brave (which sends Global Privacy Control), open https://pantryroulette.com with DevTools, Network tab, no filter. [No request to `gc.zgo.at` or `goatcounter.com` at all.]
2. Spin, open the recipe, save it. [Still no request to either.]
3. Open https://pantryroulette.com/privacy.html. [The note "Your browser already asks sites not to track you..." is shown and the status reads "Visits from this device are not counted."]

### Result =>

- PASS

## The opt-out stops counting in Chrome

1. In Chrome, open https://pantryroulette.com/privacy.html. [The box is unticked and the status reads "Visits from this device are counted."]
2. Tick "Don't count my visits on this device". [The status changes to "Visits from this device are not counted."]
3. Reload the page. [The box is still ticked.]
4. Go to the main page with the Network tab open and spin. [No request to `gc.zgo.at` or `goatcounter.com`.]
5. Untick the box on the privacy page and reload the main page. [Counting requests are back.]

### Result =>

- PASS

## Look

1. Open the privacy page on your phone. [Same header as the main page, plain text, no horizontal scroll, the checkbox easy to hit, a Privacy link in the footer of both pages.]

### Result =>

- PASS
