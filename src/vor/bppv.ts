/**
 * Positional-test expectations for the VOR page.
 *
 * Facts come from the dizziness-test rows `dix_hallpike` and `supine_roll`
 * (Bárány 2015, as paraphrased in src/vor/content/dizziness-tests.csv).
 * A field the rows do not state is `unverified` or `absent`. No latency,
 * fatigability, degree, or strength number is invented here.
 *
 * Sign convention: src/vor/convention.ts. Nystagmus is the fast phase.
 * Left and right are the patient's. Torsion is the upper pole.
 */

import type { DizzinessRow } from './content/table';
import { horizontalSlowPhase, nystagmusSide, torsionalFastPhase, torsionalSlowUpperPole, verticalFastPhase } from './convention';
import type { Vec3 } from './types';

export type CanalName = 'posterior' | 'horizontal' | 'anterior';
export type Side = 'left' | 'right';
export type PositionalTest = 'dix-hallpike' | 'supine-roll';
export type Mechanism = 'canalithiasis' | 'cupulolithiasis';

export type Scenario = {
  canal: CanalName;
  /** Ear that holds the debris. */
  side: Side;
  test: PositionalTest;
  /** Ear that is down for this maneuver. */
  testSide: Side;
  mechanism: Mechanism;
};

export type NystagmusAxes = {
  horizontal: 'left' | 'right' | 'none';
  vertical: 'up' | 'down' | 'none';
  torsion: 'left' | 'right' | 'none';
};

export type ExpectationKind = 'cited' | 'unverified' | 'absent';

export type Expectation = {
  kind: ExpectationKind;
  /** Null when the row does not state a direction. */
  nystagmus: NystagmusAxes | null;
  /** Set only for the Dix-Hallpike sentence that says the nystagmus lasts under a minute. */
  duration: { cited: true; en: string; ko: string } | null;
  latencyCited: false;
  fatigabilityCited: false;
  /** True when the row names this mechanism for this canal. */
  mechanismCited: boolean;
  /** The rows name "which side is stronger" and do not give the rule. Always false. */
  intensityCited: false;
  sourceId: 'dix_hallpike' | 'supine_roll' | null;
  grade: string;
  /** Stage-1 badge. On only when a grade-C number is actually shown. */
  institutionBadge: boolean;
  /** Stable ids for the PR. These gaps are also marked in the panel. */
  unverified: readonly string[];
};

export type DebrisDrive = {
  canalId: string | null;
  /** +1 excites the affected canal, -1 inhibits it. 0 leaves the cupula alone. */
  sign: -1 | 0 | 1;
  /** Cupulolithiasis drawing holds the deflection. The row does not state a duration for the roll test. */
  holds: boolean;
  /** True only when this sign is chosen so the engine matches a cited direction. */
  matchesCitedDirection: boolean;
};

export type PoseTurn = { axis: 'x' | 'y' | 'z'; deg: number };

const CANALS: readonly CanalName[] = ['posterior', 'horizontal', 'anterior'];
const SIDES: readonly Side[] = ['left', 'right'];
const TESTS: readonly PositionalTest[] = ['dix-hallpike', 'supine-roll'];
const MECHANISMS: readonly Mechanism[] = ['canalithiasis', 'cupulolithiasis'];

/** Drawing scale so the shared engine crosses its own fast-phase threshold. Not a measured slow-phase velocity. */
export const SCHEMATIC_CANALITH_DEG_PER_SEC = 70;

const MOVE_SEC = 1.15;

export function allScenarios(): Scenario[] {
  const out: Scenario[] = [];
  for (const canal of CANALS) {
    for (const side of SIDES) {
      for (const test of TESTS) {
        for (const testSide of SIDES) {
          for (const mechanism of MECHANISMS) out.push({ canal, side, test, testSide, mechanism });
        }
      }
    }
  }
  return out;
}

export function affectedCanalId(canal: CanalName, side: Side): string {
  const plane = canal === 'horizontal' ? 'h' : canal === 'anterior' ? 'a' : 'p';
  return `${side === 'right' ? 'r' : 'l'}${plane}c`;
}

export function opposite(side: Side): Side {
  return side === 'left' ? 'right' : 'left';
}

export function rowById(rows: readonly DizzinessRow[], id: string): DizzinessRow | undefined {
  return rows.find((row) => row.id === id);
}

/** Grade-C numbers wear the lab badge. A grade letter with no number on screen does not. */
export function institutionBadgeFor(grade: string, showsNumber: boolean): boolean {
  return showsNumber && grade.includes('C');
}

/**
 * The Dix-Hallpike cutoff says the nystagmus lasts under a minute.
 * Returns null when that phrase is not in the row.
 */
