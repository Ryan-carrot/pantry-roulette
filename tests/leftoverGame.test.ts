// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { classify, dealRemix } from '../src/core/leftovers';
import { SAMPLE_FRIDGES } from '../src/core/leftovers/samples';
import { LEFTOVERS_KEY, POTS_DEALT_KEY, createLeftoverStore } from '../src/storage/leftovers';
import { createLeftoverGame, type GameDeps } from '../src/ui/leftoverGame';
import { createMemoryStorage } from './helpers/memoryStorage';
import { seededRandom } from './helpers/seededRandom';

const PAGE = readFileSync(resolve(process.cwd(), 'leftovers.html'), 'utf8');
const THANKSGIVING = ['roast turkey', 'mashed potatoes', 'bacon', 'gravy', 'green beans'];

/** Mount the shipped page body, without its script. */
function mount(): void {
  const parsed = new DOMParser().parseFromString(PAGE, 'text/html');
  parsed.querySelectorAll('script').forEach((script) => script.remove());
  document.body.replaceChildren(...parsed.body.childNodes);
  document.body.classList.remove('modal-open');
}

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = () => byId<HTMLInputElement>('leftovers');
const click = (id: string) => byId<HTMLButtonElement>(id).click();
const lids = () => [...document.querySelectorAll<HTMLButtonElement>('#pots .pot-cover')];
const cards = () => [...document.querySelectorAll<HTMLElement>('#pots .pot-card')];
const message = () => byId('game-message');
const tableShown = () => !byId('table').classList.contains('hidden');
const notes = (id: string) => [...byId(id).querySelectorAll('p')].map((p) => p.textContent);

function setMode(mode: 'serve' | 'remix'): void {
  const radio = document.querySelector<HTMLInputElement>(`input[name="mode"][value="${mode}"]`);
  if (!radio) throw new Error('no mode radio');
  radio.click();
}

function setCount(count: number): void {
  const radio = document.querySelector<HTMLInputElement>(`input[name="pot-count"][value="${count}"]`);
  if (!radio) throw new Error('no count radio');
  radio.click();
}

function deal(labels: readonly string[] | string): void {
  input().value = typeof labels === 'string' ? labels : labels.join(', ');
  click('deal-btn');
}

let track: ReturnType<typeof vi.fn<GameDeps['track']>>;
let storage: ReturnType<typeof createMemoryStorage>;

function start(overrides: Partial<GameDeps> = {}): void {
  track = vi.fn<GameDeps['track']>();
  createLeftoverGame(document, {
    store: createLeftoverStore(storage),
    random: seededRandom(7),
    track,
    reduceMotion: () => true,
    timing: { lift: 320, stagger: 160, glow: 1000 },
    ...overrides,
  });
}

