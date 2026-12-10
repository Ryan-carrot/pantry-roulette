import { describe, expect, it } from 'vitest';
import { dealRemix, possibleDishes } from '../src/core/leftovers';
import { ARCHETYPES } from '../src/core/leftovers/archetypes';
import { seededRandom } from './helpers/seededRandom';

/** The dish an archetype builds from this fridge, if any. */
const build = (id: string, labels: readonly string[]) => possibleDishes(labels).find((dish) => dish.id === id);

describe('what makes it a meal', () => {
  it('soup takes three leftovers, or two and a typed stock', () => {
    expect(build('soup', ['chicken', 'carrots'])).toBeUndefined();
    expect(build('soup', ['chicken stock', 'carrots'])).toBeDefined();
    expect(build('soup', ['chicken', 'carrots', 'noodles'])).toBeDefined();
  });

  it('soup brings the liquid to a boil with the leftovers, never on its own', () => {
    const soup = build('soup', ['chicken', 'pasta', 'peas']);
    expect(soup?.steps.join(' ')).not.toMatch(/simmer for 10 minutes\.$/m);
    expect(soup?.steps.some((step) => /boil/.test(step) && step.includes('chicken'))).toBe(true);
  });

  it('wraps take two fillings, or one filling and a cheese or a sauce', () => {
    expect(build('wraps', ['tortillas', 'chicken'])).toBeUndefined();
    expect(build('wraps', ['tortillas', 'chicken', 'peppers'])).toBeDefined();
    expect(build('wraps', ['tortillas', 'chicken', 'cheddar'])).toBeDefined();
    expect(build('wraps', ['tortillas', 'chicken', 'salsa'])).toBeDefined();
  });

  it('loaded potatoes need a cheese or a sauce', () => {
    expect(build('loaded-potatoes', ['baked potatoes', 'bacon', 'broccoli'])).toBeUndefined();
    expect(build('loaded-potatoes', ['baked potatoes', 'bacon', 'cheddar'])).toBeDefined();
    expect(build('loaded-potatoes', ['baked potatoes', 'chili'])).toBeDefined();
  });

  it('salad is built on leaves or slaw, with a topping besides the dressing', () => {
    expect(build('salad', ['avocado', 'chicken'])).toBeUndefined();
    expect(build('salad', ['lettuce', 'ranch dressing'])).toBeUndefined();
    expect(build('salad', ['lettuce', 'chicken'])).toBeDefined();
    expect(build('salad', ['coleslaw', 'pot roast'])).toBeDefined();
    const salad = build('salad', ['avocado', 'lettuce', 'ranch dressing']);
    expect(salad?.uses).toEqual(['avocado', 'lettuce', 'ranch dressing']);
    expect(salad?.steps.find((step) => step.startsWith('Toss'))).toBe('Toss the lettuce in a large bowl.');
  });

  it('fritters always bind with egg, listing 1 egg as a basic when none was typed', () => {
    const plain = build('fritters', ['zucchini', 'corn']);
    expect(plain?.basics).toContain('1 egg');
    expect(plain?.steps.join(' ')).toContain('1 egg');
    expect(plain?.steps.join(' ')).not.toMatch(/water/);
    const typed = build('fritters', ['zucchini', 'corn', 'eggs']);
    expect(typed?.uses).toContain('eggs');
    expect(typed?.basics).not.toContain('1 egg');
  });

  it('sheet pan takes three leftovers', () => {
    expect(build('sheet-pan', ['carrots', 'sausage'])).toBeUndefined();
    expect(build('sheet-pan', ['carrots', 'sausage', 'potatoes'])).toBeDefined();
  });

  it('sheet pan says already-cooked vegetables need less time', () => {
    expect(build('sheet-pan', ['carrots', 'sausage', 'potatoes'])?.steps.join(' ')).toContain('less if they were already cooked');
  });

  it('potato-topped pie takes three leftovers including a typed sauce or gravy', () => {
    expect(build('potato-topped-pie', ['mashed potatoes', 'turkey', 'green beans'])).toBeUndefined();
    expect(build('potato-topped-pie', ['mashed potatoes', 'gravy'])).toBeUndefined();
    const pie = build('potato-topped-pie', ['mashed potatoes', 'turkey', 'gravy']);
    expect(pie).toBeDefined();
    expect(pie?.basics).not.toContain('broth or water');
  });

  it('open-face sandwiches need a meat', () => {
    expect(build('open-face', ['bread', 'gravy'])).toBeUndefined();
    expect(build('open-face', ['bread', 'gravy', 'turkey'])).toBeDefined();
  });

  it('has no snack plate', () => {
    expect(ARCHETYPES.map((archetype) => archetype.id)).not.toContain('snack-plate');
  });

  it('deals fewer pots rather than a dish under its minimum', () => {
    const deal = dealRemix(['tortillas', 'chicken'], 4, { random: seededRandom(1) });
    expect(deal.pots.map((pot) => pot.dish.id)).not.toContain('wraps');
  });

  it('states every archetype minimum in words', () => {
    for (const archetype of ARCHETYPES) expect(archetype.minimum.length, archetype.id).toBeGreaterThan(10);
  });
});

describe('brief C touch-ups', () => {
  it('keeps two warmed foods covered as "them", one as "it"', () => {
    const two = build('open-face', ['bread', 'gravy', 'turkey', 'mashed potatoes', 'green beans']);
    expect(two?.steps.join(' ')).toContain('the mashed potatoes and green beans, covered, until steaming, and keep them covered.');
    const one = build('open-face', ['bread', 'gravy', 'turkey', 'mashed potatoes']);
    expect(one?.steps.join(' ')).toContain('keep it covered.');
  });

  it('warms ground or sauced meat before it goes on a salad, and leaves sliced roast meat cold', () => {
    const taco = build('salad', ['lettuce', 'taco meat', 'cheddar']);
    expect(taco?.steps.some((step) => step.startsWith('Warm the taco meat') && step.includes('until steaming'))).toBe(true);
    expect(taco?.steps.join(' ')).not.toMatch(/taco meat[^.]*cold from the fridge/);
    const pork = build('salad', ['lettuce', 'pulled pork']);
    expect(pork?.steps.some((step) => step.startsWith('Warm the pulled pork'))).toBe(true);
    const roast = build('salad', ['lettuce', 'roast chicken']);
    expect(roast?.steps.join(' ')).toContain('the roast chicken on top, cold from the fridge');
    expect(roast?.steps.join(' ')).not.toMatch(/^Warm/m);
  });

  it('names a raw topping it claims', () => {
    const salad = build('salad', ['lettuce', 'avocado', 'chicken']);
    expect(salad?.steps.join(' ')).toContain('avocado');
  });
});

describe('plain names', () => {
  it('pours in the beaten eggs and simmers the sliced meat', () => {
    expect(build('scramble', ['eggs', 'ham'])?.steps.join(' ')).toContain('the beaten eggs');
    expect(build('frittata', ['eggs', 'ham'])?.steps.join(' ')).toContain('the beaten eggs');
    expect(build('smothered', ['roast chicken', 'gravy'])?.steps.join(' ')).toContain('the sliced roast chicken');
  });
});
