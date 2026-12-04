import '../styles/app.css';
import './vor.css';
import { installFonts } from '../shared/fonts';
import { applyI18n, initI18n, onLangChange, t } from '../shared/i18n';
import { anatomyLines, getLabelLang, onLabelLangChange, setLabelLang } from '../shared/label-lang';
import { fetchJson, publicUrl } from '../shared/paths';
import { registerServiceWorker } from '../shared/pwa';
import { headerLinks, renderHeader } from '../shared/ui/chrome';
import { createState, driveOrder, modelNumbers, step, type VorState } from './engine';
import { connectedIds, excitatoryCanals, excitatoryChain } from './highlight';
import { baselineAfterPinch, dragAngle, ORBIT_VIEWS } from './orbit';
import { activeTones, mountBoard, paintBoard } from './board';
import { hitStation } from './hit';
import { bppvPanelHtml, paintBppv } from './bppv-panel';
import {
  affectedCanalId,
  bppvFrame,
  canalithCommand,
  chainPhase,
  debrisDrive,
  expectedNystagmus,
  nameFastPhase,
  poseTurns,
  sketchEnvelope,
  type Scenario,
} from './bppv';
import { vhitCutoffs, saccadeTiming, parseDizzinessTable } from './content/table';
import tableText from './content/dizziness-tests.csv?raw';
import { horizontalSlowPhase, nystagmusSide, torsionalFastPhase, torsionalSlowUpperPole, verticalFastPhase } from './convention';
import { ewaldFrame, ewaldSharesColumn } from './ewald-frame';
import { sideGains } from './impulse';
import { afterSequenceTick, brokenIds, sequenceCaption, spikeCount, tonesForDisplay, yawSequence, type TurnWay } from './sequence';
import { VorScene, type LabelCopy } from './scene';
import { renderMeters, renderSheet } from './sheet';
import type { CanalFile, GraphFile, LayoutFile, ParamsFile, Vec3, VorBundle } from './types';

installFonts();
initI18n();
registerServiceWorker();

const query = new URLSearchParams(location.search);
const DEV = query.get('dev') === '1';
const SHOT = query.get('shot') === '1';
const DEMO = query.get('demo');
const EYES = new Set(['r-eye', 'l-eye']);

const header = renderHeader('vor');
document.body.className = 'app-body vor-body';
const workspace = document.createElement('div');
workspace.className = 'vor-workspace';
workspace.innerHTML = `
  <div class="vor-stage">
    <canvas class="vor-gl" id="vor-canvas"></canvas>
    <div class="vor-labels" id="vor-labels"></div>
    <nav class="vor-phone-nav" id="vor-phone-nav">
      ${headerLinks()
        .map((link) => `<a href="${link.href}" data-i18n="${link.key}"${link.id === 'vor' ? ' class="is-active"' : ''}></a>`)
        .join('')}
    </nav>
    <div class="vor-board" id="vor-board"></div>
    <div class="vor-toolbar" id="vor-toolbar">
      <div class="vor-bar">
        <div class="vor-scroll" id="vor-maneuvers"></div>
        <label class="vor-slider vor-speed"><span data-i18n="vor.velocity"></span><input type="range" id="vor-velocity" min="10" max="300" step="10" value="60"></label>
        <button type="button" id="vor-sequence" aria-pressed="false">
          <span class="vor-long" data-i18n="vor.sequencePlay"></span>
          <span class="vor-short" data-i18n="vor.sequenceShort"></span>
        </button>
        <button type="button" id="vor-ewald-open" aria-pressed="false">
          <span class="vor-long" data-i18n="vor.ewaldOpen"></span>
          <span class="vor-short">Ewald</span>
        </button>
        <button type="button" id="vor-bppv-open" aria-pressed="false">
          <span class="vor-long" data-i18n="vor.bppvOpen"></span>
          <span class="vor-short" data-i18n="vor.bppvShort"></span>
        </button>
        <button type="button" id="vor-more" class="vor-more" aria-expanded="false">
          <span class="vor-long" data-i18n="vor.more"></span>
          <span class="vor-short vor-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M19.4 13a7.8 7.8 0 0 0 .1-1 7.8 7.8 0 0 0-.1-1l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.4a.5.5 0 0 0-.6-.2l-2.5 1a7.4 7.4 0 0 0-1.7-1L14.5 2.4a.5.5 0 0 0-.5-.4h-4a.5.5 0 0 0-.5.4L9.2 4.2a7.4 7.4 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.4a.5.5 0 0 0 .1.6L4.6 11a7.8 7.8 0 0 0-.1 1 7.8 7.8 0 0 0 .1 1l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.4a.5.5 0 0 0 .6.2l2.5-1a7.4 7.4 0 0 0 1.7 1l.3 1.8a.5.5 0 0 0 .5.4h4a.5.5 0 0 0 .5-.4l.3-1.8a7.4 7.4 0 0 0 1.7-1l2.5 1a.5.5 0 0 0 .6-.2l2-3.4a.5.5 0 0 0-.1-.6L19.4 13zM12 15.5A3.5 3.5 0 1 1 15.5 12 3.5 3.5 0 0 1 12 15.5z"/></svg></span>
        </button>
      </div>
      <div class="vor-scroll" id="vor-tools">
        <div class="vor-extra" id="vor-extra"></div>
        <label class="vor-yaw-ctl">
          <span data-i18n="vor.yawLeft"></span>
          <input type="range" id="vor-yaw" min="-150" max="150" step="5" value="0">
          <span data-i18n="vor.yawRight"></span>
        </label>
        <div class="vor-inline" id="vor-views"></div>
        <div class="vor-inline" id="vor-drag"></div>
        <button type="button" id="vor-reset" data-i18n="vor.resetHead"></button>
        <button type="button" id="vor-inhibition" data-i18n="vor.showInhibition" aria-pressed="false"></button>
        <button type="button" id="vor-schematic" data-i18n="vor.schematic" aria-pressed="false"></button>
        <div class="vor-seg" id="vor-hit">
          <button type="button" data-hypo="off" data-i18n="vor.hypoOff"></button>
          <button type="button" data-hypo="right" data-i18n="vor.hypoRight"></button>
          <button type="button" data-hypo="left" data-i18n="vor.hypoLeft"></button>
          <button type="button" data-hypo="both" data-i18n="vor.hypoBoth"></button>
        </div>
      </div>
    </div>
    <p class="vor-frame-note" data-i18n="vor.frameNote"></p>
    <section id="vor-bppv" class="vor-bppv" hidden></section>
    <canvas class="vor-spark" id="vor-spark" width="168" height="72"></canvas>
    <pre class="vor-dev" id="vor-dev" ${DEV ? '' : 'hidden'}></pre>
    <div class="vor-status" id="vor-status" data-i18n="vor.loading"></div>
  </div>
  <aside class="vor-sheet" id="vor-sheet"></aside>
`;
document.body.replaceChildren(header, workspace);
applyI18n(document.body);
document.title = `${t('vor.title')} · ENT 3D`;

