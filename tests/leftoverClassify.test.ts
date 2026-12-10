import { describe, expect, it } from 'vitest';
import { BUCKET_BY_FORM, classify, foodWordsIn, roleOf } from '../src/core/leftovers';
import { VOCABULARY } from '../src/core/leftovers/vocabulary';

/** What a label must classify as. Only the fields given are checked. */
interface Expect {
  form?: string;
  bucket?: string;
  notBucket?: string;
  kind?: 'ingredient' | 'dish';
  actsAs?: string | null;
  /** The bucket of the form it acts as. */
  actsAsBucket?: string;
}

const FIXTURES: readonly (readonly [string, Expect])[] = [
  // the brief's contract
  ['chicken stock', { form: 'stock' }],
  ['turkey gravy', { form: 'gravy' }],
  ['garlic bread', { form: 'bread' }],
  ['hot dog buns', { form: 'bread' }],
  ['burger buns', { form: 'bread' }],
  ['cornbread', { form: 'bread' }],
  ['pizza sauce', { bucket: 'sauce' }],
  ['taco meat', { form: 'beef' }],
  ['hamburger', { form: 'beef' }],
  ['pot roast', { form: 'beef' }],
  ['ice cream', { bucket: 'sweet' }],
  ['peanut butter', { form: 'spread', notBucket: 'dairy' }],
  ['cream cheese', { form: 'cheese' }],
  ['sour cream', { form: 'cream' }],
  ['green beans', { bucket: 'veg' }],
  ['yorkshire pudding', { notBucket: 'sweet' }],
  ['black pudding', { notBucket: 'sweet' }],
  ['rice pudding', { bucket: 'sweet' }],
  ['apple pie', { bucket: 'sweet' }],
  ['lamb', { form: 'lamb' }],
  ['chips', { form: 'chips' }],
  ['salt and pepper', { form: 'other' }],
  ['chili', { kind: 'dish', actsAsBucket: 'sauce' }],
  ['mac and cheese', { kind: 'dish', actsAs: 'pasta' }],
  ['fried rice', { kind: 'dish', actsAs: 'rice' }],
  ['mashed potatoes', { form: 'potato' }],
  ['stuffing', { actsAs: 'bread' }],
  ['meatloaf', { kind: 'dish', actsAs: 'beef' }],
  ...[
    'lasagna', 'pizza', 'tuna casserole', "shepherd's pie", 'chicken pot pie', 'egg rolls',
    'enchiladas', 'lo mein', 'chicken salad', 'potato salad',
  ].map((label) => [label, { kind: 'dish', actsAs: null }] as const),
  // British spellings are accepted
  ['chilli', { kind: 'dish', actsAsBucket: 'sauce' }],
  ['courgette', { form: 'veg' }],
  ['aubergine', { form: 'veg' }],
  ['crisps', { form: 'chips' }],
  ['mince', { form: 'beef' }],
  ['yoghurt', { form: 'yogurt' }],
  ['spring onions', { form: 'herb' }],
  // the head noun beats words in front of it
  ['lamb chops', { form: 'lamb' }],
  ['pork chops', { form: 'pork' }],
  ['salmon steak', { form: 'fish' }],
  ['steak', { form: 'beef' }],
  ['chicken wings', { form: 'chicken' }],
  ['beef ribs', { form: 'beef' }],
  ['roast chicken', { form: 'chicken' }],
  ['orange chicken', { form: 'chicken' }],
  ['chicken in sauce', { form: 'chicken' }],
  ['pasta with pesto', { form: 'pasta' }],
  ['potatoes & gravy', { form: 'potato' }],
  ['hot dogs', { form: 'sausage' }],
  ['chocolate chips', { form: 'chocolate' }],
  ['cherry tomatoes', { form: 'veg' }],
  ['egg noodles', { form: 'noodles' }],
  ['salad', { form: 'raw' }],
  ['hard-boiled eggs', { form: 'boiled-egg' }],
  ['half-and-half', { form: 'cream' }],
  ['crème fraîche', { form: 'cream' }],
  ['jalapeños', { form: 'aromatic' }],
  ['chillies', { form: 'aromatic' }],
  ['ranch dressing', { form: 'dip' }],
  ['cranberry sauce', { form: 'condiment' }],
  ['granola', { form: 'cereal' }],
  ['half a tub of quark', { form: 'other' }],
];

