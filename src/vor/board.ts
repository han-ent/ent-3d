import { labelLines, stationLabels } from './station-label';
import type { PathwayStep } from './sequence';

export type BoardPaint = {
  steps: PathwayStep[];
  revealed: number;
  current: number;
  broken: ReadonlySet<string>;
  gazePx: number;
  cupulaDeg: number;
  flow: number;
  rate: number;
  /** How many firing dots to draw. Zero when that nerve is dead. */
  spikes: number;
  insetSide: 'right' | 'left';
  captionMain: string;
  captionSub: string;
  progress: number;
  activeNodes: ReadonlyMap<string, 'warm' | 'cool'>;
  turn: 'right' | 'left';
  lang: { en: boolean; ko: boolean };
};

const EYE = { r: 400, l: 800, y: 176 };

export function mountBoard(host: HTMLElement): void {
  host.innerHTML = `
    <svg class="vor-board-svg" viewBox="0 0 1200 880" role="img" aria-label="Dorsal view of the vestibulo-ocular pathway">
      <rect width="1200" height="880" fill="#c4c2bc"></rect>
      ${skull()}
      ${brainstem()}
      ${labyrinth('r', 228, 500)}
      ${labyrinth('l', 972, 500)}
      ${nerves()}
      ${eye('r', EYE.r, EYE.y)}
      ${eye('l', EYE.l, EYE.y)}
      ${muscles()}
      ${nuclei()}
      <g data-labels></g>
      ${inset()}
      <defs>
        <marker id="vor-arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0 0 L10 5 L0 10 Z" fill="#c4562a"></path>
        </marker>
      </defs>
    </svg>
    <p class="vor-orient" data-i18n="vor.frameNote"></p>
    <div class="vor-roster" data-roster></div>
    <div class="vor-seq">
      <p class="vor-seq-caption"><span class="vor-seq-main" data-seq-main></span><span class="vor-seq-sub" data-seq-sub></span></p>
      <div class="vor-seq-track" aria-hidden="true"><div class="vor-seq-fill" data-seq-fill></div></div>
      <p class="vor-seq-scale"><span>0 ms</span><span data-i18n="vor.sequenceLatency">7–15 ms</span></p>
      <div class="vor-seq-steps" data-seq-steps></div>
    </div>
    <aside id="vor-pop" class="vor-pop" hidden>
      <p class="vor-pop-en"></p>
      <p class="vor-pop-ko"></p>
      <button type="button" id="vor-pop-close" data-i18n="vor.popClose"></button>
    </aside>
    <section id="vor-ewald" class="vor-ewald">
      <h3 data-i18n="vor.ewaldTitle"></h3>
      <p class="vor-legend"><span data-i18n="vor.legendFast"></span> <span data-i18n="vor.legendSide"></span> <span data-i18n="vor.legendTorsion"></span></p>
      <label class="vor-accel"><span data-i18n="vor.patientLeft"></span><input id="vor-accel" type="range" min="-800" max="800" step="20" value="0"><span data-i18n="vor.patientRight"></span><output id="vor-accel-read">0 °/s²</output></label>
      <label class="vor-cutoff"><span data-i18n="vor.cutoff"></span><input id="vor-cutoff" type="range" min="20" max="150" step="5" value="60"><output id="vor-cutoff-read">60 °/s</output><span class="vor-grade-c" data-i18n="vor.institution"></span></label>
      <div class="vor-seg" id="vor-ewald-lesion">
        <button type="button" data-hypo="off" data-i18n="vor.hypoOff"></button>
        <button type="button" data-hypo="right" data-i18n="vor.hypoRight"></button>
        <button type="button" data-hypo="left" data-i18n="vor.hypoLeft"></button>
        <button type="button" data-hypo="both" data-i18n="vor.hypoBoth"></button>
      </div>
      <div class="vor-bars">
        <span>R <output id="vor-fire-r">0</output></span><div class="vor-ewald-bar"><div id="vor-bar-r"></div></div>
        <span>L <output id="vor-fire-l">0</output></span><div class="vor-ewald-bar"><div id="vor-bar-l"></div></div>
      </div>
      <ul class="vor-vhit-rules">
        <li><span id="vor-rule-low"></span> <span class="vor-grade-c" data-i18n="vor.institution"></span></li>
        <li><span id="vor-rule-gap"></span> <span class="vor-grade-c" data-i18n="vor.institution"></span></li>
        <li><span id="vor-rule-bvp"></span> <span class="vor-grade-c" data-i18n="vor.institution"></span></li>
      </ul>
      <p id="vor-vhit" class="vor-vhit"></p>
    </section>
  `;
}

