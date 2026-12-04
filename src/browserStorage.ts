import type { StorageLike } from './storage/storage';

/** Web storage can throw in private windows or when blocked; fall back to memory. */
export function resolveStorage(pick: () => Storage): StorageLike {
  try {
    const storage = pick();
    const probe = '__pantry_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    const map = new Map<string, string>();
    return {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    };
  }
}
