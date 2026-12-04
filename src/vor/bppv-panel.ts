import type { DizzinessRow } from './content/table';
import type { LabelLang } from '../shared/label-lang';
import {
  CHAIN,
  expectationCopy,
  expectedNystagmus,
  gapCopy,
  rowById,
  scenarioKey,
  type ChainId,
  type NystagmusAxes,
  type Scenario,
} from './bppv';

const TESTS = [
  { id: 'dix-hallpike', en: 'Dix-Hallpike', ko: '딕스-홀파이크' },
  { id: 'supine-roll', en: 'Supine roll', ko: '앙와위 회전' },
] as const;

const EARS = [
  { id: 'right', en: 'Right ear down', ko: '오른쪽 귀가 아래' },
  { id: 'left', en: 'Left ear down', ko: '왼쪽 귀가 아래' },
] as const;

const CANALS = [
  { id: 'posterior', en: 'Posterior', ko: '후반고리관' },
  { id: 'horizontal', en: 'Horizontal', ko: '수평반고리관' },
  { id: 'anterior', en: 'Anterior', ko: '상반고리관' },
] as const;

const AFFECTED = [
  { id: 'right', en: 'Affected right', ko: '병측 오른쪽' },
  { id: 'left', en: 'Affected left', ko: '병측 왼쪽' },
] as const;

const PATTERNS = [
  { id: 'canalithiasis', en: 'Geotropic', ko: '향지성' },
  { id: 'cupulolithiasis', en: 'Apogeotropic', ko: '원지성' },
] as const;

function button(group: string, id: string, en: string, ko: string): string {
  return `<button type="button" data-bppv="${group}" data-value="${id}"><span class="bppv-en">${en}</span><span class="bppv-ko">${ko}</span></button>`;
}

function row(group: string, items: readonly { id: string; en: string; ko: string }[]): string {
  return `<div class="vor-seg vor-bppv-seg">${items.map((item) => button(group, item.id, item.en, item.ko)).join('')}</div>`;
}

export function bppvPanelHtml(): string {
  return `
    <h3><span class="bppv-en">Positional tests</span><span class="bppv-ko">체위검사</span></h3>
    <p class="vor-bppv-legend"><span class="bppv-en">Fast phase. Patient left and right. Upper pole.</span><span class="bppv-ko">빠른 성분. 환자 좌우. 상극.</span></p>
    ${row('test', TESTS)}
    ${row('testSide', EARS)}
    ${row('canal', CANALS)}
    ${row('side', AFFECTED)}
    <div class="vor-seg vor-bppv-seg" data-bppv-patterns>
      ${PATTERNS.map((item) => button('mechanism', item.id, item.en, item.ko)).join('')}
    </div>
    <ol class="vor-bppv-chain">
      ${CHAIN.map((step) => `<li data-chain="${step.id}"><span class="bppv-en">${step.en}</span><span class="bppv-ko">${step.ko}</span></li>`).join('')}
    </ol>
    <button type="button" id="vor-bppv-play"><span class="bppv-en">Play position</span><span class="bppv-ko">자세 재생</span></button>
    <p class="vor-bppv-expected"><span class="bppv-en" data-en="expected"></span><span class="bppv-ko" data-ko="expected"></span></p>
    <p class="vor-bppv-line"><span class="bppv-en" data-en="duration"></span><span class="bppv-ko" data-ko="duration"></span><span class="vor-grade-c" data-bppv-institution hidden><span class="bppv-en">Varies by lab</span><span class="bppv-ko">기관마다 다름</span></span></p>
    <ul class="vor-bppv-gaps" data-bppv-gaps></ul>
    <p class="vor-bppv-line"><span class="bppv-en" data-en="live"></span><span class="bppv-ko" data-ko="live"></span></p>
    <p class="vor-bppv-source" data-bppv-source></p>
  `;
}

function setPair(root: HTMLElement, key: string, en: string, ko: string): void {
  const enEl = root.querySelector<HTMLElement>(`[data-en="${key}"]`);
  const koEl = root.querySelector<HTMLElement>(`[data-ko="${key}"]`);
  if (enEl) enEl.textContent = en;
  if (koEl) koEl.textContent = ko;
}

function liveCopy(live: NystagmusAxes | null, cited: boolean): { en: string; ko: string } {
  if (!live || (live.horizontal === 'none' && live.vertical === 'none' && live.torsion === 'none')) {
    return cited
      ? { en: 'Drawing: eyes still.', ko: '그림: 눈이 멈춰 있습니다.' }
      : { en: 'Model: eyes still.', ko: '모델: 눈이 멈춰 있습니다.' };
  }
  const partsEn: string[] = [];
  const partsKo: string[] = [];
  if (live.horizontal !== 'none') {
    partsEn.push(live.horizontal === 'right' ? 'right' : 'left');
    partsKo.push(live.horizontal === 'right' ? '오른쪽' : '왼쪽');
  }
  if (live.vertical !== 'none') {
    partsEn.push(live.vertical === 'up' ? 'up' : 'down');
    partsKo.push(live.vertical === 'up' ? '상향' : '하향');
  }
  if (live.torsion !== 'none') {
    partsEn.push(`torsion ${live.torsion}`);
    partsKo.push(`회선 ${live.torsion === 'right' ? '오른쪽' : '왼쪽'}`);
  }
  const label = cited ? 'Drawing' : 'Model';
  const labelKo = cited ? '그림' : '모델';
  return { en: `${label}: ${partsEn.join(', ')}.`, ko: `${labelKo}: ${partsKo.join(', ')}.` };
}