const canvas = workspace.querySelector<HTMLCanvasElement>('#vor-canvas')!;
const labels = workspace.querySelector<HTMLElement>('#vor-labels')!;
const sheet = workspace.querySelector<HTMLElement>('#vor-sheet')!;
const status = workspace.querySelector<HTMLElement>('#vor-status')!;
const spark = workspace.querySelector<HTMLCanvasElement>('#vor-spark')!;
const dev = workspace.querySelector<HTMLElement>('#vor-dev')!;
const velocityInput = workspace.querySelector<HTMLInputElement>('#vor-velocity')!;
const yawInput = workspace.querySelector<HTMLInputElement>('#vor-yaw')!;
const board = workspace.querySelector<HTMLElement>('#vor-board')!;
mountBoard(board);
const stage = workspace.querySelector('.vor-stage');
const ewaldPanel = board.querySelector('#vor-ewald');
if (stage && ewaldPanel) stage.append(ewaldPanel);

const MANEUVERS: { id: string; key: string; axis: Vec3 | 'lac' | 'rac' }[] = [
  { id: 'yaw-left', key: 'vor.yawLeft', axis: [0, 0, 1] },
  { id: 'yaw-right', key: 'vor.yawRight', axis: [0, 0, -1] },
  { id: 'pitch-down', key: 'vor.pitchDown', axis: [0, 1, 0] },
  { id: 'pitch-up', key: 'vor.pitchUp', axis: [0, -1, 0] },
  { id: 'roll-left', key: 'vor.rollLeft', axis: [-1, 0, 0] },
  { id: 'roll-right', key: 'vor.rollRight', axis: [1, 0, 0] },
  { id: 'larp', key: 'vor.larp', axis: 'lac' },
  { id: 'ralp', key: 'vor.ralp', axis: 'rac' },
];

const maneuverHost = workspace.querySelector<HTMLElement>('#vor-maneuvers')!;
const extraHost = workspace.querySelector<HTMLElement>('#vor-extra')!;
maneuverHost.innerHTML = MANEUVERS.filter((item) => item.id.startsWith('yaw'))
  .map((item) => `<button type="button" data-maneuver="${item.id}" data-i18n="${item.key}"></button>`)
  .join('');
extraHost.innerHTML = MANEUVERS.filter((item) => !item.id.startsWith('yaw'))
  .map((item) => `<button type="button" data-maneuver="${item.id}" data-i18n="${item.key}"></button>`)
  .join('');
const viewHost = workspace.querySelector<HTMLElement>('#vor-views')!;
viewHost.innerHTML = (['head', 'labyrinth', 'brainstem', 'eyes'] as const)
  .map((id) => `<button type="button" data-view="${id}" data-i18n="vor.view.${id}"></button>`)
  .join('');
const dragHost = workspace.querySelector<HTMLElement>('#vor-drag')!;
dragHost.innerHTML = `
  <button type="button" data-drag="view" data-i18n="vor.dragView" aria-pressed="true"></button>
  <button type="button" data-drag="head" data-i18n="vor.dragHead" aria-pressed="false"></button>
`;
applyI18n(workspace);
const bppvPanel = workspace.querySelector<HTMLElement>('#vor-bppv')!;
bppvPanel.innerHTML = bppvPanelHtml();

type DragMode = 'view' | 'head';
type Hypo = 'off' | 'right' | 'left' | 'both';
type Preset = keyof typeof ORBIT_VIEWS;

let bundle: VorBundle | null = null;
let view: VorScene | null = null;
let state: VorState | null = null;
let order: string[] = [];
let baseline = 90;
let selected: string | null = null;
let preset: Preset = 'head';
let dragMode: DragMode = 'view';
let hypo: Hypo = 'off';
let paused = false;
let speed = 1;
let layoutT = 0;
let layoutTarget = 0;
let maneuver: string | null = SHOT && (DEMO === 'yaw-right' || DEMO === 'eyes') ? 'yaw-right' : null;
let includeInhibition = false;
let headDrag: Vec3 | null = null;
let seqPlaying = false;
let seqIndex = 0;
let seqAcc = 0;
let seqPinned = false;
let seqTurn: TurnWay = 'right';
let schematic = false;
let bppvOpen = false;
let bppvRun: 'idle' | 'play' | 'hold' = 'idle';
let bppvElapsed = 0;
let bppvScenario: Scenario = {
  canal: 'posterior',
  side: 'right',
  test: 'dix-hallpike',
  testSide: 'right',
  mechanism: 'canalithiasis',
};
let bppvView: { blend: number; envelope: number; turns: ReturnType<typeof poseTurns>; drive: ReturnType<typeof debrisDrive> } = {
  blend: 0,
  envelope: 0,
  turns: poseTurns('dix-hallpike', 'right'),
  drive: { canalId: null, sign: 0, holds: false, matchesCitedDirection: false },
};
const history: { rhc: number; lhc: number; eye: number }[] = [];

const pointers = new Map<number, { x: number; y: number }>();
let tracked = { x: 0, y: 0 };
let pinching = false;
let pinchDist = 1;
let press: { x: number; y: number } | null = null;
let dragged = false;

function unit(v: Vec3): Vec3 {
  const scale = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / scale, v[1] / scale, v[2] / scale];
}

function canalNormal(id: string): Vec3 {
  const canal = bundle?.canals.canals.find((item) => item.id === id);
  return canal ? canal.excitatoryNormal : [0, 0, 1];
}

function axisFor(id: string): Vec3 {
  const item = MANEUVERS.find((entry) => entry.id === id);
  if (!item) return [0, 0, 0];
  if (item.axis === 'lac') return unit(canalNormal('lac'));
  if (item.axis === 'rac') return unit(canalNormal('rac'));
  return item.axis;
}

function velocity(): number {
  return Number(velocityInput.value) || 60;
}

function canalScale(): Record<string, number> {
  if (hypo === 'off') return {};
  const ids =
    hypo === 'both'
      ? ['rhc', 'rac', 'rpc', 'lhc', 'lac', 'lpc']
      : hypo === 'right'
        ? ['rhc', 'rac', 'rpc']
        : ['lhc', 'lac', 'lpc'];
  const scale: Record<string, number> = {};
  for (const id of ids) scale[id] = 0;
  return scale;
}

let headAccel = 0;
let headVelocity = 0;

function integrateAccel(dt: number): void {
  if (maneuver || headDrag) {
    headVelocity = 0;
    return;
  }
  headVelocity += headAccel * dt;
  if (Math.abs(headAccel) < 1) headVelocity *= Math.exp(-dt / 0.35);
  headVelocity = Math.max(-500, Math.min(500, headVelocity));
}

function omegaNow(): Vec3 {
  const drag = headDrag;
  if (drag) return drag;
  if (Math.abs(headVelocity) > 1 && !maneuver) return [0, 0, -headVelocity];
  if (maneuver) {
    const axis = axisFor(maneuver);
    const speedDeg = velocity();
    return [axis[0] * speedDeg, axis[1] * speedDeg, axis[2] * speedDeg];
  }
  const yaw = Number(yawInput.value) || 0;
  if (Math.abs(yaw) > 1) return [0, 0, -yaw];
  return [0, 0, 0];
}

function headMoving(): boolean {
  const omega = omegaNow();
  return Math.hypot(omega[0], omega[1], omega[2]) > 20;
}

function connected(): string[] {
  if (!bundle || !selected) return [];
  if (includeInhibition && !headMoving()) return connectedIds(bundle.graph, selected, EYES);
  return excitatoryChain(bundle.graph, selected, EYES);
}