export function citedDixDuration(row: DizzinessRow | undefined): { en: string; ko: string } | null {
  if (!row || !/under a minute|< ?1\s*min/i.test(row.cutoff)) return null;
  return { en: 'under a minute', ko: '1분 미만' };
}

function base(row: DizzinessRow | undefined, sourceId: Expectation['sourceId']): Omit<Expectation, 'kind' | 'nystagmus' | 'duration' | 'mechanismCited' | 'unverified'> {
  const grade = row?.grade ?? '';
  return {
    latencyCited: false,
    fatigabilityCited: false,
    intensityCited: false,
    sourceId,
    grade,
    institutionBadge: institutionBadgeFor(grade, false),
  };
}

/**
 * Expected nystagmus for one canal, affected side, mechanism, and maneuver.
 * `cited` repeats a direction the row states. `unverified` means the row names
 * the canal and does not give the direction. `absent` means the row does not
 * describe this combination.
 */
export function expectedNystagmus(scenario: Scenario, rows: readonly DizzinessRow[]): Expectation {
  const dix = rowById(rows, 'dix_hallpike');
  const roll = rowById(rows, 'supine_roll');

  if (scenario.test === 'dix-hallpike') {
    const shared = base(dix, 'dix_hallpike');
    const coversCanal = scenario.canal === 'posterior' || scenario.canal === 'anterior';
    if (!coversCanal || scenario.mechanism !== 'canalithiasis') {
      return {
        ...shared,
        kind: 'absent',
        nystagmus: null,
        duration: null,
        mechanismCited: false,
        unverified: [],
      };
    }
    if (scenario.canal === 'anterior') {
      if (scenario.testSide !== scenario.side) {
        return {
          ...shared,
          kind: 'absent',
          nystagmus: null,
          duration: null,
          mechanismCited: true,
          unverified: ['dix-hallpike-contralateral'],
        };
      }
      return {
        ...shared,
        kind: 'unverified',
        nystagmus: null,
        duration: null,
        mechanismCited: true,
        unverified: ['anterior-direction', 'anterior-duration', 'latency', 'fatigability'],
      };
    }
    if (scenario.testSide !== scenario.side) {
      return {
        ...shared,
        kind: 'absent',
        nystagmus: null,
        duration: null,
        mechanismCited: true,
        unverified: ['dix-hallpike-contralateral'],
      };
    }
    const duration = citedDixDuration(dix);
    return {
      ...shared,
      kind: 'cited',
      nystagmus: { horizontal: 'none', vertical: 'up', torsion: scenario.testSide },
      duration: duration ? { cited: true, ...duration } : null,
      mechanismCited: true,
      unverified: ['latency', 'fatigability', 'posterior-model-horizontal'],
    };
  }

  const shared = base(roll, 'supine_roll');
  if (scenario.canal !== 'horizontal') {
    return {
      ...shared,
      kind: 'absent',
      nystagmus: null,
      duration: null,
      mechanismCited: false,
      unverified: [],
    };
  }
  const towardLower = scenario.testSide;
  const horizontal = scenario.mechanism === 'canalithiasis' ? towardLower : opposite(towardLower);
  return {
    ...shared,
    kind: 'cited',
    nystagmus: { horizontal, vertical: 'none', torsion: 'none' },
    duration: null,
    mechanismCited: false,
    unverified: ['horizontal-mechanism', 'horizontal-intensity', 'supine-roll-duration', 'latency', 'fatigability', 'horizontal-model-torsion'],
  };
}

const GAP_COPY: Record<string, PanelCopy> = {
  latency: {
    en: 'Latency is not in the source row.',
    ko: '잠복기는 출처 행에 없습니다.',
  },
  fatigability: {
    en: 'Fatigability is not in the source row.',
    ko: '피로 현상은 출처 행에 없습니다.',
  },
  'anterior-direction': {
    en: 'The drawing follows the canal model. It is not the cited pattern.',
    ko: '그림은 반고리관 모델을 따릅니다. 출처의 안진은 아닙니다.',
  },
  'anterior-duration': {
    en: 'Duration for an anterior canal is not in the row. The under-a-minute phrase belongs to the upbeat sentence.',
    ko: '상반고리관 지속 시간은 없습니다. 일 분 미만이라는 말은 상향 문장에 있습니다.',
  },
  'dix-hallpike-contralateral': {
    en: 'The row does not describe the ear that is up.',
    ko: '위쪽 귀는 출처 행에 없습니다.',
  },
  'horizontal-mechanism': {
    en: 'Geotropic is drawn as canalithiasis and apogeotropic as cupulolithiasis. The row does not state that pairing.',
    ko: '향지성은 반고리관결석, 원지성은 팽대부릉결석으로 그렸습니다. 행은 그 대응을 적지 않습니다.',
  },
  'horizontal-intensity': {
    en: 'Which side is stronger is named, and the row does not say which ear that picks.',
    ko: '어느 쪽이 더 센지는 지표이고, 어느 귀를 고르는지는 없습니다.',
  },
  'supine-roll-duration': {
    en: 'Duration of the roll-test nystagmus is not in the row.',
    ko: '회전검사 안진의 지속 시간은 행에 없습니다.',
  },
  'posterior-model-horizontal': {
    en: 'The canal model also moves the eyes horizontally. The Dix-Hallpike row does not name that component.',
    ko: '반고리관 모델은 수평 성분도 움직입니다. 딕스-홀파이크 행은 그 성분을 적지 않습니다.',
  },
  'horizontal-model-torsion': {
    en: 'The canal model also has a small torsion. The supine-roll row does not name it.',
    ko: '반고리관 모델에는 작은 회선도 있습니다. 회전검사 행은 그것을 적지 않습니다.',
  },
};

