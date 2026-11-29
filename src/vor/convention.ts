/**
 * Sign convention for the dizziness-test content.
 * Locked 2026-11-29 from the textbook synthesis. See docs/vor-sources.md.
 *
 * - Nystagmus is named by its fast phase, not the slow phase.
 * - Left and right are the patient's left and right.
 * - Torsion is named by the upper pole of the eye.
 * - The picture is a CT view from the feet: nose up, the patient's right on the left of the screen.
 *
 * Reid frame used by the engine: +X anterior, +Y patient left, +Z superior.
 * A right-hand rotation about +Z turns the nose toward the patient's left.
 * Head yaw to the patient's right is therefore a negative Z angular velocity.
 * That excites the right horizontal canal. The slow phase is toward the patient's left,
 * which is a positive Z component of eye velocity. The fast phase, and the name of the
 * nystagmus, is to the patient's right.
 */

export type PatientSide = 'left' | 'right';

/** Fast-phase side. The slow phase is the opposite direction. */
export function nystagmusSide(slowPhaseTo: PatientSide): PatientSide {
  return slowPhaseTo === 'left' ? 'right' : 'left';
}

/**
 * Patient direction of a horizontal slow phase.
 * Positive Reid Z is toward the patient's left, matching the engine.
 */
export function horizontalSlowPhase(eyeZDegPerSec: number): PatientSide | 'none' {
  if (eyeZDegPerSec > 0) return 'left';
  if (eyeZDegPerSec < 0) return 'right';
  return 'none';
}

/** Torsion is the direction the upper pole moves during the slow phase. The fast phase is opposite. */
export function torsionalFastPhase(upperPoleSlow: PatientSide): PatientSide {
  return upperPoleSlow === 'left' ? 'right' : 'left';
}

/**
 * Vertical slow phase in the model: a negative Reid-Y eye velocity elevates the eyes
 * (nose-down pitch, the existing pitch test). The fast phase is the opposite.
 */
export function verticalFastPhase(slowYDegPerSec: number): 'up' | 'down' | 'none' {
  if (slowYDegPerSec < -0.5) return 'down';
  if (slowYDegPerSec > 0.5) return 'up';
  return 'none';
}

/**
 * Upper pole during the slow phase. In this model a negative Reid-X eye velocity
 * is the direction produced by the right superior oblique (upper pole toward the patient's left).
 */
export function torsionalSlowUpperPole(slowXDegPerSec: number): PatientSide | 'none' {
  if (slowXDegPerSec < -0.5) return 'left';
  if (slowXDegPerSec > 0.5) return 'right';
  return 'none';
}