function labelList(): string[] {
  if (!bundle) return [];
  if (selected) {
    const ids = connected().filter((id) => id !== 'head');
    const muscles = ids.filter((id) => bundle!.graph.nodes.find((node) => node.id === id)?.kind === 'muscle');
    const rest = ids.filter((id) => id !== selected && !muscles.includes(id));
    return [selected, ...muscles, ...rest];
  }
  if (preset === 'eyes') return bundle.graph.nodes.filter((node) => node.kind === 'muscle' || node.kind === 'eye').map((node) => node.id);
  if (preset === 'labyrinth') return bundle.canals.canals.map((canal) => canal.id);
  if (preset === 'brainstem') {
    return bundle.graph.nodes.filter((node) => node.kind === 'nucleus' || node.kind === 'tract' || node.id === 'brainstem').map((node) => node.id);
  }
  return [...bundle.canals.canals.map((canal) => canal.id), 'r-eye', 'l-eye', 'brainstem'];
}

function copies(): LabelCopy[] {
  if (!bundle) return [];
  return bundle.graph.nodes.map((node) => ({ id: node.id, lines: anatomyLines(node.nameEn, node.nameKo) }));
}

function refreshLabels(): void {
  view?.setLabels(copies(), labelList());
}

function syncSheetControls(): void {
  workspace.querySelectorAll<HTMLButtonElement>('[data-hypo]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.hypo === hypo ? 'true' : 'false');
  });
  const pause = sheet.querySelector<HTMLButtonElement>('[data-pause]');
  if (pause) {
    pause.textContent = t(paused ? 'vor.play' : 'vor.pause');
    pause.setAttribute('aria-pressed', paused ? 'true' : 'false');
  }
  const layout = sheet.querySelector<HTMLButtonElement>('[data-layout]');
  if (layout) layout.textContent = t(layoutTarget > 0.5 ? 'vor.layoutAnatomic' : 'vor.layoutSpread');
  const range = sheet.querySelector<HTMLInputElement>('[data-speed-range]');
  if (range && document.activeElement !== range) range.value = String(speed);
  const speedLabel = sheet.querySelector<HTMLElement>('[data-speed]');
  if (speedLabel) speedLabel.textContent = speedText(speed);
  const en = sheet.querySelector<HTMLInputElement>('[data-label-lang="en"]');
  const ko = sheet.querySelector<HTMLInputElement>('[data-label-lang="ko"]');
  const pref = getLabelLang();
  if (en) en.checked = pref.en;
  if (ko) ko.checked = pref.ko;
}

function refreshSheet(): void {
  if (!bundle || !state) return;
  const canals = selected ? excitatoryCanals(bundle.graph, selected, new Set(bundle.canals.canals.map((canal) => canal.id))) : [];
  renderSheet(
    sheet,
    { bundle, selected, connected: connected(), canals, labels: getLabelLang(), layoutAnatomic: layoutTarget > 0.5 },
    t,
  );
  syncSheetControls();
  renderMeters(sheet, bundle, state, selected, t);
  paintPopover();
}

function paintChrome(): void {
  document.title = `${t('vor.title')} · ENT 3D`;
  applyI18n(header);
  applyI18n(workspace);
  toolbar.querySelectorAll<HTMLButtonElement>('[data-maneuver]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.maneuver === maneuver ? 'true' : 'false');
  });
  const schematicBtn = workspace.querySelector<HTMLButtonElement>('#vor-schematic');
  if (schematicBtn) schematicBtn.setAttribute('aria-pressed', schematic ? 'true' : 'false');
  viewHost.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.view === preset ? 'true' : 'false');
  });
  dragHost.querySelectorAll<HTMLButtonElement>('[data-drag]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.drag === dragMode ? 'true' : 'false');
  });
  const inhibition = workspace.querySelector<HTMLButtonElement>('#vor-inhibition');
  if (inhibition) inhibition.setAttribute('aria-pressed', includeInhibition ? 'true' : 'false');
  const sequenceBtn = workspace.querySelector<HTMLButtonElement>('#vor-sequence');
  if (sequenceBtn) {
    const label = t(seqPlaying ? 'vor.sequencePause' : 'vor.sequencePlay');
    const short = t(seqPlaying ? 'vor.sequencePauseShort' : 'vor.sequenceShort');
    const long = sequenceBtn.querySelector('.vor-long');
    const brief = sequenceBtn.querySelector('.vor-short');
    if (long) long.textContent = label;
    if (brief) brief.textContent = short;
    sequenceBtn.setAttribute('aria-label', label);
    sequenceBtn.setAttribute('aria-pressed', seqPlaying ? 'true' : 'false');
  }
  document.querySelector('#vor-ewald-open')?.setAttribute('aria-label', t('vor.ewaldOpen'));
  document.querySelector('#vor-bppv-open')?.setAttribute('aria-pressed', bppvOpen ? 'true' : 'false');
  document.querySelector('#vor-bppv-open')?.setAttribute('aria-label', t('vor.bppvOpen'));
  document.querySelector('#vor-more')?.setAttribute('aria-label', t('vor.more'));
  document.body.classList.toggle('is-schematic', schematic);
  refreshLabels();
  refreshSheet();
}

function pushHistory(): void {
  if (!state) return;
  history.push({
    rhc: state.firing.rhc ?? 0,
    lhc: state.firing.lhc ?? 0,
    eye: state.eyePos.right[2],
  });
  if (history.length > 180) history.shift();
}

function drawSpark(): void {
  const ctx = spark.getContext('2d');
  if (!ctx) return;
  const w = spark.width;
  const h = spark.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#f7f5f0';
  ctx.fillRect(0, 0, w, h);
  const plot = (key: 'rhc' | 'lhc' | 'eye', color: string, scale: number, mid: number) => {
    ctx.beginPath();
    history.forEach((sample, index) => {
      const x = (index / 179) * w;
      const y = mid - (sample[key] / scale) * (h * 0.42);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };
  plot('rhc', '#e07a3d', 180, h * 0.55);
  plot('lhc', '#3d7eb5', 180, h * 0.55);
  plot('eye', '#222222', 30, h * 0.5);
}

function drawDev(): void {
  if (!DEV || !state || !bundle) return;
  const lines = bundle.canals.canals.map((canal) => `${canal.id} ${state!.firing[canal.id]?.toFixed(1)}`);
  lines.push(`eyeR ${state.eyePos.right.map((value) => value.toFixed(1)).join(' ')}`);
  lines.push(`slowR ${state.slowOmega.right.map((value) => value.toFixed(1)).join(' ')}`);
  lines.push(state.fastPhase.right ? 'fast' : 'slow');
  dev.textContent = lines.join('\n');
}

function stepOnce(): void {
  if (!bundle || !state || !view) return;
  paused = true;
  const omega = omegaNow();
  step(bundle, state, { omegaReidDeg: omega, dt: 1 / 60, canalScale: canalScale() }, order);
  view.applyHead(omega, 1 / 60);
  pushHistory();
  syncSheetControls();
}

sheet.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest('button');
  if (!button) return;
  if (button.dataset.jump) {
    selected = button.dataset.jump;
    refreshLabels();
    refreshSheet();
    return;
  }
  if (button.dataset.hypo === 'off' || button.dataset.hypo === 'right' || button.dataset.hypo === 'left' || button.dataset.hypo === 'both') {
    hypo = button.dataset.hypo;
    syncSheetControls();
  }
  if (button.hasAttribute('data-layout')) {
    layoutTarget = layoutTarget > 0.5 ? 0 : 1;
    refreshSheet();
  }
  if (button.hasAttribute('data-pause')) {
    paused = !paused;
    syncSheetControls();
  }
  if (button.hasAttribute('data-step')) stepOnce();
});

