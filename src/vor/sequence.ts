/**
 * Teaching order for a horizontal head turn.
 * The 15 ms total is the usual 7–15 ms VOR latency range.
 * How that time is split across stations is a sketch, not a measured table.
 */

export type TurnWay = 'right' | 'left';

export type StepNode = {
  id: string;
  tone: 'warm' | 'cool';
};

export type PathwayStep = {
  n: number;
  /** Cumulative teaching time from the start of the turn. */
  ms: number;
  nodes: StepNode[];
  captionEn: string;
  captionKo: string;
  /** Short name drawn beside the number. English first, Korean below. */
  shortEn: string;
  shortKo: string;
};

const RIGHT: PathwayStep[] = [
  {
    n: 1,
    ms: 0,
    nodes: [
      { id: 'rhc', tone: 'warm' },
      { id: 'lhc', tone: 'cool' },
    ],
    captionEn: 'Right horizontal cupula and hair cells excite. The left canal inhibits.',
    captionKo: '오른쪽 수평반고리관 팽대부릉과 유모세포가 흥분합니다. 왼쪽은 억제됩니다.',
    shortEn: 'R HC',
    shortKo: '우 수평관',
  },
  {
    n: 2,
    ms: 2,
    nodes: [
      { id: 'rhc-amp', tone: 'warm' },
      { id: 'lhc-amp', tone: 'cool' },
    ],
    captionEn: 'Right vestibular nerve firing rises. Left firing falls.',
    captionKo: '오른쪽 전정신경 발사가 늘고, 왼쪽은 줄어듭니다.',
    shortEn: 'R VN',
    shortKo: '우 전정신경',
  },
  {
    n: 3,
    ms: 4,
    nodes: [
      { id: 'rvn-h', tone: 'warm' },
      { id: 'lvn-h', tone: 'cool' },
    ],
    captionEn: 'Right medial vestibular nucleus (horizontal) is driven up.',
    captionKo: '오른쪽 내측전정핵(수평)이 흥분합니다.',
    shortEn: 'R MVN',
    shortKo: '우 내측전정핵',
  },
  {
    n: 4,
    ms: 7,
    nodes: [
      { id: 'l-vi', tone: 'warm' },
      { id: 'r-vi', tone: 'cool' },
    ],
    captionEn: 'Left abducens nucleus is excited. The right abducens nucleus is inhibited.',
    captionKo: '왼쪽 외전신경핵이 흥분하고, 오른쪽 외전신경핵은 억제됩니다.',
    shortEn: 'L VI',
    shortKo: '좌 외전신경핵',
  },
  {
    n: 5,
    ms: 9,
    nodes: [
      { id: 'l-lr', tone: 'warm' },
      { id: 'r-lr', tone: 'cool' },
    ],
    captionEn: 'Left lateral rectus contracts.',
    captionKo: '왼쪽 외직근이 수축합니다.',
    shortEn: 'L LR',
    shortKo: '좌 외직근',
  },
  {
    n: 6,
    ms: 10,
    nodes: [{ id: 'mlf-rh', tone: 'warm' }],
    captionEn: 'Left abducens interneurons climb the MLF.',
    captionKo: '왼쪽 외전신경핵의 사이신경원이 내측세로다발을 올라갑니다.',
    shortEn: 'MLF',
    shortKo: '내측세로다발',
  },
  {
    n: 7,
    ms: 12,
    nodes: [{ id: 'r-iii-mr', tone: 'warm' }],
    captionEn: 'Right oculomotor nucleus, medial rectus subnucleus.',
    captionKo: '오른쪽 동안신경핵, 내직근 구역.',
    shortEn: 'R III',
    shortKo: '우 동안신경핵',
  },
  {
    n: 8,
    ms: 13,
    nodes: [
      { id: 'r-mr', tone: 'warm' },
      { id: 'l-mr', tone: 'cool' },
    ],
    captionEn: 'Right medial rectus contracts.',
    captionKo: '오른쪽 내직근이 수축합니다.',
    shortEn: 'R MR',
    shortKo: '우 내직근',
  },
  {
    n: 9,
    ms: 15,
    nodes: [
      { id: 'r-eye', tone: 'warm' },
      { id: 'l-eye', tone: 'warm' },
    ],
    captionEn: 'Both eyes rotate left. Compensatory slow phase. About 7–15 ms in all.',
    captionKo: '양쪽 눈이 왼쪽으로 돕니다. 보상성 느린 상. 전체 약 7–15 ms.',
    shortEn: 'Eyes',
    shortKo: '양쪽 눈',
  },
];

