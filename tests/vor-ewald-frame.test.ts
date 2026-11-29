import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPOT_CENTERS } from '../src/vor/board';
import { boxesOverlap, ewaldFrame, type FrameBox } from '../src/vor/ewald-frame';

describe('Ewald frame', () => {
  it('docks the desktop panel on the sheet and leaves every station clear', () => {
    const cases: { width: number; sheet: FrameBox; stage: FrameBox }[] = [
      { width: 1280, sheet: { left: 960, top: 56, width: 320, height: 744 }, stage: { left: 0, top: 56, width: 960, height: 744 } },
      { width: 1440, sheet: { left: 1120, top: 56, width: 320, height: 844 }, stage: { left: 0, top: 56, width: 1120, height: 844 } },
      { width: 960, sheet: { left: 0, top: 590, width: 960, height: 210 }, stage: { left: 0, top: 56, width: 960, height: 534 } },
      { width: 1024, sheet: { left: 0, top: 558, width: 1024, height: 210 }, stage: { left: 0, top: 56, width: 1024, height: 502 } },
    ];
    for (const item of cases) {
      const frame = ewaldFrame({
        viewportWidth: item.width,
        viewportHeight: item.sheet.top + item.sheet.height,
        toolbarBottom: 110,
        diagramRight: item.stage.left + item.stage.width,
        sheet: item.sheet,
      });
      expect(frame.hideSheet, `${item.width}`).toBe(false);
      expect(frame.left, `${item.width}`).toBe(item.sheet.left);
      expect(frame.top, `${item.width}`).toBe(item.sheet.top);
      expect(frame.width, `${item.width}`).toBe(item.sheet.width);
      const panel: FrameBox = { left: frame.left, top: frame.top, width: frame.width, height: frame.height };
      for (const [id, center] of Object.entries(SPOT_CENTERS)) {
        const x = item.stage.left + (center[0] / 1200) * item.stage.width;
        const y = item.stage.top + (center[1] / 880) * item.stage.height;
        const station: FrameBox = { left: x - 6, top: y - 6, width: 12, height: 12 };
        expect(boxesOverlap(panel, station), `${item.width} ${id}`).toBe(false);
      }
    }
  });

  it('keeps the phone panel below the toolbar and hides the sheet', () => {
    for (const [width, height] of [
      [375, 667],
      [390, 844],
      [412, 915],
    ] as const) {
      const frame = ewaldFrame({
        viewportWidth: width,
        viewportHeight: height,
        toolbarBottom: 110,
        diagramRight: width,
        sheet: { left: 0, top: height - 96, width, height: 96 },
      });
      expect(frame.hideSheet).toBe(true);
      expect(frame.left).toBe(8);
      expect(frame.top).toBeGreaterThanOrEqual(118);
      expect(frame.left + frame.width).toBeLessThanOrEqual(width);
      expect(frame.maxHeight).toBeGreaterThan(160);
    }
  });

  it('scopes the sheet hide rule to phones in the stylesheet', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../src/vor/vor.css'), 'utf8');
    const phone = css.indexOf('@media (max-width: 959px)');
    const rule = css.indexOf('body.is-ewald .vor-sheet { visibility: hidden; pointer-events: none; }');
    expect(phone).toBeGreaterThan(-1);
    expect(rule).toBeGreaterThan(phone);
    expect(css.slice(0, phone)).not.toContain('body.is-ewald .vor-sheet');
  });
});
