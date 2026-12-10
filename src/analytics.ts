/**
 * Usage counts through GoatCounter, refused before anything is sent.
 *
 * GoatCounter's count.js ignores Do Not Track, so the opt-out lives here: when
 * shouldTrack() is false the script is never added and the browser never
 * contacts GoatCounter. Events carry a name from a fixed list and nothing else.
 */
import { readJson, writeJson, type StorageLike } from './storage/storage';

declare global {
  interface Window {
    /** Set by count.js once it has run. */
    goatcounter?: unknown;
  }
}

/**
 * Every event the site may count. Names only: no ingredients, recipes, ids, vibes, labels,
 * dish names, counts or typed text. The last four are Leftover Roulette's.
 */
export const ANALYTICS_EVENTS = [
  'spin', 'surprise', 'exhausted', 'view-recipe', 'save', 'print',
  'deal-serve', 'deal-remix', 'pots-done', 'view-dish',
] as const;
export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

/** localStorage key for the privacy page's "Don't count my visits on this device" box. */
export const OPT_OUT_KEY = 'pantryRouletteNoAnalytics';

/** Counting happens only on the live site, never on localhost, a LAN or Tailscale address, or a preview host. */
export const PRODUCTION_HOSTNAMES: readonly string[] = ['pantryroulette.com', 'www.pantryroulette.com'];

export const GOATCOUNTER_ENDPOINT = 'https://hexrydevelopment.goatcounter.com/count';
/** Pinned count.js v5 with its published SRI hash (goatcounter.com/help/countjs-versions). */
export const GOATCOUNTER_SCRIPT = 'https://gc.zgo.at/count.v5.js';
export const GOATCOUNTER_INTEGRITY = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';

/** Queued events beyond this are dropped; a page never needs more before count.js loads. */
const QUEUE_LIMIT = 20;

/** The two browser privacy signals, as `navigator` exposes them. */
export interface PrivacySignals {
  globalPrivacyControl?: boolean | undefined;
  doNotTrack?: string | null | undefined;
}

export interface TrackingEnv {
  hostname: string;
  navigator: PrivacySignals;
  storage: StorageLike;
}

/** True when the browser itself asks not to be tracked (GPC or DNT). */
export function browserOptsOut(signals: PrivacySignals): boolean {
  return signals.globalPrivacyControl === true || signals.doNotTrack === '1';
}

/** True when this device has ticked "Don't count my visits". */
export function isOptedOut(storage: StorageLike): boolean {
  return readJson(storage, OPT_OUT_KEY) === true;
}

export function setOptedOut(storage: StorageLike, optedOut: boolean): void {
  writeJson(storage, OPT_OUT_KEY, optedOut);
}

/** Storage that throws cannot tell us about an opt-out, so it is not taken as consent. */
function canRead(storage: StorageLike): boolean {
  try {
    storage.getItem(OPT_OUT_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Pure: whether this page may count anything at all. */
export function shouldTrack(env: TrackingEnv): boolean {
  return (
    PRODUCTION_HOSTNAMES.includes(env.hostname) &&
    !browserOptsOut(env.navigator) &&
    canRead(env.storage) &&
    !isOptedOut(env.storage)
  );
}

function isAnalyticsEvent(name: unknown): name is AnalyticsEvent {
  return (ANALYTICS_EVENTS as readonly unknown[]).includes(name);
}

export interface Analytics {
  /** Add count.js if shouldTrack() allows it; otherwise do nothing at all. Safe to call twice. */
  init(): void;
  /** Count a named event. Never throws, never waits. */
  track(name: AnalyticsEvent): void;
}

export interface AnalyticsDeps {
  /** Only what the loader needs, so tests can mount the script where it will not auto-load. */
  document: Pick<Document, 'createElement'> & { head: Pick<HTMLElement, 'append'> };
  /** Where count.js puts its `goatcounter` global. */
  window: { goatcounter?: unknown };
  env: TrackingEnv;
}

export function createAnalytics({ document, window, env }: AnalyticsDeps): Analytics {
  let state: 'idle' | 'loading' | 'ready' | 'off' = 'idle';
  let queue: AnalyticsEvent[] = [];

  function send(name: AnalyticsEvent): void {
    try {
      const counter = window.goatcounter as { count?: unknown } | undefined;
      if (typeof counter?.count === 'function') {
        (counter.count as (vars: object) => void)({ path: name, title: name, event: true });
      }
    } catch {
      // Counting is best-effort. A broken count.js must not reach the app.
    }
  }

  function stop(): void {
    state = 'off';
    queue = [];
  }

  function flush(): void {
    if (state !== 'loading') return;
    state = 'ready';
    const pending = queue;
    queue = [];
    pending.forEach(send);
  }

  return {
    init() {
      if (state !== 'idle') return;
      let allowed = false;
      try {
        allowed = shouldTrack(env);
      } catch {
        allowed = false;
      }
      if (!allowed) {
        stop();
        return;
      }
      try {
        const script = document.createElement('script');
        script.async = true;
        script.src = GOATCOUNTER_SCRIPT;
        script.integrity = GOATCOUNTER_INTEGRITY;
        script.crossOrigin = 'anonymous';
        script.dataset.goatcounter = GOATCOUNTER_ENDPOINT;
        script.addEventListener('load', flush, { once: true });
        script.addEventListener('error', stop, { once: true });
        state = 'loading';
        document.head.append(script);
      } catch {
        stop();
      }
    },

    track(name) {
      if (!isAnalyticsEvent(name) || state === 'off') return;
      if (state === 'ready') {
        send(name);
        return;
      }
      if (queue.length < QUEUE_LIMIT) queue.push(name);
    },
  };
}
