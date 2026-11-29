export type FrameBox = { left: number; top: number; width: number; height: number };

export type EwaldFrame = {
  /** Flow places the panel in the side column under the description. Fixed overlays the phone. */
  mode: 'flow' | 'fixed';
  left: number;
  top: number;
  width: number;
  height: number;
  maxHeight: number;
  /** Phones hide the bottom sheet so it cannot cover the panel. Wider screens keep the description. */
  hideSheet: boolean;
};

/** Wide windows share a side column. 768–809px keep the phone overlay so the toolbar stays tappable. */
export function ewaldSharesColumn(viewportWidth: number, viewportHeight: number): boolean {
  return viewportWidth >= 810 && viewportHeight >= 600;
}

/** Where the open Ewald panel sits. A shared column leaves the diagram and the description clear. */
export function ewaldFrame(input: {
  viewportWidth: number;
  viewportHeight: number;
  toolbarBottom: number;
  diagramRight: number;
  sheet: FrameBox;
  /** Bottom of the stations and the caption. The narrow-tablet overlay starts below this. */
  avoidBelow?: number;
}): EwaldFrame {
  if (ewaldSharesColumn(input.viewportWidth, input.viewportHeight)) {
    return { mode: 'flow', left: 0, top: 0, width: 0, height: 0, maxHeight: 0, hideSheet: false };
  }
  const top = Math.max(8, input.toolbarBottom + 8);
  const landscape =
    input.viewportWidth > input.viewportHeight &&
    input.viewportHeight <= 500 &&
    input.diagramRight < input.viewportWidth - 80;
  if (landscape) {
    const left = Math.round(input.diagramRight + 6);
    return {
      mode: 'fixed',
      left,
      top,
      width: Math.max(120, input.viewportWidth - left - 8),
      height: 0,
      maxHeight: Math.max(160, input.viewportHeight - top - 8),
      hideSheet: true,
    };
  }
  if (input.viewportWidth >= 521 && input.viewportWidth < 810) {
    const below = Math.max(top, (input.avoidBelow ?? 0) + 8);
    return {
      mode: 'fixed',
      left: 8,
      top: below,
      width: Math.max(120, input.viewportWidth - 16),
      height: 0,
      maxHeight: Math.max(120, input.viewportHeight - below - 8),
      hideSheet: true,
    };
  }
  return {
    mode: 'fixed',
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
