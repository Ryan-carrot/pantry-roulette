import './styles/privacy-page.css';

import { createAnalytics } from './analytics';
import { resolveStorage } from './browserStorage';
import { wireOptOut } from './ui/optOut';

const storage = resolveStorage(() => window.localStorage);

const checkbox = document.getElementById('optout');
const signalNote = document.getElementById('optout-signal');
const status = document.getElementById('optout-status');
if (checkbox instanceof HTMLInputElement && signalNote && status) {
  wireOptOut({ checkbox, signalNote, status }, { storage, signals: navigator });
}

createAnalytics({ document, window, env: { hostname: location.hostname, navigator, storage } }).init();
