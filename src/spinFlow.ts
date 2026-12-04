/**
 * The decisions of one ingredient spin, apart from the DOM: search, load,
 * pick, and the usage count for the outcome. main.ts turns the outcome into
 * the reel, card or message; this module is what decides which one it is.
 */
import type { AnalyticsEvent } from './analytics';
import type { CandidateSearch } from './api/mealdb';
import { pickRecipe } from './core/scoring';
import type { MealDbStub, Recipe, ScoredRecipe } from './types';

export type SpinOutcome =
  | { kind: 'pick'; pick: ScoredRecipe; failedIngredients: readonly string[] }
  /** Every candidate for these ingredients has been shown. */
  | { kind: 'exhausted' }
  /** Candidates were found but none of their details loaded. */
  | { kind: 'empty' }
  /** The searches worked and found nothing. */
  | { kind: 'nothing-found' }
  /** Every search failed: the service is unreachable. */
  | { kind: 'unreachable' };

export interface SpinDeps {
  search(ingredients: readonly string[]): Promise<CandidateSearch>;
  load(stubs: readonly MealDbStub[]): Promise<Recipe[]>;
  seen(): ReadonlySet<string>;
  /** Called once candidates are known, so the reel can show them while details load. */
  onCandidates(stubs: readonly MealDbStub[]): void;
  track(name: AnalyticsEvent): void;
}

/** Run a spin for parsed, non-empty ingredients. Errors propagate to the caller, uncounted. */
export async function runSpin(ingredients: readonly string[], vibe: string, deps: SpinDeps): Promise<SpinOutcome> {
  const search = await deps.search(ingredients);
  if (search.candidates.length === 0) {
    return search.failedIngredients.length === ingredients.length ? { kind: 'unreachable' } : { kind: 'nothing-found' };
  }
  deps.onCandidates(search.candidates);

  const recipes = await deps.load(search.candidates);
  const result = pickRecipe(recipes, ingredients, vibe, deps.seen());
  switch (result.kind) {
    case 'pick':
      deps.track('spin');
      return { kind: 'pick', pick: result.pick, failedIngredients: search.failedIngredients };
    case 'exhausted':
      deps.track('exhausted');
      return result;
    case 'empty':
      return result;
  }
}