function skull(): string {
  return `
    <ellipse cx="600" cy="430" rx="430" ry="310" fill="#d7d1c7" stroke="#4e493f" stroke-width="3"></ellipse>
    <path d="M600 78 L548 156 L652 156 Z" fill="#d7d1c7" stroke="#4e493f" stroke-width="3"></path>
    <ellipse cx="168" cy="430" rx="34" ry="62" fill="#cfc6ba" stroke="#4e493f" stroke-width="2"></ellipse>
    <ellipse cx="1032" cy="430" rx="34" ry="62" fill="#cfc6ba" stroke="#4e493f" stroke-width="2"></ellipse>
    <path d="M250 250 C310 210 360 200 400 210" fill="none" stroke="#b7aea2" stroke-width="10" stroke-linecap="round"></path>
    <path d="M950 250 C890 210 840 200 800 210" fill="none" stroke="#b7aea2" stroke-width="10" stroke-linecap="round"></path>`;
}

function brainstem(): string {
  return `
    <g data-stem>
      <path d="M520 560 C540 500 560 470 600 468 C640 470 660 500 680 560 C670 640 530 640 520 560 Z" fill="#efe6da" stroke="#6a6156" stroke-width="2"></path>
      <path d="M430 360 C430 300 770 300 770 390 C770 470 430 470 430 390 Z" fill="#f4ece2" stroke="#6a6156" stroke-width="2"></path>
      <path d="M545 268 C545 236 655 236 655 274 C655 312 545 312 545 274 Z" fill="#f7f1e8" stroke="#6a6156" stroke-width="2"></path>
      <path d="M470 340 C520 300 680 300 730 340" fill="none" stroke="#c3b6a6" stroke-width="8" stroke-linecap="round"></path>
      <path d="M470 400 C520 440 680 440 730 400" fill="none" stroke="#c3b6a6" stroke-width="8" stroke-linecap="round"></path>
      <path d="M586 330 L614 410 L586 520 L558 410 Z" fill="#fbf7f1" stroke="#b7aa9b" stroke-width="1.5"></path>
      <path data-node="mlf-rh" class="vor-mlf" d="M588 300 C586 340 584 390 586 450" fill="none" stroke="#b7aa9b" stroke-width="7" stroke-linecap="round"></path>
      <path data-node="mlf-lh" class="vor-mlf" d="M612 300 C614 340 616 390 614 450" fill="none" stroke="#b7aa9b" stroke-width="7" stroke-linecap="round"></path>
    </g>`;
}

function labyrinth(side: 'r' | 'l', cx: number, cy: number): string {
  const flip = side === 'l' ? `translate(${cx} ${cy}) scale(-1 1)` : `translate(${cx} ${cy})`;
  return `
    <g data-canal="${side}" transform="${flip}">
      <path d="M-8 -36 C-48 -36 -58 8 -28 28 C2 46 36 20 28 -8 C22 -28 8 -28 -8 -36" fill="none" stroke="#6a6156" stroke-width="10" stroke-linecap="round"></path>
      <ellipse cx="30" cy="-6" rx="16" ry="12" fill="#efe6da" stroke="#6a6156" stroke-width="2"></ellipse>
      <path d="M18 8 C8 20 -8 18 -16 8" fill="none" stroke="#8a7d6d" stroke-width="4" stroke-linecap="round"></path>
    </g>`;
}

