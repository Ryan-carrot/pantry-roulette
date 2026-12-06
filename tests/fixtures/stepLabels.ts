/**
 * Instruction text copied verbatim from TheMealDB during the step-label census
 * (docs/STEP_LABELS.md, 2026-12-04). Long meals are cut to their first steps.
 */

/** BBQ Pork Sloppy Joes (52995), the reported recipe, in full: a bare number on its own line before each step. */
export const SLOPPY_JOES = "1\r\n\r\nPreheat oven to 450 degrees. Wash and dry all produce. Cut sweet potatoes into ½-inch-thick wedges. Toss on a baking sheet with a drizzle of oil, salt, and pepper. Roast until browned and tender, 20-25 minutes.\r\n\r\n2\r\n\r\nMeanwhile, halve and peel onion. Slice as thinly as possible until you have ¼ cup (½ cup for 4 servings); finely chop remaining onion. Peel and finely chop garlic. Halve lime; squeeze juice into a small bowl. Halve buns. Add 1 TBSP butter (2 TBSP for 4) to a separate small microwave-safe bowl; microwave until melted, 30 seconds. Brush onto cut sides of buns.\r\n\r\n3\r\n\r\nTo bowl with lime juice, add sliced onion, ¼ tsp sugar (½ tsp for 4 servings), and a pinch of salt. Stir to combine; set aside to quick-pickle.\r\n\r\n4\r\n\r\nHeat a drizzle of oil in a large pan over medium-high heat. Add chopped onion and season with salt and pepper. Cook, stirring, until softened, 4-5 minutes. Add garlic and cook until fragrant, 30 seconds more. Add pork and season with salt and pepper. Cook, breaking up meat into pieces, until browned and cooked through, 4-6 minutes.\r\n\r\n5\r\n\r\nWhile pork cooks, in a third small bowl, combine BBQ sauce, pickling liquid from onion, 3 TBSP ketchup (6 TBSP for 4 servings), ½ tsp sugar (1 tsp for 4), and ¼ cup water (⅓ cup for 4). Once pork is cooked through, add BBQ sauce mixture to pan. Cook, stirring, until sauce is thickened, 2-3 minutes. Taste and season with salt and pepper.\r\n\r\n6\r\n\r\nMeanwhile, toast buns in oven or toaster oven until golden, 3-5 minutes. Divide toasted buns between plates and fill with as much BBQ pork as you’d like. Top with pickled onion and hot sauce. Serve with sweet potato wedges on the side.";

/** Adana kebab: lowercase "step N" alone on a line. */
export const LABEL_ALONE_LOWER = [
  'step 1',
  'Finely chop the peppers in a food processor, then tip them in a sieve and press into the sieve so that the peppers release all of their juices.',
  'step 2',
  'Tip into a bowl along with the mince, red pepper paste, pul biber, 1½ tsp flaky sea salt, and 2 tbsp of the oil.',
];

/** Baked Yuca Fries: "Step N". */
export const LABEL_ALONE_TITLE = [
  'Step 1',
  'Preheat oven to 450°. Bring a large pot of water to a boil.',
  'Step 2',
  'Place cut yuca into boiling water and let boil until fork tender, 8 to 10 minutes.',
];

/** Boxty Breakfast: "STEP N". */
export const LABEL_ALONE_UPPER = [
  'STEP 1',
  'Before you start, put your oven on its lowest setting, ready to keep things warm.',
];

/** Roasted Eggplant With Tahini, Pine Nuts, and Lentils: a bare "2." between steps. */
export const BARE_NUMBER_DOT = [
  'For the Lentils: Adjust oven rack to center position and preheat oven to 450°F to prepare for roasting eggplant.',
  '2.',
  'For the Eggplant: While lentils cook, cut each eggplant in half.',
];

/** Authentic Norwegian Kransekake and Chorreadas: a check-box glyph and a zero-width space on their own lines. */
export const SYMBOL_ONLY = [
  'Grind almonds in an almond grinder or food processor.',
  '▢',
  "Using a food processor or a blender, combine all the ingredients, don't overdo it, the mixture should be crumby.",
  '​',
];

/** Beef Lo Mein: "STEP N - HEADING" before each step. */
export const LABEL_PREFIX = [
  'STEP 1 - MARINATING THE BEEF',
  'In a bowl, add the beef, salt, 1 pinch white pepper, 1 Teaspoon sesame seed oil, 1/2 egg, corn starch,1 Tablespoon of oil and mix together.',
  'STEP 2 - BOILING THE THE NOODLES',
];

/** Belgian Meatballs in Liège Syrup Sauce: "N) " before each step, under a heading. */
export const NUMBER_PAREN_PREFIX = [
  'Make the meatballs',
  '1) Mix the minced meat with the onion, garlic, egg, breadcrumbs, mustard, parsley, salt, and pepper.',
  '13) Add the bay leaf.',
];

/** Beef Asado: "N.<tab>" before each step, counting from 0. */
export const NUMBER_DOT_TAB_PREFIX = [
  '0.\tCombine beef, crushed peppercorn, soy sauce, vinegar, dried bay leaves, lemon, and tomato sauce.',
  '1.\tPut the marinated beef in a cooking pot along with remaining marinade. Add water. Let boil.',
];

/**
 * Lines whose leading number is part of the sentence, left exactly as they are.
 * The last three are from the census; the first three are written for the brief's cases.
 */
export const NUMBER_IN_SENTENCE = [
  '2 tablespoons of oil in a hot pan.',
  '450 degrees for 20 minutes.',
  '1.5 cups of stock.',
  '1/2 green pepper, chopped',
  '5 Tbs. Cornstarch',
  '1 Preheat the oven to 230°C.',
];
