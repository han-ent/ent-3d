export type StepButtonBox = { n: number; x: number; y: number; w: number; h: number };

/**
 * Wrap the numbered steps so every button stays at least `min` px
 * and none is clipped by the row width. No horizontal scrolling.
 */
export function placeStepButtons(width: number, count = 9, min = 44, gap = 4): StepButtonBox[] {
  const boxes: StepButtonBox[] = [];
  let x = 0;
  let y = 0;
  for (let n = 1; n <= count; n += 1) {
    if (x > 0 && x + min > width) {
      x = 0;
      y += min + gap;
    }
    boxes.push({ n, x, y, w: min, h: min });
    x += min + gap;
  }
  return boxes;
}

export function stepRowFits(width: number, count = 9, min = 44, gap = 4): boolean {
  const boxes = placeStepButtons(width, count, min, gap);
  return boxes.length === count && boxes.every((box) => box.w >= min && box.h >= min && box.x >= 0 && box.x + box.w <= width + 0.1);
}
