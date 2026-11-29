import { describe, expect, it } from 'vitest';
import { boxesOverlap, labelLines, stationLabels } from '../src/vor/station-label';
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
