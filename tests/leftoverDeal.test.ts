import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POT_COUNTS, classify, dealRemix, dealServe, familyOf, possibleDishes, type RemixPot } from '../src/core/leftovers';
import { EVERYDAY_FRIDGES, SWEEP_FRIDGES } from './fixtures/leftoverFridges';
import { seededRandom } from './helpers/seededRandom';

const THANKSGIVING = ['roast turkey', 'mashed potatoes', 'bacon', 'gravy', 'green beans'];
const ids = (pots: readonly RemixPot[]) => pots.map((pot) => pot.dish.id);
/** How many pots a fridge can fill: one per family of the dishes it can make. */
const families = (labels: readonly string[]) => new Set(possibleDishes(labels).map((dish) => familyOf(dish.id)));

/** The model takes its randomness from the caller. Nothing here may reach Math.random. */
beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(() => {
    throw new Error('Math.random called');
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('dealServe', () => {
  const labels = ['cold rice', 'two eggs', 'gravy', 'lasagna', 'half a tub of quark'];

  it('deals one pot per label, every label once', () => {
    const pots = dealServe(labels, { random: seededRandom(1) });
    expect(pots).toHaveLength(labels.length);
    expect(pots.map((pot) => pot.label).sort()).toEqual([...labels].sort());
    for (const pot of pots) {
      expect(pot).toEqual({ kind: 'serve', label: pot.label, display: classify(pot.label).display });
    }
  });

  it('gives the same order for the same seed, and shuffles across seeds', () => {
    const order = (seed: number) => dealServe(labels, { random: seededRandom(seed) }).map((pot) => pot.label);
    expect(order(7)).toEqual(order(7));
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => order(seed).join('|')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('deals nothing for fewer than two labels', () => {
    expect(dealServe([], { random: seededRandom(1) })).toEqual([]);
    expect(dealServe(['rice'], { random: seededRandom(1) })).toEqual([]);
    expect(dealServe(['rice', 'eggs'], { random: seededRandom(1) })).toHaveLength(2);
  });
});

describe('dealRemix', () => {
  it('deals the same pots for the same labels, count, seed and history', () => {
    const deal = () => dealRemix(THANKSGIVING, 4, { random: seededRandom(42), history: ['hash', 'soup'] });
    expect(deal()).toEqual(deal());
  });

  it('wraps each dish in a remix pot with the dish shape', () => {
    const { pots } = dealRemix(THANKSGIVING, 3, { random: seededRandom(3) });
    expect(pots).toHaveLength(3);
    for (const pot of pots) {
      expect(pot.kind).toBe('remix');
      expect(Object.keys(pot.dish).sort()).toEqual(['basics', 'blurb', 'id', 'minutes', 'name', 'steps', 'uses']);
    }
    expect(new Set(ids(pots)).size).toBe(3);
  });

  it('returns finished dishes as they are, and lists what no pot used', () => {
    const labels = ['lasagna', 'chili', 'cold rice', 'cheddar', 'half a tub of quark'];
    const deal = dealRemix(labels, 3, { random: seededRandom(5) });
    expect(deal.asIs).toEqual(['lasagna']);
    const used = new Set(deal.pots.flatMap((pot) => pot.dish.uses));
    expect(used.has('lasagna')).toBe(false);
    expect(deal.unused).toContain('half a tub of quark');
    expect(deal.unused).not.toContain('lasagna');
    expect([...used, ...deal.unused, ...deal.asIs].sort()).toEqual([...labels].sort());
  });

  it('honors 3, 4 and 5, and clamps anything else into that range', () => {
    for (const count of POT_COUNTS) {
      expect(dealRemix(THANKSGIVING, count, { random: seededRandom(count) }).pots).toHaveLength(count);
    }
    expect(dealRemix(THANKSGIVING, 1, { random: seededRandom(1) }).pots).toHaveLength(3);
    expect(dealRemix(THANKSGIVING, 9, { random: seededRandom(1) }).pots).toHaveLength(5);
    expect(dealRemix(THANKSGIVING, Number.NaN, { random: seededRandom(1) }).pots).toHaveLength(4);
  });

  it('deals dishes that are not in the history first', () => {
    const all = possibleDishes(THANKSGIVING).map((dish) => dish.id);
    expect(all.length).toBeGreaterThanOrEqual(8);
    for (let seed = 1; seed <= 20; seed++) {
      const first = ids(dealRemix(THANKSGIVING, 4, { random: seededRandom(seed) }).pots);
      const second = ids(dealRemix(THANKSGIVING, 4, { random: seededRandom(seed + 100), history: first }).pots);
      const freshFamilies = new Set(all.filter((id) => !first.includes(id)).map(familyOf));
      // every family with an undealt dish is used before any dish comes back
      expect(second.filter((id) => first.includes(id)), `seed ${seed}`).toHaveLength(Math.max(0, 4 - freshFamilies.size));
    }
  });

  it('fills from the least recently dealt when every dish is in the history', () => {
    const all = possibleDishes(THANKSGIVING).map((dish) => dish.id);
    const history = [...all].reverse(); // oldest first, so the last few of `all` are the oldest
    const dealt = ids(dealRemix(THANKSGIVING, 3, { random: seededRandom(11), history }).pots);
    const oldestPerFamily: string[] = [];
    for (const id of history) {
      if (!oldestPerFamily.some((taken) => familyOf(taken) === familyOf(id))) oldestPerFamily.push(id);
    }
    expect(dealt.sort()).toEqual(oldestPerFamily.slice(0, 3).sort());
  });

  it('keeps dealing 5 across 50 deals with the history carried forward', () => {
    expect(families(THANKSGIVING).size).toBeGreaterThanOrEqual(5);
    let history: string[] = [];
    for (let seed = 1; seed <= 50; seed++) {
      const dealt = ids(dealRemix(THANKSGIVING, 5, { random: seededRandom(seed), history }).pots);
      expect(dealt, `deal ${seed}`).toHaveLength(5);
      expect(new Set(dealt).size).toBe(5);
      history = [...history, ...dealt].slice(-24);
    }
  });

  it('deals fewer only when the fridge cannot make more', () => {
    for (const labels of EVERYDAY_FRIDGES) {
      expect(dealRemix(labels, 5, { random: seededRandom(1) }).pots).toHaveLength(Math.min(5, families(labels).size));
    }
  });

  it('deals at most one dish from each family', () => {
    for (const labels of SWEEP_FRIDGES) {
      for (let seed = 1; seed <= 20; seed++) {
        const dealt = ids(dealRemix(labels, 5, { random: seededRandom(seed) }).pots).map(familyOf);
        expect(new Set(dealt).size, `[${labels.join(', ')}] seed ${seed}`).toBe(dealt.length);
      }
    }
  });

  it('never deals yogurt bowls and trifle together', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const dealt = ids(dealRemix(['strawberries', 'yogurt', 'gravy', 'cake'], 4, { random: seededRandom(seed) }).pots);
      expect(dealt.includes('yogurt-bowls') && dealt.includes('trifle'), `seed ${seed}`).toBe(false);
    }
  });

  it('costs no sweep fridge its fourth pot through families, except the one recorded in DECISIONS', () => {
    // since the brief A3 minimums, two fridges have 4 dishes in 3 families: hash and potato
    // cakes in one, stir-fry and noodles in the other, so each deals 3
    const known = ['ham, stuffing, cranberry sauce, rolls, sweet potatoes', 'chicken stock, carrots, celery, noodles'];
    const short = SWEEP_FRIDGES.filter((labels) => possibleDishes(labels).length >= 4 && families(labels).size < 4).map((labels) => labels.join(', '));
    expect(short).toEqual(known);
  });

  it('lets a dish claim a single leftover only when that is all there is', () => {
    const { pots } = dealRemix(['cold rice'], 3, { random: seededRandom(1) });
    expect(pots.length).toBeGreaterThan(0);
    for (const pot of pots) expect(pot.dish.uses).toEqual(['cold rice']);
    for (const dish of possibleDishes(['cold rice', 'half a tub of quark', 'lasagna'])) {
      expect(dish.uses).toEqual(['cold rice']);
    }
  });

  it('deals nothing when nothing typed can be cooked', () => {
    expect(dealRemix([], 4, { random: seededRandom(1) })).toEqual({ pots: [], unused: [], asIs: [] });
    expect(dealRemix(['lasagna', 'quark'], 4, { random: seededRandom(1) })).toEqual({
      pots: [],
      unused: ['quark'],
      asIs: ['lasagna'],
    });
  });
});
