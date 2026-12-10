import { readArray, writeJson, type StorageLike } from './storage';

/** The last list of leftovers typed into Leftover Roulette. New in 2.2. */
export const LEFTOVERS_KEY = 'pantryRouletteLeftovers';
export const LEFTOVERS_CAP = 12;
/** Remix dish ids dealt before, oldest first, so the next deal can prefer new dishes. */
export const POTS_DEALT_KEY = 'pantryRoulettePotsDealt';
export const POTS_DEALT_CAP = 24;

export interface LeftoverStore {
  /** The last list typed, or [] if there is none or it is unreadable. */
  labels(): string[];
  saveLabels(labels: readonly string[]): void;
  /** Dish ids dealt in remix rounds, oldest first. */
  dealt(): string[];
  addDealt(ids: readonly string[]): void;
}

const strings = (storage: StorageLike, key: string): string[] =>
  readArray(storage, key).filter((value): value is string => typeof value === 'string');

/** A round is never stored: only the list typed and which dishes came up. */
export function createLeftoverStore(storage: StorageLike): LeftoverStore {
  const dealt = () => strings(storage, POTS_DEALT_KEY).slice(-POTS_DEALT_CAP);
  return {
    labels: () => strings(storage, LEFTOVERS_KEY).slice(0, LEFTOVERS_CAP),
    saveLabels: (labels) => writeJson(storage, LEFTOVERS_KEY, labels.slice(0, LEFTOVERS_CAP)),
    dealt,
    addDealt: (ids) => writeJson(storage, POTS_DEALT_KEY, [...dealt(), ...ids].slice(-POTS_DEALT_CAP)),
  };
}
