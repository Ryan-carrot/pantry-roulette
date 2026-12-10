// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import {
  ANALYTICS_EVENTS,
  GOATCOUNTER_ENDPOINT,
  GOATCOUNTER_INTEGRITY,
  GOATCOUNTER_SCRIPT,
  OPT_OUT_KEY,
  browserOptsOut,
  createAnalytics,
  isOptedOut,
  setOptedOut,
  shouldTrack,
  type AnalyticsEvent,
  type TrackingEnv,
} from '../src/analytics';
import type { StorageLike } from '../src/storage/storage';
import { createMemoryStorage } from './helpers/memoryStorage';

function env(overrides: Partial<TrackingEnv> = {}): TrackingEnv {
  return { hostname: 'pantryroulette.com', navigator: {}, storage: createMemoryStorage(), ...overrides };
}

const throwingStorage: StorageLike = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
  removeItem: () => { throw new Error('blocked'); },
};

describe('shouldTrack', () => {
  it('is true on the production hostnames with no signals and no flag', () => {
    expect(shouldTrack(env())).toBe(true);
    expect(shouldTrack(env({ hostname: 'www.pantryroulette.com' }))).toBe(true);
  });

  it('is false on localhost', () => {
    expect(shouldTrack(env({ hostname: 'localhost' }))).toBe(false);
  });

  it('is false on a 100.x Tailscale address', () => {
    expect(shouldTrack(env({ hostname: '100.101.102.103' }))).toBe(false);
  });

  it('is false on a github.io hostname', () => {
    expect(shouldTrack(env({ hostname: 'ryan-carrot.github.io' }))).toBe(false);
  });

  it('is false for a lookalike that only ends with the production name', () => {
    expect(shouldTrack(env({ hostname: 'notpantryroulette.com' }))).toBe(false);
  });

  it('is false when the browser sends Global Privacy Control', () => {
    expect(shouldTrack(env({ navigator: { globalPrivacyControl: true } }))).toBe(false);
  });

  it('is false when the browser sends Do Not Track', () => {
    expect(shouldTrack(env({ navigator: { doNotTrack: '1' } }))).toBe(false);
  });

  it('is false when the opt-out flag is set in storage', () => {
    expect(shouldTrack(env({ storage: createMemoryStorage({ [OPT_OUT_KEY]: 'true' }) }))).toBe(false);
  });

  it('is false when storage cannot be read, so a blocked flag never counts as consent', () => {
    expect(shouldTrack(env({ storage: throwingStorage }))).toBe(false);
  });
});

describe('browser signals', () => {
  it('counts GPC true and DNT "1" as an opt-out, and nothing else', () => {
    expect(browserOptsOut({ globalPrivacyControl: true })).toBe(true);
    expect(browserOptsOut({ doNotTrack: '1' })).toBe(true);
    expect(browserOptsOut({ globalPrivacyControl: false, doNotTrack: '0' })).toBe(false);
    expect(browserOptsOut({ doNotTrack: null })).toBe(false);
    expect(browserOptsOut({})).toBe(false);
  });
});

describe('opt-out flag', () => {
  it('sets and clears the flag', () => {
    const storage = createMemoryStorage();
    expect(isOptedOut(storage)).toBe(false);
    setOptedOut(storage, true);
    expect(isOptedOut(storage)).toBe(true);
    setOptedOut(storage, false);
    expect(isOptedOut(storage)).toBe(false);
  });

  it('does not throw when storage is blocked', () => {
    expect(() => setOptedOut(throwingStorage, true)).not.toThrow();
  });
});

/**
 * The script is mounted in a detached head: happy-dom fires `load` the moment a
 * script joins a live document, and these tests need to choose when it loads.
 * The window is a stand-in for the one count.js writes its global to.
 */
function setup(trackingEnv: TrackingEnv = env()) {
  const head = document.createElement('head');
  const win: { goatcounter?: unknown } = {};
  const analytics = createAnalytics({ document: { createElement: document.createElement.bind(document), head }, window: win, env: trackingEnv });
  const scripts = () => [...head.querySelectorAll('script')];
  /** What count.js does when it runs: define goatcounter.count. Then the load event fires. */
  const load = (count = vi.fn()) => {
    win.goatcounter = { count };
    scripts()[0]?.dispatchEvent(new Event('load'));
    return count;
  };
  return { win, analytics, scripts, load };
}

