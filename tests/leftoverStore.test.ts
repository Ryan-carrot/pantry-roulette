import { describe, expect, it } from 'vitest';
import {
  LEFTOVERS_CAP,
  LEFTOVERS_KEY,
  POTS_DEALT_CAP,
  POTS_DEALT_KEY,
  createLeftoverStore,
} from '../src/storage/leftovers';
import { createMemoryStorage } from './helpers/memoryStorage';

describe('leftover store', () => {
  it('uses the namespaced keys', () => {
    expect(LEFTOVERS_KEY).toBe('pantryRouletteLeftovers');
    expect(POTS_DEALT_KEY).toBe('pantryRoulettePotsDealt');
  });

  it('starts empty', () => {
    const store = createLeftoverStore(createMemoryStorage());
    expect(store.labels()).toEqual([]);
    expect(store.dealt()).toEqual([]);
  });

  it('saves the last list typed and reads it back, capped at 12', () => {
    const storage = createMemoryStorage();
    const store = createLeftoverStore(storage);
    store.saveLabels(['cold rice', 'two eggs']);
    expect(createLeftoverStore(storage).labels()).toEqual(['cold rice', 'two eggs']);
    store.saveLabels(Array.from({ length: 15 }, (_, i) => `item ${i}`));
    expect(store.labels()).toHaveLength(LEFTOVERS_CAP);
  });

  it('keeps dealt dish ids oldest first, newest 24', () => {
    const store = createLeftoverStore(createMemoryStorage());
    store.addDealt(['hash', 'soup']);
    store.addDealt(['curry']);
    expect(store.dealt()).toEqual(['hash', 'soup', 'curry']);
    store.addDealt(Array.from({ length: 30 }, (_, i) => `dish-${i}`));
    expect(store.dealt()).toHaveLength(POTS_DEALT_CAP);
    expect(store.dealt().at(-1)).toBe('dish-29');
  });

  it.each([
    ['not JSON', '{oops'],
    ['an object', '{"a":1}'],
    ['a number', '42'],
    ['null', 'null'],
  ])('reads a corrupted value (%s) as empty', (_name, raw) => {
    const store = createLeftoverStore(createMemoryStorage({ [LEFTOVERS_KEY]: raw, [POTS_DEALT_KEY]: raw }));
    expect(store.labels()).toEqual([]);
    expect(store.dealt()).toEqual([]);
  });

  it('drops entries that are not strings, and caps an oversized stored list', () => {
    const raw = JSON.stringify(['rice', 3, null, 'eggs', ...Array.from({ length: 20 }, (_, i) => `x${i}`)]);
    const store = createLeftoverStore(createMemoryStorage({ [LEFTOVERS_KEY]: raw }));
    expect(store.labels().slice(0, 2)).toEqual(['rice', 'eggs']);
    expect(store.labels()).toHaveLength(LEFTOVERS_CAP);
  });

  it('does not throw when storage is blocked', () => {
    const blocked = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    const store = createLeftoverStore(blocked);
    expect(() => store.saveLabels(['rice'])).not.toThrow();
    expect(() => store.addDealt(['hash'])).not.toThrow();
    expect(store.labels()).toEqual([]);
  });
});
