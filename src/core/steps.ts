/**
 * Clean step lines from TheMealDB instructions. Pure.
 *
 * About a third of meals put step labels on lines of their own ("1", "step 1",
 * "STEP 2") or in front of a step ("1. Preheat", "STEP 1 - SAUCE"). Split on
 * line breaks, each label became a step of its own. The census behind these
 * rules is docs/STEP_LABELS.md.
 */

const DESCRIPTION_LENGTH = 120;
const FALLBACK_DESCRIPTION = 'No description available.';

/** Whitespace plus the zero-width characters `trim()` keeps. */
const EDGE_SPACE = /^[\s​﻿]+|[\s​﻿]+$/g;

/** A line that is only a label: "1", "2.", "3)", "step 1", "STEP 2:", "Step 3 -". */
const LABEL_ONLY = /^(?:step\s*)?\d{1,2}\s*[:.)\-–—]?$/i;

/** A line with no letter or digit in it: "▢", "-", "***". */
const NO_WORDS = /^[^\p{L}\p{N}]*$/u;

/**
 * A label in front of real text. "Step" makes any number a label: "Step 1: Mix",
 * "STEP 1 - SAUCE", "Step 1 Mix". A bare number counts only with "." or ")"
 * right after it and no digit after that, so "1. Mix" and "13) Add" lose it
 * and "1.5 cups" keeps it. "2 tablespoons" and "1 Preheat" have no
 * punctuation and are left alone: the census found both meanings in that shape.
 */
const LABEL_PREFIX = /^(?:step\s*\d{1,2}\s*(?:[:.)\-–—]\s*|\s+)|\d{1,2}[.)](?!\d)\s*)(?=\S)/i;

function clean(line: string): string | null {
  let text = line.replace(EDGE_SPACE, '');
  for (;;) {
    if (LABEL_ONLY.test(text) || NO_WORDS.test(text)) return null;
    const stripped = text.replace(LABEL_PREFIX, '');
    if (stripped === text) return text;
    text = stripped;
  }
}

/**
 * The real steps from instruction lines: trimmed, blanks and label-only lines
 * dropped, leading labels stripped. Numbers that belong to the sentence stay.
 * Idempotent. If nothing would be left, the original non-empty lines come
 * back, trimmed, so a recipe never loses all its text.
 */
export function cleanSteps(lines: readonly string[]): string[] {
  const steps: string[] = [];
  for (const line of lines) {
    const step = clean(line);
    if (step !== null) steps.push(step);
  }
  if (steps.length > 0) return steps;
  return lines.map((line) => line.replace(EDGE_SPACE, '')).filter((line) => line.length > 0);
}

/** The card's short description: the start of the first step. */
export function describeSteps(steps: readonly string[]): string {
  const first = steps[0];
  return first ? `${first.substring(0, DESCRIPTION_LENGTH)}...` : FALLBACK_DESCRIPTION;
}
