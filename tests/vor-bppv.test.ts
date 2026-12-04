import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  affectedCanalId,
  allScenarios,
  bppvFrame,
  canalithCommand,
  chainPhase,
  citedDixDuration,
  debrisDrive,
  expectationCopy,
  expectedNystagmus,
  gapCopy,
  institutionBadgeFor,
  nameFastPhase,
  poseTurns,
  scenarioKey,
  SCHEMATIC_CANALITH_DEG_PER_SEC,
  sketchEnvelope,
  treatmentManeuvers,
  type FrameBox,
  type Scenario,
} from '../src/vor/bppv';
import { parseDizzinessTable } from '../src/vor/content/table';
import { createState, driveOrder, step } from '../src/vor/engine';
import type { CanalFile, GraphFile, LayoutFile, ParamsFile, Vec3, VorBundle } from '../src/vor/types';

const root = resolve(import.meta.dirname, '..');
const rows = parseDizzinessTable(readFileSync(resolve(root, 'src/vor/content/dizziness-tests.csv'), 'utf8'));
const bundle: VorBundle = {
  canals: JSON.parse(readFileSync(resolve(root, 'public/vor/canals.json'), 'utf8')) as CanalFile,
  graph: JSON.parse(readFileSync(resolve(root, 'public/vor/graph.json'), 'utf8')) as GraphFile,
  params: JSON.parse(readFileSync(resolve(root, 'public/vor/params.json'), 'utf8')) as ParamsFile,
  layout: JSON.parse(readFileSync(resolve(root, 'public/vor/layout.json'), 'utf8')) as LayoutFile,
};
const order = driveOrder(bundle.graph);

function settle(canalith: Record<string, number> | undefined, frames = 12) {
  const state = createState(bundle);
  for (let i = 0; i < frames; i += 1) {
    step(bundle, state, { omegaReidDeg: [0, 0, 0], dt: 1 / 60, canalithDegPerSec: canalith }, order);
  }
  return state;
}

function cited(scenario: Scenario) {
  return expectedNystagmus(scenario, rows).kind === 'cited';
}

describe('BPPV direction from the source rows', () => {
  it('reads the Dix-Hallpike duration phrase and no other number', () => {
    const dix = rows.find((row) => row.id === 'dix_hallpike');
    const roll = rows.find((row) => row.id === 'supine_roll');
    expect(dix?.grade).toBe('A');
    expect(roll?.grade).toBe('A');
    expect(citedDixDuration(dix)?.en).toBe('under a minute');
    expect(citedDixDuration(roll)).toBeNull();
    expect(institutionBadgeFor('A', true)).toBe(false);
    expect(institutionBadgeFor('A/C', true)).toBe(true);
    expect(institutionBadgeFor('C', false)).toBe(false);
    expect(treatmentManeuvers(rows)).toEqual([]);
  });

  it('names every canal, side, mechanism, and maneuver', () => {
    const scenarios = allScenarios();
    expect(scenarios).toHaveLength(3 * 2 * 2 * 2 * 2);
    const seen = new Set(scenarios.map(scenarioKey));
    expect(seen.size).toBe(scenarios.length);

    for (const scenario of scenarios) {
      const expectation = expectedNystagmus(scenario, rows);
      const key = scenarioKey(scenario);
      expect(expectation.latencyCited, key).toBe(false);
      expect(expectation.fatigabilityCited, key).toBe(false);
      expect(expectation.intensityCited, key).toBe(false);
      expect(expectation.institutionBadge, key).toBe(false);
      expect(expectationCopy(expectation, scenario).en, key).not.toMatch(/\d+\s*(s|sec|°|deg)/i);
      expect(JSON.stringify(poseTurns(scenario.test, scenario.testSide)), key).not.toMatch(/minute|latency/);

      const positiveDix =
        scenario.canal === 'posterior' &&
        scenario.mechanism === 'canalithiasis' &&
        scenario.test === 'dix-hallpike' &&
        scenario.testSide === scenario.side;
      const anteriorDix =
        scenario.canal === 'anterior' && scenario.mechanism === 'canalithiasis' && scenario.test === 'dix-hallpike' && scenario.testSide === scenario.side;
      const horizontalRoll = scenario.canal === 'horizontal' && scenario.test === 'supine-roll';

      if (positiveDix) {
        expect(expectation.kind, key).toBe('cited');
        expect(expectation.nystagmus, key).toEqual({ horizontal: 'none', vertical: 'up', torsion: scenario.testSide });
        expect(expectation.duration?.en, key).toBe('under a minute');
        expect(expectation.duration?.ko, key).toBe('1분 미만');
        expect(expectation.mechanismCited, key).toBe(true);
        expect(expectation.sourceId, key).toBe('dix_hallpike');
        expect(expectation.unverified, key).toEqual(['latency', 'fatigability', 'posterior-model-horizontal']);
      } else if (anteriorDix) {
        expect(expectation.kind, key).toBe('unverified');
        expect(expectation.nystagmus, key).toBeNull();
        expect(expectation.duration, key).toBeNull();
        expect(expectation.mechanismCited, key).toBe(true);
        expect(expectation.unverified, key).toContain('anterior-direction');
      } else if (horizontalRoll) {
        const toward = scenario.mechanism === 'canalithiasis' ? scenario.testSide : scenario.testSide === 'left' ? 'right' : 'left';
        expect(expectation.kind, key).toBe('cited');
        expect(expectation.nystagmus, key).toEqual({ horizontal: toward, vertical: 'none', torsion: 'none' });
        expect(expectation.duration, key).toBeNull();
        expect(expectation.mechanismCited, key).toBe(false);
        expect(expectation.sourceId, key).toBe('supine_roll');
        expect(expectation.unverified, key).toContain('horizontal-mechanism');
        expect(expectation.unverified, key).toContain('horizontal-intensity');
      } else {
        expect(expectation.kind, key).toBe('absent');
        expect(expectation.nystagmus, key).toBeNull();
        expect(expectation.duration, key).toBeNull();
      }
    }
  });

  it('keeps geotropic and apogeotropic direction-changing, independent of which horizontal canal is affected', () => {
    for (const mechanism of ['canalithiasis', 'cupulolithiasis'] as const) {
      for (const side of ['left', 'right'] as const) {
        const rightDown = expectedNystagmus({ canal: 'horizontal', side, mechanism, test: 'supine-roll', testSide: 'right' }, rows);
        const leftDown = expectedNystagmus({ canal: 'horizontal', side, mechanism, test: 'supine-roll', testSide: 'left' }, rows);
        expect(rightDown.nystagmus?.horizontal).not.toBe(leftDown.nystagmus?.horizontal);
        expect(rightDown.nystagmus?.horizontal).not.toBe('none');
        const other = expectedNystagmus({ canal: 'horizontal', side: side === 'left' ? 'right' : 'left', mechanism, test: 'supine-roll', testSide: 'right' }, rows);
        expect(other.nystagmus).toEqual(rightDown.nystagmus);
      }
    }
  });
});