const MIRROR: Record<string, string> = {
  rhc: 'lhc',
  lhc: 'rhc',
  'rhc-amp': 'lhc-amp',
  'lhc-amp': 'rhc-amp',
  'rvn-h': 'lvn-h',
  'lvn-h': 'rvn-h',
  'r-vi': 'l-vi',
  'l-vi': 'r-vi',
  'r-lr': 'l-lr',
  'l-lr': 'r-lr',
  'r-mr': 'l-mr',
  'l-mr': 'r-mr',
  'r-eye': 'l-eye',
  'l-eye': 'r-eye',
  'mlf-rh': 'mlf-lh',
  'mlf-lh': 'mlf-rh',
  'r-iii-mr': 'l-iii-mr',
  'l-iii-mr': 'r-iii-mr',
};

function mirrorSide(text: string): string {
  return text.replaceAll('R ', 'TEMP ').replaceAll('L ', 'R ').replaceAll('TEMP ', 'L ');
}

function mirrorSideKo(text: string): string {
  return text.replaceAll('우 ', 'TEMP ').replaceAll('좌 ', '우 ').replaceAll('TEMP ', '좌 ');
}

function mirrorText(text: string, to: 'en' | 'ko'): string {
  if (to === 'en') {
    return text
      .replaceAll('Right', 'LEFT')
      .replaceAll('right', 'left')
      .replaceAll('Left', 'RIGHT')
      .replaceAll('left', 'right')
      .replaceAll('LEFT', 'Left')
      .replaceAll('RIGHT', 'Right');
  }
  return text.replaceAll('오른쪽', 'TEMP').replaceAll('왼쪽', '오른쪽').replaceAll('TEMP', '왼쪽');
}

export function yawSequence(turn: TurnWay): PathwayStep[] {
  if (turn === 'right') return RIGHT;
  return RIGHT.map((step) => ({
    ...step,
    nodes: step.nodes.map((node) => ({ ...node, id: MIRROR[node.id] ?? node.id })),
    captionEn: mirrorText(step.captionEn, 'en'),
    captionKo: mirrorText(step.captionKo, 'ko'),
    shortEn: mirrorSide(step.shortEn),
    shortKo: mirrorSideKo(step.shortKo),
  }));
}

export function sequenceCaption(step: PathwayStep, lang: { en: boolean; ko: boolean }): { main: string; sub?: string } {
  if (lang.en && lang.ko) return { main: step.captionEn, sub: step.captionKo };
  if (lang.ko) return { main: step.captionKo };
  return { main: step.captionEn };
}

/** Afferent limb that is silent when that labyrinth is lost. */
export function brokenIds(lesion: 'off' | 'right' | 'left'): string[] {
  if (lesion === 'right') return ['rhc', 'rhc-amp', 'rvn-h'];
  if (lesion === 'left') return ['lhc', 'lhc-amp', 'lvn-h'];
  return [];
}

export const SEQUENCE_END_MS = 15;

/** Extra spikes above rest. Full scale is about 300 °/s, not the old 4-dot ceiling near 45 °/s. */
export function spikeCount(extraSpikes: number, max = 12): number {
  const rate = Math.min(1, Math.max(0, extraSpikes) / 450);
  return Math.round(rate * max);
}

/** A dead canal does not light the excitatory chain that starts there. */
export function tonesForDisplay(
  tones: ReadonlyMap<string, 'warm' | 'cool'>,
  broken: ReadonlySet<string>,
  turn: TurnWay,
): Map<string, 'warm' | 'cool'> {
  const canal = turn === 'right' ? 'rhc' : 'lhc';
  if (!broken.has(canal)) return new Map(tones);
  const next = new Map<string, 'warm' | 'cool'>();
  for (const [id, tone] of tones) {
    if (tone === 'warm') continue;
    next.set(id, tone);
  }
  return next;
}

/** One beat of the step-through. The last step ends the playback. */
export function afterSequenceTick(index: number, last = 8): { index: number; playing: boolean } {
  if (index >= last) return { index, playing: false };
  return { index: index + 1, playing: true };
}
