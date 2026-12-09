/** Small helpers for writing dish copy. Pure. American English throughout. */
import type { Item } from './types';

const SMALL_WORDS = new Set(['a', 'an', 'and', 'de', 'in', 'n', 'of', 'on', 'or', 'the', 'with']);
const UPPER_WORDS = new Map([['bbq', 'BBQ']]);

/** "roast chicken" → "Roast Chicken", "mac and cheese" → "Mac and Cheese". */
export function titleCase(text: string): string {
  return text
    .split(' ')
    .map((word, i) => UPPER_WORDS.get(word) ?? (i > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

/** "a", "a and b", "a, b, and c". */
export function listOf(words: readonly string[]): string {
  if (words.length <= 2) return words.join(' and ');
  return `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1] ?? ''}`;
}

/** "the roast chicken, green beans, and gravy": items as a step names them. */
export function the(items: readonly Item[]): string {
  return `the ${listOf(items.map((item) => item.display))}`;
}

/** A dish name: "Fried Rice with Roast Chicken & Peas". At most two items are named. */
export function named(base: string, heroes: readonly Item[]): string {
  if (heroes.length === 0) return base;
  return `${base} with ${heroes.slice(0, 2).map((item) => titleCase(item.display)).join(' & ')}`;
}

const CELSIUS = { 350: 180, 375: 190, 400: 200, 425: 220 } as const;

/** An oven temperature, Fahrenheit first: "350°F (180°C)". */
export function temp(fahrenheit: keyof typeof CELSIUS): string {
  return `${fahrenheit}°F (${CELSIUS[fahrenheit]}°C)`;
}
