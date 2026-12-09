import { describe, expect, it } from 'vitest';
import { MAX_LABELS, MAX_LABEL_LENGTH, parseLeftovers } from '../src/core/leftovers';

describe('parseLeftovers', () => {
  it('splits on commas, semicolons and newlines, trims, collapses spaces and lowercases', () => {
    expect(parseLeftovers(' Cold  Rice, two EGGS;\nwilted   spinach \r\n soy sauce')).toEqual({
      labels: ['cold rice', 'two eggs', 'wilted spinach', 'soy sauce'],
      dropped: 0,
    });
  });

  it('skips empty parts', () => {
    expect(parseLeftovers(',, ;\n\n rice ,,')).toEqual({ labels: ['rice'], dropped: 0 });
    expect(parseLeftovers('')).toEqual({ labels: [], dropped: 0 });
    expect(parseLeftovers('  \n ')).toEqual({ labels: [], dropped: 0 });
  });

  it(`cuts each label to ${MAX_LABEL_LENGTH} characters`, () => {
    const [label] = parseLeftovers(`${'a'.repeat(45)} bcdefgh`).labels;
    expect(label).toBe(`${'a'.repeat(45)} bc`);
    expect(label).toHaveLength(MAX_LABEL_LENGTH);
  });

  it('drops a trailing space left by the cut', () => {
    const [label] = parseLeftovers(`${'a'.repeat(MAX_LABEL_LENGTH - 1)} tail`).labels;
    expect(label).toBe('a'.repeat(MAX_LABEL_LENGTH - 1));
  });

  it('drops duplicates, keeping the first, and does not count them as dropped', () => {
    expect(parseLeftovers('Rice, eggs, RICE, rice ')).toEqual({ labels: ['rice', 'eggs'], dropped: 0 });
  });

  it(`keeps the first ${MAX_LABELS} and reports how many the cap cut`, () => {
    const items = Array.from({ length: 15 }, (_, i) => `item ${i + 1}`);
    const parsed = parseLeftovers(items.join(', '));
    expect(parsed.labels).toEqual(items.slice(0, MAX_LABELS));
    expect(parsed.dropped).toBe(3);
  });

  it('does not count a duplicate past the cap as dropped', () => {
    const items = Array.from({ length: 12 }, (_, i) => `item ${i + 1}`);
    expect(parseLeftovers([...items, 'item 1', 'item 13'].join(',')).dropped).toBe(1);
  });
});
