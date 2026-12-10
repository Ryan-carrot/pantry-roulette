import { el, replaceChildren } from './el';

/** One pot on the table. Its contents are built only when the lid comes off. */
export interface PotView {
  /** Builds what is under the lid. Called once, on lift, so nothing is in the DOM before. */
  reveal(): HTMLElement;
  /** What the live region says when this pot is lifted. */
  announce: string;
}

export interface PotTiming {
  /** How long the lid takes to lift (the --lid-lift token). */
  lift: number;
  /** The gap between pots when Lift them all runs (--lid-stagger). */
  stagger: number;
  /** How long a freshly lifted pot keeps its gold edge (--pot-glow). */
  glow: number;
}

export interface PotHandlers {
  timing: PotTiming;
  reduceMotion: () => boolean;
  onLift(number: number, view: PotView): void;
  onAllLifted(): void;
}

export interface PotTable {
  liftAll(): void;
}

/** Above this many pots the grid gets denser, so a 12-pot round fits a phone. */
export const DENSE_ABOVE = 6;

function buildLid(number: number): HTMLButtonElement {
  return el('button', { type: 'button', class: 'pot-cover', 'aria-label': `Lift pot ${number}` }, [
    el('span', { class: 'pot-art', 'aria-hidden': 'true' }, [
      el('span', { class: 'pot-knob' }),
      el('span', { class: 'pot-dome' }),
      el('span', { class: 'pot-body' }),
      el('span', { class: 'pot-handle left' }),
      el('span', { class: 'pot-handle right' }),
    ]),
    el('span', { class: 'pot-label', 'aria-hidden': 'true' }, [`Pot ${number}`]),
    el('span', { class: 'pot-tap', 'aria-hidden': 'true' }, ['Lift the lid']),
  ]);
}

/**
 * Lay the pots face down. A lid is a button over its pot: lifting it starts the
 * lid animation, then removes the lid and builds what was under it.
 */
export function renderPots(container: HTMLElement, views: readonly PotView[], handlers: PotHandlers): PotTable {
  container.classList.toggle('dense', views.length > DENSE_ABOVE);
  let lifted = 0;

  const entries = views.map((view, index) => {
    const number = index + 1;
    const lid = buildLid(number);
    const item = el('li', { class: 'pot' }, [lid]);
    const entry = { view, number, lid, item, lifted: false };
    lid.addEventListener('click', () => lift(entry, true));
    return entry;
  });
  replaceChildren(container, entries.map((entry) => entry.item));

  type Entry = (typeof entries)[number];

  function reveal(entry: Entry, focus: boolean): void {
    entry.lid.remove();
    const card = entry.view.reveal();
    card.setAttribute('tabindex', '-1');
    entry.item.append(card);
    entry.item.classList.add('fresh');
    window.setTimeout(() => entry.item.classList.remove('fresh'), handlers.timing.glow);
    if (focus) card.focus({ preventScroll: true });
    handlers.onLift(entry.number, entry.view);
    if (lifted === entries.length) handlers.onAllLifted();
  }

  function lift(entry: Entry, focus: boolean): void {
    if (entry.lifted) return;
    entry.lifted = true;
    lifted += 1;
    entry.lid.disabled = true;
    entry.lid.classList.add('lifting');
    if (handlers.reduceMotion()) reveal(entry, focus);
    else window.setTimeout(() => reveal(entry, focus), handlers.timing.lift);
  }

  return {
    liftAll() {
      const pending = entries.filter((entry) => !entry.lifted);
      if (handlers.reduceMotion()) {
        pending.forEach((entry) => lift(entry, false));
        return;
      }
      pending.forEach((entry, i) => window.setTimeout(() => lift(entry, false), i * handlers.timing.stagger));
    },
  };
}
