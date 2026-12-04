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

describe('icons and manifest', () => {
  const links = [...doc.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')];
  const hrefs = links.map((link) => link.getAttribute('href') ?? '');

  it('links the svg, 96px png and ico favicons, the apple touch icon and the manifest', () => {
    const find = (selector: string) => doc.querySelector(selector)?.getAttribute('href');
    expect(find('link[rel="icon"][type="image/svg+xml"]')).toBe('/favicon.svg');
    expect(find('link[rel="icon"][type="image/png"][sizes="96x96"]')).toBe('/favicon-96x96.png');
    expect(find('link[rel="icon"][href="/favicon.ico"]')).toBe('/favicon.ico');
    expect(find('link[rel="apple-touch-icon"][sizes="180x180"]')).toBe('/apple-touch-icon.png');
    expect(find('link[rel="manifest"]')).toBe('/site.webmanifest');
  });

  it('serves every linked icon and the manifest from public/', () => {
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(inPublic(href), href).toBe(true);
  });

  it('no longer links or ships the v1 16px and 32px favicons', () => {
    expect(html).not.toContain('favicon-16x16');
    expect(html).not.toContain('favicon-32x32');
    expect(inPublic('/favicon-16x16.png')).toBe(false);
    expect(inPublic('/favicon-32x32.png')).toBe(false);
  });

  it('keeps the theme-color meta on the page surface', () => {
    expect(doc.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#100c18');
  });
});

interface Manifest {
  name: string;
  short_name: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
  theme_color: string;
  background_color: string;
  display: string;
  start_url: string;
  scope: string;
}

describe('site.webmanifest', () => {
  let parsed: Manifest | undefined;
  /** Read on first use, so a missing or broken file fails each test rather than the whole file. */
  const manifest = (): Manifest => (parsed ??= JSON.parse(readFileSync(resolve(root, 'public/site.webmanifest'), 'utf8')) as Manifest);

  it('names the app in full, with no abbreviation', () => {
    expect(manifest().name).toBe('Pantry Roulette');
    expect(manifest().short_name).toBe('Pantry Roulette');
  });

  it('lists the 192 and 512 icons as "any", never maskable, and they exist', () => {
    expect(manifest().icons.map((icon) => icon.sizes)).toEqual(['192x192', '512x512']);
    for (const icon of manifest().icons) {
      expect(icon.purpose).toBe('any');
      expect(icon.type).toBe('image/png');
      expect(inPublic(icon.src), icon.src).toBe(true);
    }
  });

  it('uses the surface colours and opens in the browser', () => {
    expect(manifest().theme_color).toBe('#100c18');
    expect(manifest().background_color).toBe('#1a1426');
    expect(manifest().display).toBe('browser');
  });

  it('starts at and is scoped to the site root', () => {
    expect(manifest().start_url).toBe('/');
    expect(manifest().scope).toBe('/');
  });
});

describe('social preview', () => {
  const meta = (attr: string, value: string) => doc.querySelector(`meta[${attr}="${value}"]`)?.getAttribute('content');
  const image = 'https://pantryroulette.com/og-image.jpg';

  it('points Open Graph and Twitter at the JPEG product image', () => {
    expect(meta('property', 'og:image')).toBe(image);
    expect(meta('name', 'twitter:image')).toBe(image);
  });

  it('gives the Open Graph image its size and alt text', () => {
    expect(meta('property', 'og:image:width')).toBe('1200');
    expect(meta('property', 'og:image:height')).toBe('630');
    expect(meta('property', 'og:image:alt')?.length).toBeGreaterThan(0);
  });

  it('gives the Twitter image the same alt text', () => {
    expect(meta('name', 'twitter:image:alt')).toBe(meta('property', 'og:image:alt'));
  });

  it('ships the linked image from public/, and not the old PNG', () => {
    const linked = new URL(meta('property', 'og:image') ?? '').pathname;
    expect(inPublic(linked), linked).toBe(true);
    expect(inPublic('/og-image.png')).toBe(false);
    expect(html).not.toContain('og-image.png');
  });
});
