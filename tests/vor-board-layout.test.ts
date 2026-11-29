import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hitStation } from '../src/vor/hit';
import { afterSequenceTick, spikeCount, tonesForDisplay } from '../src/vor/sequence';
import { boxesOverlap, labelLines, PHONE_EN_PX, PHONE_KO_PX, placeNameChips, stationLabels } from '../src/vor/station-label';
import { placeStepButtons, stepRowFits } from '../src/vor/step-row';

describe('station nameplates', () => {
  it('names every step, English first and Korean below', () => {
    const labels = stationLabels('right');
    expect(labels.map((label) => label.n).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const mvn = labels.find((label) => label.n === 3);
    expect(mvn?.en).toBe('R MVN');
    expect(mvn?.ko).toBe('우 내측전정핵');
    expect(labelLines(mvn!, { en: true, ko: true })).toEqual({ main: '3 R MVN', sub: '우 내측전정핵' });
    expect(labelLines(mvn!, { en: true, ko: false }).sub).toBe('');
    expect(labelLines(mvn!, { en: false, ko: true }).main).toBe('3 우 내측전정핵');
  });

  it('keeps the nameplates from covering each other on either turn', () => {
    for (const turn of ['right', 'left'] as const) {
      const labels = stationLabels(turn);
      for (let i = 0; i < labels.length; i += 1) {
        for (let j = i + 1; j < labels.length; j += 1) {
          expect(boxesOverlap(labels[i], labels[j]), `${turn} ${labels[i].n} overlaps ${labels[j].n}`).toBe(false);
        }
        expect(Math.hypot(labels[i].ax - (labels[i].x + labels[i].w / 2), labels[i].ay - (labels[i].y + labels[i].h / 2))).toBeGreaterThan(24);
      }
    }
  });
});

describe('phone nameplates', () => {
  it('keeps English at 11px and Korean at 10px, inside 375, 390 and 412', () => {
    expect(PHONE_EN_PX).toBeGreaterThanOrEqual(11);
    expect(PHONE_KO_PX).toBeGreaterThanOrEqual(10);
    const css = readFileSync(resolve(import.meta.dirname, '../src/vor/vor.css'), 'utf8');
    expect(css).toContain('.vor-chip-en { font-size: 11px;');
    expect(css).toContain('.vor-chip-ko { font-size: 10px;');
    expect(css).toContain('.vor-name-main { font-size: 15px;');
    expect(css).toContain('.vor-name-sub { font-size: 13px;');
    const labels = stationLabels('right');
    for (const width of [375 - 16, 390 - 16, 412 - 16]) {
      const chips = placeNameChips(width, labels);
      expect(chips).toHaveLength(9);
      for (let i = 0; i < chips.length; i += 1) {
        expect(chips[i].w).toBeLessThanOrEqual(width);
        expect(chips[i].h).toBeGreaterThanOrEqual(44);
        expect(chips[i].x + chips[i].w).toBeLessThanOrEqual(width + 0.1);
        for (let j = i + 1; j < chips.length; j += 1) expect(boxesOverlap(chips[i], chips[j])).toBe(false);
      }
    }
  });

  it('puts the patient\'s right canal on the left of a top view', () => {
    const labels = stationLabels('right');
    expect(labels.find((label) => label.n === 1)?.ax).toBeLessThan(600);
    expect(labels.find((label) => label.n === 4)?.ax).toBeGreaterThan(600);
  });
});

describe('firing marks and taps', () => {
  it('keeps adding dots past a modest head speed', () => {
    const slow = spikeCount(45 * 1.5);
    const fast = spikeCount(300 * 1.5);
    expect(slow).toBeGreaterThan(0);
    expect(slow).toBeLessThan(4);
    expect(fast).toBe(12);
    expect(spikeCount(0)).toBe(0);
  });

  it('drops excitatory firing on the side of a dead canal', () => {
    const tones = new Map<string, 'warm' | 'cool'>([
      ['rhc', 'warm'],
      ['lhc', 'cool'],
      ['rvn-h', 'warm'],
    ]);
    const shown = tonesForDisplay(tones, new Set(['rhc', 'rhc-amp', 'rvn-h']), 'right');
    expect(shown.has('rhc')).toBe(false);
    expect(shown.has('rvn-h')).toBe(false);
    expect(shown.get('lhc')).toBe('cool');
  });

  it('hits an ellipse from a 44px pad, not only a circle', () => {
    const stations = [{ id: 'rvn-h', cx: 100, cy: 100, rw: 12, rh: 8 }];
    expect(hitStation(118, 100, stations)).toBe('rvn-h');
    expect(hitStation(140, 100, stations)).toBeNull();
  });

  it('ends playback on the last step and stops when asked', () => {
    expect(afterSequenceTick(7)).toEqual({ index: 8, playing: true });
    expect(afterSequenceTick(8)).toEqual({ index: 8, playing: false });
  });
});

describe('phone step row', () => {
  it('fits all nine steps at 44px on SE, iPhone 14, and Android widths', () => {
    for (const width of [375, 390, 412]) {
      expect(stepRowFits(width)).toBe(true);
      const boxes = placeStepButtons(width);
      expect(boxes).toHaveLength(9);
      for (const current of boxes) {
        expect(current.w).toBeGreaterThanOrEqual(44);
        expect(current.h).toBeGreaterThanOrEqual(44);
        expect(current.x + current.w).toBeLessThanOrEqual(width);
        expect(current.y).toBeGreaterThanOrEqual(0);
      }
      const ys = new Set(boxes.map((box) => box.y));
      expect(ys.size).toBeGreaterThan(1);
    }
  });
});
