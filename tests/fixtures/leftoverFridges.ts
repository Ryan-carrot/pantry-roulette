/** The seven sample fridges from the Leftover Roulette handoff, word for word. */
export const HANDOFF_FRIDGES: readonly (readonly string[])[] = [
  ['half a roast chicken', 'cold roast potatoes', 'gravy', 'green beans', 'stale bread'],
  ['cold rice', 'two eggs', 'wilted spinach', 'half an onion', 'soy sauce'],
  ['leftover pasta', 'mac and cheese', 'grated cheese', 'bacon', 'mushrooms'],
  ['tinned chickpeas', 'half a jar of curry sauce', 'spinach', 'yogurt', 'naan'],
  ['stale sourdough', 'three eggs', 'cheddar', 'cherry tomatoes', 'bacon'],
  ['leftover salmon', 'cold potatoes', 'cream cheese', 'dill', 'lemon'],
  ["yesterday's chilli", 'cold rice', 'cheddar', 'sour cream', 'spring onions'],
];

/** Fridges behind the named regressions in the model brief. */
export const REGRESSION_FRIDGES = {
  sweetAndGravy: ['strawberries', 'yogurt', 'gravy', 'cake'],
  pizzaAndSalad: ['pizza', 'salad', 'ranch dressing'],
  iceCream: ['ice cream', 'pasta', 'chicken'],
  crab: ['crab', 'ginger', 'lime', 'rice'],
  finishedDishes: ['lasagna', 'chili', 'pizza', 'meatloaf', 'tuna casserole'],
  breadAndCheddar: ['bread', 'cheddar'],
} as const satisfies Record<string, readonly string[]>;

/** Typical American fridges the brief adds to the sweep. */
export const EVERYDAY_FRIDGES: readonly (readonly string[])[] = [
  ['roast turkey', 'mashed potatoes', 'bacon', 'gravy', 'green beans'],
  ['ham', 'stuffing', 'cranberry sauce', 'rolls', 'sweet potatoes'],
  ['chicken stock', 'carrots', 'celery', 'noodles'],
  ['garlic bread', 'spaghetti', 'meatballs', 'marinara'],
  ['taco meat', 'tortillas', 'salsa', 'cheese', 'lettuce'],
  ['pot roast', 'mac and cheese', 'coleslaw', 'cornbread'],
  ['chinese takeout', 'fried rice', 'egg rolls', 'orange chicken'],
];

/** Fridges added so every archetype is built at least once, plus one typed in British English. */
export const EXTRA_FRIDGES: readonly (readonly string[])[] = [
  ['tortilla chips', 'pulled pork', 'shredded cheese', 'black beans', 'salsa', 'sour cream', 'avocado'],
  ['naan', 'pizza sauce', 'mozzarella', 'pepperoni', 'mushrooms', 'hummus'],
  ['ice cream', 'brownies', 'bananas', 'chocolate sauce', 'granola'],
  ['courgette', 'aubergine', 'mince', 'crisps', 'yoghurt', 'coriander'],
  ['turkey', 'stuffing', 'gravy', 'cranberry sauce', 'dinner rolls', 'mashed potatoes'],
];

export const SWEEP_FRIDGES: readonly (readonly string[])[] = [
  ...HANDOFF_FRIDGES,
  ...Object.values(REGRESSION_FRIDGES),
  ...EVERYDAY_FRIDGES,
  ...EXTRA_FRIDGES,
];
