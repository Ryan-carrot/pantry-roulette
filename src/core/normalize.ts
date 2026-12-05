import type { MealDbMeal, Recipe } from '../types';
import { estimateCookTime } from './cookTime';
import { cleanSteps, describeSteps } from './steps';

const MAX_INGREDIENT_SLOTS = 20;

function orNull(value: string | null | undefined): string | null {
  return value ? value : null;
}

/** Convert a raw TheMealDB `lookup.php` meal into a Recipe. Pure. */
export function normalizeMeal(meal: MealDbMeal): Recipe {
  const ingredients: string[] = [];
  const measurements: string[] = [];

  for (let i = 1; i <= MAX_INGREDIENT_SLOTS; i++) {
    const ingredient = meal[`strIngredient${i}`];
    if (!ingredient || ingredient.trim() === '') continue;
    const measure = meal[`strMeasure${i}`];
    ingredients.push(ingredient.trim().toLowerCase());
    measurements.push(measure ? measure.trim() : '');
  }

  // The raw text stays as it came; only the steps drop TheMealDB's step labels.
  const instructions = meal.strInstructions ?? '';
  const steps = cleanSteps(instructions.split(/\r?\n/));
  const description = describeSteps(steps);

  return {
    id: meal.idMeal,
    name: meal.strMeal,
    ingredients,
    measurements,
    steps,
    instructions,
    description,
    image: orNull(meal.strMealThumb),
    category: orNull(meal.strCategory),
    area: orNull(meal.strArea),
    source: orNull(meal.strSource),
    cookTime: estimateCookTime(instructions, steps),
  };
}
