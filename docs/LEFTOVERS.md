# Leftover Roulette model

The logic behind Leftover Roulette, in `src/core/leftovers/`. It reads what the player typed, works out what each leftover is, and deals pots. It has no DOM, no storage, no network and no `Math.random`: every function is pure, and the caller passes in the randomness. Nothing in the app imports it yet.

| File | Job |
|---|---|
| `parse.ts` | Typed text to a list of labels |
| `vocabulary.ts` | Every food word, its form and its bucket |
| `classify.ts` | A label to an item: form, bucket, kind, display name |
| `archetypes.ts` | The dishes it can make, and the slots each one takes |
| `deal.ts` | Serve and remix deals |
| `text.ts` | Title case, lists, oven temperatures |

## Two modes

- **Serve.** `dealServe(labels, { random })` gives one pot per leftover, shuffled. Each pot is a leftover served as it is. Fewer than two leftovers gives no pots.
- **Remix.** `dealRemix(labels, count, { random, history })` builds new dishes from the fridge and deals `count` of them (3 to 5). It also returns `asIs`, the finished dishes that are never taken apart, and `unused`, the labels no dealt pot claimed.

## Reading the fridge

`parseLeftovers(input)` splits on commas, semicolons and line breaks, trims, collapses spaces, lowercases, cuts each label to 48 characters, drops duplicates (the first wins) and keeps the first 12. `dropped` says how many unique labels the cap cut, so the page can say so.

## Classification order

English puts the food first and what goes with it after a joining word: "rice with green beans" is rice, "chicken in gravy" is chicken. Inside a name it puts the food last: "chicken stock" is stock, "garlic bread" is bread, "turkey gravy" is gravy.

1. **Cut at the first joining word.** The label is cut at the first "with", "in", "on", "and" or "&", unless a vocabulary phrase spans that word: "mac and cheese", "corn on the cob", "half and half" and "fish and chips" stay whole. Everything after the cut is ignored.
2. **In what is left, the longest phrase of two or more words wins.** "cream cheese", "ice cream", "hot dog buns", "egg fried rice".
3. **Otherwise the last known word wins.** Cuts and shapes ("steak", "wings", "chops", "ribs", "fillet") count only when nothing else in the label is known, so "lamb chops" is lamb and "salmon steak" is fish, while "steak" alone is beef.
4. **Otherwise the item is `other`.** It is never cooked and comes back in `unused`.

Plurals match their singular ("carrots", "berries", "potatoes"). Accents and apostrophes are ignored ("crème fraîche", "shepherd's pie"). British spellings are accepted as input: courgette, aubergine, crisps, mince, yoghurt, chilli, coriander, spring onions.

### Display names

Each item keeps the words that were typed, minus leading amounts, containers and states: "half a jar of curry sauce" shows as "curry sauce", "yesterday's chilli" as "chilli", "two eggs" as "eggs". A phrase is never cut into ("half and half" stays whole). Dish names use the display in title case and steps use it in lowercase. The vocabulary has no names of its own, so a player who typed crab is told to cook crab.

### Finished dishes

