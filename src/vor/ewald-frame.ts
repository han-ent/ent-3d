export type FrameBox = { left: number; top: number; width: number; height: number };

export type EwaldFrame = {
  left: number;
  top: number;
  width: number;
  height: number;
  maxHeight: number;
  /** Phones hide the bottom sheet so it cannot cover the panel. Desktop keeps the sheet column. */
  hideSheet: boolean;
};

/** Where the open Ewald panel sits. Desktop docks it on the sheet and leaves the diagram clear. */
export function ewaldFrame(input: {
  viewportWidth: number;
  viewportHeight: number;
  toolbarBottom: number;
  diagramRight: number;
  sheet: FrameBox;
}): EwaldFrame {
  const desktop = input.viewportWidth >= 960 && input.sheet.width > 8 && input.sheet.height > 8;
  if (desktop) {
    return {
      left: input.sheet.left,
      top: input.sheet.top,
      width: input.sheet.width,
      height: input.sheet.height,
      maxHeight: input.sheet.height,
      hideSheet: false,
    };
  }
  const top = Math.max(8, input.toolbarBottom + 8);
  const landscape =
    input.viewportWidth > input.viewportHeight &&
    input.viewportHeight <= 500 &&
    input.diagramRight < input.viewportWidth - 80;
  if (landscape) {
    const left = Math.round(input.diagramRight + 6);
    return {
      left,
      top,
      width: Math.max(120, input.viewportWidth - left - 8),
      height: 0,
      maxHeight: Math.max(160, input.viewportHeight - top - 8),
      hideSheet: true,
    };
  }
  return {
    left: 8,
    top,
    width: Math.max(120, input.viewportWidth - 16),
    height: 0,
    maxHeight: Math.max(160, input.viewportHeight - top - 8),
    hideSheet: true,
  };
}

export function boxesOverlap(a: FrameBox, b: FrameBox): boolean {
  return a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
}