export function gapCopy(id: string): PanelCopy | null {
  return GAP_COPY[id] ?? null;
}

export type FrameBox = { left: number; top: number; width: number; height: number };

/**
 * Panel rectangle in viewport pixels. It stays inside the stage and below the toolbar.
 * Short stages dock it on the right so the head keeps the other side.
 */
export function bppvFrame(input: { stage: FrameBox; toolbarBottom: number }): FrameBox & { hideSheet: boolean } {
  const stage = input.stage;
  const roomTop = Math.max(stage.top, input.toolbarBottom) + 8;
  const roomBottom = stage.top + stage.height - 8;
  const roomHeight = Math.max(0, roomBottom - roomTop);
  const hideSheet = stage.width < 810;
  if (roomHeight < 460) {
    const width = Math.max(148, Math.min(280, Math.round(stage.width * 0.44)));
    const left = stage.left + stage.width - width - 8;
    return { left, top: roomTop, width, height: Math.max(80, roomHeight), hideSheet };
  }
  const height = Math.min(280, Math.max(168, Math.round(roomHeight * 0.4)));
  const top = Math.max(roomTop, roomBottom - height);
  return {
    left: stage.left + 8,
    top,
    width: Math.max(120, stage.width - 16),
    height: Math.max(80, roomBottom - top),
    hideSheet,
  };
}

/**
 * Which canal the debris sits in, and the sign passed to `canalithDegPerSec`.
 * Horizontal direction-changing nystagmus uses one canal: excitation when the
 * fast phase is toward that ear, inhibition (push-pull) when it is away.
 * Anterior excitation is a drawing only. The Dix-Hallpike row does not state
 * that direction.
 */
export function debrisDrive(scenario: Scenario, rows: readonly DizzinessRow[]): DebrisDrive {
  const expectation = expectedNystagmus(scenario, rows);
  const canalId = affectedCanalId(scenario.canal, scenario.side);
  if (expectation.kind === 'absent') {
    return { canalId: null, sign: 0, holds: false, matchesCitedDirection: false };
  }
  if (expectation.kind === 'unverified') {
    const provoked = scenario.testSide === scenario.side;
    return {
      canalId: provoked ? canalId : null,
      sign: provoked ? 1 : 0,
      holds: false,
      matchesCitedDirection: false,
    };
  }
  if (scenario.canal === 'posterior') {
    return { canalId, sign: 1, holds: false, matchesCitedDirection: true };
  }
  const want = expectation.nystagmus?.horizontal;
  const sign: -1 | 1 = want === scenario.side ? 1 : -1;
  return {
    canalId,
    sign,
    holds: scenario.mechanism === 'cupulolithiasis',
    matchesCitedDirection: true,
  };
}

/** The source rows do not describe a treatment maneuver. */
export function treatmentManeuvers(rows: readonly DizzinessRow[]): string[] {
  const text = rows
    .filter((row) => row.id === 'dix_hallpike' || row.id === 'supine_roll')
    .map((row) => `${row.bppv} ${row.cutoff} ${row.measure}`)
    .join(' ');
  if (/epley|barbecue|bbq|lempert|reposition/i.test(text)) return ['mentioned'];
  return [];
}

/**
 * Schematic head pose in scene axes (+X patient right, +Y superior, +Z posterior).
 * The degrees position the ear that is down. They are not a cited measurement and are not shown.
 */
export function poseTurns(test: PositionalTest, testSide: Side): PoseTurn[] {
  const earDown = testSide === 'right' ? -70 : 70;
  if (test === 'dix-hallpike') return [
    { axis: 'z', deg: earDown },
    { axis: 'x', deg: 48 },
  ];
  return [
    { axis: 'x', deg: 78 },
    { axis: 'y', deg: testSide === 'right' ? -65 : 65 },
  ];
}

