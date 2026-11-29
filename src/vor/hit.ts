export type HitTarget = { id: string; cx: number; cy: number; rw: number; rh: number };

/**
 * Nearest station centre (Voronoi). Shape size does not pull the boundary,
 * so a wide nerve cannot steal a tap that is closer to a nucleus.
 */
export function hitStation(x: number, y: number, targets: readonly HitTarget[], maxDist = 36): string | null {
  let best = '';
  let bestD = Infinity;
  for (const target of targets) {
    const dist = Math.hypot(x - target.cx, y - target.cy);
    if (dist < bestD) {
      best = target.id;
      bestD = dist;
    }
  }
  return best && bestD <= maxDist ? best : null;
}

/** Drop a station that sits on top of one already kept, so twins do not split a tap. */
export function separateStations(targets: readonly HitTarget[], minSep = 24): HitTarget[] {
  const kept: HitTarget[] = [];
  for (const target of targets) {
    if (kept.some((item) => Math.hypot(item.cx - target.cx, item.cy - target.cy) < minSep)) continue;
    kept.push(target);
  }
  return kept;
}
