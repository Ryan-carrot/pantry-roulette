import { describe, expect, it, vi } from 'vitest';
import type { CandidateSearch } from '../src/api/mealdb';
import { runSpin, type SpinDeps } from '../src/spinFlow';
import type { MealDbStub, Recipe } from '../src/types';

function recipe(id: string, ingredients: string[]): Recipe {
  return {
    id,
    name: `Recipe ${id}`,
    ingredients,
    measurements: ingredients.map(() => ''),
    steps: ['Cook it.'],
    instructions: 'Cook it.',
    description: 'Cook it.',
    image: null,
    category: null,
    area: null,
    source: null,
    cookTime: null,
  };
}

const stub = (r: Recipe): MealDbStub => ({ idMeal: r.id ?? '', strMeal: r.name, strMealThumb: null });

function deps(overrides: Partial<Omit<SpinDeps, 'track'>> & { recipes?: Recipe[]; failed?: string[] } = {}) {
  const recipes = overrides.recipes ?? [recipe('1', ['eggs']), recipe('2', ['eggs', 'butter'])];
  const search: CandidateSearch = { candidates: recipes.map(stub), failedIngredients: overrides.failed ?? [] };
  const track = vi.fn();
  const base: SpinDeps = {
    search: () => Promise.resolve(search),
    load: () => Promise.resolve(recipes),
    seen: () => new Set<string>(),
    onCandidates: vi.fn(),
    track,
  };
  return { ...base, ...overrides, track };
}

describe('runSpin', () => {
  it('returns the pick and counts one spin, by name only', async () => {
    const d = deps();
    const outcome = await runSpin(['eggs', 'butter'], 'comfort', d);
    expect(outcome.kind).toBe('pick');
    expect(d.track).toHaveBeenCalledTimes(1);
    expect(d.track).toHaveBeenCalledWith('spin');
  });

  it('feeds the reel with the candidates before loading details', async () => {
    const d = deps();
    await runSpin(['eggs'], 'comfort', d);
    expect(d.onCandidates).toHaveBeenCalledTimes(1);
  });

  it('passes on the ingredients whose search failed', async () => {
    const d = deps({ failed: ['olivee oil'] });
    const outcome = await runSpin(['eggs', 'olivee oil'], 'comfort', d);
    expect(outcome.kind === 'pick' && outcome.failedIngredients).toEqual(['olivee oil']);
  });

  it('counts exhausted, not spin, when every candidate has been seen', async () => {
    const d = deps({ seen: () => new Set(['1', '2']) });
    const outcome = await runSpin(['eggs'], 'comfort', d);
    expect(outcome.kind).toBe('exhausted');
    expect(d.track.mock.calls).toEqual([['exhausted']]);
  });

  it('counts nothing when no recipe could be loaded', async () => {
    const d = deps({ load: () => Promise.resolve([]) });
    expect((await runSpin(['eggs'], 'comfort', d)).kind).toBe('empty');
    expect(d.track).not.toHaveBeenCalled();
  });

  it('counts nothing when nothing was found', async () => {
    const d = deps({ recipes: [] });
    expect((await runSpin(['eggs'], 'comfort', d)).kind).toBe('nothing-found');
    expect(d.track).not.toHaveBeenCalled();
  });

  it('counts nothing when every search failed', async () => {
    const d = deps({ recipes: [], failed: ['eggs'] });
    expect((await runSpin(['eggs'], 'comfort', d)).kind).toBe('unreachable');
    expect(d.track).not.toHaveBeenCalled();
  });

  it('counts nothing when the spin throws', async () => {
    const d = deps({ load: () => Promise.reject(new Error('offline')) });
    await expect(runSpin(['eggs'], 'comfort', d)).rejects.toThrow('offline');
    expect(d.track).not.toHaveBeenCalled();
  });
});
