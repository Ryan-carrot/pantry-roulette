import type { AnalyticsEvent } from '../analytics';
import { classify, dealRemix, dealServe, parseLeftovers, type Dish } from '../core/leftovers';
import { SAMPLE_FRIDGES } from '../core/leftovers/samples';
import type { LeftoverStore } from '../storage/leftovers';
import { el, replaceChildren } from './el';
import { renderPots, type PotTable, type PotTiming, type PotView } from './pots';
import { byId, createSheet } from './sheet';

export interface GameDeps {
  store: LeftoverStore;
  /** A Math.random stand-in; tests pass a seeded one. */
  random: () => number;
  /** Counts an event by name. Nothing else is ever passed. */
  track: (name: AnalyticsEvent) => void;
  reduceMotion: () => boolean;
  timing: PotTiming;
}

type Mode = 'serve' | 'remix';

const HINT: Record<Mode, string> = {
  serve: 'One pot per leftover. Everyone lifts a lid and eats what is under it.',
  remix: 'Each pot hides a new meal made from what you typed.',
};
const VERDICT: Record<Mode, string> = {
  serve: 'Every lid is off. You get what you get.',
  remix: 'Every lid is off. Cook the one that got the loudest cheer.',
};
const NOTHING_TYPED = 'Add at least one leftover first.';
const SERVE_NEEDS_TWO = 'Add at least two leftovers to make it a game.';
const TOO_MANY = 'Only the first 12 leftovers are in play.';
const REMIX_TOO_FEW = 'There is not enough here to remix. These may already be meals.';
/** Remix deals at least this many pots, or none. One pot is not a game. */
const REMIX_FLOOR = 2;

const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const display = (label: string) => classify(label).display;

