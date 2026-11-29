import { createState, driveOrder, step } from './engine';
import type { Vec3, VorBundle } from './types';

/**
 * Regression gain of one head impulse: sum(-eye·head) / sum(head·head)
 * over the slow-phase samples while the head is moving.
 * Eye and head are Reid vectors. A gain near 1 means the slow phase opposes the head.
 */
export function regressionGain(samples: readonly { head: Vec3; eye: Vec3 }[]): number {
  let numer = 0;
  let denom = 0;
  for (const sample of samples) {
    const speed = Math.hypot(sample.head[0], sample.head[1], sample.head[2]);
    if (speed < 20) continue;
    numer += -(sample.eye[0] * sample.head[0] + sample.eye[1] * sample.head[1] + sample.eye[2] * sample.head[2]);
    denom += speed * speed;
  }
  return denom > 0 ? numer / denom : 0;
}

/** A short yaw impulse, peak deg/s, positive peak = patient's left (positive Reid Z). */
export function yawImpulseGain(bundle: VorBundle, peakDegPerSec: number, canalScale?: Record<string, number>): number {
  const state = createState(bundle);
  const order = driveOrder(bundle.graph);
  const samples: { head: Vec3; eye: Vec3 }[] = [];
  const frames = 18;
  for (let i = 0; i < frames; i += 1) {
    const bell = Math.sin((Math.PI * (i + 0.5)) / frames);
    const speed = peakDegPerSec * bell;
    const head: Vec3 = [0, 0, speed];
    step(bundle, state, { omegaReidDeg: head, dt: 1 / 60, canalScale }, order);
    samples.push({ head, eye: [...state.slowOmega.right] as Vec3 });
  }
  return regressionGain(samples);
}

export type SideGains = { right: number; left: number };

/** Right gain is an impulse toward the patient's right. Left is the opposite impulse. */
export function sideGains(bundle: VorBundle, canalScale?: Record<string, number>, peak = 200): SideGains {
  return {
    right: yawImpulseGain(bundle, -peak, canalScale),
    left: yawImpulseGain(bundle, peak, canalScale),
  };
}
