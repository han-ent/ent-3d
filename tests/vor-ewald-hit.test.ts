import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';

type Page = {
  setViewport: (box: { width: number; height: number }) => Promise<void>;
  goto: (url: string, options: { waitUntil: string }) => Promise<void>;
  waitForFunction: (fn: () => boolean) => Promise<void>;
  click: (selector: string) => Promise<void>;
  mouse: { click: (x: number, y: number) => Promise<void> };
  evaluate: (fn: (...args: any[]) => any, ...args: any[]) => Promise<any>;
  close: () => Promise<void>;
};

type Browser = { newPage: () => Promise<Page>; close: () => Promise<void> };

async function origin(): Promise<{ url: string; close: () => Promise<void> }> {
  try {
    if ((await fetch('http://127.0.0.1:5173/ent-3d/vor/')).ok) return { url: 'http://127.0.0.1:5173', close: async () => {} };
  } catch {
    /* start a server below */
  }
  const server: ViteDevServer = await createServer({
    configFile: resolve(import.meta.dirname, '../vite.config.ts'),
    server: { host: '127.0.0.1', port: 4179, strictPort: true },
  });
  await server.listen();
  return { url: 'http://127.0.0.1:4179', close: () => server.close() };
}

type RawPage = {
  setViewport?: (box: { width: number; height: number }) => Promise<void>;
  setViewportSize?: (box: { width: number; height: number }) => Promise<void>;
  goto: (url: string, options: { waitUntil: string }) => Promise<void>;
  waitForFunction: (fn: () => boolean) => Promise<void>;
  click: (selector: string) => Promise<void>;
  mouse: { click: (x: number, y: number) => Promise<void> };
  evaluate: (fn: (...args: any[]) => any, ...args: any[]) => Promise<any>;
  close: () => Promise<void>;
};

function adapt(raw: { newPage: () => Promise<RawPage>; close: () => Promise<void> }): Browser {
  return {
    close: () => raw.close(),
    newPage: async () => {
      const page = await raw.newPage();
      const playwright = typeof page.setViewport !== 'function';
      return {
        setViewport: (box) => (playwright ? page.setViewportSize!(box) : page.setViewport!(box)),
        goto: (url, options) => page.goto(url, { waitUntil: playwright && options.waitUntil === 'networkidle0' ? 'networkidle' : options.waitUntil }),
        waitForFunction: (fn) => page.waitForFunction(fn),
        click: (selector) => page.click(selector),
        mouse: page.mouse,
        evaluate: (fn, ...args) => page.evaluate(fn, ...args),
        close: () => page.close(),
      };
    },
  };
}

async function launch(): Promise<Browser | null> {
  try {
    const playwright = createRequire(import.meta.url)('playwright') as {
      chromium: { launch: (options: object) => Promise<{ newPage: () => Promise<RawPage>; close: () => Promise<void> }> };
    };
    return adapt(await playwright.chromium.launch({ headless: true, args: ['--no-sandbox'] }));
  } catch {
    /* Playwright is installed in CI. Locally, fall back to the system Chrome. */
  }
  const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome'].find((path) => existsSync(path));
  if (!chrome) return null;
  try {
    const puppeteer = createRequire(import.meta.url)('/tmp/node_modules/puppeteer-core') as {
      launch: (options: object) => Promise<{ newPage: () => Promise<RawPage>; close: () => Promise<void> }>;
    };
    return adapt(await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] }));
  } catch {
    return null;
  }
}