describe('debris drive through the shared engine', () => {
  it('matches each cited direction and does not invent an anterior direction', () => {
    for (const scenario of allScenarios()) {
      const expectation = expectedNystagmus(scenario, rows);
      const drive = debrisDrive(scenario, rows);
      const key = scenarioKey(scenario);
      if (expectation.kind === 'absent') {
        expect(drive.sign, key).toBe(0);
        expect(drive.canalId, key).toBeNull();
        continue;
      }
      if (!drive.matchesCitedDirection) {
        expect(expectation.kind, key).toBe('unverified');
        expect(drive.sign === 0 || drive.sign === 1, key).toBe(true);
        continue;
      }
      expect(drive.canalId, key).toBe(affectedCanalId(scenario.canal, scenario.side));
      const state = settle(canalithCommand(drive, 1));
      const named = nameFastPhase(state.slowOmega.right);
      const wanted = expectation.nystagmus;
      expect(wanted, key).not.toBeNull();
      if (!wanted) continue;
      if (wanted.horizontal !== 'none') expect(named.horizontal, key).toBe(wanted.horizontal);
      if (wanted.vertical !== 'none') expect(named.vertical, key).toBe(wanted.vertical);
      if (wanted.torsion !== 'none') expect(named.torsion, key).toBe(wanted.torsion);
      const firing = state.firing[drive.canalId!] ?? 0;
      if (drive.sign > 0) expect(firing, key).toBeGreaterThan(90);
      if (drive.sign < 0) expect(firing, key).toBeLessThan(90);
    }
  });

  it('keeps the posterior-canal model horizontal component out of the cited pattern', () => {
    for (const side of ['left', 'right'] as const) {
      const scenario: Scenario = { canal: 'posterior', side, mechanism: 'canalithiasis', test: 'dix-hallpike', testSide: side };
      const named = nameFastPhase(settle(canalithCommand(debrisDrive(scenario, rows), 1)).slowOmega.right);
      expect(named.vertical).toBe('up');
      expect(named.torsion).toBe(side);
      expect(expectedNystagmus(scenario, rows).nystagmus?.horizontal).toBe('none');
    }
  });

  it('uses one horizontal canal for both roll directions', () => {
    const rightEar = debrisDrive({ canal: 'horizontal', side: 'right', mechanism: 'canalithiasis', test: 'supine-roll', testSide: 'right' }, rows);
    const leftEar = debrisDrive({ canal: 'horizontal', side: 'right', mechanism: 'canalithiasis', test: 'supine-roll', testSide: 'left' }, rows);
    expect(rightEar.canalId).toBe('rhc');
    expect(leftEar.canalId).toBe('rhc');
    expect(rightEar.sign).toBe(1);
    expect(leftEar.sign).toBe(-1);
    const apogeo = debrisDrive({ canal: 'horizontal', side: 'left', mechanism: 'cupulolithiasis', test: 'supine-roll', testSide: 'left' }, rows);
    expect(apogeo.canalId).toBe('lhc');
    expect(apogeo.sign).toBe(-1);
    expect(apogeo.holds).toBe(true);
  });

  it('decays a canalithiasis sketch and holds cupulolithiasis, without quoting those times', () => {
    const rise = sketchEnvelope(1.15 + 0.3, false);
    const later = sketchEnvelope(1.15 + 2.4, false);
    const held = sketchEnvelope(1.15 + 2.4, true);
    expect(rise.envelope).toBeGreaterThan(later.envelope);
    expect(held.envelope).toBe(1);
    expect(sketchEnvelope(0.2, false).blend).toBeLessThan(1);
    expect(canalithCommand({ canalId: 'rpc', sign: 1, holds: false, matchesCitedDirection: true }, 0)).toBeUndefined();
    expect(canalithCommand({ canalId: 'rpc', sign: 1, holds: false, matchesCitedDirection: true }, 1)).toEqual({
      rpc: SCHEMATIC_CANALITH_DEG_PER_SEC,
    });
    expect(chainPhase({ blend: 0.2, envelope: 0, firingDelta: 0, eyeSpeed: 0 })).toBe('position');
    expect(chainPhase({ blend: 1, envelope: 0, firingDelta: 0, eyeSpeed: 0 })).toBe('otoconia');
    expect(chainPhase({ blend: 1, envelope: 1, firingDelta: 0, eyeSpeed: 0 })).toBe('cupula');
    expect(chainPhase({ blend: 1, envelope: 1, firingDelta: 20, eyeSpeed: 0 })).toBe('nerve');
    expect(chainPhase({ blend: 1, envelope: 1, firingDelta: 20, eyeSpeed: 10 })).toBe('nystagmus');
  });
});

