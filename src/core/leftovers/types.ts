import type { Bucket, Form } from './vocabulary';

/** One fridge entry, classified. */
export interface Item {
  /** Exactly what was typed. */
  readonly label: string;
  /** The typed words without leading quantity, container and condition words: "half a roast chicken" shows as "roast chicken". */
  readonly display: string;
  readonly form: Form;
  readonly bucket: Bucket;
  readonly kind: 'ingredient' | 'dish';
  /** For a dish that works as an ingredient: the form it stands in for. */
  readonly actsAs?: Form;
}

export interface Dish {
  /** The archetype id. */
  readonly id: string;
  readonly name: string;
  readonly blurb: string;
  readonly minutes: number;
  /** Pantry items the steps assume, with no amounts. */
  readonly basics: readonly string[];
  readonly steps: readonly string[];
  /** The typed labels this dish claims, in fridge order. */
  readonly uses: readonly string[];
}

/** Serve mode: each pot is one leftover, served as it is. */
export interface ServePot {
  readonly kind: 'serve';
  readonly label: string;
  readonly display: string;
}

/** Remix mode: each pot is a new dish built from the fridge. */
export interface RemixPot {
  readonly kind: 'remix';
  readonly dish: Dish;
}

export type Pot = ServePot | RemixPot;

export interface RemixDeal {
  readonly pots: readonly RemixPot[];
  /** Usable or unknown labels that no dealt pot claimed. */
  readonly unused: readonly string[];
  /** Finished dishes that are only ever served as they are. */
  readonly asIs: readonly string[];
}
