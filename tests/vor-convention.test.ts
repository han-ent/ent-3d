import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDizzinessTable, saccadeTiming, vhitCall, vhitCutoffs } from '../src/vor/content/table';
import { horizontalSlowPhase, nystagmusSide, torsionalFastPhase } from '../src/vor/convention';
import { createState, driveOrder, modelNumbers, step } from '../src/vor/engine';
import type { CanalFile, GraphFile, LayoutFile, ParamsFile, Vec3, VorBundle } from '../src/vor/types';

const root = resolve(import.meta.dirname, '..');
const bundle: VorBundle = {
  canals: JSON.parse(readFileSync(resolve(root, 'public/vor/canals.json'), 'utf8')) as CanalFile,
  graph: JSON.parse(readFileSync(resolve(root, 'public/vor/graph.json'), 'utf8')) as GraphFile,
  params: JSON.parse(readFileSync(resolve(root, 'public/vor/params.json'), 'utf8')) as ParamsFile,
  layout: JSON.parse(readFileSync(resolve(root, 'public/vor/layout.json'), 'utf8')) as LayoutFile,
};
const order = driveOrder(bundle.graph);
const numbers = modelNumbers(bundle.params);

function run(omega: Vec3, frames: number) {
  const state = createState(bundle);
  for (let i = 0; i < frames; i += 1) step(bundle, state, { omegaReidDeg: omega, dt: 1 / 60 }, order);
  return state;
}

describe('nystagmus sign convention', () => {
  it('names a right horizontal excitation as a right-beating nystagmus', () => {
    const state = run([0, 0, -80], 4);
    expect(state.firing.rhc).toBeGreaterThan(numbers.baseline);
    expect(state.firing.lhc).toBeLessThan(numbers.baseline);
    const slow = horizontalSlowPhase(state.slowOmega.right[2]);
    expect(slow).toBe('left');
    if (slow === 'none') throw new Error('slow phase');
    expect(nystagmusSide(slow)).toBe('right');
  });

  it('names a left horizontal excitation as a left-beating nystagmus', () => {
    const state = run([0, 0, 80], 4);
    expect(state.firing.lhc).toBeGreaterThan(numbers.baseline);
    const slow = horizontalSlowPhase(state.slowOmega.right[2]);
    expect(slow).toBe('right');
    if (slow === 'none') throw new Error('slow phase');
    expect(nystagmusSide(slow)).toBe('left');
  });

  it('names torsion by the upper pole, and the fast phase is the opposite pole', () => {
    expect(torsionalFastPhase('left')).toBe('right');
    expect(torsionalFastPhase('right')).toBe('left');
  });
});

describe('dizziness-test table', () => {
  const rows = parseDizzinessTable(readFileSync(resolve(root, 'src/vor/content/dizziness-tests.csv'), 'utf8'));

  it('keeps a citation on every row and does not paste a book page', () => {
    expect(rows.length).toBeGreaterThan(10);
    for (const row of rows) {
      expect(row.source.length).toBeGreaterThan(8);
      expect(row.source).not.toMatch(/\n/);
    }
    expect(rows.some((row) => row.id === 'vhit')).toBe(true);
    expect(rows.some((row) => row.id === 'dix_hallpike')).toBe(true);
  });

  it('reads the vHIT numeric cutoffs as grade C', () => {
    const cutoffs = vhitCutoffs(rows);
    expect(cutoffs.gainBelow).toBe(0.7);
    expect(cutoffs.asymmetryAbove).toBe(0.3);
    expect(cutoffs.bvpBelow).toBe(0.6);
    expect(cutoffs.numbersAreGradeC).toBe(true);
    expect(vhitCall(0.5, 1, cutoffs).low).toBe(true);
    expect(vhitCall(0.9, 1, cutoffs).asymmetric).toBe(false);
    expect(vhitCall(0.4, 0.5, cutoffs).bvp).toBe(true);
    expect(saccadeTiming(true, 120)).toBe('covert');
    expect(saccadeTiming(true, 20)).toBe('overt');
    expect(saccadeTiming(false, 200)).toBe('none');
  });
});