export function sketchEnvelope(elapsed: number, holds: boolean): { blend: number; envelope: number; done: boolean } {
  const blend = Math.min(1, Math.max(0, elapsed) / MOVE_SEC);
  if (elapsed < MOVE_SEC) return { blend, envelope: 0, done: false };
  const t = elapsed - MOVE_SEC;
  if (holds) {
    return { blend: 1, envelope: Math.min(1, t / 0.35), done: elapsed > MOVE_SEC + 4.5 };
  }
  const rise = Math.min(1, t / 0.3);
  const decay = Math.exp(-Math.max(0, t - 0.3) / 1.6);
  const envelope = rise * decay;
  return { blend: 1, envelope, done: t > 4.2 && envelope < 0.08 };
}

export function canalithCommand(drive: DebrisDrive, envelope: number): Record<string, number> | undefined {
  if (!drive.canalId || drive.sign === 0 || envelope <= 0) return undefined;
  return { [drive.canalId]: drive.sign * SCHEMATIC_CANALITH_DEG_PER_SEC * envelope };
}

/** Fast-phase name of a slow-phase eye velocity, using the shared thresholds. */
export function nameFastPhase(slow: Vec3): NystagmusAxes {
  const horizontalSlow = horizontalSlowPhase(slow[2]);
  const torsionSlow = torsionalSlowUpperPole(slow[0]);
  return {
    horizontal: horizontalSlow === 'none' ? 'none' : nystagmusSide(horizontalSlow),
    vertical: verticalFastPhase(slow[1]),
    torsion: torsionSlow === 'none' ? 'none' : torsionalFastPhase(torsionSlow),
  };
}

export type ChainId = 'position' | 'otoconia' | 'cupula' | 'nerve' | 'nystagmus';

export function chainPhase(input: { blend: number; envelope: number; firingDelta: number; eyeSpeed: number }): ChainId {
  if (input.blend < 0.98) return 'position';
  if (input.envelope < 0.15) return 'otoconia';
  if (input.firingDelta < 8) return 'cupula';
  if (input.eyeSpeed < 2) return 'nerve';
  return 'nystagmus';
}

export const CHAIN: readonly { id: ChainId; en: string; ko: string }[] = [
  { id: 'position', en: 'Position', ko: '자세' },
  { id: 'otoconia', en: 'Otoconia', ko: '이석' },
  { id: 'cupula', en: 'Cupula', ko: '팽대부릉' },
  { id: 'nerve', en: 'Nerve', ko: '신경' },
  { id: 'nystagmus', en: 'Nystagmus', ko: '안진' },
];

export type PanelCopy = { en: string; ko: string };

function sideName(side: Side): PanelCopy {
  return side === 'right' ? { en: 'patient right', ko: '환자 오른쪽' } : { en: 'patient left', ko: '환자 왼쪽' };
}

/** Short lines for the panel. English is primary. */
export function expectationCopy(expectation: Expectation, scenario: Scenario): PanelCopy {
  if (expectation.kind === 'absent') {
    return {
      en: 'Not described in the source row for this combination.',
      ko: '이 조합은 출처 행에 없습니다.',
    };
  }
  if (expectation.kind === 'unverified' || !expectation.nystagmus) {
    return {
      en: 'Anterior canal is named. The row does not give its nystagmus direction. Sustained pure downbeat is the central column.',
      ko: '상반고리관은 적혀 있습니다. 안진 방향은 없고, 지속되는 순수 하향은 중추 칸입니다.',
    };
  }
  const nystagmus = expectation.nystagmus;
  if (scenario.canal === 'posterior') {
    const side = sideName(nystagmus.torsion === 'left' || nystagmus.torsion === 'right' ? nystagmus.torsion : scenario.testSide);
    return {
      en: `Upbeat, torsion toward the lower ear (${side.en}).`,
      ko: `상향, 아래쪽 귀(${side.ko}) 쪽 회선.`,
    };
  }
  const side = sideName(nystagmus.horizontal === 'left' || nystagmus.horizontal === 'right' ? nystagmus.horizontal : scenario.testSide);
  const toward = scenario.mechanism === 'canalithiasis';
  return toward
    ? {
        en: `Horizontal fast phase toward the lower ear (${side.en}). Direction-changing.`,
        ko: `아래쪽 귀(${side.ko})를 향하는 수평 빠른 성분. 방향이 바뀝니다.`,
      }
    : {
        en: `Horizontal fast phase away from the lower ear (${side.en}). Direction-changing.`,
        ko: `아래쪽 귀에서 멀어지는 수평 빠른 성분 (${side.ko}). 방향이 바뀝니다.`,
      };
}

export function scenarioKey(scenario: Scenario): string {
  return `${scenario.canal}|${scenario.side}|${scenario.mechanism}|${scenario.test}|${scenario.testSide}`;
}
