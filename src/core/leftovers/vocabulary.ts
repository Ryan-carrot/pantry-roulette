/**
 * What Leftover Roulette knows about food. Pure data.
 *
 * A form is what an item is to a cook ("rice", "gravy", "raw"); a bucket is the
 * broad family a form belongs to. Archetypes ask for forms, never for words,
 * so adding a word here cannot break a dish. How to add one: docs/LEFTOVERS.md.
 */

export type Bucket =
  | 'starch'
  | 'protein'
  | 'veg'
  | 'dairy'
  | 'egg'
  | 'sauce'
  | 'stock'
  | 'sweet'
  | 'herb'
  | 'dish'
  | 'other';

export const BUCKET_BY_FORM = {
  rice: 'starch',
  pasta: 'starch',
  noodles: 'starch',
  potato: 'starch',
  bread: 'starch',
  flatbread: 'starch',
  tortilla: 'starch',
  chips: 'starch',
  grain: 'starch',
  chicken: 'protein',
  turkey: 'protein',
  beef: 'protein',
  pork: 'protein',
  ham: 'protein',
  lamb: 'protein',
  bacon: 'protein',
  sausage: 'protein',
  fish: 'protein',
  seafood: 'protein',
  tofu: 'protein',
  beans: 'protein',
  /** Vegetables that are fine to cook. */
  veg: 'veg',
  /** Leafy greens that wilt when cooked. */
  greens: 'veg',
  /** Salad leaves and anything else that is only eaten raw. Never cooked. */
  raw: 'veg',
  cheese: 'dairy',
  cream: 'dairy',
  milk: 'dairy',
  yogurt: 'dairy',
  butter: 'dairy',
  egg: 'egg',
  'boiled-egg': 'egg',
  gravy: 'sauce',
  'tomato-sauce': 'sauce',
  'meat-sauce': 'sauce',
  'curry-sauce': 'sauce',
  'cream-sauce': 'sauce',
  pesto: 'sauce',
  'stir-fry-sauce': 'sauce',
  condiment: 'sauce',
  dressing: 'sauce',
  dip: 'sauce',
  stock: 'stock',
  /** Fruit that bakes well. */
  fruit: 'sweet',
  /** Fruit that is only good fresh. */
  'fresh-fruit': 'sweet',
  dessert: 'sweet',
  'ice-cream': 'sweet',
  chocolate: 'sweet',
  spread: 'sweet',
  'sweet-sauce': 'sweet',
  cereal: 'sweet',
  herb: 'herb',
  citrus: 'herb',
  /** Garlic, ginger and hot peppers: cooked at the start, never sprinkled raw. */
  aromatic: 'herb',
  /** A finished meal. It is served as it is unless it acts as an ingredient. */
  dish: 'dish',
  other: 'other',
} as const satisfies Record<string, Bucket>;

export type Form = keyof typeof BUCKET_BY_FORM;

export interface VocabEntry {
  /** Lowercase words, singular where the plural is regular ("carrot" also matches "carrots"). */
  readonly phrase: string;
  readonly form: Form;
  /** For a dish: the ingredient form it can stand in for. */
  readonly actsAs?: Form;
  /** A cut or a shape ("steak", "wings"). Any other food word in the label beats it. */
  readonly weak?: true;
}

