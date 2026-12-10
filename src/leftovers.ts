import './styles/leftovers-page.css';

import { createAnalytics } from './analytics';
import { resolveStorage } from './browserStorage';
import { createLeftoverStore } from './storage/leftovers';
import { createLeftoverGame } from './ui/leftoverGame';

const storage = resolveStorage(() => window.localStorage);
const analytics = createAnalytics({ document, window, env: { hostname: location.hostname, navigator, storage } });
analytics.init();

/** A duration token from tokens.css in milliseconds, or the fallback if it cannot be read. */
function token(name: string, fallback: number): number {
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

createLeftoverGame(document, {
  store: createLeftoverStore(storage),
  random: Math.random,
  track: (name) => analytics.track(name),
  reduceMotion: () => motion.matches,
  timing: { lift: token('--lid-lift', 250), stagger: token('--lid-stagger', 50), glow: token('--pot-glow', 1000) },
});
