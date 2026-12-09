/**
 * Deal the pots. Pure: every bit of chance comes from the `random` the caller
 * passes in, so the same arguments always give the same deal.
 */
import { ARCHETYPES, familyOf, type Archetype, type Picks } from './archetypes';
import { classify, isUsable, roleOf } from './classify';
import type { Dish, Item, RemixDeal, RemixPot, ServePot } from './types';

export const POT_COUNTS = [3, 4, 5] as const;
const MIN_POTS = 3;
const MAX_POTS = 5;
const DEFAULT_POTS = 4;

export interface DealOptions {
  /** A Math.random stand-in. The page passes Math.random; tests pass a seeded one. */
  readonly random: () => number;
}

export interface RemixOptions extends DealOptions {
  /** Dish ids dealt before, oldest first. */
  readonly history?: readonly string[];
}

/** Fisher-Yates on a copy. */
export function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const swap = out[i] as T;
    out[i] = out[j] as T;
    out[j] = swap;
  }
  return out;
}

/** Serve mode: one pot per leftover, in shuffled order. Fewer than two leftovers is no game. */
export function dealServe(labels: readonly string[], { random }: DealOptions): ServePot[] {
  if (labels.length < 2) return [];
  return shuffle(labels, random).map((label) => ({ kind: 'serve', label, display: classify(label).display }));
}

/** Fill an archetype's slots from the fridge in typed order. Null when it cannot be made. */
function build(archetype: Archetype, usable: readonly Item[]): Dish | null {
  const taken = new Set<Item>();
  const bySlot = new Map<string, Item[]>();
  for (const slot of archetype.slots) {
    const got: Item[] = [];
    for (const item of usable) {
      if (got.length >= (slot.max ?? 1)) break;
      if (taken.has(item) || (slot.ingredientOnly && item.kind === 'dish')) continue;
      if (slot.rejects?.test(item.display)) continue;
      if (slot.only && !slot.only.test(item.display)) continue;
      if (!slot.accepts.includes(roleOf(item))) continue;
      got.push(item);
      taken.add(item);
    }
    if (slot.required && got.length === 0) return null;
    bySlot.set(slot.name, got);
  }
  if (archetype.needsOneOf && !archetype.needsOneOf.some((name) => (bySlot.get(name)?.length ?? 0) > 0)) return null;
  /* a dish is a combination: one leftover alone is only a dish when it is all there is */
  if (taken.size < Math.min(2, usable.length)) return null;

  if (archetype.minUses !== undefined && taken.size < archetype.minUses) return null;

  const picks: Picks = {
    of: (...names) => names.flatMap((name) => bySlot.get(name) ?? []),
    count: () => taken.size,
    one: (name) => bySlot.get(name)?.[0],
    need(name) {
      const item = bySlot.get(name)?.[0];
      if (!item) throw new Error(`${archetype.id}: slot "${name}" is empty`);
      return item;
    },
  };
  if (archetype.isMeal && !archetype.isMeal(picks)) return null;
  const written = archetype.write(picks);
  return {
    id: archetype.id,
    name: written.name,
    blurb: archetype.blurb,
    minutes: archetype.minutes,
    basics: written.basics,
    steps: written.steps.filter((step): step is string => typeof step === 'string' && step !== ''),
    uses: usable.filter((item) => taken.has(item)).map((item) => item.label),
  };
}

/** Every dish this fridge can make, one per archetype, in archetype order. */
export function possibleDishes(labels: readonly string[]): Dish[] {
  const usable = labels.map(classify).filter(isUsable);
  if (usable.length === 0) return [];
  return ARCHETYPES.map((archetype) => build(archetype, usable)).filter((dish): dish is Dish => dish !== null);
}

function potCount(count: number): number {
  if (!Number.isFinite(count)) return DEFAULT_POTS;
  return Math.min(MAX_POTS, Math.max(MIN_POTS, Math.round(count)));
}

/**
 * Remix mode: deal `count` different dishes (clamped to 3 to 5).
 *
 * Dishes not in the history go first, best fit first (the ones that use the
 * most of the fridge; the shuffle breaks ties). Then the rest, least recently
 * dealt first. At most one dish comes from each family, so near twins never
 * share a deal. Fewer pots come back only when the fridge cannot make more.
 * The pots are shuffled at the end, so their order says nothing about fit.
 */
export function dealRemix(labels: readonly string[], count: number, { random, history = [] }: RemixOptions): RemixDeal {
  const items = labels.map(classify);
  const asIs = items.filter((item) => item.kind === 'dish' && item.actsAs === undefined).map((item) => item.label);
  const dishes = possibleDishes(labels);

  const lastDealt = new Map<string, number>();
  history.forEach((id, index) => lastDealt.set(id, index));
  const fresh = shuffle(dishes.filter((dish) => !lastDealt.has(dish.id)), random).sort((a, b) => b.uses.length - a.uses.length);
  const stale = shuffle(dishes.filter((dish) => lastDealt.has(dish.id)), random).sort(
    (a, b) => (lastDealt.get(a.id) ?? 0) - (lastDealt.get(b.id) ?? 0),
  );
  const wanted = potCount(count);
  const picked: Dish[] = [];
  const families = new Set<string>();
  for (const dish of [...fresh, ...stale]) {
    if (picked.length === wanted) break;
    const family = familyOf(dish.id);
    if (families.has(family)) continue;
    families.add(family);
    picked.push(dish);
  }
  const pots: RemixPot[] = shuffle(picked, random).map((dish) => ({ kind: 'remix', dish }));

  const used = new Set(picked.flatMap((dish) => dish.uses));
  return {
    pots,
    unused: labels.filter((label) => !used.has(label) && !asIs.includes(label)),
    asIs,
  };
}