People type meals as well as ingredients. A dish entry may say what it **acts as**: chili acts as a meat sauce, mac and cheese as pasta, fried rice as rice, meatloaf as beef, stuffing as bread. Those are used like that ingredient. A dish with nothing to act as (lasagna, pizza, shepherd's pie, egg rolls, chicken salad) is never recombined; remix returns it in `asIs`.

### Forms and buckets

A form is what an item is to a cook. A bucket is its family, which decides the sweet and savory split. Archetypes ask for forms, never for words.

| Form | Bucket | Examples |
|---|---|---|
| rice | starch | rice, white rice, brown rice, jasmine rice, basmati |
| pasta | starch | pasta, spaghetti, penne, macaroni, fusilli |
| noodles | starch | noodle, ramen, udon, soba, rice noodle |
| potato | starch | potato, sweet potato, mash, fries, french fries |
| bread | starch | bread, sourdough, baguette, ciabatta, focaccia |
| flatbread | starch | naan, pita, flatbread, lavash, roti |
| tortilla | starch | tortilla, wraps, taco shell, flour tortilla, corn tortilla |
| chips | starch | chip, tortilla chip, potato chip, corn chip, crisps |
| grain | starch | quinoa, couscous, barley, farro, bulgur |
| chicken | protein | chicken, rotisserie chicken |
| turkey | protein | turkey |
| beef | protein | beef, ground beef, mince, hamburger, burger |
| pork | protein | pork, pulled pork, carnitas, pork loin |
| ham | protein | ham, gammon, prosciutto |
| lamb | protein | lamb, mutton |
| bacon | protein | bacon, pancetta, lardons |
| sausage | protein | sausage, hot dog, frankfurter, chorizo, salami |
| fish | protein | fish, salmon, tuna, cod, haddock |
| seafood | protein | shrimp, prawn, crab, lobster, scallop |
| tofu | protein | tofu, tempeh, seitan |
| beans | protein | bean, chickpea, lentil, black beans, kidney beans |
| veg | veg | carrot, celery, onion, red onion, shallot |
| greens | veg | spinach, kale, chard, swiss chard, collard greens |
| raw | veg | lettuce, salad, side salad, mixed greens, salad greens |
| cheese | dairy | cheese, cheddar, mozzarella, parmesan, parmigiano |
| cream | dairy | cream, sour cream, heavy cream, whipping cream, double cream |
| milk | dairy | milk, buttermilk, coconut milk, evaporated milk, oat milk |
| yogurt | dairy | yogurt, yoghurt, greek yogurt, skyr, kefir |
| butter | dairy | butter, ghee |
| egg | egg | egg |
| boiled-egg | egg | boiled egg, hard boiled egg, soft boiled egg |
| gravy | sauce | gravy, drippings, pan drippings, au jus, jus |
| tomato-sauce | sauce | tomato sauce, pasta sauce, pizza sauce, spaghetti sauce, marinara |
| meat-sauce | sauce | bolognese, ragu, meat sauce |
| curry-sauce | sauce | curry sauce, tikka sauce, korma sauce, simmer sauce, curry paste |
| cream-sauce | sauce | alfredo, alfredo sauce, cheese sauce, white sauce, bechamel |
| pesto | sauce | pesto |
| stir-fry-sauce | sauce | soy sauce, teriyaki, teriyaki sauce, hoisin, oyster sauce |
| condiment | sauce | sauce, ketchup, mustard, mayo, mayonnaise |
| dressing | sauce | dressing, salad dressing, vinaigrette, italian dressing, caesar dressing |
| dip | sauce | salsa, guacamole, guac, hummus, houmous |
| stock | stock | stock, broth, bone broth, bouillon |
| fruit | sweet | apple, pear, peach, nectarine, plum |
| fresh-fruit | sweet | grape, melon, watermelon, cantaloupe, kiwi |
| dessert | sweet | cake, cupcake, brownie, cookie, pie |
| ice-cream | sweet | ice cream, gelato, sorbet, frozen yogurt |
| chocolate | sweet | chocolate, chocolate chip, cocoa, candy, candy bar |
| spread | sweet | peanut butter, almond butter, nutella, cookie butter |
| sweet-sauce | sweet | chocolate sauce, caramel, caramel sauce, maple syrup, syrup |
| cereal | sweet | oats, oatmeal, granola, muesli, cereal |
| herb | herb | herbs, parsley, cilantro, coriander, basil |
| citrus | herb | lemon, lime, zest |
| aromatic | herb | garlic, ginger, jalapeno, chilies, chillies |

## Remix rules

- **Leftovers are already cooked.** Steps reheat them; nothing is ever left underdone. A hot dish says "hot all the way through" exactly once, on the step that finishes the heating, and no later step heats anything. Anything warmed earlier (rice for a curry, toast for gravy) is warmed "until steaming" and kept covered. Dishes cooked from raw batter, custard or fruit (fritters, French toast, both bread puddings, frittata, scramble, fruit crisp) never say it; their steps say when they are done ("set in the center", "cooked through").
- **A pot never simmers plain liquid.** A step that boils or simmers names a leftover that is not the liquid. Soup brings its liquid to a boil with the leftovers in it, or after vegetables have softened in the pot.
- **Every archetype states its minimum.** The Minimum column below is the least that makes the dish a meal, not only what makes it possible. A fridge that falls short deals fewer pots rather than a thin dish. Some minimums are counts (soup, sheet pan, potato-topped pie); others name what must be there (salad leaves, a cheese or sauce on loaded potatoes, a second filling in wraps).
- **Blurbs are true of every build.** A blurb describes what every dish of that archetype has, so "something cold on the side" or "spices first" is not allowed when some builds have neither.
- **Things are named plainly.** Steps say "the beaten eggs" and "the sliced roast chicken", never "the mixture" or "the pieces".
- **Slots.** Each archetype is a list of slots. A slot takes only the forms that belong in that dish, and the builder fills slots from the fridge in typed order. A slot may refuse finished dishes (stuffing is no sandwich bread) or typed words ("mashed" potatoes cannot be chopped for a sheet pan).
- **Sauces have kinds.** gravy, tomato-sauce, meat-sauce, curry-sauce, cream-sauce, pesto, stir-fry-sauce, condiment, dressing, dip, and sweet-sauce. Each archetype names the kinds it takes.
- **Sweet stays sweet.** Sweet items go only into sweet dishes. Sweet dishes take no protein, vegetable, herb, stock or savory sauce.
- **Raw stays raw.** Salad leaves, cucumber, avocado and coleslaw (form `raw`) go only into slots that are served cold, and the steps that name them have no heat in them. A salad is built on leaves or slaw; avocado, cucumber and radish are toppings. Ground, pulled or sauced meat (taco meat, pulled pork, meatballs) is warmed before it goes on a salad; sliced roast meat stays cold.
- **Honest claims.** Every leftover a step names is in the dish's `uses`, or it is a pantry basic listed in `basics`. Every leftover in `uses` is named in a step.
- **No empty steps.** A step that heats oil or butter puts something in it in the same step, and every basic a dish lists is used by a step. Oil is listed only when something is cooked in it. Fritters always bind with egg; when none was typed, "1 egg" is a basic.
- **Cooked or not.** Typed vegetables may be raw or already cooked, so the sheet pan gives a range: "10 to 20 minutes, less if they were already cooked".
- **At least two leftovers.** A dish claims two or more, unless only one usable leftover was typed.
- **Copy.** American English: skillet, not frying pan; paper towels, not kitchen paper; sheet pan, not tray. Oven temperatures are °F with °C in parentheses: 350°F (180°C), 375°F (190°C), 400°F (200°C), 425°F (220°C). No em dashes.

An archetype that cannot keep these rules is dropped, not excused.

## Compatibility table

Each row is one archetype, every form it takes, the least that makes it a meal, and its family. The tests read this table and fail if it drifts from the code. "From raw" marks dishes cooked from raw batter, custard or fruit.

| Archetype | Dish | Takes | Minimum | Family |
|---|---|---|---|---|
| `fried-rice` | savory, hot | rice, aromatic, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, tofu, beans, veg, greens, egg, stir-fry-sauce, herb, citrus | Rice and one more leftover. | wok |
| `stir-fry` | savory, hot | veg, greens, aromatic, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, tofu, beans, stir-fry-sauce, herb, citrus | A vegetable and one more leftover. | wok |
| `noodles` | savory, hot | noodles, aromatic, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, tofu, beans, veg, greens, egg, stir-fry-sauce, herb, citrus | Noodles and one more leftover. | wok |
| `hash` | savory, hot | potato, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, beans, veg, greens, egg, condiment, dip, herb | Potatoes and one more leftover. | potato-skillet |
| `soup` | savory, hot | stock, aromatic, veg, tomato-sauce, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, tofu, beans, greens, noodles, pasta, rice, potato, grain, cream, cheese, herb, citrus | Three leftovers, or two and a stock, with a vegetable, protein or greens among them. | none |
| `curry` | savory, hot | curry-sauce, aromatic, veg, chicken, turkey, lamb, beef, pork, beans, tofu, seafood, boiled-egg, potato, greens, rice, grain, flatbread, yogurt, cream, herb, citrus | A curry sauce or leftover curry, and a protein, vegetable, potato or greens. | none |
| `pasta-toss` | savory, hot | pasta, tomato-sauce, meat-sauce, cream-sauce, pesto, aromatic, veg, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, beans, greens, cream, cheese, herb, citrus | Pasta and one more leftover. | pasta |
| `pasta-bake` | savory, hot | pasta, tomato-sauce, meat-sauce, cream-sauce, cream, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, beans, veg, greens, cheese, herb | Pasta, and a sauce, cream or cheese. | pasta |
| `rice-bake` | savory, hot | rice, cream-sauce, meat-sauce, tomato-sauce, cream, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, beans, veg, greens, cheese, herb | Rice, and a sauce, cream or cheese. | none |
| `nachos` | savory, hot | chips, cheese, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, beans, meat-sauce, veg, raw, dip, cream, herb, citrus | Chips and cheese. | none |
| `quesadillas` | savory, hot | tortilla, flatbread, cheese, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, beans, seafood, meat-sauce, veg, greens, dip, cream, herb | Tortillas or flatbread, and cheese. | none |
| `wraps` | savory, hot | tortilla, flatbread, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, tofu, beans, meat-sauce, veg, condiment, cheese, raw, dip, cream, dressing, herb, citrus | Tortillas or flatbread, and two fillings, or one filling and a cheese or a sauce. | none |
| `sandwiches` | savory, hot | bread, flatbread, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, egg, cheese, condiment, pesto, raw | Bread, and a protein, cheese or egg. | none |
| `open-face` | savory, hot | bread, gravy, meat-sauce, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, potato, veg, cheese, herb | Bread, gravy or a meat sauce, and a meat. | meat-in-sauce |
| `smothered` | savory, hot | chicken, turkey, beef, pork, ham, lamb, sausage, gravy, meat-sauce, tomato-sauce, cream-sauce, veg, greens, rice, potato, pasta, grain, bread, cheese, herb | A meat, and a sauce or gravy. | meat-in-sauce |
| `savory-bread-pudding` | savory, hot, from raw | bread, egg, milk, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, veg, greens, cheese, herb | Bread and eggs. | none |
| `frittata` | savory, hot, from raw | egg, veg, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, potato, pasta, greens, cheese, herb | Eggs and one more leftover. | egg-pan |
| `scramble` | savory, hot, from raw | egg, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, veg, greens, cheese, condiment, dip, herb | Eggs, and a protein, vegetable, greens or cheese. | egg-pan |
| `bowls` | savory, hot | rice, grain, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, tofu, beans, veg, greens, boiled-egg, raw, cheese, dip, dressing, pesto, stir-fry-sauce, herb, citrus | Rice or a grain, and one more leftover. | none |
| `salad` | savory, cold | raw, veg, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, fish, seafood, tofu, beans, boiled-egg, cheese, bread, flatbread, chips, dressing, dip, pesto, herb, citrus | Leaves or slaw, and a topping besides the dressing. | none |
| `sheet-pan` | savory, hot | veg, potato, aromatic, sausage, chicken, turkey, ham, pork, beef, lamb, bacon, beans, tofu, herb, citrus | Three leftovers, with a vegetable or potatoes among them. | none |
| `potato-cakes` | savory, hot | potato, egg, ham, bacon, sausage, turkey, chicken, beef, fish, seafood, veg, greens, cheese, herb, cream, condiment, dip | Potatoes and one more leftover. | potato-skillet |
| `loaded-potatoes` | savory, hot | potato, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, beans, meat-sauce, veg, cheese, cream, dip, condiment, herb | Potatoes, and a cheese or a sauce. | potato-bake |
| `potato-topped-pie` | savory, hot | potato, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, beans, gravy, meat-sauce, tomato-sauce, cream-sauce, veg, greens, cheese | Three leftovers: potatoes, a sauce or gravy, and a protein or vegetable. | potato-bake |
| `fritters` | savory, hot, from raw | veg, greens, egg, ham, bacon, turkey, chicken, fish, seafood, cheese, herb, cream, dip, condiment, yogurt | A vegetable and one more leftover. One egg comes from the pantry if none was typed. | none |
| `flatbread-pizzas` | savory, hot | flatbread, tortilla, bread, tomato-sauce, pesto, meat-sauce, cream-sauce, cheese, chicken, turkey, beef, pork, ham, lamb, bacon, sausage, veg, greens, herb | A flat base, a sauce, and cheese. | none |
| `french-toast` | sweet, hot, from raw | bread, egg, milk, fruit, fresh-fruit, sweet-sauce, spread, chocolate, yogurt, ice-cream | Bread and eggs. | sweet-bread |
| `bread-pudding` | sweet, hot, from raw | bread, egg, milk, fruit, chocolate, spread, sweet-sauce, ice-cream | Bread and eggs. | sweet-bread |
| `fruit-crisp` | sweet, hot, from raw | fruit, cereal, dessert, ice-cream, yogurt, sweet-sauce | Baking fruit and one more leftover. | none |
| `trifle` | sweet, cold | dessert, fruit, fresh-fruit, yogurt, sweet-sauce, chocolate, spread | Cake or another dessert, and fruit, yogurt or a sweet sauce. | sweet-bowl |
| `yogurt-bowls` | sweet, cold | yogurt, fruit, fresh-fruit, dessert, chocolate, spread, sweet-sauce, cereal | Yogurt and a topping. | sweet-bowl |
| `sundaes` | sweet, cold | ice-cream, fruit, fresh-fruit, dessert, chocolate, spread, sweet-sauce, cereal | Ice cream and a topping. | sweet-bowl |

## Dealing

- `possibleDishes(labels)` builds every archetype against the whole fridge. Each archetype gets its own copy, so dishes compete for the best items instead of taking them in table order.
- Dishes not in `history` come first, the ones that use the most of the fridge first, with the shuffle breaking ties. Then dishes from the history, least recently dealt first. So the pot count is met whenever the fridge can make dishes from that many families, however long the history.
- **At most one dish per family.** Some archetypes make near twins from the same leftovers, so they share a family and a deal holds at most one of them. Skipped dishes do not count toward the pot count; the next candidate fills the pot. The families:
  - `wok`: fried rice, stir-fry, noodles. The same pan, the same sauce and the same leftovers, with or without a starch.
  - `egg-pan`: frittata, scramble. The same eggs and fillings, set or stirred.
  - `pasta`: skillet pasta, pasta bake. The same pasta and sauce, on the stove or in the oven.
  - `potato-skillet`: hash, potato cakes. Potatoes and meat fried crisp, loose or shaped.
  - `potato-bake`: loaded potatoes, potato-topped pie. Potatoes and meat baked, with the potatoes under or on top.
  - `meat-in-sauce`: smothered meat, open-face sandwiches. Meat reheated in gravy or chili and spooned over a base.
  - `sweet-bread`: French toast, bread pudding. Bread soaked in sweet egg and cooked.
  - `sweet-bowl`: yogurt bowls, trifle, sundaes. Sweet leftovers spooned over yogurt or ice cream, or layered.
- The dealt pots are shuffled again, so their order says nothing about fit.
- The count is clamped to 3, 4 or 5; anything that is not a number deals 4.

## How to add a food

1. Find the form it belongs to in the table above. If it is a cut or a shape that only names the food when nothing else does ("loin"), add it to `WEAK` in `vocabulary.ts`; otherwise add it to `INGREDIENTS`.
2. Use the singular when the plural just adds "s", "es" or "ies". Add irregular plurals as their own words.
3. A finished meal goes in `DISHES`, with the form it acts as if it can stand in for one.
4. Add a row to the fixtures in `tests/leftoverClassify.test.ts`, then run the tests. The vocabulary test fails if a phrase is listed twice.
5. Don't add a food word that is also a cooking word. The step checker would flag every step that uses the verb. That is why "rolls" is in and "roll" is not, and why "toast" is not a food at all. "mash" is a food, so steps say "smash" or "break up".

## How to add an archetype

1. Add an entry to `ARCHETYPES` in `archetypes.ts` with a unique id, its taste (savory or sweet), whether it is served hot or cold, minutes, a blurb and its slots. Mark the slots it cannot do without `required`, and use `needsOneOf` when any one of several will do. Write its `minimum` in words, and enforce it with `minUses` or `isMeal` when slots alone do not. Mark it `fromRaw` if it is cooked from raw batter, custard or fruit.
   The blurb must be true of every build, not just the best one.
2. Write the name and steps from the picks with `the()` and `named()`, so every leftover is named by its display. Name a pantry item only if it is in `basics`. Do not use a food word in a step unless it comes from a pick or the basics.
3. In a reheated dish, say "until hot all the way through" once, on the last step that heats anything; warm anything earlier "until steaming". Use `temp()` for oven temperatures.
4. If it makes near twins of an existing archetype from the same leftovers, give both the same `family`.
5. Add its row to the compatibility table above. The archetype test fails until the row matches the code.
6. Add a fridge to `EXTRA_FRIDGES` in `tests/fixtures/leftoverFridges.ts` that builds it, so the sweep checks its output.

## Tests

- `tests/leftoverParse.test.ts` and `tests/leftoverClassify.test.ts`: parsing and the classification fixtures, table driven.
- `tests/leftoverDeal.test.ts`: serve mode, remix determinism, `asIs` and `unused`, the pot count with history, and that nothing calls `Math.random`.
- `tests/leftoverSweep.test.ts`: the sweep (every sweep fridge by 100 seeds, every dealt dish checked against every rule above), every possible dish of every sweep fridge, the archetype table, and one test per named regression. The checks live in `tests/helpers/dishChecks.ts`.