function nerves(): string {
  return `
    <path data-nerve="right" class="vor-nerve" d="M258 492 C310 470 390 530 492 548" fill="none" stroke="#cbbba6" stroke-width="16" stroke-linecap="round"></path>
    <path data-nerve="right" class="vor-nerve-core" d="M258 492 C310 470 390 530 492 548" fill="none" stroke="#f3eadf" stroke-width="6" stroke-linecap="round"></path>
    <path data-nerve="left" class="vor-nerve" d="M942 492 C890 470 810 530 708 548" fill="none" stroke="#cbbba6" stroke-width="16" stroke-linecap="round"></path>
    <path data-nerve="left" class="vor-nerve-core" d="M942 492 C890 470 810 530 708 548" fill="none" stroke="#f3eadf" stroke-width="6" stroke-linecap="round"></path>
    <path data-link="right" class="vor-fiber" d="M492 548 C540 520 600 500 668 458" fill="none" stroke="#c4562a" stroke-width="5" stroke-linecap="round"></path>
    <path data-link="right" class="vor-fiber" d="M668 458 C760 360 860 240 868 196" fill="none" stroke="#c4562a" stroke-width="5" stroke-linecap="round"></path>
    <path data-link="right" class="vor-fiber" d="M600 352 C560 330 548 318 548 308" fill="none" stroke="#c4562a" stroke-width="5" stroke-linecap="round"></path>
    <path data-link="right" class="vor-fiber" d="M548 300 C500 250 470 210 468 196" fill="none" stroke="#c4562a" stroke-width="5" stroke-linecap="round"></path>
    <path data-link="left" class="vor-fiber" d="M708 548 C660 520 600 500 532 458" fill="none" stroke="#c4562a" stroke-width="5" stroke-linecap="round"></path>
    <path data-link="left" class="vor-fiber" d="M532 458 C440 360 340 240 332 196" fill="none" stroke="#c4562a" stroke-width="5" stroke-linecap="round"></path>
    <path data-link="left" class="vor-fiber" d="M600 352 C640 330 652 318 652 308" fill="none" stroke="#c4562a" stroke-width="5" stroke-linecap="round"></path>
    <path data-link="left" class="vor-fiber" d="M652 300 C700 250 730 210 732 196" fill="none" stroke="#c4562a" stroke-width="5" stroke-linecap="round"></path>
    <g data-spikes="right">${spikeDots('right')}</g>
    <g data-spikes="left">${spikeDots('left')}</g>`;
}

function eye(side: 'r' | 'l', cx: number, cy: number): string {
  return `
    <g data-eye="${side}" transform="translate(${cx} ${cy})">
      <ellipse cx="0" cy="2" rx="52" ry="44" fill="#f6f1e8" stroke="#2c2824" stroke-width="2"></ellipse>
      <ellipse cx="-6" cy="4" rx="34" ry="30" fill="#e6ddd0"></ellipse>
      <ellipse cx="8" cy="0" rx="20" ry="20" fill="#d7e6e4" stroke="#243233" stroke-width="1.5"></ellipse>
      <circle data-pupil="${side}" data-home="8" cx="8" cy="0" r="8" fill="#1b1b1b"></circle>
      <circle cx="12" cy="-4" r="2.5" fill="#ffffff" opacity="0.8"></circle>
    </g>`;
}

function muscles(): string {
  return `
    <path data-node="r-lr" class="vor-muscle" d="M300 176 C340 150 360 148 362 176 C360 204 340 202 300 176 Z"></path>
    <path data-node="r-mr" class="vor-muscle" d="M520 190 C490 168 460 166 448 184 C460 206 492 208 520 194 Z"></path>
    <path data-node="l-mr" class="vor-muscle" d="M680 190 C710 168 740 166 752 184 C740 206 708 208 680 194 Z"></path>
    <path data-node="l-lr" class="vor-muscle" d="M900 176 C860 150 840 148 838 176 C840 204 860 202 900 176 Z"></path>`;
}

/** Centres of the tappable stations, in the 1200×880 drawing. */
export const SPOT_CENTERS: Record<string, [number, number]> = {
  'r-iii-mr': [548, 286],
  'l-iii-mr': [652, 286],
  'r-vi': [548, 430],
  'l-vi': [668, 430],
  'rvn-h': [512, 548],
  'lvn-h': [688, 548],
  rhc: [250, 492],
  lhc: [950, 492],
  'rhc-amp': [300, 500],
  'lhc-amp': [900, 500],
  'r-mr': [490, 190],
  'l-mr': [710, 190],
  'r-lr': [340, 176],
  'l-lr': [860, 176],
  'mlf-rh': [592, 360],
  'mlf-lh': [608, 360],
  'r-eye': [400, 176],
  'l-eye': [800, 176],
};

