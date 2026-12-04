// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The header, head links and manifest are static files, so test what ships. */
const root = process.cwd();
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const doc = new DOMParser().parseFromString(html, 'text/html');
const tokens = readFileSync(resolve(root, 'src/styles/tokens.css'), 'utf8');

/** A root-relative URL such as `/favicon.svg` is served from `public/`. */
const inPublic = (href: string): boolean => existsSync(resolve(root, 'public', href.replace(/^\//, '')));

/**
 * The accessible name of an element whose content is text and images:
 * text nodes as written, images by their alt. Enough for the header, which has no ARIA naming.
 */
function accessibleName(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
  if (node instanceof HTMLImageElement) return node.getAttribute('alt') ?? '';
  return [...node.childNodes].map(accessibleName).join('');
}

describe('header logo', () => {
  const h1 = doc.querySelector('header.top h1');
  const logo = h1?.querySelector('img');

  it('shows the wheel from a static file, as a decorative image', () => {
    expect(logo?.getAttribute('src')).toBe('/icon.svg');
    expect(logo?.getAttribute('alt')).toBe('');
    expect(inPublic('/icon.svg')).toBe(true);
  });

  it('sets width and height to the --logo-size token', () => {
    const size = /--logo-size:\s*(\d+)px/.exec(tokens)?.[1];
    expect(size).toBeDefined();
    expect(logo?.getAttribute('width')).toBe(size);
    expect(logo?.getAttribute('height')).toBe(size);
  });

  it('keeps the heading name exactly "Pantry Roulette"', () => {
    expect(h1).not.toBeNull();
    expect(h1?.hasAttribute('aria-label')).toBe(false);
    expect(h1?.hasAttribute('aria-labelledby')).toBe(false);
    expect(accessibleName(h1 as Node).trim()).toBe('Pantry Roulette');
  });

  it('keeps one h1, the tagline and the page title', () => {
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelector('header.top .tagline')?.textContent).toBe('Spin the wheel. Feed yourself.');
    expect(doc.title).toBe('Pantry Roulette');
  });
});
