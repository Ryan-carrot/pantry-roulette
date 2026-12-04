import { browserOptsOut, isOptedOut, setOptedOut, type PrivacySignals } from '../analytics';
import type { StorageLike } from '../storage/storage';

const COUNTED = 'Visits from this device are counted.';
const NOT_COUNTED = 'Visits from this device are not counted.';

export interface OptOutElements {
  checkbox: HTMLInputElement;
  /** Shown only when the browser already sends GPC or Do Not Track. */
  signalNote: HTMLElement;
  /** A role="status" line saying what is true now. */
  status: HTMLElement;
}

/** The privacy page's "Don't count my visits on this device" box. */
export function wireOptOut(elements: OptOutElements, options: { storage: StorageLike; signals: PrivacySignals }): void {
  const { checkbox, signalNote, status } = elements;
  const { storage, signals } = options;
  const signalled = browserOptsOut(signals);

  /* Read back after every write, so the box shows what storage actually holds. */
  const show = () => {
    checkbox.checked = isOptedOut(storage);
    status.textContent = checkbox.checked || signalled ? NOT_COUNTED : COUNTED;
  };

  signalNote.classList.toggle('hidden', !signalled);
  checkbox.addEventListener('change', () => {
    setOptedOut(storage, checkbox.checked);
    show();
  });
  show();
}