/** The nine stations of a right turn, in order. */
export const RIGHT_TURN_SPOTS = ['rhc', 'rhc-amp', 'rvn-h', 'l-vi', 'l-lr', 'mlf-rh', 'r-iii-mr', 'r-mr', 'r-eye'] as const;

const SPOT_RADIUS: Record<string, [number, number]> = {
  'r-iii-mr': [16, 12],
  'l-iii-mr': [16, 12],
  'r-vi': [18, 13],
  'l-vi': [18, 13],
  'rvn-h': [22, 14],
  'lvn-h': [22, 14],
  rhc: [14, 10],
  lhc: [14, 10],
  'rhc-amp': [12, 9],
  'lhc-amp': [12, 9],
  'mlf-rh': [8, 16],
  'mlf-lh': [8, 16],
};

function nuclei(): string {
  return Object.entries(SPOT_CENTERS)
    .map(([id, [cx, cy]]) => {
      const [rx, ry] = SPOT_RADIUS[id] ?? [10, 8];
      const hidden = id.endsWith('eye') ? ' opacity="0"' : '';
      return `<ellipse data-spot="${id}" class="vor-nucleus" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${hidden}></ellipse>`;
    })
    .join('');
}

function spikeDots(side: 'right' | 'left'): string {
  return Array.from({ length: 12 }, (_, i) => {
    const t = i / 11;
    const x = side === 'right' ? 250 + t * 230 : 950 - t * 230;
    const y = 488 + Math.sin(t * Math.PI) * 28;
    return `<circle class="vor-pulse" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" data-pulse="${i}"></circle>`;
  }).join('');
}

function inset(): string {
  return `
    <g data-inset transform="translate(24 660)">
      <rect width="360" height="196" rx="10" fill="#f7f5f0" stroke="#4e493f"></rect>
      <text x="16" y="28" font-size="15" font-weight="700" fill="#222" data-inset-title>R horizontal canal</text>
      <text x="16" y="48" font-size="13" fill="#5c584f" data-inset-sub>우 수평반고리관</text>
      <path d="M70 130 C70 78 150 70 176 108 C196 136 160 162 118 150" fill="none" stroke="#4e493f" stroke-width="18" stroke-linecap="round"></path>
      <path d="M70 130 C70 78 150 70 176 108 C196 136 160 162 118 150" fill="none" stroke="#f4efe6" stroke-width="8" stroke-linecap="round"></path>
      <ellipse cx="186" cy="112" rx="22" ry="16" fill="#f4efe6" stroke="#4e493f" stroke-width="2"></ellipse>
      <path data-flow d="M86 112 C120 92 150 96 176 112" fill="none" stroke="#c4562a" stroke-width="3" marker-end="url(#vor-arrow)"></path>
      <path data-cupula d="M186 96 L186 128" stroke="#8c2f1b" stroke-width="4" stroke-linecap="round"></path>
      <text x="210" y="108" font-size="12" fill="#5c584f">cupula</text>
      <text x="210" y="148" font-size="12" fill="#5c584f">endolymph</text>
    </g>`;
}

