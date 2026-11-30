export type HitTarget = { id: string; cx: number; cy: number; rw: number; rh: number };

/**
 * Pure nearest station (Voronoi on centres). A tap on a centre always
 * returns that station, even when the next one is only a few pixels away.
 */
export function hitStation(x: number, y: number, targets: readonly HitTarget[]): string | null {
  let best = '';
  let bestD = Infinity;
  for (const target of targets) {
    const dist = Math.hypot(x - target.cx, y - target.cy);
    if (dist < bestD) {
      best = target.id;
      bestD = dist;
    }
  }
  return best || null;
}
