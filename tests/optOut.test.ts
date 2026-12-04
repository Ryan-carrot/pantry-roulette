// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { OPT_OUT_KEY, isOptedOut, type PrivacySignals } from '../src/analytics';
import type { StorageLike } from '../src/storage/storage';
import { wireOptOut } from '../src/ui/optOut';
import { createMemoryStorage } from './helpers/memoryStorage';

/** The privacy page's control, as privacy.html marks it up. */
function render(storage: StorageLike, signals: PrivacySignals = {}) {
  document.body.replaceChildren();
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  const signalNote = document.createElement('p');
  signalNote.className = 'hidden';
  const status = document.createElement('p');
  document.body.append(checkbox, signalNote, status);
  wireOptOut({ checkbox, signalNote, status }, { storage, signals });
  const toggle = () => checkbox.click();
  return { checkbox, signalNote, status, toggle };
}

describe('opt-out checkbox', () => {
  it('starts unticked with no flag, and says visits are counted', () => {
    const { checkbox, status } = render(createMemoryStorage());
    expect(checkbox.checked).toBe(false);
    expect(status.textContent).toBe('Visits from this device are counted.');
  });

  it('sets the flag when ticked and clears it when unticked', () => {
    const storage = createMemoryStorage();
    const { toggle, status } = render(storage);
    toggle();
    expect(isOptedOut(storage)).toBe(true);
    expect(status.textContent).toBe('Visits from this device are not counted.');
    toggle();
    expect(isOptedOut(storage)).toBe(false);
    expect(status.textContent).toBe('Visits from this device are counted.');
  });

  it('reflects the saved choice on reload', () => {
    const storage = createMemoryStorage();
    render(storage).toggle();
    expect(render(storage).checkbox.checked).toBe(true);
    expect(storage.getItem(OPT_OUT_KEY)).not.toBeNull();
  });

  it('says plainly when a browser signal already opts this browser out', () => {
    const { signalNote, status } = render(createMemoryStorage(), { globalPrivacyControl: true });
    expect(signalNote.classList.contains('hidden')).toBe(false);
    expect(status.textContent).toBe('Visits from this device are not counted.');
  });

  it('keeps the signal note hidden without a signal', () => {
    expect(render(createMemoryStorage(), { doNotTrack: '0' }).signalNote.classList.contains('hidden')).toBe(true);
  });
});
