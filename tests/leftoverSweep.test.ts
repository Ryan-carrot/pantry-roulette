import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUCKET_BY_FORM, POT_COUNTS, classify, dealRemix, possibleDishes } from '../src/core/leftovers';
import { ARCHETYPES, acceptedForms } from '../src/core/leftovers/archetypes';
import { REGRESSION_FRIDGES, SWEEP_FRIDGES } from './fixtures/leftoverFridges';
import { HEAT_WORDS, copyProblems, dishProblems, hasPhrase } from './helpers/dishChecks';
import { seededRandom } from './helpers/seededRandom';

const SEEDS = 100;

describe('sweep', () => {
  it(`keeps every rule across ${SWEEP_FRIDGES.length} fridges and ${SEEDS} seeds each`, () => {
    expect(SWEEP_FRIDGES.length).toBeGreaterThanOrEqual(20);
    const started = performance.now();
    const problems: string[] = [];
    /* a fridge always builds the same dish from the same archetype, so check each one once */
    const checked = new Set<string>();
    let dishes = 0;
    for (const labels of SWEEP_FRIDGES) {
      let history: string[] = [];
      for (let seed = 1; seed <= SEEDS; seed++) {
        const count = POT_COUNTS[seed % POT_COUNTS.length] ?? 4;
        const deal = dealRemix(labels, count, { random: seededRandom(seed), history });
        const used = deal.pots.flatMap((pot) => pot.dish.uses);
        const everyLabel = [...new Set(used), ...deal.unused, ...deal.asIs].sort();
        if (everyLabel.join('|') !== [...labels].sort().join('|')) problems.push(`[${labels.join(', ')}] seed ${seed}: labels not accounted for`);
        for (const pot of deal.pots) {
          dishes++;
          const key = `${labels.join('|')}#${JSON.stringify(pot.dish)}`;
          if (checked.has(key)) continue;
          checked.add(key);
          problems.push(...dishProblems(pot.dish, labels));
        }
        history = [...history, ...deal.pots.map((pot) => pot.dish.id)].slice(-24);
      }
    }
    const elapsed = performance.now() - started;
    expect([...new Set(problems)]).toEqual([]);
    expect(dishes).toBeGreaterThan(SWEEP_FRIDGES.length * SEEDS);
    expect(elapsed).toBeLessThan(2000);
  });

  it('keeps every rule for every dish each sweep fridge can make', () => {
    const problems = SWEEP_FRIDGES.flatMap((labels) => possibleDishes(labels).flatMap((dish) => dishProblems(dish, labels)));
    expect(problems).toEqual([]);
  });
});

describe('archetype table', () => {
  it('has unique ids and clean blurbs', () => {
    const ids = ARCHETYPES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const archetype of ARCHETYPES) expect(copyProblems(archetype.blurb, []), archetype.id).toEqual([]);
  });

  it('never lets a sweet item into a savory dish, or a savory one into a sweet dish', () => {
    for (const archetype of ARCHETYPES) {
      const buckets = acceptedForms(archetype).map((form) => BUCKET_BY_FORM[form]);
      if (archetype.taste === 'savory') expect(buckets, archetype.id).not.toContain('sweet');
      else for (const bucket of ['protein', 'veg', 'sauce', 'stock', 'herb']) expect(buckets, archetype.id).not.toContain(bucket);
    }
  });

  it('matches the compatibility table in docs/LEFTOVERS.md', () => {
    const doc = readFileSync(resolve(process.cwd(), 'docs/LEFTOVERS.md'), 'utf8');
    for (const archetype of ARCHETYPES) {
      const row = doc.split('\n').find((line) => line.startsWith(`| \`${archetype.id}\` |`));
      expect(row, archetype.id).toBeDefined();
      const cells = (row ?? '').split('|').map((cell) => cell.trim());
      const forms = cells[3]?.split(',').map((form) => form.trim()) ?? [];
      expect(forms.sort(), archetype.id).toEqual([...acceptedForms(archetype)].sort());
      expect(cells[4], `${archetype.id} minimum`).toBe(archetype.minimum);
      expect(cells[5], `${archetype.id} family`).toBe(archetype.family ?? 'none');
    }
  });
});

describe('named regressions', () => {
  const deals = (labels: readonly string[]) =>
    Array.from({ length: 50 }, (_, i) => dealRemix(labels, 4, { random: seededRandom(i + 1) }));
  const sweetDish = (id: string) => ARCHETYPES.find((a) => a.id === id)?.taste === 'sweet';

  it('strawberries, yogurt, gravy, cake: no dish combines the gravy with a sweet item', () => {
    const labels = REGRESSION_FRIDGES.sweetAndGravy;
    for (const dish of possibleDishes(labels)) {
      const sweet = dish.uses.some((use) => classify(use).bucket === 'sweet');
      expect(sweet && dish.uses.includes('gravy'), dish.id).toBe(false);
    }
    expect(possibleDishes(labels).length).toBeGreaterThan(0);
  });

  it('pizza, salad, ranch dressing: pizza comes back as it is and no dish cooks the salad', () => {
    const labels = REGRESSION_FRIDGES.pizzaAndSalad;
    for (const deal of deals(labels)) expect(deal.asIs).toEqual(['pizza']);
    for (const dish of possibleDishes(labels)) {
      for (const step of dish.steps) {
        if (hasPhrase(step, 'salad')) expect(HEAT_WORDS.test(step), step).toBe(false);
      }
    }
  });

  it('ice cream, pasta, chicken: ice cream is in no savory dish', () => {
    for (const dish of possibleDishes(REGRESSION_FRIDGES.iceCream)) {
      if (dish.uses.includes('ice cream')) expect(sweetDish(dish.id), dish.id).toBe(true);
    }
    expect(possibleDishes(REGRESSION_FRIDGES.iceCream).length).toBeGreaterThan(0);
  });

  it('crab, ginger, lime, rice: nothing says prawns or garlic', () => {
    const output = JSON.stringify([deals(REGRESSION_FRIDGES.crab), possibleDishes(REGRESSION_FRIDGES.crab)]);
    expect(output).not.toMatch(/prawn|garlic/i);
    expect(possibleDishes(REGRESSION_FRIDGES.crab).some((dish) => dish.uses.includes('crab'))).toBe(true);
  });

  it('lasagna, chili, pizza, meatloaf, tuna casserole: the finished dishes come back as they are and nothing says fish', () => {
    const labels = REGRESSION_FRIDGES.finishedDishes;
    for (const deal of deals(labels)) expect(deal.asIs).toEqual(['lasagna', 'pizza', 'tuna casserole']);
    const output = JSON.stringify([deals(labels), possibleDishes(labels)]);
    expect(output).not.toMatch(/fish/i);
  });

  it('bread, cheddar: a dish that tells you to use the cheddar claims it', () => {
    const dishes = possibleDishes(REGRESSION_FRIDGES.breadAndCheddar);
    expect(dishes.length).toBeGreaterThan(0);
    for (const dish of dishes) {
      if (dish.steps.some((step) => hasPhrase(step, 'cheddar'))) expect(dish.uses, dish.id).toContain('cheddar');
      expect(dish.steps.join(' '), dish.id).not.toMatch(/\bcheese\b/i);
    }
  });
});