/** Wire the Leftover Roulette page: the field, the two modes, the table and the recipe sheet. */
export function createLeftoverGame(root: Document, deps: GameDeps): void {
  const input = byId<HTMLInputElement>(root, 'leftovers');
  const modeSet = byId<HTMLFieldSetElement>(root, 'mode');
  const modeHint = byId<HTMLElement>(root, 'mode-hint');
  const countSet = byId<HTMLFieldSetElement>(root, 'pot-count');
  const dealButton = byId<HTMLButtonElement>(root, 'deal-btn');
  const sampleButton = byId<HTMLButtonElement>(root, 'sample-btn');
  const message = byId<HTMLElement>(root, 'game-message');
  const serveInstead = byId<HTMLButtonElement>(root, 'serve-instead-btn');
  const table = byId<HTMLElement>(root, 'table');
  const title = byId<HTMLElement>(root, 'table-title');
  const tableNotes = byId<HTMLElement>(root, 'table-notes');
  const potList = byId<HTMLElement>(root, 'pots');
  const potNotes = byId<HTMLElement>(root, 'pot-notes');
  const verdict = byId<HTMLElement>(root, 'verdict');
  const liftAllButton = byId<HTMLButtonElement>(root, 'lift-all-btn');
  const againButton = byId<HTMLButtonElement>(root, 'again-btn');
  const status = byId<HTMLElement>(root, 'pot-status');
  const sheetEyebrow = byId<HTMLElement>(root, 'dish-eyebrow');
  const sheetTitle = byId<HTMLElement>(root, 'dish-title');
  const sheetMeta = byId<HTMLElement>(root, 'dish-meta');
  const tickCount = byId<HTMLElement>(root, 'dish-tick-count');
  const ingredients = byId<HTMLElement>(root, 'dish-ingredients');
  const steps = byId<HTMLElement>(root, 'dish-steps');
  const sheet = createSheet(root, { ids: { sheet: 'dish-sheet', scroll: 'dish-scroll', close: 'dish-close', overlay: 'overlay' } });

  let round: PotTable | null = null;

  const checked = (set: HTMLFieldSetElement, name: string) =>
    [...set.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].find((radio) => radio.checked)?.value;
  const mode = (): Mode => (checked(modeSet, 'mode') === 'remix' ? 'remix' : 'serve');
  const potCount = (): number => Number(checked(countSet, 'pot-count') ?? 4);

  function showMode(): void {
    const current = mode();
    modeHint.textContent = HINT[current];
    countSet.hidden = current !== 'remix';
  }

  function say(text: string | null, offerServe = false): void {
    message.textContent = text ?? '';
    message.classList.toggle('hidden', text === null);
    serveInstead.classList.toggle('hidden', !offerServe);
  }

  function refuse(text: string, offerServe = false): void {
    say(text, offerServe);
    table.classList.add('hidden');
    round = null;
  }

  const paragraphs = (lines: readonly string[]) => lines.map((line) => el('p', {}, [line]));

  function updateTicks(): void {
    const boxes = [...ingredients.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    tickCount.textContent = `${boxes.filter((box) => box.checked).length} of ${boxes.length}`;
  }

  function ingredientRow(measure: string, name: string): HTMLElement {
    const box = el('input', { type: 'checkbox', class: 'tick' });
    box.addEventListener('change', updateTicks);
    return el('li', {}, [el('label', { class: 'ingredient' }, [box, el('span', { class: 'measure' }, [measure]), ' ', el('span', { class: 'name' }, [name])])]);
  }

  function openDish(dish: Dish, number: number, opener: HTMLButtonElement): void {
    sheetEyebrow.textContent = `Pot ${number}`;
    sheetTitle.textContent = dish.name;
    replaceChildren(sheetMeta, [
      el('span', { class: 'meta-item' }, [`${dish.minutes} min`]),
      el('span', { class: 'meta-item' }, [`${dish.uses.length} leftovers`]),
    ]);
    replaceChildren(ingredients, [
      ...dish.uses.map((label) => ingredientRow('leftover', display(label))),
      ...dish.basics.map((basic) => ingredientRow('pantry', basic)),
    ]);
    updateTicks();
    replaceChildren(steps, dish.steps.map((step) => el('li', {}, [el('p', {}, [step])])));
    sheet.open(opener);
    deps.track('view-dish');
  }

  function dishCard(dish: Dish, number: number, typed: number): HTMLElement {
    const cook = el('button', { type: 'button', class: 'pot-cook', 'aria-haspopup': 'dialog' }, [
      el('span', {}, ['How to cook it']),
      el('span', { class: 'pot-cook-mark', 'aria-hidden': 'true' }, ['→']),
    ]);
    cook.addEventListener('click', () => openDish(dish, number, cook));
    return el('article', { class: 'pot-card' }, [
      el('h3', { class: 'pot-name' }, [dish.name]),
      el('p', { class: 'pot-blurb' }, [dish.blurb]),
      el('div', { class: 'pot-meta' }, [
        el('span', { class: 'pill' }, [el('b', {}, [String(dish.uses.length)]), ` of ${typed} leftovers`]),
        el('span', { class: 'pill' }, [el('b', {}, [String(dish.minutes)]), ' min']),
      ]),
      el('ul', { class: 'pot-uses', 'aria-label': 'Leftovers it uses' }, dish.uses.map((label) => el('li', { class: 'pill' }, [display(label)]))),
      dish.basics.length > 0 ? el('p', { class: 'pot-basics' }, [`Plus ${dish.basics.join(', ')}.`]) : null,
      cook,
    ]);
  }

  function lay(current: Mode, views: readonly PotView[], notesAbove: readonly string[], notesBelow: readonly string[]): void {
    say(null);
    title.textContent = `${NUMBER_WORDS[views.length] ?? String(views.length)} pots. No peeking.`;
    replaceChildren(tableNotes, paragraphs(notesAbove));
    replaceChildren(potNotes, paragraphs(notesBelow));
    verdict.textContent = '';
    verdict.classList.add('hidden');
    status.textContent = '';
    liftAllButton.disabled = false;
    table.classList.remove('hidden');
    round = renderPots(potList, views, {
      timing: deps.timing,
      reduceMotion: deps.reduceMotion,
      onLift: (number, view) => {
        status.textContent = `Pot ${number}: ${view.announce}.`;
      },
      onAllLifted: () => {
        liftAllButton.disabled = true;
        verdict.textContent = VERDICT[current];
        verdict.classList.remove('hidden');
        deps.track('pots-done');
      },
    });
    table.focus();
  }

  function deal(): void {
    const { labels, dropped } = parseLeftovers(input.value);
    if (labels.length === 0) {
      refuse(NOTHING_TYPED);
      input.focus();
      return;
    }
    deps.store.saveLabels(labels);
    const above = dropped > 0 ? [TOO_MANY] : [];

    if (mode() === 'serve') {
      if (labels.length < 2) return refuse(SERVE_NEEDS_TWO);
      const views = dealServe(labels, { random: deps.random }).map(
        (pot): PotView => ({ announce: pot.display, reveal: () => el('article', { class: 'pot-card serve' }, [el('h3', { class: 'pot-name' }, [pot.display])]) }),
      );
      lay('serve', views, above, []);
      deps.track('deal-serve');
      return;
    }

    const wanted = potCount();
    const remix = dealRemix(labels, wanted, { random: deps.random, history: deps.store.dealt() });
    if (remix.pots.length < REMIX_FLOOR) return refuse(REMIX_TOO_FEW, true);
    deps.store.addDealt(remix.pots.map((pot) => pot.dish.id));
    if (remix.pots.length < wanted) above.push(`This fridge makes ${remix.pots.length} meals.`);
    const below = [
      remix.unused.length > 0 && `No pot used: ${remix.unused.map(display).join(', ')}.`,
      remix.asIs.length > 0 && `Already a meal: ${remix.asIs.map(display).join(', ')}. Reheat and serve.`,
    ].filter((line): line is string => Boolean(line));
    const views = remix.pots.map(
      (pot, index): PotView => ({ announce: pot.dish.name, reveal: () => dishCard(pot.dish, index + 1, labels.length) }),
    );
    lay('remix', views, above, below);
    deps.track('deal-remix');
  }

  modeSet.addEventListener('change', showMode);
  dealButton.addEventListener('click', deal);
  againButton.addEventListener('click', deal);
  liftAllButton.addEventListener('click', () => round?.liftAll());
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') deal();
  });
  sampleButton.addEventListener('click', () => {
    const fridge = SAMPLE_FRIDGES[Math.floor(deps.random() * SAMPLE_FRIDGES.length)] ?? SAMPLE_FRIDGES[0] ?? [];
    input.value = fridge.join(', ');
    deal();
  });
  serveInstead.addEventListener('click', () => {
    const serve = modeSet.querySelector<HTMLInputElement>('input[name="mode"][value="serve"]');
    if (serve) serve.checked = true;
    showMode();
    deal();
  });

  input.value = deps.store.labels().join(', ');
  showMode();
}