describe('classify', () => {
  it.each(FIXTURES)('%s', (label, want) => {
    const item = classify(label);
    if (want.form !== undefined) expect(item.form).toBe(want.form);
    if (want.bucket !== undefined) expect(item.bucket).toBe(want.bucket);
    if (want.notBucket !== undefined) expect(item.bucket).not.toBe(want.notBucket);
    if (want.kind !== undefined) expect(item.kind).toBe(want.kind);
    if (want.actsAs === null) expect(item.actsAs).toBeUndefined();
    else if (want.actsAs !== undefined) expect(item.actsAs).toBe(want.actsAs);
    if (want.actsAsBucket !== undefined) {
      expect(item.actsAs).toBeDefined();
      expect(BUCKET_BY_FORM[item.actsAs ?? 'other']).toBe(want.actsAsBucket);
    }
  });

  it('gives a dish the bucket of the form it acts as, and "dish" when it acts as nothing', () => {
    expect(classify('meatloaf')).toMatchObject({ form: 'dish', bucket: 'protein', kind: 'dish', actsAs: 'beef' });
    expect(classify('lasagna')).toMatchObject({ form: 'dish', bucket: 'dish', kind: 'dish' });
  });

  it('uses the acted-as form as its role', () => {
    expect(roleOf(classify('fried rice'))).toBe('rice');
    expect(roleOf(classify('cold rice'))).toBe('rice');
  });

  it('cuts at the first with, in, on, and or & before looking for the food', () => {
    expect(classify('rice with green beans').form).toBe('rice');
    expect(classify('chicken in gravy').form).toBe('chicken');
    expect(classify('pasta on the side with peas').form).toBe('pasta');
    expect(classify('gravy and turkey').form).toBe('gravy');
  });

  it('does not cut inside a phrase that spans the cut word', () => {
    expect(classify('mac and cheese').actsAs).toBe('pasta');
    expect(classify('mac & cheese').actsAs).toBe('pasta');
    expect(classify('corn on the cob').form).toBe('veg');
    expect(classify('half and half').form).toBe('cream');
    expect(classify('mac and cheese with bacon').actsAs).toBe('pasta');
    expect(classify('leftover mac and cheese and peas').actsAs).toBe('pasta');
  });

  it('lets the longest phrase win in the part before the cut', () => {
    expect(classify('egg fried rice').actsAs).toBe('rice');
    expect(classify('hot dog buns with mustard').form).toBe('bread');
    expect(classify('green beans with bacon').form).toBe('veg');
  });

  it('keeps the typed label and lowercases it', () => {
    expect(classify('Cold Rice')).toMatchObject({ label: 'Cold Rice', display: 'rice' });
  });
});

describe('display', () => {
  it.each([
    ['half a roast chicken', 'roast chicken'],
    ['cold roast potatoes', 'roast potatoes'],
    ['two eggs', 'eggs'],
    ['half an onion', 'onion'],
    ['half a jar of curry sauce', 'curry sauce'],
    ['a tub of quark', 'quark'],
    ["yesterday's chilli", 'chilli'],
    ['leftover pasta', 'pasta'],
    ['stale bread', 'bread'],
    ['3 tortillas', 'tortillas'],
    ['1/2 onion', 'onion'],
    ['some cooked rice', 'rice'],
    ['half and half', 'half and half'],
    ['leftovers', 'leftovers'],
    ['crab', 'crab'],
    ['fried rice', 'fried rice'],
  ])('%s shows as %s', (label, display) => {
    expect(classify(label).display).toBe(display);
  });
});

describe('vocabulary', () => {
  it('lists every phrase once', () => {
    const phrases = VOCABULARY.map((entry) => entry.phrase);
    expect(phrases.filter((phrase, i) => phrases.indexOf(phrase) !== i)).toEqual([]);
  });

  it('gives every acts-as dish a real ingredient form', () => {
    for (const entry of VOCABULARY) {
      if (entry.actsAs === undefined) continue;
      expect(entry.form, entry.phrase).toBe('dish');
      expect(['dish', 'other'], entry.phrase).not.toContain(BUCKET_BY_FORM[entry.actsAs]);
    }
  });
});

describe('foodWordsIn', () => {
  it('finds vocabulary phrases and words, longest first, singular or plural', () => {
    expect(foodWordsIn('Fold in the sour cream, then the potatoes and some cheddar.')).toEqual(['sour cream', 'potato', 'cheddar']);
  });

  it('ignores cooking words and seasonings', () => {
    expect(foodWordsIn('Heat 1 tablespoon of oil in a skillet, roll it up, and season with salt.')).toEqual([]);
  });
});