describe('initAnalytics', () => {
  it('adds no script element when tracking is off', () => {
    const { analytics, scripts } = setup(env({ hostname: 'localhost' }));
    analytics.init();
    expect(scripts()).toHaveLength(0);
  });

  it('adds exactly one script when tracking is on, even if called twice', () => {
    const { analytics, scripts } = setup();
    analytics.init();
    analytics.init();
    expect(scripts()).toHaveLength(1);
  });

  it('loads the pinned count.js with its integrity hash, async, pointed at our endpoint', () => {
    const { analytics, scripts } = setup();
    analytics.init();
    const script = scripts()[0];
    expect(script?.getAttribute('src')).toBe(GOATCOUNTER_SCRIPT);
    expect(GOATCOUNTER_SCRIPT).toBe('https://gc.zgo.at/count.v5.js');
    expect(script?.getAttribute('integrity')).toBe(GOATCOUNTER_INTEGRITY);
    expect(script?.getAttribute('crossorigin')).toBe('anonymous');
    expect(script?.async).toBe(true);
    expect(script?.getAttribute('data-goatcounter')).toBe('https://hexrydevelopment.goatcounter.com/count');
    expect(GOATCOUNTER_ENDPOINT).toBe('https://hexrydevelopment.goatcounter.com/count');
  });
});

describe('track', () => {
  it('queues events made before the script loads and flushes them once', () => {
    const { analytics, load, scripts } = setup();
    analytics.track('spin');
    analytics.init();
    analytics.track('save');
    const count = load();
    expect(count.mock.calls.map(([vars]) => vars)).toEqual([
      { path: 'spin', title: 'spin', event: true },
      { path: 'save', title: 'save', event: true },
    ]);
    scripts()[0]?.dispatchEvent(new Event('load'));
    expect(count).toHaveBeenCalledTimes(2);
  });

  it('sends straight away once loaded', () => {
    const { analytics, load } = setup();
    analytics.init();
    const count = load();
    analytics.track('print');
    expect(count).toHaveBeenLastCalledWith({ path: 'print', title: 'print', event: true });
  });

  it('does nothing when tracking is off, and drops anything queued', () => {
    const { analytics, win } = setup(env({ navigator: { doNotTrack: '1' } }));
    const count = vi.fn();
    win.goatcounter = { count };
    analytics.track('spin');
    analytics.init();
    analytics.track('save');
    expect(count).not.toHaveBeenCalled();
  });

  it('drops the queue and stays silent when the script fails to load', () => {
    const { analytics, scripts, win } = setup();
    analytics.track('spin');
    analytics.init();
    scripts()[0]?.dispatchEvent(new Event('error'));
    const count = vi.fn();
    win.goatcounter = { count };
    analytics.track('save');
    expect(count).not.toHaveBeenCalled();
  });

  it('does not throw when the GoatCounter global is missing', () => {
    const { analytics, scripts } = setup();
    analytics.init();
    scripts()[0]?.dispatchEvent(new Event('load'));
    expect(() => analytics.track('spin')).not.toThrow();
  });

  it('does not let a throwing GoatCounter reach the app', () => {
    const { analytics, load } = setup();
    analytics.track('spin');
    analytics.init();
    expect(() => load(vi.fn(() => { throw new Error('count.js broke'); }))).not.toThrow();
    expect(() => analytics.track('save')).not.toThrow();
  });

  it('rejects a name outside the ten, at compile time and at run time', () => {
    const { analytics, load } = setup();
    analytics.init();
    const count = load();
    // @ts-expect-error 'chicken' is not an AnalyticsEvent
    analytics.track('chicken');
    analytics.track('spin; chicken' as AnalyticsEvent);
    expect(count).not.toHaveBeenCalled();
  });

  it('allows exactly the ten named events', () => {
    expect([...ANALYTICS_EVENTS]).toEqual([
      'spin', 'surprise', 'exhausted', 'view-recipe', 'save', 'print',
      'deal-serve', 'deal-remix', 'pots-done', 'view-dish',
    ]);
  });

  it('sends a Leftover Roulette event as its name and nothing else', () => {
    const { analytics, load } = setup();
    analytics.init();
    const count = load();
    for (const name of ['deal-serve', 'deal-remix', 'pots-done', 'view-dish'] as const) analytics.track(name);
    expect(count.mock.calls).toEqual([
      [{ path: 'deal-serve', title: 'deal-serve', event: true }],
      [{ path: 'deal-remix', title: 'deal-remix', event: true }],
      [{ path: 'pots-done', title: 'pots-done', event: true }],
      [{ path: 'view-dish', title: 'view-dish', event: true }],
    ]);
  });
});