function overlaps(a: FrameBox, b: FrameBox): boolean {
  return a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
}

describe('positional panel frame', () => {
  const cases: { name: string; stage: FrameBox; toolbarBottom: number }[] = [
    { name: 'phone portrait', stage: { left: 0, top: 0, width: 390, height: 844 }, toolbarBottom: 112 },
    { name: 'phone landscape', stage: { left: 0, top: 0, width: 844, height: 390 }, toolbarBottom: 108 },
    { name: 'ipad portrait', stage: { left: 0, top: 0, width: 768, height: 1024 }, toolbarBottom: 116 },
    { name: 'ipad landscape', stage: { left: 0, top: 40, width: 1024, height: 518 }, toolbarBottom: 100 },
    { name: 'desktop', stage: { left: 0, top: 40, width: 960, height: 760 }, toolbarBottom: 108 },
  ];

  it('stays inside the stage and clear of the toolbar', () => {
    for (const item of cases) {
      const panel = bppvFrame({ stage: item.stage, toolbarBottom: item.toolbarBottom });
      const toolbar = { left: item.stage.left, top: item.stage.top, width: item.stage.width, height: item.toolbarBottom - item.stage.top };
      expect(panel.top, item.name).toBeGreaterThanOrEqual(item.toolbarBottom);
      expect(panel.left, item.name).toBeGreaterThanOrEqual(item.stage.left);
      expect(panel.left + panel.width, item.name).toBeLessThanOrEqual(item.stage.left + item.stage.width + 0.1);
      expect(panel.top + panel.height, item.name).toBeLessThanOrEqual(item.stage.top + item.stage.height + 0.1);
      expect(overlaps(panel, toolbar), item.name).toBe(false);
      expect(panel.width, item.name).toBeGreaterThan(120);
      expect(panel.height, item.name).toBeGreaterThan(80);
    }
  });

  it('hides the bottom sheet only while the stage is a phone width', () => {
    expect(bppvFrame({ stage: cases[0].stage, toolbarBottom: 112 }).hideSheet).toBe(true);
    expect(bppvFrame({ stage: cases[4].stage, toolbarBottom: 108 }).hideSheet).toBe(false);
  });
});

describe('gap lines do not add numbers', () => {
  it('keeps every gap sentence free of a latency or degree', () => {
    for (const scenario of allScenarios()) {
      for (const id of expectedNystagmus(scenario, rows).unverified) {
        const copy = gapCopy(id);
        expect(copy, id).not.toBeNull();
        expect(copy?.en, id).not.toMatch(/\d/);
        expect(copy?.ko, id).not.toMatch(/\d/);
      }
    }
  });
});

describe('fast-phase naming stays on the shared convention', () => {
  it('names horizontal, vertical, and upper-pole torsion from a slow-phase vector', () => {
    const slow: Vec3 = [0, 0, 10];
    expect(nameFastPhase(slow).horizontal).toBe('right');
    expect(nameFastPhase([0, 10, 0])).toEqual({ horizontal: 'none', vertical: 'up', torsion: 'none' });
    expect(nameFastPhase([-10, 0, 0]).torsion).toBe('right');
    expect(nameFastPhase([10, -10, -10])).toEqual({ horizontal: 'left', vertical: 'down', torsion: 'left' });
  });
});
