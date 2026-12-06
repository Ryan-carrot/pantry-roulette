# Step labels in TheMealDB instructions

A census taken on 2026-12-04 to size the bug where the recipe sheet shows "1", "2" or "step 1" as steps of their own.

## Method

Every meal from `search.php?f=a` to `f=z`, fetched one letter at a time by a throwaway script (not committed). Each `strInstructions` was split on line breaks exactly as `normalizeMeal` does, trimmed, and empty lines dropped. Each remaining line was put in the first category it matches, in the order of the table.

## Result

790 meals, 5,622 non-empty instruction lines. No meal had empty instructions.

**240 meals (30%) have at least one line that is only a step label.** The hypothesis holds: these labels sit on their own lines and `normalizeMeal` turns each one into a step.

| Format | Lines | Meals | Handled |
|---|---|---|---|
| Bare number: `1`, `2.`, `10` | 229 | 41 | Dropped |
| Label alone: `step 1`, `STEP 2`, `Step 3` | 653 | 199 | Dropped |
| Symbol only: `▢`, a zero-width space | 100 | 18 | Dropped |
| Label prefix: `STEP 1 - SAUCE` | 17 | 6 | Label stripped |
| Number prefix with punctuation: `1. In a bowl`, `13) Add the bay leaf.` | 369 | 49 | Number stripped |
| Number then a capital, no punctuation: `1 Preheat the oven` | 29 | 8 | Not handled |
| Short heading or note (four words or fewer, no full stop) | 238 | 107 | Not handled |
| Normal | 3,987 | 759 | Unchanged |

The "short heading or note" row is a rough count. It catches section headings and stray ingredient lines, and some real short steps too.

## Examples

**Bare number**
- Arra të Mbushura me Fik Walnut Stuffed Figs (with Fig Syrup): `1`
- Bangladeshi fish curry with daikon: `2`
- BBQ Pork Sloppy Joes: `1`

**Label alone**
- Acaraje black-eyed pea fritters with shrimp filling: `step 1`
- Adana kebab: `step 1`
- Air fryer patatas bravas: `step 1`

**Symbol only**
- Authentic Norwegian Kransekake: `▢`
- Brun Lapskaus (Norwegian Beef Vegetable Stew): `▢`
- Chorreadas: a line holding only a zero-width space (U+200B), which `trim()` keeps

**Label prefix**
- Beef Lo Mein: `STEP 1 - MARINATING THE BEEF`
- Chicken Congee: `STEP 1 - MARINATING THE CHICKEN`
- General Tsos Chicken: `STEP 1 - SAUCE`

**Number prefix with punctuation**
- Amok Trey – Cambodian Fish Curry: `1. In a medium bowl, combine the coconut milk, red curry paste, fish sauce, palm…`
- Bai Sach Chrouk – Grilled Pork with Rice: `1. In a large bowl, combine the coconut milk, soy sauce, oyster sauce, honey, mi…`
- Baingan Bharta: `2. Roast the aubergine till its completely cooked and tender. With a knife check…`

**Number then a capital, no punctuation**
- Beef Brisket Pot Roast: `1 Prepare the brisket for cooking: …`
- Bolita di Keshi: `5 Tbs. Cornstarch`
- Easy Spanish chicken: `3 Budget Egg Ideas`

**Short heading or note**
- Air Fryer Egg Rolls: `Cook the filling:`
- Alfajores: `Pro Tips:`
- Apple pie pops: `Need Lollipop sticks`

## The reported recipe

**BBQ Pork Sloppy Joes** (id 52995). Its instructions alternate a bare number and a paragraph: `1`, then "Preheat oven to 450 degrees. Wash and dry all produce. Cut sweet potatoes into ½-inch-thick wedges…", then `2`, and so on. The sheet showed twelve steps where there are six.

## Not handled

- **Number then a capital, no punctuation.** In Beef Brisket Pot Roast and Pizza Express Margherita the number is a step label, but in Bolita di Keshi (`5 Tbs. Cornstarch`) and Easy Spanish chicken (`3 Budget Egg Ideas`) it is part of the text. Line by line the two look the same, so stripping it would break real quantities. These lines read fine with the number left in.
- **Short headings and notes.** `Cooking`, `Pro Tips:` and `Serves 4` carry meaning. Dropping them would lose it, and telling them apart from short real steps ("Serve warm.") needs guessing.
