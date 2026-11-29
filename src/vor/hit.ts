export type HitTarget = { id: string; cx: number; cy: number; rw: number; rh: number };

/** Nearest station whose centre is within a 44px-wide pad, or inside its own shape. */
export function hitStation(x: number, y: number, targets: readonly HitTarget[], minRadius = 22): string | null {
  let best = '';
  let bestD = Infinity;
  for (const target of targets) {
    const reach = Math.max(minRadius, Math.max(target.rw, target.rh) / 2);
    const dist = Math.hypot(x - target.cx, y - target.cy);
    if (dist <= reach && dist < bestD) {
      best = target.id;
      bestD = dist;
    }
  }
  return best || null;
}