export function paintBppv(
  root: HTMLElement,
  input: {
    scenario: Scenario;
    rows: readonly DizzinessRow[];
    lang: LabelLang;
    phase: ChainId | 'idle';
    playing: boolean;
    live: NystagmusAxes | null;
    showInstitution: boolean;
  },
): void {
  const { scenario } = input;
  const staticKey = `${scenarioKey(scenario)}|${input.lang.en ? 1 : 0}|${input.lang.ko ? 1 : 0}|${input.showInstitution ? 1 : 0}`;
  if (root.dataset.bppvKey !== staticKey) {
    root.dataset.bppvKey = staticKey;
    paintChoices(root, scenario, input.rows, input.showInstitution);
  }

  const order: ChainId[] = ['position', 'otoconia', 'cupula', 'nerve', 'nystagmus'];
  const current = input.phase === 'idle' ? -1 : order.indexOf(input.phase);
  root.querySelectorAll<HTMLElement>('[data-chain]').forEach((item) => {
    const index = order.indexOf(item.dataset.chain as ChainId);
    item.classList.toggle('is-on', current >= 0 && index <= current);
    item.classList.toggle('is-now', index === current);
  });

  const expectation = expectedNystagmus(scenario, input.rows);
  const live = liveCopy(input.live, expectation.kind === 'cited');
  setPair(root, 'live', live.en, live.ko);

  const play = root.querySelector<HTMLButtonElement>('#vor-bppv-play');
  if (play) {
    const en = play.querySelector('.bppv-en');
    const ko = play.querySelector('.bppv-ko');
    if (en) en.textContent = input.playing ? 'Playing' : 'Play position';
    if (ko) ko.textContent = input.playing ? '재생 중' : '자세 재생';
    play.setAttribute('aria-pressed', input.playing ? 'true' : 'false');
  }

  root.querySelectorAll<HTMLElement>('.bppv-en').forEach((el) => {
    el.hidden = !input.lang.en;
  });
  root.querySelectorAll<HTMLElement>('.bppv-ko').forEach((el) => {
    el.hidden = !input.lang.ko;
  });
}

function paintChoices(root: HTMLElement, scenario: Scenario, rows: readonly DizzinessRow[], showInstitution: boolean): void {
  root.querySelectorAll<HTMLButtonElement>('[data-bppv]').forEach((button) => {
    const group = button.dataset.bppv;
    const value = button.dataset.value;
    const current =
      group === 'test'
        ? scenario.test
        : group === 'testSide'
          ? scenario.testSide
          : group === 'canal'
            ? scenario.canal
            : group === 'side'
              ? scenario.side
              : scenario.mechanism;
    button.setAttribute('aria-pressed', value === current ? 'true' : 'false');
  });
  const patterns = root.querySelector<HTMLElement>('[data-bppv-patterns]');
  if (patterns) patterns.hidden = scenario.canal !== 'horizontal';

  const expectation = expectedNystagmus(scenario, rows);
  const copy = expectationCopy(expectation, scenario);
  setPair(root, 'expected', copy.en, copy.ko);
  if (expectation.duration?.cited) {
    setPair(root, 'duration', `Duration: ${expectation.duration.en}.`, `지속: ${expectation.duration.ko}.`);
  } else {
    setPair(root, 'duration', '', '');
  }
  const badge = root.querySelector<HTMLElement>('[data-bppv-institution]');
  if (badge) badge.hidden = !showInstitution;

  const gaps = root.querySelector<HTMLElement>('[data-bppv-gaps]');
  if (gaps) {
    const shown = expectation.unverified;
    gaps.replaceChildren(
      ...shown.map((id) => {
        const text = gapCopy(id);
        const item = document.createElement('li');
        item.innerHTML = `<span class="bppv-en"></span><span class="bppv-ko"></span> <span class="vor-bppv-unverified">미검증 / Unverified</span>`;
        const en = item.querySelector('.bppv-en');
        const ko = item.querySelector('.bppv-ko');
        if (en) en.textContent = text?.en ?? id;
        if (ko) ko.textContent = text?.ko ?? '';
        return item;
      }),
    );
  }

  const rowId = scenario.test === 'dix-hallpike' ? 'dix_hallpike' : 'supine_roll';
  const source = rowById(rows, rowId);
  const sourceEl = root.querySelector<HTMLElement>('[data-bppv-source]');
  if (sourceEl && source) {
    sourceEl.textContent = `${source.source}. Grade ${source.grade}. Central column: ${source.central}`;
  }
}