export function paintBoard(host: HTMLElement, paint: BoardPaint): void {
  host.querySelectorAll<SVGElement>('[data-spot], [data-node]').forEach((spot) => {
    const id = spot.dataset.spot ?? spot.dataset.node ?? '';
    const tone = paint.activeNodes.get(id);
    spot.classList.toggle('is-warm', tone === 'warm');
    spot.classList.toggle('is-cool', tone === 'cool');
    spot.classList.toggle('is-broken', paint.broken.has(id));
    const on = paint.current > 0 && paint.steps[paint.current - 1]?.nodes.some((node) => node.id === id);
    spot.classList.toggle('is-now', on);
  });
  const nerveSide = paint.turn;
  host.querySelectorAll<SVGElement>('[data-nerve]').forEach((nerve) => {
    const on = nerve.dataset.nerve === nerveSide && (paint.activeNodes.has(nerveSide === 'right' ? 'rhc-amp' : 'lhc-amp') || paint.rate > 0);
    nerve.classList.toggle('is-warm', on && !paint.broken.has(nerveSide === 'right' ? 'rhc-amp' : 'lhc-amp'));
    nerve.classList.toggle('is-broken', paint.broken.has(nerveSide === 'right' ? 'rhc' : 'lhc') && nerve.dataset.nerve === nerveSide);
  });
  host.querySelectorAll<SVGElement>('[data-link]').forEach((link) => {
    link.classList.toggle('is-quiet', link.dataset.link !== paint.turn);
    link.classList.toggle('is-broken', paint.broken.size > 0 && link.dataset.link === paint.turn);
  });
  const deadCanal = paint.turn === 'right' ? 'rhc' : 'lhc';
  host.querySelectorAll<SVGGElement>('[data-spikes]').forEach((group) => {
    const on = group.dataset.spikes === paint.turn && !paint.broken.has(deadCanal);
    const count = on ? paint.spikes : 0;
    group.querySelectorAll<SVGElement>('[data-pulse]').forEach((dot) => {
      dot.classList.toggle('is-on', Number(dot.dataset.pulse) < count);
    });
  });
  host.querySelectorAll<SVGGElement>('[data-eye]').forEach((eye) => {
    const id = eye.dataset.eye === 'r' ? 'r-eye' : 'l-eye';
    eye.classList.toggle('is-warm', paint.activeNodes.get(id) === 'warm');
  });
  const gaze = Math.max(-22, Math.min(22, paint.gazePx));
  host.querySelectorAll<SVGCircleElement>('[data-pupil]').forEach((pupil) => {
    const home = Number(pupil.dataset.home ?? '0');
    pupil.setAttribute('cx', String(home + gaze));
  });
  const cupula = host.querySelector<SVGPathElement>('[data-cupula]');
  if (cupula) {
    const bend = Math.max(-36, Math.min(36, paint.cupulaDeg));
    const rad = (bend * Math.PI) / 180;
    const tipX = 186 + Math.sin(rad) * 32;
    const tipY = 128 - Math.cos(rad) * 32;
    cupula.setAttribute('d', `M${tipX.toFixed(1)} ${tipY.toFixed(1)} L186 128`);
  }
  const flow = host.querySelector<SVGPathElement>('[data-flow]');
  if (flow) {
    flow.setAttribute('d', paint.flow >= 0 ? 'M86 112 C120 92 150 96 176 112' : 'M176 112 C150 96 120 92 86 112');
    flow.style.opacity = paint.flow === 0 ? '0.3' : '1';
  }
  const title = host.querySelector('[data-inset-title]');
  const sub = host.querySelector('[data-inset-sub]');
  const insetEn = paint.insetSide === 'right' ? 'R horizontal canal' : 'L horizontal canal';
  const insetKo = paint.insetSide === 'right' ? '우 수평반고리관' : '좌 수평반고리관';
  if (title) title.textContent = paint.lang.ko && !paint.lang.en ? insetKo : insetEn;
  if (sub) {
    sub.textContent = paint.lang.en && paint.lang.ko ? insetKo : '';
    sub.toggleAttribute('hidden', !(paint.lang.en && paint.lang.ko));
  }
  paintNames(host, paint);
  paintRoster(host, paint);
  const main = host.querySelector('[data-seq-main]');
  const capSub = host.querySelector('[data-seq-sub]');
  if (main) main.textContent = paint.captionMain;
  if (capSub) {
    capSub.textContent = paint.captionSub;
    capSub.toggleAttribute('hidden', paint.captionSub.length === 0);
  }
  const fill = host.querySelector<HTMLElement>('[data-seq-fill]');
  if (fill) fill.style.width = `${Math.max(0, Math.min(1, paint.progress)) * 100}%`;
  const steps = host.querySelector('[data-seq-steps]');
  if (steps && steps.childElementCount !== paint.steps.length) {
    steps.innerHTML = paint.steps.map((step) => `<button type="button" data-step="${step.n}">${step.n}</button>`).join('');
  }
  steps?.querySelectorAll('button').forEach((button) => {
    const n = Number(button.dataset.step);
    button.classList.toggle('is-on', paint.current > 0 ? n === paint.current : n <= paint.revealed);
    button.setAttribute('aria-current', n === paint.current ? 'step' : 'false');
  });
}

