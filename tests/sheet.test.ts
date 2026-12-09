// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSheet } from '../src/ui/sheet';

/** A sheet that is not a recipe: a dish card with one link, one checkbox and a Close-only bar. */
const MARKUP = `
  <button id="opener">How to cook it</button>
  <div id="table"><p>pots</p></div>
  <div class="overlay" id="backdrop"></div>
  <div id="dish-sheet" class="sheet hidden" role="dialog" aria-modal="true" aria-labelledby="dish-title">
    <div class="sheet-scroll" id="dish-scroll">
      <div class="sheet-body">
        <h2 id="dish-title">Fried Rice with Crab</h2>
        <a id="dish-link" href="#method">Method</a>
        <label><input id="dish-tick" type="checkbox" /> crab</label>
      </div>
    </div>
    <div class="sheet-bar single">
      <button id="dish-close" type="button">Close</button>
    </div>
  </div>`;

const IDS = { sheet: 'dish-sheet', scroll: 'dish-scroll', close: 'dish-close', overlay: 'backdrop' };

function mount(markup: string): void {
  const parsed = new DOMParser().parseFromString(markup, 'text/html');
  document.body.replaceChildren(...parsed.body.childNodes);
  document.body.classList.remove('modal-open');
}

const byId = (id: string) => document.getElementById(id) as HTMLElement;
const isShown = () => !byId('dish-sheet').classList.contains('hidden');
const tab = (shiftKey = false) => {
  const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
  byId('dish-sheet').dispatchEvent(event);
  return event;
};
const escape = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

describe('sheet shell', () => {
  beforeEach(() => mount(MARKUP));

  it('opens: shows the sheet and overlay, locks the page scroll, and focuses Close', () => {
    const sheet = createSheet(document, { ids: IDS });
    expect(sheet.isOpen()).toBe(false);
    sheet.open(byId('opener'));
    expect(sheet.isOpen()).toBe(true);
    expect(isShown()).toBe(true);
    expect(byId('backdrop').classList.contains('on')).toBe(true);
    expect(document.body.classList.contains('modal-open')).toBe(true);
    expect(document.activeElement?.id).toBe('dish-close');
  });

  it('closes: hides it again, unlocks the scroll, and returns focus to the opener', () => {
    const sheet = createSheet(document, { ids: IDS });
    sheet.open(byId('opener'));
    sheet.close();
    expect(isShown()).toBe(false);
    expect(byId('dish-sheet').classList.contains('open')).toBe(false);
    expect(byId('backdrop').classList.contains('on')).toBe(false);
    expect(document.body.classList.contains('modal-open')).toBe(false);
    expect(document.activeElement?.id).toBe('opener');
  });

  it('closes from the Close button', () => {
    createSheet(document, { ids: IDS }).open(byId('opener'));
    (byId('dish-close') as HTMLButtonElement).click();
    expect(isShown()).toBe(false);
    expect(document.activeElement?.id).toBe('opener');
  });

  it('closes on Escape, and Escape does nothing once it is closed', () => {
    const onClose = vi.fn();
    createSheet(document, { ids: IDS, onClose }).open(byId('opener'));
    escape();
    expect(isShown()).toBe(false);
    expect(document.activeElement?.id).toBe('opener');
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on an overlay click', () => {
    createSheet(document, { ids: IDS }).open(byId('opener'));
    byId('backdrop').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(isShown()).toBe(false);
    expect(document.body.classList.contains('modal-open')).toBe(false);
    expect(document.activeElement?.id).toBe('opener');
  });

  it('wraps Tab from the last control to the first, and Shift+Tab from the first to the last', () => {
    createSheet(document, { ids: IDS }).open(byId('opener'));
    byId('dish-close').focus();
    const forward = tab();
    expect(forward.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe('dish-link');
    const back = tab(true);
    expect(back.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe('dish-close');
  });

  it('leaves Tab alone between the first and last controls', () => {
    createSheet(document, { ids: IDS }).open(byId('opener'));
    byId('dish-tick').focus();
    expect(tab().defaultPrevented).toBe(false);
    expect(tab(true).defaultPrevented).toBe(false);
  });

  it('returns focus to whatever had it when no opener is given', () => {
    const sheet = createSheet(document, { ids: IDS });
    byId('opener').focus();
    sheet.open(null);
    sheet.close();
    expect(document.activeElement?.id).toBe('opener');
  });

  it('does not throw when the opener has left the page', () => {
    const sheet = createSheet(document, { ids: IDS });
    sheet.open(byId('opener'));
    byId('opener').remove();
    expect(() => sheet.close()).not.toThrow();
    expect(isShown()).toBe(false);
  });

  it('runs onClose once on every close path, before focus goes back', () => {
    const seen: (string | undefined)[] = [];
    const sheet = createSheet(document, { ids: IDS, onClose: () => seen.push(document.activeElement?.id) });
    sheet.open(byId('opener'));
    sheet.close();
    sheet.close();
    expect(seen).toEqual(['dish-close']);
  });

  it('scrolls the content back to the top on every open', () => {
    const sheet = createSheet(document, { ids: IDS });
    sheet.open(byId('opener'));
    byId('dish-scroll').scrollTop = 200;
    sheet.close();
    sheet.open(byId('opener'));
    expect(byId('dish-scroll').scrollTop).toBe(0);
  });

  it('tips an element away while open and restores it on close', () => {
    const sheet = createSheet(document, { ids: IDS });
    sheet.open(byId('opener'), { tip: byId('table') });
    expect(byId('table').classList.contains('away')).toBe(true);
    sheet.close();
    expect(byId('table').classList.contains('away')).toBe(false);
  });

  it('works without an overlay in the markup', () => {
    byId('backdrop').remove();
    const sheet = createSheet(document, { ids: IDS });
    sheet.open(byId('opener'));
    sheet.close();
    expect(document.activeElement?.id).toBe('opener');
  });

  it('names the missing element when the markup is incomplete', () => {
    byId('dish-close').remove();
    expect(() => createSheet(document, { ids: IDS })).toThrow('Missing #dish-close in the sheet markup');
  });

  it("defaults to the recipe sheet's ids", () => {
    mount(MARKUP.replace('dish-sheet', 'recipe-modal').replace('dish-scroll', 'modal-card').replace('dish-close', 'modal-close-btn').replace('backdrop', 'overlay'));
    const sheet = createSheet(document);
    sheet.open(byId('opener'));
    expect(document.activeElement?.id).toBe('modal-close-btn');
    byId('overlay').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(sheet.isOpen()).toBe(false);
  });
});