/** Ingredient words by form. Phrases of two or more words beat single words. */
const INGREDIENTS: Partial<Record<Form, string>> = {
  rice: 'rice, white rice, brown rice, jasmine rice, basmati, pilaf, pilau, wild rice, sticky rice',
  pasta: 'pasta, spaghetti, penne, macaroni, fusilli, rigatoni, linguine, fettuccine, tagliatelle, farfalle, orzo, ravioli, tortellini, gnocchi, ziti',
  noodles: 'noodle, ramen, udon, soba, rice noodle, egg noodle, vermicelli',
  potato: 'potato, sweet potato, mash, fries, french fries, hash browns, tater tots, tots, wedges, baked potato, jacket potato, yam, home fries',
  bread: 'bread, sourdough, baguette, ciabatta, focaccia, rolls, dinner rolls, bun, hot dog bun, bagel, english muffin, brioche, cornbread, biscuit, croissant, garlic bread, croutons, hoagie, challah, rye bread',
  flatbread: 'naan, pita, flatbread, lavash, roti, chapati',
  tortilla: 'tortilla, wraps, taco shell, flour tortilla, corn tortilla, tostada',
  chips: 'chip, tortilla chip, potato chip, corn chip, crisps, doritos',
  grain: 'quinoa, couscous, barley, farro, bulgur, polenta, grits, millet',
  chicken: 'chicken, rotisserie chicken',
  turkey: 'turkey',
  beef: 'beef, ground beef, mince, hamburger, burger, patty, meatball, brisket, roast beef, pot roast, taco meat, corned beef, short ribs',
  pork: 'pork, pulled pork, carnitas, pork loin',
  ham: 'ham, gammon, prosciutto',
  lamb: 'lamb, mutton',
  bacon: 'bacon, pancetta, lardons',
  sausage: 'sausage, hot dog, frankfurter, chorizo, salami, pepperoni, kielbasa, bratwurst, black pudding, italian sausage',
  fish: 'fish, salmon, tuna, cod, haddock, trout, mackerel, tilapia, sardine, fish sticks, fish fingers, anchovy',
  seafood: 'shrimp, prawn, crab, lobster, scallop, mussel, clam, squid, calamari, seafood, crab meat',
  tofu: 'tofu, tempeh, seitan',
  beans: 'bean, chickpea, lentil, black beans, kidney beans, pinto beans, baked beans, refried beans, garbanzo, edamame',
  veg: 'carrot, celery, onion, red onion, shallot, leek, broccoli, cauliflower, green beans, string beans, pea, snow peas, corn, sweetcorn, corn on the cob, zucchini, courgette, eggplant, aubergine, pepper, bell pepper, capsicum, mushroom, tomato, cherry tomatoes, squash, butternut, pumpkin, asparagus, beet, beetroot, brussels sprouts, sprouts, cabbage, red cabbage, sauerkraut, okra, parsnip, turnip, bean sprouts, artichoke, fennel, vegetable, veggie, veg, mixed vegetables',
  greens: 'spinach, kale, chard, swiss chard, collard greens, collards, greens, bok choy, pak choi',
  raw: 'lettuce, salad, side salad, mixed greens, salad greens, spring mix, arugula, rocket, romaine, iceberg, cucumber, avocado, radish, coleslaw, slaw, watercress',
  cheese: 'cheese, cheddar, mozzarella, parmesan, parmigiano, feta, brie, gouda, provolone, ricotta, mascarpone, halloumi, goat cheese, blue cheese, cream cheese, cottage cheese, pepper jack, monterey jack, american cheese, string cheese, swiss cheese, grated cheese, colby, manchego, paneer',
  cream: 'cream, sour cream, heavy cream, whipping cream, double cream, single cream, creme fraiche, half and half',
  milk: 'milk, buttermilk, coconut milk, evaporated milk, oat milk, almond milk',
  yogurt: 'yogurt, yoghurt, greek yogurt, skyr, kefir',
  butter: 'butter, ghee',
  egg: 'egg',
  'boiled-egg': 'boiled egg, hard boiled egg, soft boiled egg',
  gravy: 'gravy, drippings, pan drippings, au jus, jus',
  'tomato-sauce': 'tomato sauce, pasta sauce, pizza sauce, spaghetti sauce, marinara, passata, crushed tomatoes, canned tomatoes, diced tomatoes, vodka sauce, arrabbiata',
  'meat-sauce': 'bolognese, ragu, meat sauce',
  'curry-sauce': 'curry sauce, tikka sauce, korma sauce, simmer sauce, curry paste',
  'cream-sauce': 'alfredo, alfredo sauce, cheese sauce, white sauce, bechamel, cream sauce',
  pesto: 'pesto',
  'stir-fry-sauce': 'soy sauce, teriyaki, teriyaki sauce, hoisin, oyster sauce, sweet chili sauce, sweet and sour sauce, sriracha, gochujang, stir fry sauce, fish sauce',
  condiment: 'sauce, ketchup, mustard, mayo, mayonnaise, hot sauce, bbq sauce, barbecue sauce, cranberry sauce, chutney, relish, worcestershire, steak sauce, horseradish, aioli, harissa',
  dressing: 'dressing, salad dressing, vinaigrette, italian dressing, caesar dressing',
  dip: 'salsa, guacamole, guac, hummus, houmous, tzatziki, ranch, ranch dressing, queso, bean dip, french onion dip, spinach dip, pico de gallo',
  stock: 'stock, broth, bone broth, bouillon',
  fruit: 'apple, pear, peach, nectarine, plum, apricot, cherry, berry, strawberry, blueberry, raspberry, blackberry, banana, rhubarb, mango, pineapple',
  'fresh-fruit': 'grape, melon, watermelon, cantaloupe, kiwi, orange, clementine, mandarin, fruit, raisin',
  dessert: 'cake, cupcake, brownie, cookie, pie, apple pie, rice pudding, bread pudding, pudding, donut, doughnut, pastry, cheesecake, banana bread, pound cake, tart, cobbler, shortbread, muffin',
  'ice-cream': 'ice cream, gelato, sorbet, frozen yogurt',
  chocolate: 'chocolate, chocolate chip, cocoa, candy, candy bar, fudge',
  spread: 'peanut butter, almond butter, nutella, cookie butter',
  cereal: 'oats, oatmeal, granola, muesli, cereal, porridge',
  'sweet-sauce': 'chocolate sauce, caramel, caramel sauce, maple syrup, syrup, honey, jam, jelly, whipped cream, custard, applesauce, apple sauce, fudge sauce, marshmallow',
  herb: 'herbs, parsley, cilantro, coriander, basil, mint, dill, chives, thyme, rosemary, sage, oregano, tarragon, scallion, spring onion, green onion',
  citrus: 'lemon, lime, zest',
  aromatic: 'garlic, ginger, jalapeno, chilies, chillies, chili pepper, chilli pepper, red pepper flakes',
  other: 'black pepper, salt, seasoning, spices, oil, olive oil, flour, sugar, water, ice',
};