sheet.addEventListener('input', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.hasAttribute('data-speed-range')) {
    speed = Number(input.value);
    const speedLabel = sheet.querySelector<HTMLElement>('[data-speed]');
    if (speedLabel) speedLabel.textContent = speedText(speed);
  }
});

sheet.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.dataset.labelLang !== 'en' && input.dataset.labelLang !== 'ko') return;
  const en = sheet.querySelector<HTMLInputElement>('[data-label-lang="en"]');
  const ko = sheet.querySelector<HTMLInputElement>('[data-label-lang="ko"]');
  if (!en || !ko) return;
  const applied = setLabelLang({ en: en.checked, ko: ko.checked });
  en.checked = applied.en;
  ko.checked = applied.ko;
  refreshLabels();
  refreshSheet();
});

const toolbar = workspace.querySelector<HTMLElement>('#vor-toolbar')!;
toolbar.addEventListener('pointerdown', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-maneuver]');
  if (!button || button.closest('#vor-extra')) return;
  event.preventDefault();
  maneuver = button.dataset.maneuver ?? null;
  button.setPointerCapture(event.pointerId);
  paintChrome();
});
const releaseManeuver = (event: PointerEvent) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-maneuver]');
  if (!button || button.closest('#vor-extra')) return;
  if (maneuver === button.dataset.maneuver && !(SHOT && DEMO)) maneuver = null;
  paintChrome();
};
toolbar.addEventListener('pointerup', releaseManeuver);
toolbar.addEventListener('pointercancel', releaseManeuver);
toolbar.addEventListener('click', (event) => {
  const hypoBtn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-hypo]');
  if (hypoBtn && (hypoBtn.dataset.hypo === 'off' || hypoBtn.dataset.hypo === 'right' || hypoBtn.dataset.hypo === 'left' || hypoBtn.dataset.hypo === 'both')) {
    hypo = hypoBtn.dataset.hypo;
    syncSheetControls();
    return;
  }
  const plane = (event.target as HTMLElement).closest<HTMLButtonElement>('#vor-extra [data-maneuver]');
  if (!plane?.dataset.maneuver) return;
  maneuver = maneuver === plane.dataset.maneuver ? null : plane.dataset.maneuver;
  paintChrome();
});
workspace.querySelector('#vor-more')?.addEventListener('click', () => {
  const tools = workspace.querySelector('#vor-tools');
  const more = workspace.querySelector('#vor-more');
  if (!tools || !more) return;
  const open = tools.classList.toggle('is-open');
  more.setAttribute('aria-expanded', open ? 'true' : 'false');
});
yawInput.addEventListener('input', () => {
  maneuver = null;
  headAccel = 0;
  paintChrome();
});
document.querySelector<HTMLInputElement>('#vor-accel')?.addEventListener('input', (event) => {
  headAccel = Number((event.target as HTMLInputElement).value) || 0;
  maneuver = null;
});
document.querySelector('#vor-ewald')?.addEventListener('click', (event) => {
  const hypoBtn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-hypo]');
  const choice = hypoBtn?.dataset.hypo;
  if (choice === 'off' || choice === 'right' || choice === 'left' || choice === 'both') {
    hypo = choice;
    syncSheetControls();
  }
});
document.querySelector('#vor-ewald-open')?.addEventListener('click', () => {
  document.body.classList.toggle('is-ewald');
  const open = document.body.classList.contains('is-ewald');
  document.querySelector('#vor-ewald-open')?.setAttribute('aria-pressed', open ? 'true' : 'false');
  if (open) closeBppv();
  placeEwald();
});
document.querySelector('#vor-bppv-open')?.addEventListener('click', () => {
  if (bppvOpen) closeBppv();
  else openBppv();
});
bppvPanel.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;
  if (target.closest('#vor-bppv-play')) {
    bppvElapsed = 0;
    bppvRun = 'play';
    if (bundle) state = createState(bundle);
    view?.resetHead();
    return;
  }
  const button = target.closest<HTMLButtonElement>('[data-bppv]');
  const value = button?.dataset.value;
  const group = button?.dataset.bppv;
  if (!value || !group) return;
  if (group === 'test' && (value === 'dix-hallpike' || value === 'supine-roll')) bppvScenario = { ...bppvScenario, test: value };
  if (group === 'testSide' && (value === 'left' || value === 'right')) bppvScenario = { ...bppvScenario, testSide: value };
  if (group === 'canal' && (value === 'posterior' || value === 'horizontal' || value === 'anterior')) bppvScenario = { ...bppvScenario, canal: value };
  if (group === 'side' && (value === 'left' || value === 'right')) bppvScenario = { ...bppvScenario, side: value };
  if (group === 'mechanism' && (value === 'canalithiasis' || value === 'cupulolithiasis')) bppvScenario = { ...bppvScenario, mechanism: value };
  if (bppvScenario.canal !== 'horizontal') bppvScenario = { ...bppvScenario, mechanism: 'canalithiasis' };
  bppvRun = 'idle';
  bppvElapsed = 0;
  if (bundle) state = createState(bundle);
  view?.resetHead();
  delete bppvPanel.dataset.bppvKey;
});
window.addEventListener('resize', () => {
  placePop();
  placeEwald();
  placeBppv();
});

function placeEwald(): void {
  const panel = document.querySelector<HTMLElement>('#vor-ewald');
  if (!panel) return;
  if (ewaldSharesColumn(window.innerWidth, window.innerHeight)) {
    if (panel.parentElement !== workspace) workspace.append(panel);
    panel.style.position = '';
    panel.style.left = '';
    panel.style.top = '';
    panel.style.right = '';
    panel.style.bottom = '';
    panel.style.width = '';
    panel.style.height = '';
    panel.style.maxHeight = '';
    return;
  }
  if (stage && panel.parentElement !== stage) stage.append(panel);
  const bar = toolbar.getBoundingClientRect();
  const svg = document.querySelector('.vor-board-svg')?.getBoundingClientRect();
  const sheetBox = sheet.getBoundingClientRect();
  const spots = [...document.querySelectorAll<SVGElement>('[data-spot]')]
    .map((el) => el.getBoundingClientRect())
    .filter((box) => box.width > 1);
  const keyBottom = spots.reduce((max, box) => Math.max(max, box.bottom), 0);
  const captionBottom = document.querySelector('.vor-seq-main')?.getBoundingClientRect().bottom ?? 0;
  const frame = ewaldFrame({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    toolbarBottom: bar.bottom,
    diagramRight: svg?.right ?? window.innerWidth,
    sheet: { left: sheetBox.left, top: sheetBox.top, width: sheetBox.width, height: sheetBox.height },
    avoidBelow: Math.max(keyBottom, captionBottom),
  });
  panel.style.position = 'fixed';
  panel.style.left = `${frame.left}px`;
  panel.style.top = `${frame.top}px`;
  panel.style.right = 'auto';
  panel.style.bottom = 'auto';
  panel.style.width = `${frame.width}px`;
  panel.style.maxHeight = `${frame.maxHeight}px`;
  panel.style.height = frame.height > 0 ? `${frame.height}px` : 'auto';
}

