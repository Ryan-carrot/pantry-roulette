import { describe, expect, it } from 'vitest';
import { createFavouritesStore, FAVOURITES_KEY } from '../src/storage/favourites';
import { toRecipe } from '../src/storage/recipeCodec';
import { SLOPPY_JOES } from './fixtures/stepLabels';
import { createMemoryStorage } from './helpers/memoryStorage';

/** The reported recipe as 2.1.0 stored it: every raw line a step, "1..." as its description. */
const brokenSloppyJoes = {
  id: '52995',
  name: 'BBQ Pork Sloppy Joes',
  ingredients: ['pork'],
  measurements: ['10 oz'],
  steps: SLOPPY_JOES.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0),
  instructions: SLOPPY_JOES,
  description: '1...',
  image: null,
  category: 'Pork',
  area: 'American',
  source: null,
  cookTime: 'over-60',
};

describe('toRecipe cleans stored steps on read', () => {
  it('reads a stored recipe with label steps back clean', () => {
    expect(brokenSloppyJoes.steps).toHaveLength(12);
    const recipe = toRecipe(brokenSloppyJoes);
    expect(recipe?.steps).toHaveLength(6);
    expect(recipe?.steps.some((step) => /^\d+$/.test(step))).toBe(false);
  });

  it('re-derives description and cook time when cleaning changed the steps', () => {
    const recipe = toRecipe(brokenSloppyJoes);
    expect(recipe?.description).toMatch(/^Preheat oven to 450 degrees\./);
    expect(recipe?.cookTime).toBe('30-60');
  });

  it('keeps the raw instructions', () => {
    expect(toRecipe(brokenSloppyJoes)?.instructions).toBe(SLOPPY_JOES);
  });

  it('leaves a clean recipe exactly as stored', () => {
    const clean = { ...brokenSloppyJoes, steps: ['Mix.', 'Bake.'], instructions: 'Mix.\nBake.', description: 'Stored text', cookTime: null };
    const recipe = toRecipe(clean);
    expect(recipe?.steps).toEqual(['Mix.', 'Bake.']);
    expect(recipe?.description).toBe('Stored text');
    expect(recipe?.cookTime).toBeNull();
  });

  it('heals a saved favourite', () => {
    const storage = createMemoryStorage({ [FAVOURITES_KEY]: JSON.stringify([brokenSloppyJoes]) });
    const [favourite] = createFavouritesStore(storage).list();
    expect(favourite?.steps).toHaveLength(6);
    expect(favourite?.description).toMatch(/^Preheat/);
  });
});