describe('Ewald controls stay hittable', () => {
  let browser: Browser | null = null;
  let base = '';
  let closeServer: () => Promise<void> = async () => {};

  afterAll(async () => {
    await browser?.close();
    await closeServer();
  });

  async function pageAt(width: number, height: number): Promise<Page> {
    if (!browser) {
      browser = await launch();
      if (!browser) {
        if (process.env.CI) throw new Error('Chromium is required in CI. Install Playwright chromium before npm test.');
        return null as unknown as Page;
      }
      const served = await origin();
      base = served.url;
      closeServer = served.close;
    }
    const page = await browser.newPage();
    await page.setViewport({ width, height });
    await page.goto(`${base}/ent-3d/vor/?shot=1`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.querySelector('#vor-status')?.hasAttribute('hidden') ?? false);
    return page;
  }

  it('hit-tests every control to itself at 375x667 and 390x844', async () => {
    for (const [width, height] of [
      [375, 667],
      [390, 844],
    ] as const) {
      const page = await pageAt(width, height);
      if (!page) return;
      await page.click('#vor-ewald-open');
      const missed = await page.evaluate(() => {
        const ids = ['vor-accel', 'vor-cutoff', 'vor-bar-r', 'vor-bar-l', 'vor-rule-low', 'vor-rule-gap', 'vor-rule-bvp'];
        const panel = document.querySelector('.vor-ewald');
        if (!(panel instanceof HTMLElement)) return ids;
        panel.scrollTop = panel.scrollHeight;
        return ids.filter((id) => {
          const el = document.getElementById(id);
          if (!el) return true;
          el.scrollIntoView({ block: 'center', inline: 'nearest' });
          const rect = el.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return hit !== el && !el.contains(hit);
        });
      });
      expect(missed, `${width}x${height}`).toEqual([]);
      const overflow = await page.evaluate(() => {
        return [...document.querySelectorAll('#vor-sequence, #vor-ewald-open, #vor-more')].filter((el) => {
          const box = el.getBoundingClientRect();
          return box.right > window.innerWidth + 0.5 || box.left < -0.5;
        }).map((el) => el.id);
      });
      expect(overflow, `${width}x${height} toolbar`).toEqual([]);
      if (width === 390) {
        await page.click('#vor-ewald [data-hypo="both"]');
        await page.waitForFunction(() => {
          const nums = document.querySelector('#vor-rule-low')?.textContent?.match(/\d+\.\d+/g) ?? [];
          const low = document.querySelector('#vor-rule-low')?.parentElement?.querySelector('.vor-grade-c')?.classList.contains('is-live');
          const bvp = document.querySelector('#vor-rule-bvp')?.parentElement?.querySelector('.vor-grade-c')?.classList.contains('is-live');
          return nums.length === 2 && nums.every((value) => Number(value) < 0.6) && low === true && bvp === true;
        });
      }
      await page.close();
    }
  }, 60_000);

  it('keeps the landscape name card off every station and the caption', async () => {
    for (const [width, height, spot] of [
      [667, 375, 'rhc'],
      [844, 390, 'mlf-rh'],
      [915, 412, 'rhc'],
    ] as const) {
      const page = await pageAt(width, height);
      if (!page) return;
      const point = await page.evaluate((id: string) => {
        const spotEl = document.querySelector(`[data-spot="${id}"]`);
        const rect = spotEl?.getBoundingClientRect();
        return { x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2, y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2 };
      }, spot);
      await page.mouse.click(point.x, point.y);
      const result = await page.evaluate(() => {
        const pop = document.querySelector('#vor-pop');
        if (!(pop instanceof HTMLElement) || pop.hidden) return { covered: ['pop-closed'], clipped: true, caption: true };
        const popBox = pop.getBoundingClientRect();
        const covered = [...document.querySelectorAll('[data-spot]')].filter((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.width < 1) return false;
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return hit !== el && !el.contains(hit);
        }).map((el) => el.getAttribute('data-spot') ?? '');
        const text = pop.querySelector('.vor-pop-en')?.getBoundingClientRect();
        const clipped = !text || text.bottom > popBox.bottom + 1 || text.right > popBox.right + 1 || text.top < popBox.top - 1;
        const caption = document.querySelector('.vor-seq-main')?.getBoundingClientRect();
        const captionCovered = !!caption && caption.width > 1 && caption.left < popBox.right && caption.right > popBox.left && caption.top < popBox.bottom && caption.bottom > popBox.top;
        return { covered, clipped, caption: captionCovered };
      });
      expect(result.covered, `${width}x${height}`).toEqual([]);
      expect(result.clipped, `${width}x${height} text`).toBe(false);
      expect(result.caption, `${width}x${height} caption`).toBe(false);
      await page.close();
    }
  }, 60_000);

  it('keeps every desktop station tappable while Ewald is open', async () => {
    for (const [width, height] of [
      [1280, 800],
      [960, 800],
    ] as const) {
      const page = await pageAt(width, height);
      if (!page) return;
      await page.click('#vor-ewald-open');
      const missed = await page.evaluate(() => {
        const panel = document.querySelector('.vor-ewald');
        const svg = document.querySelector('.vor-board-svg');
        if (!(panel instanceof HTMLElement) || !svg) return ['missing'];
        const panelBox = panel.getBoundingClientRect();
        const diagram = svg.getBoundingClientRect();
        const overDiagram = panelBox.left < diagram.right - 1 && panelBox.right > diagram.left + 1 && panelBox.top < diagram.bottom - 1 && panelBox.bottom > diagram.top + 1;
        const covered = [...document.querySelectorAll('[data-spot]')].filter((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.width < 1) return false;
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return hit !== el && !el.contains(hit);
        }).map((el) => el.getAttribute('data-spot') ?? '');
        const sheetHidden = getComputedStyle(document.querySelector('.vor-sheet')!).visibility === 'hidden';
        return overDiagram || sheetHidden ? ['panel-over-diagram-or-sheet-hidden', ...covered] : covered;
      });
      expect(missed, `${width}x${height}`).toEqual([]);
      await page.close();
    }
  }, 60_000);

  it('shows the whole Ewald panel beside the diagram and the description', async () => {
    for (const [width, height] of [
      [960, 800],
      [1000, 800],
      [1100, 800],
      [820, 1180],
      [1280, 800],
    ] as const) {
      const page = await pageAt(width, height);
      if (!page) return;
      await page.click('#vor-ewald-open');
      const result = await page.evaluate(() => {
        const panel = document.querySelector('.vor-ewald');
        const diagram = document.querySelector('.vor-board-svg');
        const texts = [...document.querySelectorAll('.vor-sheet h2, .vor-sheet-lead, .vor-sheet .vor-note')];
        if (!(panel instanceof HTMLElement) || !diagram || texts.length === 0) return { missing: true };
        const panelBox = panel.getBoundingClientRect();
        const diagramBox = diagram.getBoundingClientRect();
        const hits = (a: DOMRect, b: DOMRect) =>
          a.width > 1 && b.width > 1 && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
        const textBoxes = texts.map((el) => el.getBoundingClientRect());
        const controls = ['vor-accel', 'vor-cutoff', 'vor-cutoff-read', 'vor-bar-r', 'vor-bar-l', 'vor-fire-r', 'vor-fire-l'].map((id) => {
          const el = document.getElementById(id);
          const box = el?.getBoundingClientRect();
          return !box || box.bottom > panelBox.bottom + 1 || box.top < panelBox.top - 1 || box.height < 1;
        });
        return {
          missing: false,
          fits: panel.scrollHeight <= panel.clientHeight + 1,
          overDiagram: hits(panelBox, diagramBox),
          overText: textBoxes.some((box) => hits(panelBox, box)),
          textSeen: textBoxes.every((box) => box.height > 8 && box.top >= 0 && box.bottom <= window.innerHeight + 1),
          diagramSeen: diagramBox.width > 120 && diagramBox.height > 120,
          controlsClipped: controls.some(Boolean),
        };
      });
      expect(result.missing, `${width}x${height}`).toBe(false);
      expect(result.fits, `${width}x${height} fit`).toBe(true);
      expect(result.overDiagram, `${width}x${height} diagram`).toBe(false);
      expect(result.overText, `${width}x${height} text`).toBe(false);
      expect(result.textSeen, `${width}x${height} text visible`).toBe(true);
      expect(result.diagramSeen, `${width}x${height} diagram visible`).toBe(true);
      expect(result.controlsClipped, `${width}x${height} controls`).toBe(false);
      await page.close();
    }
  }, 60_000);

  it('keeps the toolbar tappable and can close Ewald below 810px', async () => {
    for (const [width, height] of [
      [768, 1024],
      [800, 600],
      [809, 900],
    ] as const) {
      const page = await pageAt(width, height);
      if (!page) return;
      await page.click('#vor-ewald-open');
      const missed = await page.evaluate(() => {
        return ['#vor-sequence', '#vor-ewald-open', '#vor-more'].filter((selector) => {
          const el = document.querySelector(selector);
          if (!(el instanceof HTMLElement)) return true;
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return hit !== el && !el.contains(hit);
        });
      });
      expect(missed, `${width}x${height}`).toEqual([]);
      await page.click('#vor-ewald-open');
      const open = await page.evaluate(() => document.body.classList.contains('is-ewald'));
      expect(open, `${width}x${height} closed`).toBe(false);
      await page.close();
    }
  }, 60_000);

  it('keeps the Ewald panel off the diagram key region at 768x1024', async () => {
    const page = await pageAt(768, 1024);
    if (!page) return;
    await page.click('#vor-ewald-open');
    const overlap = await page.evaluate(() => {
      const panel = document.querySelector('.vor-ewald');
      const spots = [...document.querySelectorAll('[data-spot]')].map((el) => el.getBoundingClientRect()).filter((box) => box.width > 1);
      if (!(panel instanceof HTMLElement) || spots.length === 0) return true;
      const panelBox = panel.getBoundingClientRect();
      const key = {
        left: Math.min(...spots.map((box) => box.left)),
        top: Math.min(...spots.map((box) => box.top)),
        right: Math.max(...spots.map((box) => box.right)),
        bottom: Math.max(...spots.map((box) => box.bottom)),
      };
      return panelBox.left < key.right - 1 && panelBox.right > key.left + 1 && panelBox.top < key.bottom - 1 && panelBox.bottom > key.top + 1;
    });
    expect(overlap).toBe(false);
    await page.close();
  }, 60_000);

  it('keeps the EN button above the stage from 768 to 808', async () => {
    for (const [width, height] of [
      [768, 1024],
      [780, 1000],
      [800, 600],
      [808, 900],
    ] as const) {
      for (const open of [false, true]) {
        const page = await pageAt(width, height);
        if (!page) return;
        if (open) await page.click('#vor-ewald-open');
        const before = await page.evaluate(() => {
          const button = document.querySelector('.lang-btn');
          if (!(button instanceof HTMLElement)) return '';
          const box = button.getBoundingClientRect();
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return hit === button ? button.textContent?.trim() ?? '' : '';
        });
        expect(before, `${width}x${height} ewald ${open}`).not.toBe('');
        await page.click('.lang-btn');
        const after = await page.evaluate(() => document.querySelector('.lang-btn')?.textContent?.trim() ?? '');
        expect(after, `${width}x${height} toggled`).not.toBe(before);
        await page.close();
      }
    }
  }, 60_000);

  it('can scroll the vHIT list into reach on a short window', async () => {
    for (const [width, height] of [
      [1366, 768],
      [1280, 720],
      [1024, 768],
    ] as const) {
      const page = await pageAt(width, height);
      if (!page) return;
      await page.click('#vor-ewald-open');
      const hit = await page.evaluate(() => {
        const list = document.querySelector('.vor-vhit-rules');
        if (!(list instanceof HTMLElement)) return false;
        list.scrollIntoView({ block: 'center', inline: 'nearest' });
        const box = list.getBoundingClientRect();
        const target = document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height / 2, 8));
        return list === target || list.contains(target);
      });
      expect(hit, `${width}x${height}`).toBe(true);
      await page.close();
    }
  }, 60_000);
});
