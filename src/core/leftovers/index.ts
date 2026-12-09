/**
 * Leftover Roulette's model: read the fridge, classify each leftover, and deal
 * pots. No DOM, no storage, no network, no Math.random. See docs/LEFTOVERS.md.
 */
export { parseLeftovers, MAX_LABELS, MAX_LABEL_LENGTH, type ParsedLeftovers } from './parse';
export { classify, roleOf, isUsable, foodWordsIn } from './classify';
export { dealServe, dealRemix, possibleDishes, shuffle, POT_COUNTS, type DealOptions, type RemixOptions } from './deal';
export { familyOf } from './archetypes';
export { BUCKET_BY_FORM, type Bucket, type Form } from './vocabulary';
export type { Item, Dish, Pot, ServePot, RemixPot, RemixDeal } from './types';
