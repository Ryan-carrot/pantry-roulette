import { cookTimeLabel } from '../core/cookTime';
import type { AddResult } from '../storage/favourites';
import type { Recipe } from '../types';
import { el, replaceChildren } from './el';
import { byId, createSheet, type OpenOptions } from './sheet';

export interface ModalOptions {
  /** Print the recipe. Return false when the print window could not be opened. */
  onPrint: (recipe: Recipe) => boolean;
  isSaved: (recipe: Recipe) => boolean;
  onSave: (recipe: Recipe) => AddResult;
}

export type { OpenOptions };

export interface RecipeModal {
  open(recipe: Recipe, trigger: HTMLElement | null, options?: OpenOptions): void;
  close(): void;
  isOpen(): boolean;
}

/**
 * The recipe sheet: B's structure in C's skin. A scrolling body (image,
 * eyebrow, title, meta row, checkable ingredients, numbered steps) and a
 * pinned bar with Save, Print and Close. The sheet shell (./sheet.ts) does the
 * showing, hiding, focus and keyboard work; this module fills the content and
 * runs Save and Print. Ticks live only while open.
 */
export function createModal(root: Document, options: ModalOptions): RecipeModal {
  let current: Recipe | null = null;
  const sheet = createSheet(root, { onClose: () => { current = null; } });
  const image = byId<HTMLImageElement>(root, 'modal-image');
  const category = byId<HTMLElement>(root, 'modal-category');
  const title = byId<HTMLElement>(root, 'modal-title');
  const meta = byId<HTMLElement>(root, 'modal-meta');
  const tickCount = byId<HTMLElement>(root, 'modal-tick-count');
  const ingredients = byId<HTMLElement>(root, 'modal-ingredients');
  const steps = byId<HTMLElement>(root, 'modal-steps');
  const status = byId<HTMLElement>(root, 'modal-status');
  const saveButton = byId<HTMLButtonElement>(root, 'modal-save-btn');
  const saveText = byId<HTMLElement>(root, 'modal-save-text');
  const printButton = byId<HTMLButtonElement>(root, 'modal-print-btn');

  function setSaved(saved: boolean): void {
    saveButton.setAttribute('aria-pressed', String(saved));
    saveText.textContent = saved ? 'Saved' : 'Save';
  }

  function updateCount(): void {
    const boxes = ingredients.querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    const ticked = [...boxes].filter((b) => b.checked).length;
    tickCount.textContent = `${ticked} of ${boxes.length}`;
  }

  function fill(recipe: Recipe): void {
    if (recipe.image) { image.src = recipe.image; image.alt = recipe.name; image.classList.remove('hidden'); }
    else { image.removeAttribute('src'); image.alt = ''; image.classList.add('hidden'); }
    category.textContent = recipe.category ?? '';
    title.textContent = recipe.name;

    const cookTime = recipe.cookTime ? cookTimeLabel(recipe.cookTime) : null;
    replaceChildren(meta, [
      el('span', { class: 'meta-item' }, [`${recipe.ingredients.length} ingredients`]),
      recipe.area ? el('span', { class: 'meta-item' }, [recipe.area]) : null,
      el('span', { class: cookTime ? 'meta-item meta-estimate' : 'meta-item meta-none', 'aria-label': cookTime ? undefined : 'Cook time not estimated' }, [cookTime ?? '—']),
    ]);

    replaceChildren(ingredients, recipe.ingredients.map((ingredient, index) => {
      const measure = recipe.measurements[index] ?? '';
      const box = el('input', { type: 'checkbox', class: 'tick' });
      box.addEventListener('change', updateCount);
      return el('li', {}, [el('label', { class: 'ingredient' }, [
        box,
        el('span', { class: 'measure' }, [measure]),
        ' ',
        el('span', { class: 'name' }, [ingredient]),
      ])]);
    }));
    updateCount();

    replaceChildren(steps, recipe.steps.length > 0
      ? recipe.steps.map((step) => el('li', {}, [el('p', {}, [step])]))
      : [el('li', {}, [el('p', {}, [recipe.description || 'No instructions available.'])])]);

    status.textContent = '';
    setSaved(options.isSaved(recipe));
  }

  function open(recipe: Recipe, trigger: HTMLElement | null, openOptions: OpenOptions = {}): void {
    current = recipe;
    fill(recipe);
    sheet.open(trigger, openOptions);
  }

  printButton.addEventListener('click', () => {
    if (!current) return;
    status.textContent = options.onPrint(current) ? '' : 'Printing was blocked. Allow pop-ups for this site and try again.';
  });
  saveButton.addEventListener('click', () => {
    if (!current || saveButton.getAttribute('aria-pressed') === 'true') return;
    const result = options.onSave(current);
    if (result === 'full') { status.textContent = 'Saved recipes are full (50). Remove one to save this.'; return; }
    status.textContent = '';
    setSaved(true);
  });

  return { open, close: sheet.close, isOpen: sheet.isOpen };
}
