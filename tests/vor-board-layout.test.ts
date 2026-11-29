import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hitStation } from '../src/vor/hit';
import { RIGHT_TURN_SPOTS, SPOT_CENTERS } from '../src/vor/board';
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
    expect(css).toMatch(/\.vor-chip-en \{[^}]*font-size: 11px/);
    expect(css).toMatch(/\.vor-chip-ko \{[^}]*font-size: 10px/);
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

  it('keeps a tap 16px off centre on that station when the neighbour is farther', () => {
    const stations = [
      { id: 'rhc', cx: 0, cy: 0, rw: 80, rh: 40 },
      { id: 'amp', cx: 48, cy: 0, rw: 200, rh: 80 },
    ];
    expect(hitStation(16, 0, stations)).toBe('rhc');
    expect(hitStation(32, 0, stations)).toBe('amp');
  });

  it('opens the station whose centre was tapped at phone widths', () => {
    const viewW = 1200;
    const viewH = 880;
    for (const width of [375, 390, 412]) {
      const height = (width * viewH) / viewW;
      const targets = Object.entries(SPOT_CENTERS).map(([id, [x, y]]) => ({
        id,
        cx: (x / viewW) * width,
        cy: (y / viewH) * height,
        rw: 10,
        rh: 8,
      }));
      for (const id of RIGHT_TURN_SPOTS) {
        const spot = targets.find((item) => item.id === id);
        expect(hitStation(spot!.cx, spot!.cy, targets), `${id} at ${width}`).toBe(id);
      }
    }
  });

  it('ends playback on the last step and stops when asked', () => {
    expect(afterSequenceTick(7)).toEqual({ index: 8, playing: true });
    expect(afterSequenceTick(8)).toEqual({ index: 8, playing: false });
  });
});

describe('view caption and advanced buttons', () => {
  it('describes the drawing as a feet-up CT view, patient right on screen left', () => {
    const en = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/shared/i18n/en.json'), 'utf8'));
    const ko = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/shared/i18n/ko.json'), 'utf8'));
    expect(en['vor.frameNote']).toMatch(/feet/i);
    expect(en['vor.frameNote']).toMatch(/screen left/i);
    expect(en['vor.frameNote']).not.toMatch(/from above/i);
    expect(ko['vor.frameNote']).toContain('화면 왼쪽');
    expect(ko['vor.frameNote']).toMatch(/CT|발/);
  });

  it('marks every maneuver button pressed, including the advanced row', () => {
    const main = readFileSync(resolve(import.meta.dirname, '../src/vor/main.ts'), 'utf8');
    expect(main).toContain("toolbar.querySelectorAll<HTMLButtonElement>('[data-maneuver]')");
    const css = readFileSync(resolve(import.meta.dirname, '../src/vor/vor.css'), 'utf8');
    expect(css).toContain('.vor-toolbar button[aria-pressed="true"]');
    expect(css).toContain('min-height: 62vh');
    expect(css).toContain('.vor-ewald-bar');
    expect(css).not.toMatch(/\.vor-bar\s*\{[^}]*height:\s*14px/);
    expect(css).toContain('.vor-bar { flex-wrap: nowrap; min-height: 44px; }');
    expect(css).toContain('.vor-ewald-bar { height: 14px;');
    expect(css).not.toContain('.vor-bar { height: 14px;');
    expect(css).toContain('right: calc(23vw + 64px)');
    expect(css).toContain('@media (max-width: 959px) {\n  body.is-ewald .vor-sheet { visibility: hidden; pointer-events: none; }\n}');
    expect(css).not.toMatch(/^body\.is-ewald \.vor-sheet/m);
    expect(css).toContain('max-height: none;');
    expect(css).toContain('.vor-vhit-rules .vor-grade-c.is-live');
    expect(main).toContain("markGrade('vor-rule-bvp'");
    expect(css).toContain('z-index: 30');
    const board = readFileSync(resolve(import.meta.dirname, '../src/vor/board.ts'), 'utf8');
    expect(board.match(/vor-vhit-rules[\s\S]*vor-grade-c/g)?.length).toBeGreaterThan(0);
    expect((board.match(/id="vor-rule-(?:low|gap|bvp)"/g) ?? []).length).toBe(3);
    expect((board.match(/vor-vhit-rules[\s\S]*?<\/ul>/)?.[0].match(/vor-grade-c/g) ?? []).length).toBe(3);
    expect(readFileSync(resolve(import.meta.dirname, '../src/vor/main.ts'), 'utf8')).toContain('data-hypo="both"');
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