function paintRoster(host: HTMLElement, paint: BoardPaint): void {
  const roster = host.querySelector('[data-roster]');
  if (!roster) return;
  const boxes = [...stationLabels(paint.turn)].sort((a, b) => a.n - b.n);
  if (roster.childElementCount !== boxes.length) {
    roster.innerHTML = boxes
      .map((box) => {
        const id = paint.steps.find((step) => step.n === box.n)?.nodes.find((node) => node.tone === 'warm')?.id ?? '';
        return `<button type="button" class="vor-chip" data-station="${id}" data-chip="${box.n}"><span class="vor-chip-en"></span><span class="vor-chip-ko"></span></button>`;
      })
      .join('');
  }
  roster.querySelectorAll<HTMLButtonElement>('[data-chip]').forEach((button) => {
    const box = boxes.find((item) => item.n === Number(button.dataset.chip));
    if (!box) return;
    const id = paint.steps.find((step) => step.n === box.n)?.nodes.find((node) => node.tone === 'warm')?.id;
    if (id) button.dataset.station = id;
    button.dataset.step = String(box.n);
    const lines = labelLines(box, paint.lang);
    const en = button.querySelector('.vor-chip-en');
    const ko = button.querySelector('.vor-chip-ko');
    if (en) en.textContent = lines.main;
    if (ko) {
      ko.textContent = lines.sub;
      ko.toggleAttribute('hidden', lines.sub.length === 0);
    }
    button.classList.toggle('is-now', paint.current === box.n);
    button.classList.toggle('is-on', paint.current > 0 ? box.n === paint.current : false);
  });
}

function paintNames(host: HTMLElement, paint: BoardPaint): void {
  const layer = host.querySelector('[data-labels]');
  if (!layer) return;
  const boxes = stationLabels(paint.turn);
  if (layer.childElementCount !== boxes.length) {
    layer.innerHTML = boxes
      .map(
        (box) => `
        <g data-name="${box.n}">
          <line class="vor-leader"></line>
          <rect class="vor-nameplate" rx="4"></rect>
          <text class="vor-name-main"></text>
          <text class="vor-name-sub"></text>
        </g>`,
      )
      .join('');
  }
  layer.querySelectorAll<SVGGElement>('[data-name]').forEach((group) => {
    const box = boxes.find((item) => item.n === Number(group.dataset.name));
    if (!box) return;
    const lines = labelLines(box, paint.lang);
    const plate = group.querySelector('rect');
    const leader = group.querySelector('line');
    const main = group.querySelector('.vor-name-main');
    const subLine = group.querySelector('.vor-name-sub');
    const height = lines.sub ? box.h : 28;
    plate?.setAttribute('x', String(box.x));
    plate?.setAttribute('y', String(box.y));
    plate?.setAttribute('width', String(box.w));
    plate?.setAttribute('height', String(height));
    const fromX = box.ax < box.x ? box.x : box.x + box.w;
    leader?.setAttribute('x1', String(fromX));
    leader?.setAttribute('y1', String(box.y + height / 2));
    leader?.setAttribute('x2', String(box.ax));
    leader?.setAttribute('y2', String(box.ay));
    main?.setAttribute('x', String(box.x + 8));
    main?.setAttribute('y', String(box.y + 18));
    if (main) main.textContent = lines.main;
    subLine?.setAttribute('x', String(box.x + 8));
    subLine?.setAttribute('y', String(box.y + 36));
    if (subLine) {
      subLine.textContent = lines.sub;
      subLine.toggleAttribute('hidden', lines.sub.length === 0);
    }
    group.classList.toggle('is-now', paint.current === box.n);
  });
}

export function activeTones(steps: PathwayStep[], revealed: number): Map<string, 'warm' | 'cool'> {
  const tones = new Map<string, 'warm' | 'cool'>();
  for (const step of steps) {
    if (step.n > revealed) continue;
    for (const node of step.nodes) tones.set(node.id, node.tone);
  }
  return tones;
}
