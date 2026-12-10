/** Read what the player typed into a list of leftover labels. Pure. */

export const MAX_LABELS = 12;
export const MAX_LABEL_LENGTH = 48;

export interface ParsedLeftovers {
  /** Lowercase, trimmed, unique, at most MAX_LABELS of them. */
  readonly labels: readonly string[];
  /** How many unique labels the cap cut off. */
  readonly dropped: number;
}

/**
 * Split on commas, semicolons and line breaks; trim, collapse spaces,
 * lowercase, cut each label to MAX_LABEL_LENGTH characters, drop duplicates
 * (the first wins) and keep the first MAX_LABELS.
 */
export function parseLeftovers(input: string): ParsedLeftovers {
  const unique: string[] = [];
  for (const part of input.split(/[,;\r\n]+/)) {
    const label = part.trim().replace(/\s+/g, ' ').toLowerCase().slice(0, MAX_LABEL_LENGTH).trim();
    if (label !== '' && !unique.includes(label)) unique.push(label);
  }
  return { labels: unique.slice(0, MAX_LABELS), dropped: Math.max(0, unique.length - MAX_LABELS) };
}
