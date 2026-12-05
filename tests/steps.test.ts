import { describe, expect, it } from 'vitest';
import { cleanSteps, describeSteps } from '../src/core/steps';
import {
  BARE_NUMBER_DOT,
  LABEL_ALONE_LOWER,
  LABEL_ALONE_TITLE,
  LABEL_ALONE_UPPER,
  LABEL_PREFIX,
  NUMBER_DOT_TAB_PREFIX,
  NUMBER_IN_SENTENCE,
  NUMBER_PAREN_PREFIX,
  SLOPPY_JOES,
  SYMBOL_ONLY,
} from './fixtures/stepLabels';

const lines = (text: string) => text.split(/\r?\n/);

describe('cleanSteps, one fixture per census format', () => {
  it('drops a bare number on its own line (BBQ Pork Sloppy Joes)', () => {
    const steps = cleanSteps(lines(SLOPPY_JOES));
    expect(steps).toHaveLength(6);
    expect(steps[0]).toMatch(/^Preheat oven to 450 degrees\./);
    expect(steps.some((step) => /^\d+$/.test(step))).toBe(false);
  });

  it('drops a bare number with a full stop', () => {
    expect(cleanSteps(BARE_NUMBER_DOT)).toEqual([BARE_NUMBER_DOT[0], BARE_NUMBER_DOT[2]]);
  });

  it('drops "step N" alone in any case', () => {
    expect(cleanSteps(LABEL_ALONE_LOWER)).toEqual([LABEL_ALONE_LOWER[1], LABEL_ALONE_LOWER[3]]);
    expect(cleanSteps(LABEL_ALONE_TITLE)).toEqual([LABEL_ALONE_TITLE[1], LABEL_ALONE_TITLE[3]]);
    expect(cleanSteps(LABEL_ALONE_UPPER)).toEqual([LABEL_ALONE_UPPER[1]]);
    expect(cleanSteps(['STEP 1:', 'Step 2.', 'Mix.'])).toEqual(['Mix.']);
  });

  it('drops lines with no letter or digit: a check-box glyph, a zero-width space', () => {
    expect(cleanSteps(SYMBOL_ONLY)).toEqual([SYMBOL_ONLY[0], SYMBOL_ONLY[2]]);
  });

  it('strips "STEP N - " and keeps the heading after it', () => {
    expect(cleanSteps(LABEL_PREFIX)).toEqual([
      'MARINATING THE BEEF',
      LABEL_PREFIX[1],
      'BOILING THE THE NOODLES',
    ]);
    expect(cleanSteps(['Step 1: Preheat the oven.'])).toEqual(['Preheat the oven.']);
  });

  it('strips "N) " and "N.<tab>" from a real line', () => {
    expect(cleanSteps(NUMBER_PAREN_PREFIX)).toEqual([
      'Make the meatballs',
      'Mix the minced meat with the onion, garlic, egg, breadcrumbs, mustard, parsley, salt, and pepper.',
      'Add the bay leaf.',
    ]);
    expect(cleanSteps(NUMBER_DOT_TAB_PREFIX)).toEqual([
      'Combine beef, crushed peppercorn, soy sauce, vinegar, dried bay leaves, lemon, and tomato sauce.',
      'Put the marinated beef in a cooking pot along with remaining marinade. Add water. Let boil.',
    ]);
    expect(cleanSteps(['1. Preheat', '2.Mix'])).toEqual(['Preheat', 'Mix']);
  });
});

describe('cleanSteps, what it must not touch', () => {
  it('leaves a number that belongs to the sentence', () => {
    expect(cleanSteps(NUMBER_IN_SENTENCE)).toEqual(NUMBER_IN_SENTENCE);
  });

  it('trims and drops blank lines, as the old split did', () => {
    expect(cleanSteps(['  Mix the sauce.  ', '', '   '])).toEqual(['Mix the sauce.']);
  });

  it('is idempotent', () => {
    for (const input of [lines(SLOPPY_JOES), LABEL_PREFIX, NUMBER_PAREN_PREFIX, SYMBOL_ONLY, NUMBER_IN_SENTENCE, ['1. 2. Mix'], ['1', '2']]) {
      const once = cleanSteps(input);
      expect(cleanSteps(once)).toEqual(once);
    }
  });

  it('returns the original non-empty lines when every line is a label', () => {
    expect(cleanSteps(['1', '', ' step 2 ', '▢'])).toEqual(['1', 'step 2', '▢']);
  });

  it('returns nothing for nothing', () => {
    expect(cleanSteps([])).toEqual([]);
    expect(cleanSteps(['', '  '])).toEqual([]);
  });
});

describe('describeSteps', () => {
  it('is the first 120 characters of the first step', () => {
    expect(describeSteps(['a'.repeat(200), 'b'])).toBe(`${'a'.repeat(120)}...`);
  });

  it('falls back to a placeholder when there are no steps', () => {
    expect(describeSteps([])).toBe('No description available.');
  });
});
