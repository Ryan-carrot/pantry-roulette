// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** leftovers.html is static markup, so test the shipped file. */
const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');
const parse = (file: string) => new DOMParser().parseFromString(read(file), 'text/html');
const leftovers = parse('leftovers.html');
const index = parse('index.html');
const privacy = parse('privacy.html');

describe('leftovers page', () => {
  it('is titled, described and canonical like the other pages', () => {
    expect(leftovers.title).toBe('Leftover Roulette | Pantry Roulette');
    expect(leftovers.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://pantryroulette.com/leftovers.html');
    expect(leftovers.querySelector('meta[name="description"]')?.getAttribute('content')?.length).toBeGreaterThan(20);
    expect(leftovers.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#100c18');
  });

  it('reuses the social preview image', () => {
    expect(leftovers.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe('https://pantryroulette.com/og-image.jpg');
    expect(leftovers.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe('https://pantryroulette.com/leftovers.html');
  });

  it('runs its own module', () => {
    expect(leftovers.querySelector('script[type="module"]')?.getAttribute('src')).toBe('/src/leftovers.ts');
  });

  it('links the same icons and manifest as the main page', () => {
    const links = (doc: Document) =>
      [...doc.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')].map((l) => l.outerHTML);
    expect(links(leftovers)).toEqual(links(index));
  });

  it('has every id the game needs', () => {
    const ids = [
      'main-content', 'leftovers', 'leftovers-hint', 'mode', 'mode-hint', 'pot-count', 'deal-btn', 'sample-btn',
      'game-message', 'serve-instead-btn', 'table', 'table-title', 'table-notes', 'pots', 'pot-notes', 'verdict',
      'lift-all-btn', 'again-btn', 'pot-status', 'food-safety',
      'overlay', 'dish-sheet', 'dish-scroll', 'dish-eyebrow', 'dish-title', 'dish-meta', 'dish-tick-count',
      'dish-ingredients', 'dish-steps', 'dish-close',
    ];
    for (const id of ids) expect(leftovers.getElementById(id), id).not.toBeNull();
  });

  it('offers Serve and Remix as a radio group, Serve checked', () => {
    const radios = [...leftovers.querySelectorAll<HTMLInputElement>('#mode input[type="radio"][name="mode"]')];
    expect(radios.map((radio) => radio.value)).toEqual(['serve', 'remix']);
    expect(radios.map((radio) => radio.closest('label')?.textContent?.trim())).toEqual(['Serve them', 'Remix them']);
    expect(radios[0]?.hasAttribute('checked')).toBe(true);
  });

  it('offers 3, 4 and 5 pots, 4 checked, hidden until Remix is chosen', () => {
    const picker = leftovers.getElementById('pot-count');
    const radios = [...leftovers.querySelectorAll<HTMLInputElement>('#pot-count input[name="pot-count"]')];
    expect(radios.map((radio) => radio.value)).toEqual(['3', '4', '5']);
    expect(radios.find((radio) => radio.hasAttribute('checked'))?.value).toBe('4');
    expect(picker?.hasAttribute('hidden')).toBe(true);
  });

  it('gives the sheet a Close button and nothing else in its bar', () => {
    const bar = leftovers.querySelector('#dish-sheet .sheet-bar');
    expect([...(bar?.querySelectorAll('button') ?? [])].map((b) => b.id)).toEqual(['dish-close']);
    expect(leftovers.getElementById('dish-sheet')?.getAttribute('role')).toBe('dialog');
  });

  it('announces lifts politely', () => {
    expect(leftovers.getElementById('pot-status')?.getAttribute('aria-live')).toBe('polite');
  });

  it('keeps the pots out of the markup', () => {
    expect(leftovers.getElementById('pots')?.children).toHaveLength(0);
  });

  it('shows the food safety note with the USDA link', () => {
    const note = leftovers.getElementById('food-safety');
    expect(note?.textContent?.replace(/\s+/g, ' ')).toContain(
      'Leftovers keep 3 to 4 days in the fridge. Reheat until steaming hot all the way through, 165°F (74°C). When in doubt, throw it out.',
    );
    const link = note?.querySelector('a');
    expect(link?.textContent).toBe('USDA guidance');
    expect(link?.getAttribute('href')).toBe('https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety');
    expect(link?.getAttribute('rel')).toBe('noopener');
    expect(note?.closest('[hidden], .hidden')).toBeNull();
  });

  it('says what stays in the browser and links the privacy page', () => {
    const line = leftovers.querySelector('.privacy-note');
    expect(line?.textContent?.replace(/\s+/g, ' ').trim()).toContain(
      'What you type stays in this browser. We count that a game was played, never what was in it.',
    );
    expect(line?.querySelector('a[href="/privacy.html"]')).not.toBeNull();
  });

  it('uses no em dashes in its copy', () => {
    expect(leftovers.body.textContent).not.toContain('—');
  });

  it('is in the sitemap', () => {
    expect(read('public/sitemap.xml')).toContain('<loc>https://pantryroulette.com/leftovers.html</loc>');
  });

  it('is a build input', () => {
    expect(read('vite.config.ts')).toMatch(/leftovers:\s*fileURLToPath\(new URL\('\.\/leftovers\.html'/);
  });
});

describe('Games nav', () => {
  it.each([
    ['index.html', index, '/leftovers.html', 'Got leftovers? Play Leftover Roulette'],
    ['leftovers.html', leftovers, '/', 'Back to Pantry Roulette'],
  ])('%s links to the other game, outside the header', (_file, doc, href, text) => {
    const nav = doc.querySelector('nav[aria-label="Games"]');
    expect(nav?.classList.contains('page-switch')).toBe(true);
    expect(nav?.closest('header')).toBeNull();
    expect(nav?.previousElementSibling?.matches('header.top')).toBe(true);
    const link = nav?.querySelector('a');
    expect(link?.getAttribute('href')).toBe(href);
    expect(link?.textContent).toBe(text);
  });

  it('leaves the privacy page without one', () => {
    expect(privacy.querySelector('nav[aria-label="Games"]')).toBeNull();
  });
});

describe('index bundle', () => {
  /** Every module main.ts reaches through relative imports. */
  function graph(entry: string): Set<string> {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/^\s*import\s+(?:[^'"]*?\s+from\s+)?'(\.[^']+)'/gm)) {
        const spec = match[1] ?? '';
        if (spec.endsWith('.css')) continue;
        const base = resolve(dirname(file), spec);
        const next = [`${base}.ts`, resolve(base, 'index.ts')].find((candidate) => existsSync(candidate));
        if (next) visit(next);
      }
    };
    visit(resolve(process.cwd(), entry));
    return seen;
  }

  it('does not include the leftover model or the leftover page', () => {
    const files = [...graph('src/main.ts')].map((file) => file.replace(`${process.cwd()}/`, ''));
    expect(files).toContain('src/ui/modal.ts');
    expect(files.filter((file) => /leftover/i.test(file))).toEqual([]);
  });

  it('is what the leftovers page uses, so the check above can see it', () => {
    const files = [...graph('src/leftovers.ts')].map((file) => file.replace(`${process.cwd()}/`, ''));
    expect(files).toContain('src/core/leftovers/index.ts');
  });
});
