import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/',
  build: {
    rolldownOptions: {
      /* Three pages: Pantry Roulette, Leftover Roulette and the privacy page. */
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        leftovers: fileURLToPath(new URL('./leftovers.html', import.meta.url)),
        privacy: fileURLToPath(new URL('./privacy.html', import.meta.url)),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    css: true,
    environmentOptions: {
      happyDOM: {
        /*
         * Tests are hermetic. happy-dom otherwise fetches any stylesheet, script or
         * iframe in markup a test parses (index.html links Google Fonts), and the
         * request is aborted at teardown with errors after the summary.
         */
        settings: {
          disableCSSFileLoading: true,
          disableJavaScriptFileLoading: true,
          disableIframePageLoading: true,
          handleDisabledFileLoadingAsSuccess: true,
        },
      },
    },
  },
});