beforeEach(() => {
  mount();
  storage = createMemoryStorage();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('setup', () => {
  it('restores the last list into the field, but not a round', () => {
    storage.setItem(LEFTOVERS_KEY, JSON.stringify(['cold rice', 'two eggs']));
    start();
    expect(input().value).toBe('cold rice, two eggs');
    expect(tableShown()).toBe(false);
    expect(lids()).toHaveLength(0);
  });

  it('reads a corrupted saved list as empty', () => {
    storage.setItem(LEFTOVERS_KEY, '{not json');
    start();
    expect(input().value).toBe('');
  });

  it('shows the pot picker only in Remix, and changes the hint', () => {
    start();
    expect(byId('pot-count').hidden).toBe(true);
    expect(byId('mode-hint').textContent).toBe('One pot per leftover. Everyone lifts a lid and eats what is under it.');
    setMode('remix');
    expect(byId('pot-count').hidden).toBe(false);
    expect(byId('mode-hint').textContent).toBe('Each pot hides a new meal made from what you typed.');
    setMode('serve');
    expect(byId('pot-count').hidden).toBe(true);
  });
});

describe('messages', () => {
  beforeEach(() => start());

  it('asks for a leftover when nothing is typed', () => {
    deal('  , ');
    expect(message().textContent).toBe('Add at least one leftover first.');
    expect(message().classList.contains('hidden')).toBe(false);
    expect(tableShown()).toBe(false);
  });

  it('asks for two leftovers to serve', () => {
    deal(['rice']);
    expect(message().textContent).toBe('Add at least two leftovers to make it a game.');
    expect(tableShown()).toBe(false);
  });

  it('says only the first 12 are in play', () => {
    deal(Array.from({ length: 14 }, (_, i) => `leftover ${i + 1}`));
    expect(lids()).toHaveLength(12);
    expect(notes('table-notes')).toContain('Only the first 12 leftovers are in play.');
  });

  it('clears an old message when a deal works', () => {
    deal('');
    deal(['rice', 'beans']);
    expect(message().classList.contains('hidden')).toBe(true);
  });
});

describe('serve', () => {
  beforeEach(() => start());

  it('deals one lid per leftover and says how many', () => {
    deal(THANKSGIVING);
    expect(tableShown()).toBe(true);
    expect(lids()).toHaveLength(5);
    expect(byId('table-title').textContent).toBe('Five pots. No peeking.');
    expect(lids().map((lid) => lid.getAttribute('aria-label'))).toEqual(['Lift pot 1', 'Lift pot 2', 'Lift pot 3', 'Lift pot 4', 'Lift pot 5']);
  });

  it('puts nothing a pot holds in the DOM until its lid is lifted', () => {
    deal(THANKSGIVING);
    const page = document.body.outerHTML;
    for (const label of THANKSGIVING) {
      expect(byId('pots').textContent).not.toContain(label);
      expect(page.split(label).length - 1, label).toBe(0);
    }
  });

  it('reveals the display name, and only that, when a lid is lifted', () => {
    deal(['half a roast chicken', 'cold rice']);
    lids()[0]?.click();
    expect(cards()).toHaveLength(1);
    const shown = cards()[0]?.textContent ?? '';
    expect(['roast chicken', 'rice']).toContain(shown);
    expect(lids()).toHaveLength(1);
    expect(byId('pot-status').textContent).toBe(`Pot 1: ${shown}.`);
  });

  it('lifts the rest with Lift them all, then disables it and says every lid is off', () => {
    deal(THANKSGIVING);
    lids()[2]?.click();
    click('lift-all-btn');
    expect(lids()).toHaveLength(0);
    expect(cards().map((card) => card.textContent).sort()).toEqual(THANKSGIVING.map((label) => classify(label).display).sort());
    expect(byId<HTMLButtonElement>('lift-all-btn').disabled).toBe(true);
    expect(byId('verdict').textContent).toBe('Every lid is off. You get what you get.');
    expect(byId('verdict').classList.contains('hidden')).toBe(false);
  });

  it('uses a denser grid above six pots', () => {
    deal(['a1', 'a2', 'a3', 'a4', 'a5', 'a6']);
    expect(byId('pots').classList.contains('dense')).toBe(false);
    deal(['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7']);
    expect(byId('pots').classList.contains('dense')).toBe(true);
  });

  it('deals again from the same field, with fresh lids', () => {
    deal(THANKSGIVING);
    click('lift-all-btn');
    click('again-btn');
    expect(lids()).toHaveLength(5);
    expect(byId<HTMLButtonElement>('lift-all-btn').disabled).toBe(false);
    expect(byId('verdict').classList.contains('hidden')).toBe(true);
  });

  it('renders a hostile label as text and creates no element from it', () => {
    deal(['<img src=x onerror=alert(1)>', 'rice']);
    click('lift-all-btn');
    expect(document.querySelectorAll('#pots img')).toHaveLength(0);
    expect(cards().map((card) => card.textContent)).toContain('<img src=x onerror=alert(1)>');
  });

  it('saves the list typed', () => {
    deal(THANKSGIVING);
    expect(JSON.parse(storage.getItem(LEFTOVERS_KEY) ?? '[]')).toEqual(THANKSGIVING);
  });
});

describe('remix', () => {
  beforeEach(() => {
    start();
    setMode('remix');
  });

  it('deals the number of pots asked for', () => {
    setCount(3);
    deal(THANKSGIVING);
    expect(lids()).toHaveLength(3);
    expect(byId('table-title').textContent).toBe('Three pots. No peeking.');
    expect(notes('table-notes')).toEqual([]);
  });

  it('shows the dish on its card, with How to cook it', () => {
    deal(THANKSGIVING);
    lids()[0]?.click();
    const card = cards()[0];
    expect(card?.querySelector('.pot-name')?.textContent?.length).toBeGreaterThan(0);
    expect(card?.querySelector('.pot-blurb')?.textContent?.length).toBeGreaterThan(0);
    const pills = [...(card?.querySelectorAll('.pot-meta .pill') ?? [])].map((pill) => pill.textContent);
    expect(pills[0]).toMatch(/^\d+ of 5 leftovers$/);
    expect(pills[1]).toMatch(/^\d+ min$/);
    expect(card?.querySelectorAll('.pot-uses li').length).toBeGreaterThan(1);
    expect(card?.querySelector('.pot-basics')?.textContent).toMatch(/^Plus /);
    expect(card?.querySelector('button.pot-cook')?.textContent).toContain('How to cook it');
  });

  it('opens the recipe sheet with leftovers first, then basics, and a Close button only', () => {
    deal(THANKSGIVING);
    lids()[0]?.click();
    const cook = cards()[0]?.querySelector<HTMLButtonElement>('button.pot-cook');
    cook?.click();
    expect(byId('dish-sheet').classList.contains('hidden')).toBe(false);
    expect(document.activeElement?.id).toBe('dish-close');
    expect(byId('dish-title').textContent).toBe(cards()[0]?.querySelector('.pot-name')?.textContent);
    const rows = [...byId('dish-ingredients').querySelectorAll('li')].map((li) => li.querySelector('.measure')?.textContent);
    const firstPantry = rows.indexOf('pantry');
    expect(rows.slice(0, firstPantry === -1 ? rows.length : firstPantry).every((measure) => measure === 'leftover')).toBe(true);
    expect(rows.slice(firstPantry === -1 ? rows.length : firstPantry).every((measure) => measure === 'pantry')).toBe(true);
    expect(byId('dish-steps').querySelectorAll('li').length).toBeGreaterThan(1);
    expect([...byId('dish-sheet').querySelectorAll('.sheet-bar button')].map((b) => b.id)).toEqual(['dish-close']);
    click('dish-close');
    expect(byId('dish-sheet').classList.contains('hidden')).toBe(true);
    expect(document.activeElement).toBe(cook);
  });

  it('counts the ticked ingredients', () => {
    deal(THANKSGIVING);
    lids()[0]?.click();
    cards()[0]?.querySelector<HTMLButtonElement>('button.pot-cook')?.click();
    const boxes = [...byId('dish-ingredients').querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    expect(byId('dish-tick-count').textContent).toBe(`0 of ${boxes.length}`);
    boxes[0]?.click();
    expect(byId('dish-tick-count').textContent).toBe(`1 of ${boxes.length}`);
  });

  it('deals what it has when the fridge makes fewer than asked, and says so', () => {
    setCount(5);
    deal(['crab', 'ginger', 'lime', 'rice']);
    expect(lids()).toHaveLength(3);
    expect(byId('table-title').textContent).toBe('Three pots. No peeking.');
    expect(notes('table-notes')).toContain('This fridge makes 3 meals.');
  });

  it('does not deal fewer than two, and offers to serve instead', () => {
    deal(['pizza', 'salad', 'ranch dressing']);
    expect(tableShown()).toBe(false);
    expect(message().textContent).toBe('There is not enough here to remix. These may already be meals.');
    const instead = byId<HTMLButtonElement>('serve-instead-btn');
    expect(instead.classList.contains('hidden')).toBe(false);
    instead.click();
    expect(document.querySelector<HTMLInputElement>('input[name="mode"][value="serve"]')?.checked).toBe(true);
    expect(byId('pot-count').hidden).toBe(true);
    expect(lids()).toHaveLength(3);
    expect(instead.classList.contains('hidden')).toBe(true);
    expect(track.mock.calls).toEqual([['deal-serve']]);
  });

  it('lists what no pot used and what is already a meal', () => {
    const labels = [...THANKSGIVING, 'pizza', 'half a tub of quark'];
    deal(labels);
    const expected = dealRemix(labels, 4, { random: seededRandom(7), history: [] });
    const unused = expected.unused.map((label) => classify(label).display);
    expect(unused).toContain('quark');
    expect(notes('pot-notes')).toEqual([`No pot used: ${unused.join(', ')}.`, 'Already a meal: pizza. Reheat and serve.']);
  });

  it('says every lid is off in remix words', () => {
    deal(THANKSGIVING);
    click('lift-all-btn');
    expect(byId('verdict').textContent).toBe('Every lid is off. Cook the one that got the loudest cheer.');
  });

  it('remembers which dishes it dealt, and deals new ones next', () => {
    deal(THANKSGIVING);
    const first = JSON.parse(storage.getItem(POTS_DEALT_KEY) ?? '[]') as string[];
    expect(first).toHaveLength(4);
    click('again-btn');
    const both = JSON.parse(storage.getItem(POTS_DEALT_KEY) ?? '[]') as string[];
    expect(both).toHaveLength(8);
    expect(both.slice(4).filter((id) => first.includes(id))).toEqual([]);
  });
});

describe('sample fridge', () => {
  it('fills the field and deals', () => {
    start();
    click('sample-btn');
    expect(input().value.length).toBeGreaterThan(0);
    expect(lids().length).toBeGreaterThanOrEqual(4);
  });

  it('only offers fridges that deal 4 or more remix pots', () => {
    expect(SAMPLE_FRIDGES.length).toBeGreaterThanOrEqual(5);
    for (const fridge of SAMPLE_FRIDGES) {
      expect(dealRemix(fridge, 5, { random: seededRandom(1) }).pots.length, fridge.join(', ')).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('analytics', () => {
  it('counts each event by name and nothing else', () => {
    start();
    deal(THANKSGIVING);
    click('lift-all-btn');
    setMode('remix');
    deal(THANKSGIVING);
    lids()[0]?.click();
    cards()[0]?.querySelector<HTMLButtonElement>('button.pot-cook')?.click();
    click('dish-close');
    click('lift-all-btn');
    expect(track.mock.calls).toEqual([['deal-serve'], ['pots-done'], ['deal-remix'], ['view-dish'], ['pots-done']]);
  });

  it('counts nothing when a deal is refused', () => {
    start();
    deal('');
    deal(['rice']);
    expect(track).not.toHaveBeenCalled();
  });
});

describe('motion', () => {
  it('waits for the lid to lift before showing what is under it', () => {
    vi.useFakeTimers();
    start({ reduceMotion: () => false });
    deal(['rice', 'beans']);
    lids()[0]?.click();
    expect(lids()[0]?.classList.contains('lifting')).toBe(true);
    expect(cards()).toHaveLength(0);
    vi.advanceTimersByTime(320);
    expect(cards()).toHaveLength(1);
  });

  it('staggers Lift them all, and lifts at once with reduced motion', () => {
    vi.useFakeTimers();
    start({ reduceMotion: () => false });
    deal(['a1', 'a2', 'a3']);
    click('lift-all-btn');
    vi.advanceTimersByTime(320);
    expect(cards()).toHaveLength(1);
    vi.advanceTimersByTime(2 * 160);
    expect(cards()).toHaveLength(3);
    mount();
    start();
    deal(['a1', 'a2', 'a3']);
    click('lift-all-btn');
    expect(cards()).toHaveLength(3);
  });
});