function placePop(): void {
  const pop = document.querySelector<HTMLElement>('#vor-pop');
  if (!pop) return;
  pop.style.left = '';
  pop.style.right = '';
  pop.style.top = '';
  pop.style.bottom = '';
  pop.style.width = '';
  pop.style.maxWidth = '';
  pop.style.maxHeight = '';
}
document.querySelector<HTMLInputElement>('#vor-cutoff')?.addEventListener('input', (event) => {
  const value = Number((event.target as HTMLInputElement).value);
  if (bundle && Number.isFinite(value)) bundle.params.inhibitorySaturationDegPerSec.value = value;
});
document.querySelector('#vor-pop-close')?.addEventListener('click', () => {
  selected = null;
  paintPopover();
  refreshSheet();
});
workspace.querySelector('#vor-sequence')?.addEventListener('click', () => {
  if (seqPlaying) {
    seqPlaying = false;
  } else {
    if (seqIndex >= 8) seqIndex = 0;
    seqPinned = false;
    seqPlaying = true;
    seqAcc = 0;
  }
  paintChrome();
});
workspace.querySelector('#vor-schematic')?.addEventListener('click', () => {
  schematic = !schematic;
  paintChrome();
});
board.addEventListener('click', (event) => {
  const station = (event.target as HTMLElement).closest<HTMLElement>('[data-station]');
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-step]');
  if (station?.dataset.station) selected = station.dataset.station;
  if (button?.classList.contains('vor-chip')) {
    seqIndex = Math.max(0, Number(button.dataset.step) - 1);
    seqPlaying = false;
    seqPinned = true;
    paintChrome();
    return;
  }
  if (station?.dataset.station && !button) {
    refreshSheet();
    return;
  }
  if (!button) return;
  seqIndex = Math.max(0, Number(button.dataset.step) - 1);
  seqPlaying = false;
  seqPinned = true;
  paintChrome();
});
let boardPointer: { x: number; y: number; yaw: number; moved: boolean } | null = null;
function stopHeadDrag(): void {
  if (boardPointer?.moved) yawInput.value = '0';
  boardPointer = null;
}
board.addEventListener('pointerdown', (event) => {
  const target = event.target as HTMLElement;
  if (target.closest('button') || !target.closest('svg')) return;
  event.preventDefault();
  boardPointer = { x: event.clientX, y: event.clientY, yaw: Number(yawInput.value) || 0, moved: false };
  board.setPointerCapture(event.pointerId);
});
board.addEventListener('pointermove', (event) => {
  if (!boardPointer) return;
  const dx = event.clientX - boardPointer.x;
  if (Math.abs(dx) < 8) return;
  boardPointer.moved = true;
  maneuver = null;
  seqPinned = false;
  const next = Math.max(-150, Math.min(150, boardPointer.yaw - dx * 0.7));
  yawInput.value = String(Math.round(next / 5) * 5);
});
board.addEventListener('pointerup', (event) => {
  const drag = boardPointer;
  stopHeadDrag();
  if (!drag || drag.moved) return;
  const id = stationUnder(event.clientX, event.clientY);
  if (id) {
    selected = id;
    refreshSheet();
  }
});
board.addEventListener('pointercancel', () => {
  stopHeadDrag();
});

function stationUnder(x: number, y: number): string | null {
  const targets: { id: string; cx: number; cy: number; rw: number; rh: number }[] = [];
  board.querySelectorAll<SVGGraphicsElement>('[data-spot]').forEach((spot) => {
    const id = spot.dataset.spot ?? '';
    const center = spotCenter(spot);
    if (!id || !center) return;
    targets.push({ id, cx: center.x, cy: center.y, rw: 0, rh: 0 });
  });
  return hitStation(x, y, targets);
}

function spotCenter(spot: SVGGraphicsElement): { x: number; y: number } | null {
  const rect = spot.getBoundingClientRect();
  if (rect.width >= 0.5 || rect.height >= 0.5) {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  const svg = spot.ownerSVGElement;
  const matrix = spot.getScreenCTM();
  if (!svg || !matrix) return null;
  const box = spot.getBBox();
  const point = svg.createSVGPoint();
  point.x = box.x + box.width / 2;
  point.y = box.y + box.height / 2;
  const screen = point.matrixTransform(matrix);
  return { x: screen.x, y: screen.y };
}

viewHost.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-view]');
  const id = button?.dataset.view as Preset | undefined;
  if (!id || !ORBIT_VIEWS[id] || !view) return;
  preset = id;
  view.flyTo(ORBIT_VIEWS[id]);
  paintChrome();
});

dragHost.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-drag]');
  if (button?.dataset.drag === 'view' || button?.dataset.drag === 'head') {
    dragMode = button.dataset.drag;
    headDrag = null;
    paintChrome();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  canvas.setPointerCapture(event.pointerId);
  if (pointers.size === 1) {
    tracked = { x: event.clientX, y: event.clientY };
    press = { x: event.clientX, y: event.clientY };
    dragged = false;
    view?.setInteracting(true);
  } else {
    const pts = [...pointers.values()];
    pinchDist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) || 1;
    pinching = true;
    dragged = true;
    headDrag = null;
  }
});

canvas.addEventListener('pointermove', (event) => {
  if (!pointers.has(event.pointerId) || !view) return;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointers.size >= 2) {
    const pts = [...pointers.values()];
    const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) || 1;
    view.zoomBy(pinchDist / dist);
    pinchDist = dist;
    return;
  }
  const dx = event.clientX - tracked.x;
  const dy = event.clientY - tracked.y;
  if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) dragged = true;
  if (dragMode === 'head') {
    if (Math.hypot(dx, dy) < 0.4) headDrag = [0, 0, 0];
    else {
      const cap = 320;
      const yaw = Math.max(-cap, Math.min(cap, -dx * 6));
      const pitch = Math.max(-cap, Math.min(cap, dy * 6));
      headDrag = [0, pitch, yaw];
    }
  } else {
    view.orbitBy(dragAngle(dx), dragAngle(dy));
  }
  tracked = { x: event.clientX, y: event.clientY };
});

