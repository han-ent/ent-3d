import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPOT_CENTERS } from '../src/vor/board';
import { boxesOverlap, ewaldFrame, type FrameBox } from '../src/vor/ewald-frame';

describe('Ewald frame', () => {
  it('shares a side column on tablet and desktop so the diagram stays clear', () => {
    const cases: { width: number; height: number }[] = [
      { width: 810, height: 1024 },
      { width: 820, height: 1180 },
      { width: 960, height: 800 },
      { width: 1000, height: 800 },
      { width: 1100, height: 800 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ];
    for (const item of cases) {
      const frame = ewaldFrame({
        viewportWidth: item.width,
        viewportHeight: item.height,
        toolbarBottom: 110,
        diagramRight: item.width - 360,
        sheet: { left: item.width - 360, top: 56, width: 360, height: 200 },
      });
      expect(frame.mode, `${item.width}`).toBe('flow');
      expect(frame.hideSheet, `${item.width}`).toBe(false);
      const diagram: FrameBox = { left: 0, top: 56, width: item.width - 360, height: item.height - 56 };
      const column: FrameBox = { left: item.width - 360, top: 56, width: 360, height: item.height - 56 };
      expect(boxesOverlap(diagram, column), `${item.width}`).toBe(false);
      for (const [id, center] of Object.entries(SPOT_CENTERS)) {
        const x = (center[0] / 1200) * diagram.width;
        const y = diagram.top + (center[1] / 880) * diagram.height;
        const station: FrameBox = { left: x - 6, top: y - 6, width: 12, height: 12 };
        expect(boxesOverlap(column, station), `${item.width} ${id}`).toBe(false);
      }
    }
  });

  it('keeps a 768–809px overlay below the stations and the caption', () => {
    const frame = ewaldFrame({
      viewportWidth: 768,
      viewportHeight: 1024,
      toolbarBottom: 110,
      diagramRight: 768,
      sheet: { left: 0, top: 814, width: 768, height: 210 },
      avoidBelow: 701,
    });
    expect(frame.mode).toBe('fixed');
    expect(frame.hideSheet).toBe(true);
    expect(frame.top).toBeGreaterThanOrEqual(709);
    expect(frame.top + frame.maxHeight).toBeLessThanOrEqual(1024);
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
      expect(frame.mode).toBe('fixed');
      expect(frame.hideSheet).toBe(true);
      expect(frame.left).toBe(8);
      expect(frame.top).toBeGreaterThanOrEqual(118);
      expect(frame.left + frame.width).toBeLessThanOrEqual(width);
      expect(frame.maxHeight).toBeGreaterThan(160);
    }
  });

  it('scopes the sheet hide rule to phones in the stylesheet', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../src/vor/vor.css'), 'utf8');
    const phone = css.indexOf('@media (max-width: 809px)');
    const rule = css.indexOf('body.is-ewald .vor-sheet { visibility: hidden; pointer-events: none; }');
    expect(phone).toBeGreaterThan(-1);
    expect(rule).toBeGreaterThan(phone);
    expect(css.slice(0, phone)).not.toContain('body.is-ewald .vor-sheet');
  });
});
