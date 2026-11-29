import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome'].find((path) => existsSync(path));
const puppeteerPath = ['/tmp/node_modules/puppeteer-core', 'puppeteer-core'].find((name) => {
  try {
    createRequire(import.meta.url).resolve(name);
    return true;
  } catch {
    return false;
  }
});

describe.skipIf(!chrome || !puppeteerPath)('Ewald controls sit above the sheet', () => {
  it('hit-tests every control to itself at 375x667 and 390x844', async () => {
    let server = false;
    try {
      server = (await fetch('http://127.0.0.1:5173/ent-3d/vor/')).ok;
    } catch {
      server = false;
    }
    if (!server) return;
    const puppeteer = createRequire(import.meta.url)(puppeteerPath!) as {
      launch: (options: object) => Promise<{
        newPage: () => Promise<{
          setViewport: (box: object) => Promise<void>;
          goto: (url: string, options: object) => Promise<void>;
          waitForFunction: (fn: () => boolean) => Promise<void>;
          click: (selector: string) => Promise<void>;
          evaluate: (fn: () => string[]) => Promise<string[]>;
          close: () => Promise<void>;
        }>;
        close: () => Promise<void>;
      }>;
    };
    const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
    try {
      for (const [width, height] of [
        [375, 667],
        [390, 844],
      ] as const) {
        const page = await browser.newPage();
        await page.setViewport({ width, height });
        await page.goto('http://127.0.0.1:5173/ent-3d/vor/?shot=1', { waitUntil: 'networkidle0' });
        await page.waitForFunction(() => document.querySelector('#vor-status')?.hasAttribute('hidden') ?? false);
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
        if (width === 390) {
          await page.click('#vor-ewald [data-hypo="both"]');
          await page.waitForFunction(() => {
            const nums = document.querySelector('#vor-rule-low')?.textContent?.match(/\d+\.\d+/g) ?? [];
            return nums.length === 2 && nums.every((value) => Number(value) < 0.6);
          });
        }
        const overflow = await page.evaluate(() => {
          return [...document.querySelectorAll('#vor-sequence, #vor-ewald-open, #vor-more')].filter((el) => {
            const box = el.getBoundingClientRect();
            return box.right > window.innerWidth + 0.5 || box.left < -0.5;
          }).map((el) => el.id);
        });
        expect(overflow, `${width}x${height} toolbar`).toEqual([]);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  });

  it('keeps the landscape name card off every station', async () => {
    let server = false;
    try {
      server = (await fetch('http://127.0.0.1:5173/ent-3d/vor/')).ok;
    } catch {
      server = false;
    }
    if (!server) return;
    const puppeteer = createRequire(import.meta.url)(puppeteerPath!) as {
      launch: (options: object) => Promise<{
        newPage: () => Promise<{
          setViewport: (box: object) => Promise<void>;
          goto: (url: string, options: object) => Promise<void>;
          waitForFunction: (fn: () => boolean) => Promise<void>;
          mouse: { click: (x: number, y: number) => Promise<void> };
          evaluate: (fn: () => string[] | { x: number; y: number }) => Promise<string[] | { x: number; y: number }>;
          close: () => Promise<void>;
        }>;
        close: () => Promise<void>;
      }>;
    };
    const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
    try {
      for (const [width, height] of [
        [667, 375],
        [844, 390],
        [915, 412],
      ] as const) {
        const page = await browser.newPage();
        await page.setViewport({ width, height });
        await page.goto('http://127.0.0.1:5173/ent-3d/vor/?shot=1', { waitUntil: 'networkidle0' });
        await page.waitForFunction(() => document.querySelector('#vor-status')?.hasAttribute('hidden') ?? false);
        const point = (await page.evaluate(() => {
          const spot = document.querySelector('[data-spot="rhc"]');
          const rect = spot?.getBoundingClientRect();
          return { x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2, y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2 };
        })) as { x: number; y: number };
        await page.mouse.click(point.x, point.y);
        const covered = (await page.evaluate(() => {
          const pop = document.querySelector('#vor-pop');
          if (!pop || pop.hasAttribute('hidden')) return ['pop-closed'];
          return [...document.querySelectorAll('[data-spot]')].filter((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.width < 1) return false;
            const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            return hit !== el && !el.contains(hit);
          }).map((el) => el.getAttribute('data-spot') ?? '');
        })) as string[];
        expect(covered, `${width}x${height}`).toEqual([]);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  });
});
