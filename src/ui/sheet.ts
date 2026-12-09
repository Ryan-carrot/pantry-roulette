/**
 * The sheet shell: a bottom sheet on a phone, a centered dialog on a wide
 * screen. It knows nothing about what is inside. The caller's markup holds the
 * content and the action bar; the caller fills the content before `open()` and
 * wires its own bar buttons. The shell owns the rest: showing and hiding,
 * the overlay, the scroll lock, Escape, the Tab trap and where focus goes.
 */

export const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** An element the markup must contain. Throws so a template edit cannot leave a dead button. */
export function byId<T extends HTMLElement>(root: Document, id: string): T {
  const node = root.getElementById(id);
  if (!node) throw new Error(`Missing #${id} in the sheet markup`);
  return node as T;
}

/** The ids the shell looks up. The defaults are the recipe sheet's. */
export interface SheetIds {
  /** The dialog itself: `.sheet`, hidden while closed. */
  sheet: string;
  /** The scrolling content, reset to the top on every open. */
  scroll: string;
  /** The button that closes it. It gets focus on open. */
  close: string;
  /** The backdrop. Optional in the markup; a click on it closes the sheet. */
  overlay: string;
}

export const DEFAULT_SHEET_IDS: SheetIds = {
  sheet: 'recipe-modal',
  scroll: 'modal-card',
  close: 'modal-close-btn',
  overlay: 'overlay',
};

export interface SheetOptions {
  ids?: Partial<SheetIds>;
  /** Runs on every close path, after the sheet is hidden and before focus goes back. */
  onClose?: () => void;
}

export interface OpenOptions {
  /** An element to tip away while the sheet is open (the result region holding the card). */
  tip?: HTMLElement;
}

export interface Sheet {
  /** Show the sheet. Focus returns to `trigger` on close, or to whatever had focus if it is null. */
  open(trigger: HTMLElement | null, options?: OpenOptions): void;
  close(): void;
  isOpen(): boolean;
}

export function createSheet(root: Document, options: SheetOptions = {}): Sheet {
  const ids = { ...DEFAULT_SHEET_IDS, ...options.ids };
  const sheet = byId<HTMLElement>(root, ids.sheet);
  const scroll = byId<HTMLElement>(root, ids.scroll);
  const closeButton = byId<HTMLButtonElement>(root, ids.close);
  const overlay = root.getElementById(ids.overlay);

  let returnTo: HTMLElement | null = null;
  let tipped: HTMLElement | null = null;

  function isOpen(): boolean { return !sheet.classList.contains('hidden'); }

  function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && isOpen()) { event.preventDefault(); close(); }
  }

  function trapTab(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const focusable = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    const active = root.activeElement;
    if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
  }

  function open(trigger: HTMLElement | null, openOptions: OpenOptions = {}): void {
    returnTo = trigger ?? (root.activeElement as HTMLElement | null);
    tipped = openOptions.tip ?? null;
    tipped?.classList.add('away');
    overlay?.classList.add('on');
    sheet.classList.remove('hidden');
    scroll.scrollTop = 0;
    root.body.classList.add('modal-open');
    root.addEventListener('keydown', onKeydown);
    /* the rise is delayed a beat behind the card tip; the class drives the CSS transition */
    requestAnimationFrame(() => sheet.classList.add('open'));
    closeButton.focus();
  }

  function close(): void {
    if (!isOpen()) return;
    sheet.classList.remove('open');
    sheet.classList.add('hidden');
    overlay?.classList.remove('on');
    tipped?.classList.remove('away');
    tipped = null;
    root.body.classList.remove('modal-open');
    root.removeEventListener('keydown', onKeydown);
    options.onClose?.();
    const target = returnTo;
    returnTo = null;
    if (target && target.isConnected) target.focus();
  }

  sheet.addEventListener('keydown', trapTab);
  closeButton.addEventListener('click', close);
  overlay?.addEventListener('click', close);

  return { open, close, isOpen };
}
