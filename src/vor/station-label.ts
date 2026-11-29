import { yawSequence, type TurnWay } from './sequence';

export type LabelBox = {
  n: number;
  en: string;
  ko: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Point on the structure the leader line meets. */
  ax: number;
  ay: number;
};

/** Two-line nameplate. Wide enough for "R MVN" and "우 내측전정핵". */
const PLATE = { w: 156, h: 46 };

/**
 * Dorsal top view, nose at the top, patient right on the left.
 * Plates sit in the side gutters so they do not cover the brainstem.
 */
const RIGHT: Array<Pick<LabelBox, 'n' | 'x' | 'y' | 'ax' | 'ay'>> = [
  { n: 8, x: 16, y: 108, ax: 468, ay: 188 },
  { n: 7, x: 16, y: 248, ax: 548, ay: 308 },
  { n: 1, x: 16, y: 400, ax: 228, ay: 488 },
  { n: 2, x: 16, y: 468, ax: 330, ay: 508 },
  { n: 3, x: 16, y: 548, ax: 492, ay: 548 },
  { n: 5, x: 1024, y: 108, ax: 868, ay: 176 },
  { n: 6, x: 1024, y: 276, ax: 640, ay: 352 },
  { n: 4, x: 1024, y: 430, ax: 668, ay: 458 },
  { n: 9, x: 516, y: 28, ax: 600, ay: 168 },
];

const VIEW_W = 1200;

export function boxesOverlap(a: Pick<LabelBox, 'x' | 'y' | 'w' | 'h'>, b: Pick<LabelBox, 'x' | 'y' | 'w' | 'h'>): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function stationLabels(turn: TurnWay): LabelBox[] {
  const steps = yawSequence(turn);
  return RIGHT.map((place) => {
    const step = steps.find((item) => item.n === place.n);
    const mirrored = turn === 'left';
    const x = mirrored ? VIEW_W - place.x - PLATE.w : place.x;
    const ax = mirrored ? VIEW_W - place.ax : place.ax;
    return {
      n: place.n,
      en: step?.shortEn ?? '',
      ko: step?.shortKo ?? '',
      x,
      y: place.y,
      w: PLATE.w,
      h: PLATE.h,
      ax,
      ay: place.ay,
    };
  });
}

export const PHONE_EN_PX = 11;
export const PHONE_KO_PX = 10;

export type ChipBox = { n: number; x: number; y: number; w: number; h: number };

function textWidth(text: string, px: number): number {
  let width = 0;
  for (const char of text) width += char.charCodeAt(0) > 127 ? px : px * 0.62;
  return width;
}

/** Phone nameplates are real CSS pixels, wrapped so they stay inside the screen. */
export function placeNameChips(width: number, labels: Array<Pick<LabelBox, 'n' | 'en' | 'ko'>>, gap = 4): ChipBox[] {
  const boxes: ChipBox[] = [];
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const label of labels) {
    const w = Math.ceil(Math.max(textWidth(`${label.n} ${label.en}`, PHONE_EN_PX), textWidth(label.ko, PHONE_KO_PX)) + 16);
    const h = Math.max(44, Math.ceil(PHONE_EN_PX * 1.2 + PHONE_KO_PX * 1.2 + 8));
    if (x > 0 && x + w > width) {
      x = 0;
      y += rowH + gap;
      rowH = 0;
    }
    boxes.push({ n: label.n, x, y, w: Math.min(w, width), h });
    x += Math.min(w, width) + gap;
    rowH = Math.max(rowH, h);
  }
  return boxes;
}

export function labelLines(box: LabelBox, lang: { en: boolean; ko: boolean }): { main: string; sub: string } {
  const numbered = `${box.n} ${box.en}`;
  const korean = `${box.n} ${box.ko}`;
  if (lang.en && lang.ko) return { main: numbered, sub: box.ko };
  if (lang.ko) return { main: korean, sub: '' };
  return { main: numbered, sub: '' };
}