/** Cuts and shapes: they name the food only when nothing else in the label does. */
const WEAK: Partial<Record<Form, string>> = {
  chicken: 'wings, thighs, drumsticks, breast, tenders, nuggets',
  beef: 'steak',
  pork: 'chops, ribs, loin, tenderloin, cutlets',
  fish: 'fillet',
};

/** Finished dishes. Those that can stand in for an ingredient say which. */
const DISHES: readonly (readonly [string, Form?])[] = [
  ['chili, chilli, chili con carne, chilli con carne, sloppy joe', 'meat-sauce'],
  ['mac and cheese, macaroni and cheese, mac n cheese, macaroni cheese, baked ziti, spaghetti and meatballs, fettuccine alfredo, carbonara', 'pasta'],
  ['fried rice, egg fried rice, risotto, biryani, spanish rice, paella, jambalaya', 'rice'],
  ['stuffing, cornbread dressing', 'bread'],
  ['meatloaf', 'beef'],
  ['curry, tikka masala, korma, dal, dhal', 'curry-sauce'],
  ['fruit salad', 'fresh-fruit'],
  ['scalloped potatoes', 'potato'],
  [
    'lasagna, lasagne, pizza, casserole, shepherds pie, cottage pie, pot pie, meat pie, pork pie, steak pie, fish pie, quiche, ' +
      'enchilada, burrito, taco, quesadilla, egg roll, spring roll, lo mein, chow mein, pad thai, sushi, dumpling, samosa, ' +
      'soup, stew, gumbo, chicken salad, potato salad, pasta salad, macaroni salad, egg salad, tuna salad, fish and chips, ' +
      'nachos, deviled eggs, scrambled eggs, omelet, omelette, frittata, yorkshire pudding, stuffed peppers, sandwich, takeout, takeaway',
  ],
];

const words = (list: string) => list.split(',').map((word) => word.trim()).filter(Boolean);

export const VOCABULARY: readonly VocabEntry[] = [
  ...Object.entries(INGREDIENTS).flatMap(([form, list]) => words(list).map((phrase) => ({ phrase, form: form as Form }))),
  ...Object.entries(WEAK).flatMap(([form, list]) => words(list).map((phrase) => ({ phrase, form: form as Form, weak: true as const }))),
  ...DISHES.flatMap(([list, actsAs]) =>
    words(list).map((phrase): VocabEntry => (actsAs ? { phrase, form: 'dish', actsAs } : { phrase, form: 'dish' })),
  ),
];
