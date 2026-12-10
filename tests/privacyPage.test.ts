// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** privacy.html is static markup, so test the shipped file. */
const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');
const parse = (file: string) => new DOMParser().parseFromString(read(file), 'text/html');
const privacy = parse('privacy.html');
const index = parse('index.html');

describe('privacy page', () => {
  it('has the same header as the main page', () => {
    expect(privacy.querySelector('header.top')?.outerHTML).toBe(index.querySelector('header.top')?.outerHTML);
  });

  it('is titled and headed as the privacy page', () => {
    expect(privacy.title).toBe('Privacy | Pantry Roulette');
    expect(privacy.querySelector('main h2')?.textContent).toBe('Privacy');
  });

  it('runs its own module, which loads analytics and wires the opt-out', () => {
    expect(privacy.querySelector('script[type="module"]')?.getAttribute('src')).toBe('/src/privacy.ts');
  });

  it('offers the one opt-out control, labelled in plain words', () => {
    const box = privacy.querySelector<HTMLInputElement>('input#optout[type="checkbox"]');
    expect(box?.closest('label')?.textContent?.trim()).toBe("Don't count my visits on this device");
    expect(privacy.querySelector('#optout-status')?.getAttribute('role')).toBe('status');
    expect(privacy.querySelector('#optout-signal')).not.toBeNull();
  });

  it('lists page visits and the ten events, one line each', () => {
    const items = [...privacy.querySelectorAll('#counted li')].map((li) => li.textContent ?? '');
    expect(items).toHaveLength(11);
    for (const name of ['Visits', 'Spin', 'Surprise', 'Exhausted', 'View recipe', 'Save', 'Print', 'Deal serve', 'Deal remix', 'Pots done', 'View dish']) {
      expect(items.some((text) => text.startsWith(name))).toBe(true);
    }
  });

  it('ends no list item with a period', () => {
    const items = [...privacy.querySelectorAll('li')].map((li) => li.textContent?.trim() ?? '');
    expect(items.length).toBeGreaterThan(0);
    expect(items.filter((text) => text.endsWith('.'))).toEqual([]);
  });

  it('says the leftovers typed are never collected and stay in this browser', () => {
    const text = privacy.body.textContent ?? '';
    expect(text).toContain('The leftovers you type into Leftover Roulette');
    expect(text).toContain('the last list of leftovers you typed');
  });

  it("links GoatCounter's privacy policy", () => {
    expect(privacy.querySelector('a[href="https://www.goatcounter.com/help/privacy"]')).not.toBeNull();
  });

  it('uses no em dashes in its copy', () => {
    expect(privacy.body.textContent).not.toContain('—');
  });

  it('links the same icons and manifest as the main page, all present in public/', () => {
    const links = (doc: Document) =>
      [...doc.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')].map((l) => l.outerHTML);
    expect(links(privacy)).toEqual(links(index));
    for (const link of privacy.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')) {
      const href = link.getAttribute('href') ?? '';
      expect(existsSync(resolve(process.cwd(), 'public', href.slice(1))), href).toBe(true);
    }
  });

  it('is in the sitemap', () => {
    expect(read('public/sitemap.xml')).toContain('<loc>https://pantryroulette.com/privacy.html</loc>');
  });
});
