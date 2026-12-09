/**
 * Work out what a typed leftover is. Pure.
 *
 * English puts the food first and what goes with it after a joining word
 * ("rice with green beans" is rice), and inside a name it puts the food last
 * ("chicken stock" is stock, "garlic bread" is bread). The order:
 *  1. cut the label at the first "with", "in", "on", "and" or "&", unless a
 *     vocabulary phrase spans that word ("mac and cheese", "corn on the cob");
 *  2. in the part that is left, the longest phrase of two or more words wins;
 *  3. otherwise the last word the vocabulary knows wins. Cuts and shapes
 *     ("steak", "wings") count only when nothing else is known;
 *  4. otherwise "other".
 */
import type { Item } from './types';
import { BUCKET_BY_FORM, VOCABULARY, type Form, type VocabEntry } from './vocabulary';

const CUT_WORDS = new Set(['with', 'in', 'on', 'and']);

/**
 * Words dropped from the front of a label to make its display name: amounts,
 * containers and the state it is in. "half a jar of curry sauce" → "curry sauce".
 */
const LEADING_NOISE = new Set([
  // amounts
  'half', 'quarter', 'third', 'a', 'an', 'the', 'some', 'few', 'couple', 'bit', 'bits', 'lot', 'lots', 'handful',
  'of', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'dozen',
  'lb', 'lbs', 'pound', 'pounds', 'oz', 'ounce', 'ounces', 'g', 'kg', 'cup', 'cups', 'tablespoon', 'tablespoons',
  'teaspoon', 'teaspoons', 'spoonful', 'spoonfuls', 'scoop', 'scoops',
  // containers and shapes
  'tub', 'tin', 'can', 'jar', 'bag', 'box', 'packet', 'pack', 'carton', 'container', 'bowl', 'plate', 'tray',
  'slice', 'slices', 'piece', 'pieces', 'portion', 'portions', 'serving', 'servings', 'block', 'bunch', 'head',
  'heads', 'clove', 'cloves', 'loaf', 'stick', 'sticks',
  // state
  'leftover', 'leftovers', 'left', 'over', 'cold', 'warm', 'stale', 'wilted', 'old', 'sad', 'dry', 'extra',
  'remaining', 'last', 'nights', 'yesterdays', 'todays', 'tonights', 'sundays', 'cooked', 'tinned', 'canned',
]);

/** Lowercase words with accents, apostrophes and punctuation removed. "&" becomes "and". */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** The word itself, then the singulars it might be the plural of. */
function variants(word: string): string[] {
  const out = [word];
  if (word.length > 3) {
    if (word.endsWith('ies')) out.push(`${word.slice(0, -3)}y`);
    if (word.endsWith('es')) out.push(word.slice(0, -2));
    if (word.endsWith('s') && !word.endsWith('ss')) out.push(word.slice(0, -1));
  }
  return out;
}

interface Phrase {
  readonly words: readonly string[];
  readonly entry: VocabEntry;
}

const SINGLE = new Map<string, VocabEntry>();
const PHRASES: Phrase[] = [];
for (const entry of VOCABULARY) {
  const words = tokenize(entry.phrase);
  if (words.length === 1 && words[0] !== undefined) SINGLE.set(words[0], entry);
  else PHRASES.push({ words, entry });
}
/* longest first, so the first match at a position is the best one */
PHRASES.sort((a, b) => b.words.length - a.words.length || b.entry.phrase.length - a.entry.phrase.length);

function lookupWord(word: string): VocabEntry | undefined {
  for (const variant of variants(word)) {
    const entry = SINGLE.get(variant);
    if (entry) return entry;
  }
  return undefined;
}

function phraseAt(tokens: readonly string[], start: number): Phrase | undefined {
  return PHRASES.find(
    (phrase) =>
      start + phrase.words.length <= tokens.length &&
      phrase.words.every((word, i) => variants(tokens[start + i] ?? '').includes(word)),
  );
}

/** Rule 1: the tokens before the first cut word that no phrase spans. */
function headOf(tokens: readonly string[]): readonly string[] {
  const spanned = new Set<number>();
  for (let i = 0; i < tokens.length; i++) {
    const phrase = phraseAt(tokens, i);
    if (phrase) for (let k = i; k < i + phrase.words.length; k++) spanned.add(k);
  }
  const cut = tokens.findIndex((token, i) => CUT_WORDS.has(token) && !spanned.has(i));
  return cut > 0 ? tokens.slice(0, cut) : tokens;
}

/** Rule 2: the longest multi-word phrase. A tie goes to the later one. */
function longestPhrase(tokens: readonly string[]): VocabEntry | undefined {
  let best: Phrase | undefined;
  for (let i = 0; i < tokens.length; i++) {
    const phrase = phraseAt(tokens, i);
    if (phrase && (!best || phrase.words.length >= best.words.length)) best = phrase;
  }
  return best?.entry;
}

/** Rule 3: the last known word, preferring any word that is not a cut or a shape. */
function lastKnownWord(tokens: readonly string[]): VocabEntry | undefined {
  let weak: VocabEntry | undefined;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const entry = lookupWord(tokens[i] ?? '');
    if (!entry) continue;
    if (!entry.weak) return entry;
    weak ??= entry;
  }
  return weak;
}

function displayOf(label: string): string {
  const words = label.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let start = 0;
  while (start < words.length - 1) {
    const word = words[start] ?? '';
    const noise = /^[\d./½¼¾-]+$/.test(word) || LEADING_NOISE.has(tokenize(word).join(''));
    /* never cut into a phrase: "half and half" stays whole */
    if (!noise || phraseAt(tokenize(words.slice(start).join(' ')), 0)) break;
    start++;
  }
  return words.slice(start).join(' ');
}

const cache = new Map<string, Item>();

/** Classify one typed leftover. */
export function classify(label: string): Item {
  const cached = cache.get(label);
  if (cached) return cached;

  const head = headOf(tokenize(label));
  const entry = longestPhrase(head) ?? lastKnownWord(head);
  const display = displayOf(label);
  let item: Item;
  if (!entry) {
    item = { label, display, form: 'other', bucket: 'other', kind: 'ingredient' };
  } else if (entry.form === 'dish') {
    item = entry.actsAs
      ? { label, display, form: 'dish', bucket: BUCKET_BY_FORM[entry.actsAs], kind: 'dish', actsAs: entry.actsAs }
      : { label, display, form: 'dish', bucket: 'dish', kind: 'dish' };
  } else {
    item = { label, display, form: entry.form, bucket: BUCKET_BY_FORM[entry.form], kind: 'ingredient' };
  }
  cache.set(label, item);
  return item;
}

/** The form an item plays in a dish: what it acts as, or what it is. */
export function roleOf(item: Item): Form {
  return item.actsAs ?? item.form;
}

/** Whether an item can go into a remixed dish at all. Finished dishes and unknown things cannot. */
export function isUsable(item: Item): boolean {
  return item.bucket !== 'dish' && item.bucket !== 'other';
}

/**
 * Every food the vocabulary knows that appears in a piece of text, as its
 * vocabulary phrase, longest match first. Seasonings and other non-foods are
 * left out. Used to check that a step names only what its dish claims.
 */
export function foodWordsIn(text: string): string[] {
  const tokens = tokenize(text);
  const found: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const phrase = phraseAt(tokens, i);
    const entry = phrase?.entry ?? lookupWord(tokens[i] ?? '');
    if (phrase) i += phrase.words.length - 1;
    if (entry && entry.form !== 'other') found.push(entry.phrase);
  }
  return found;
}