const endPointer = (event: PointerEvent) => {
  if (!pointers.has(event.pointerId)) return;
  pointers.delete(event.pointerId);
  if (pinching && pointers.size < 2) {
    pinching = false;
    const remaining = [...pointers.values()][0];
    if (remaining) tracked = baselineAfterPinch(tracked, remaining).point;
    headDrag = null;
    return;
  }
  if (pointers.size > 0) return;
  view?.setInteracting(false);
  headDrag = null;
  if (!dragged && press) {
    const fromLabel = labelUnder(event.clientX, event.clientY);
    const hit = view?.pick(event.clientX, event.clientY) ?? null;
    selected = fromLabel ?? (hit === 'head' ? null : hit);
    refreshLabels();
    refreshSheet();
  }
  press = null;
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

workspace.querySelector('#vor-reset')?.addEventListener('click', () => view?.resetHead());
workspace.querySelector('#vor-inhibition')?.addEventListener('click', () => {
  includeInhibition = !includeInhibition;
  paintChrome();
});

function labelUnder(x: number, y: number): string | null {
  const nodes = [...labels.querySelectorAll<HTMLElement>('.vor-label')].filter((el) => !el.hidden);
  const hit = nodes.find((el) => {
    const rect = el.getBoundingClientRect();
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  });
  return hit?.dataset.nodeId ?? null;
}

function closeBppv(): void {
  bppvOpen = false;
  bppvRun = 'idle';
  bppvElapsed = 0;
  document.body.classList.remove('is-bppv', 'is-bppv-sheet');
  bppvPanel.hidden = true;
  view?.resetHead();
  view?.setOtoconia(null, 0, false);
  view?.setFastPhaseArrow(null);
  if (bundle) state = createState(bundle);
  refreshLabels();
  document.querySelector('#vor-bppv-open')?.setAttribute('aria-pressed', 'false');
}

function openBppv(): void {
  bppvOpen = true;
  bppvRun = 'idle';
  bppvElapsed = 0;
  document.body.classList.add('is-bppv');
  document.body.classList.remove('is-ewald');
  document.querySelector('#vor-ewald-open')?.setAttribute('aria-pressed', 'false');
  bppvPanel.hidden = false;
  seqPlaying = false;
  maneuver = null;
  headDrag = null;
  if (bundle) state = createState(bundle);
  view?.resetHead();
  view?.flyTo({ ...ORBIT_VIEWS.head, radius: window.innerWidth < 700 ? 440 : 320, polar: 1.12 });
  document.querySelector('#vor-bppv-open')?.setAttribute('aria-pressed', 'true');
  placeBppv();
}

function placeBppv(): void {
  if (!bppvOpen) return;
  const stageBox = canvas.getBoundingClientRect();
  const bar = toolbar.getBoundingClientRect();
  const frameBox = bppvFrame({
    stage: { left: stageBox.left, top: stageBox.top, width: stageBox.width, height: stageBox.height },
    toolbarBottom: Math.max(stageBox.top, bar.bottom),
  });
  bppvPanel.style.left = `${frameBox.left}px`;
  bppvPanel.style.top = `${frameBox.top}px`;
  bppvPanel.style.width = `${frameBox.width}px`;
  bppvPanel.style.height = `${frameBox.height}px`;
  document.body.classList.toggle('is-bppv-sheet', frameBox.hideSheet);
}

function takeBppvStep(dt: number): void {
  const drive = debrisDrive(bppvScenario, dizzinessRows);
  const turns = poseTurns(bppvScenario.test, bppvScenario.testSide);
  if (bppvRun === 'play' && dt > 0) bppvElapsed += dt;
  const sketch = bppvRun === 'idle' ? { blend: 0, envelope: 0, done: false } : sketchEnvelope(bppvElapsed, drive.holds);
  if (bppvRun === 'play' && sketch.done) bppvRun = 'hold';
  const blend = bppvRun === 'idle' ? 0 : bppvRun === 'hold' ? 1 : sketch.blend;
  const envelope = bppvRun === 'hold' ? (drive.holds ? 1 : 0) : sketch.envelope;
  bppvView = { blend, envelope, turns, drive };
}

let acc = 0;
let last = performance.now();

function frame(now: number): void {
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (layoutT < layoutTarget) layoutT = Math.min(layoutTarget, layoutT + real / 0.75);
  if (layoutT > layoutTarget) layoutT = Math.max(layoutTarget, layoutT - real / 0.75);
  if (bundle && state && view) {
    integrateAccel(real);
    const omega = omegaNow();
    let stepped = false;
    if (!paused) {
      acc += real * speed;
      let steps = 0;
      while (acc >= 1 / 60 && steps < 4) {
        if (bppvOpen) takeBppvStep(1 / 60);
        const driveOmega: Vec3 = bppvOpen ? [0, 0, 0] : omega;
        step(
          bundle,
          state,
          { omegaReidDeg: driveOmega, dt: 1 / 60, canalScale: canalScale(), canalithDegPerSec: bppvOpen ? canalithCommand(bppvView.drive, bppvView.envelope) : undefined },
          order,
        );
        if (bppvOpen) view.setPose(bppvView.turns, bppvView.blend);
        else view.applyHead(driveOmega, 1 / 60);
        acc -= 1 / 60;
        steps += 1;
        stepped = true;
        pushHistory();
      }
    }
    if (bppvOpen && !stepped) {
      takeBppvStep(0);
      view.setPose(bppvView.turns, bppvView.blend);
    }
    if (bppvOpen) {
      const named = nameFastPhase(state.slowOmega.right);
      const quiet = named.horizontal === 'none' && named.vertical === 'none' && named.torsion === 'none';
      view.setFastPhaseArrow(
        quiet
          ? null
          : {
              x: named.horizontal === 'right' ? 1 : named.horizontal === 'left' ? -1 : 0,
              y: named.vertical === 'up' ? 1 : named.vertical === 'down' ? -1 : 0,
              torsion: named.torsion,
              beating: state.fastPhase.right || state.fastPhase.left,
            },
      );
      view.setOtoconia(affectedCanalId(bppvScenario.canal, bppvScenario.side), bppvElapsed * bppvView.drive.sign * 0.9, bppvView.envelope > 0.05);
      view.setLabels(copies(), [affectedCanalId(bppvScenario.canal, bppvScenario.side), 'r-eye', 'l-eye']);
      placeBppv();
    } else {
      view.setOtoconia(null, 0, false);
      view.setFastPhaseArrow(null);
    }
    view.setLayout(layoutT);
    const stageBox = canvas.getBoundingClientRect();
    const sheetBox = sheet.getBoundingClientRect();
    const sheetHidden = document.body.classList.contains('is-bppv-sheet');
    const overlaps =
      !sheetHidden &&
      sheetBox.width > 0 &&
      sheetBox.left < stageBox.right &&
      sheetBox.right > stageBox.left &&
      sheetBox.top < stageBox.bottom &&
      sheetBox.bottom > stageBox.top;
    const toolbarBox = toolbar.getBoundingClientRect();
    const toolsBox = workspace.querySelector('#vor-tools')?.getBoundingClientRect();
    const menuBottom = workspace.querySelector('#vor-tools')?.classList.contains('is-open') && toolsBox ? toolsBox.bottom : toolbarBox.bottom;
    const sparkBox = spark.getBoundingClientRect();
    const blocks: { left: number; top: number; right: number; bottom: number }[] = [];
    if (overlaps) {
      blocks.push({
        left: sheetBox.left - stageBox.left,
        top: sheetBox.top - stageBox.top,
        right: sheetBox.right - stageBox.left,
        bottom: sheetBox.bottom - stageBox.top,
      });
    }
    if (sparkBox.width > 0 && !bppvOpen && sparkBox.bottom > stageBox.top && sparkBox.top < stageBox.bottom) {
      blocks.push({
        left: sparkBox.left - stageBox.left,
        top: sparkBox.top - stageBox.top,
        right: sparkBox.right - stageBox.left,
        bottom: sparkBox.bottom - stageBox.top,
      });
    }
    if (bppvOpen) {
      const panelBox = bppvPanel.getBoundingClientRect();
      if (panelBox.width > 0 && panelBox.height > 0) {
        blocks.push({
          left: panelBox.left - stageBox.left,
          top: panelBox.top - stageBox.top,
          right: panelBox.right - stageBox.left,
          bottom: panelBox.bottom - stageBox.top,
        });
      }
    }
    const topInset = Math.max(0, menuBottom - stageBox.top);
    const bottomInset = bppvOpen ? 8 : overlaps ? Math.max(0, stageBox.bottom - sheetBox.top) : 8;
    view.setLabelFrame({ top: topInset, bottom: bottomInset, blocks });
    const canalFocus = bppvOpen ? affectedCanalId(bppvScenario.canal, bppvScenario.side) : null;
    const highlight = canalFocus ? new Set(excitatoryChain(bundle.graph, canalFocus, EYES)) : selected ? new Set(connected()) : null;
    view.applyState(state, highlight, baseline);
    view.render(now);
    renderMeters(sheet, bundle, state, selected, t);
    if (bppvOpen) {
      const named = nameFastPhase(state.slowOmega.right);
      const canalId = affectedCanalId(bppvScenario.canal, bppvScenario.side);
      const firingDelta = Math.abs((state.firing[canalId] ?? baseline) - baseline);
      const eyeSpeed = Math.hypot(state.slowOmega.right[0], state.slowOmega.right[1], state.slowOmega.right[2]);
      paintBppv(bppvPanel, {
        scenario: bppvScenario,
        rows: dizzinessRows,
        lang: getLabelLang(),
        phase: bppvRun === 'idle' ? 'idle' : chainPhase({ blend: bppvView.blend, envelope: bppvView.envelope, firingDelta, eyeSpeed }),
        playing: bppvRun === 'play',
        live: named,
        showInstitution: expectedNystagmus(bppvScenario, dizzinessRows).institutionBadge,
      });
    }
    paintPathway(real);
    paintEwald();
    paintGain();
    drawSpark();
    drawDev();
  }
  requestAnimationFrame(frame);
}

onLangChange(paintChrome);
onLabelLangChange(() => {
  refreshLabels();
  refreshSheet();
});

async function boot(): Promise<void> {
  try {
    const [canals, graph, params, layout] = await Promise.all([
      fetchJson<CanalFile>(publicUrl('vor/canals.json')),
      fetchJson<GraphFile>(publicUrl('vor/graph.json')),
      fetchJson<ParamsFile>(publicUrl('vor/params.json')),
      fetchJson<LayoutFile>(publicUrl('vor/layout.json')),
    ]);
    bundle = { canals, graph, params, layout };
    order = driveOrder(graph);
    baseline = modelNumbers(params).baseline;
    state = createState(bundle);
    view = new VorScene(canvas, labels, bundle);
    status.hidden = true;
    if (window.innerWidth < 520) view.flyTo({ ...ORBIT_VIEWS.head, radius: 500, polar: 1.12 }, false);
    if (SHOT && DEMO === 'highlight-rhc') {
      selected = 'rhc';
      preset = 'labyrinth';
      view.flyTo(window.innerWidth < 700 ? { ...ORBIT_VIEWS.labyrinth, radius: 340 } : ORBIT_VIEWS.labyrinth, false);
    }
    if (SHOT && DEMO === 'eyes') {
      preset = 'eyes';
      view.flyTo(ORBIT_VIEWS.eyes, false);
      velocityInput.value = '50';
    }
    if (SHOT && DEMO === 'sequence') {
      const moment = Math.min(3, Math.max(1, Number(query.get('moment') || 1)));
      seqPinned = true;
      seqIndex = [0, 5, 8][moment - 1];
      seqTurn = 'right';
      maneuver = 'yaw-right';
      velocityInput.value = '80';
      yawInput.value = '80';
      paused = true;
      const frames = [4, 8, 12][moment - 1];
      const omega: Vec3 = [0, 0, -80];
      for (let i = 0; i < frames; i += 1) {
        step(bundle, state, { omegaReidDeg: omega, dt: 1 / 60 }, order);
        view.applyHead(omega, 1 / 60);
        pushHistory();
      }
    }
    if (SHOT && (DEMO === 'yaw-right' || DEMO === 'eyes')) {
      const omega: Vec3 = [0, 0, DEMO === 'eyes' ? -50 : -80];
      for (let i = 0; i < 14; i += 1) {
        step(bundle, state, { omegaReidDeg: omega, dt: 1 / 60 }, order);
        view.applyHead(omega, 1 / 60);
        pushHistory();
      }
    }
    window.addEventListener('resize', () => view?.resize());
    paintChrome();
    requestAnimationFrame(frame);
  } catch {
    status.textContent = t('vor.loadError');
  }
}

void boot();

function pathwayTurn(): TurnWay {
  const z = omegaNow()[2];
  if (z < -8) seqTurn = 'right';
  else if (z > 8) seqTurn = 'left';
  return seqTurn;
}

function paintPathway(real = 0): void {
  if (!state) return;
  const stageBox = canvas.getBoundingClientRect();
  const toolbarBox = toolbar.getBoundingClientRect();
  const sheetBox = sheet.getBoundingClientRect();
  const sheetCovers = sheetBox.top < stageBox.bottom - 8 && sheetBox.bottom > stageBox.bottom - 8 && sheetBox.left < stageBox.right - 8;
  board.style.top = `${Math.max(0, toolbarBox.bottom - stageBox.top)}px`;
  board.style.bottom = sheetCovers ? `${Math.max(0, stageBox.bottom - sheetBox.top)}px` : '0px';
  const wasPlaying = seqPlaying;
  if (seqPlaying && !seqPinned) {
    seqAcc += real;
    if (seqAcc >= 0.7 / Math.max(speed, 0.2)) {
      seqAcc = 0;
      const next = afterSequenceTick(seqIndex);
      seqIndex = next.index;
      seqPlaying = next.playing;
    }
  }
  if (wasPlaying && !seqPlaying) paintChrome();
  const turn = pathwayTurn();
  const steps = yawSequence(turn);
  const omega = omegaNow();
  const yawing = Math.abs(omega[2]) > 8 && Math.abs(omega[2]) >= Math.abs(omega[0]) && Math.abs(omega[2]) >= Math.abs(omega[1]);
  const otherPlane = Boolean(maneuver && !maneuver.startsWith('yaw'));
  const stepping = seqPlaying || seqPinned;
  const revealed = stepping ? seqIndex + 1 : 9;
  const current = stepping ? seqIndex + 1 : 0;
  const lang = getLabelLang();
  const step = steps[Math.max(0, (stepping ? seqIndex : 8))];
  const line = otherPlane
    ? { main: t('vor.planeIn3d'), sub: lang.en && lang.ko ? t('vor.planeIn3dKo') : undefined }
    : yawing || stepping
      ? sequenceCaption(step, lang)
      : { main: t('vor.sequenceIdle'), sub: lang.en && lang.ko ? t('vor.sequenceIdleKo') : undefined };
  if (!lang.ko && !stepping && !yawing && !otherPlane) line.sub = undefined;
  if (!lang.en && !stepping && !yawing && !otherPlane) {
    line.main = t('vor.sequenceIdleKo');
    line.sub = undefined;
  }
  if (otherPlane && !lang.en) {
    line.main = t('vor.planeIn3dKo');
    line.sub = undefined;
  }
  const canal = turn === 'right' ? 'rhc' : 'lhc';
  const deflection = state.deflection[canal] ?? 0;
  const firing = state.firing[canal] ?? baseline;
  const extra = Math.abs(firing - baseline);
  const broken = new Set(hypo === 'both' ? [...brokenIds('right'), ...brokenIds('left')] : brokenIds(hypo));
  const nominalEyes = seqPinned && seqIndex === 8 && !yawing;
  paintBoard(board, {
    steps,
    revealed,
    current,
    broken,
    gazePx: nominalEyes ? (turn === 'right' ? 18 : -18) : state.eyePos.right[2] * 1.5,
    cupulaDeg: Math.abs(deflection) < 4 && (yawing || nominalEyes) ? (turn === 'right' ? 16 : -16) : deflection * 0.45,
    flow: yawing || nominalEyes ? (turn === 'right' ? 1 : -1) : Math.sign(deflection),
    rate: extra > 4 ? Math.min(1, extra / 450) : stepping ? 0.2 : 0,
    spikes: broken.has(canal) ? 0 : spikeCount(extra > 4 ? extra : stepping ? 80 : 0),
    insetSide: turn,
    lang: getLabelLang(),
    captionMain: line.main,
    captionSub: line.sub ?? '',
    progress: stepping ? steps[Math.min(seqIndex, 8)].ms / 15 : yawing ? 1 : 0,
    activeNodes: yawing || stepping ? tonesForDisplay(activeTones(steps, revealed), broken, turn) : new Map(),
    turn,
  });
}

const dizzinessRows = parseDizzinessTable(tableText);
const vhitNumbers = vhitCutoffs(dizzinessRows);

function paintPopover(): void {
  const pop = document.querySelector<HTMLElement>('#vor-pop');
  if (!pop || !bundle) return;
  const node = selected ? bundle.graph.nodes.find((item) => item.id === selected) : undefined;
  pop.hidden = !node;
  placePop();
  if (document.body.classList.contains('is-ewald')) placeEwald();
  const en = pop.querySelector('.vor-pop-en');
  const ko = pop.querySelector('.vor-pop-ko');
  if (en) en.textContent = node?.nameEn ?? '';
  if (ko) ko.textContent = node?.nameKo ?? '';
}

let gainKey = '';
let gainPair = { right: 1, left: 1 };

function lesionScale(): Record<string, number> | undefined {
  if (hypo === 'off') return undefined;
  return canalScale();
}

function markGrade(id: string, live: boolean): void {
  const badge = document.getElementById(id)?.parentElement?.querySelector('.vor-grade-c');
  badge?.classList.toggle('is-live', live);
}

function paintEwald(): void {
  if (!state || !bundle) return;
  const rightFire = state.firing.rhc ?? 0;
  const leftFire = state.firing.lhc ?? 0;
  const peak = Math.max(rightFire, leftFire, 1);
  const rightBar = document.querySelector<HTMLElement>('#vor-bar-r');
  const leftBar = document.querySelector<HTMLElement>('#vor-bar-l');
  if (rightBar) rightBar.style.width = `${(rightFire / peak) * 100}%`;
  if (leftBar) leftBar.style.width = `${(leftFire / peak) * 100}%`;
  const fireR = document.querySelector('#vor-fire-r');
  const fireL = document.querySelector('#vor-fire-l');
  if (fireR) fireR.textContent = `${rightFire.toFixed(0)} /s`;
  if (fireL) fireL.textContent = `${leftFire.toFixed(0)} /s`;
  const accelRead = document.querySelector('#vor-accel-read');
  if (accelRead) accelRead.textContent = `${headAccel.toFixed(0)} °/s² · ${headVelocity.toFixed(0)} °/s`;
  const cutoffRead = document.querySelector('#vor-cutoff-read');
  const cutoff = bundle.params.inhibitorySaturationDegPerSec.value;
  if (cutoffRead) cutoffRead.textContent = `${cutoff.toFixed(0)} °/s`;
  const key = `${hypo}:${cutoff.toFixed(0)}`;
  if (key !== gainKey) {
    gainPair = sideGains(bundle, lesionScale());
    gainKey = key;
  }
  const judge = {
    rightLow: gainPair.right < vhitNumbers.gainBelow,
    leftLow: gainPair.left < vhitNumbers.gainBelow,
    asymmetric: Math.abs(gainPair.right - gainPair.left) > vhitNumbers.asymmetryAbove,
    bvp: gainPair.right < vhitNumbers.bvpBelow && gainPair.left < vhitNumbers.bvpBelow,
  };
  const eye = state.slowOmega.right;
  const slowH = horizontalSlowPhase(eye[2]);
  const vert = verticalFastPhase(eye[1]);
  const pole = torsionalSlowUpperPole(eye[0]);
  const low = document.querySelector('#vor-rule-low');
  const gap = document.querySelector('#vor-rule-gap');
  const bvp = document.querySelector('#vor-rule-bvp');
  if (low) low.textContent = `${t('vor.gainRight')} ${gainPair.right.toFixed(2)} · ${t('vor.gainLeft')} ${gainPair.left.toFixed(2)}${judge.rightLow || judge.leftLow ? ` · ${t('vor.abnormal')}` : ''}`;
  if (gap) gap.textContent = `${t('vor.gap')} ${Math.abs(gainPair.right - gainPair.left).toFixed(2)}${judge.asymmetric ? ` · ${t('vor.abnormal')}` : ''}`;
  if (bvp) bvp.textContent = `${t('vor.bvp')}${judge.bvp ? ` · ${t('vor.abnormal')}` : ''}`;
  markGrade('vor-rule-low', judge.rightLow || judge.leftLow);
  markGrade('vor-rule-gap', judge.asymmetric);
  markGrade('vor-rule-bvp', judge.bvp);
  const parts: string[] = [];
  if (slowH !== 'none') parts.push(`${t('vor.nystagmus')} ${nystagmusSide(slowH) === 'right' ? t('vor.patientRight') : t('vor.patientLeft')}`);
  if (vert !== 'none') parts.push(`${t('vor.fastVertical')} ${vert === 'up' ? t('vor.fastUp') : t('vor.fastDown')}`);
  if (pole !== 'none') parts.push(`${t('vor.fastTorsion')} ${torsionalFastPhase(pole) === 'right' ? t('vor.patientRight') : t('vor.patientLeft')}`);
  const omega = omegaNow();
  const head = Math.hypot(omega[0], omega[1], omega[2]);
  const timing = saccadeTiming(state.catchUp.right || state.catchUp.left, head);
  if (timing === 'covert') parts.push(t('vor.covert'));
  if (timing === 'overt') parts.push(t('vor.overt'));
  const slot = document.querySelector('#vor-vhit');
  if (slot) slot.textContent = parts.join(' · ');
  board.classList.toggle('is-catch', state.catchUp.right || state.catchUp.left);
}

function speedText(value: number): string {
  return `${Number(value.toFixed(2))}×`;
}

let restingSlow: Vec3 = [0, 0, 0];

function paintGain(): void {
  const el = sheet.querySelector<HTMLElement>('[data-gain]');
  if (!el || !state) return;
  const omega = omegaNow();
  const speed = Math.hypot(omega[0], omega[1], omega[2]);
  if (hypo !== 'off' && speed < 8) restingSlow = [...state.slowOmega.right];
  if (hypo === 'off' || speed < 40) {
    el.hidden = true;
    return;
  }
  const eye = state.slowOmega.right;
  const raw = -dot3(eye, omega) / (speed * speed);
  const corrected = -dot3(
    [eye[0] - restingSlow[0], eye[1] - restingSlow[1], eye[2] - restingSlow[2]],
    omega,
  ) / (speed * speed);
  el.hidden = false;
  el.textContent = `${t('vor.gainRaw')} ${raw.toFixed(2)} · ${t('vor.gainCorrected')} ${corrected.toFixed(2)}`;
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
