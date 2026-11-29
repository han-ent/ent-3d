import type { PathwayStep } from './sequence';

/** Screen positions in the top-view drawing. Patient right is on the left. */
const AT: Record<string, [number, number]> = {
  rhc: [198, 392],
  lhc: [802, 392],
  'rhc-amp': [250, 408],
  'lhc-amp': [750, 408],
  'rvn-h': [445, 430],
  'lvn-h': [555, 430],
  'r-vi': [430, 368],
  'l-vi': [570, 368],
  'r-lr': [228, 228],
  'l-lr': [772, 228],
  'mlf-rh': [500, 318],
  'mlf-lh': [500, 340],
  'r-iii-mr': [455, 276],
  'l-iii-mr': [545, 276],
  'r-mr': [390, 214],
  'l-mr': [610, 214],
  'r-eye': [320, 196],
  'l-eye': [680, 196],
};

export type BoardPaint = {
  steps: PathwayStep[];
  /** Revealed step count. 0 hides the walk; 1..n lights steps up to that number. */
  revealed: number;
  current: number;
  broken: ReadonlySet<string>;
  /** Pupil shift in px. Positive moves both eyes toward screen right (patient left). */
  gazePx: number;
  /** Cupula bend in degrees, positive = excitatory for the side shown in the inset. */
  cupulaDeg: number;
  /** Endolymph arrow. 1 = excitatory flow, -1 = inhibitory, 0 = still. */
  flow: number;
  /** 0..1 pulse density from firing rate. */
  rate: number;
  insetSide: 'right' | 'left';
  captionMain: string;
  captionSub: string;
  progress: number;
  activeNodes: ReadonlyMap<string, 'warm' | 'cool'>;
  turn: 'right' | 'left';
};

export function mountBoard(host: HTMLElement): void {
  host.innerHTML = `
    <svg class="vor-board-svg" viewBox="0 0 1000 760" role="img" aria-label="Top view of the vestibulo-ocular pathway">
      <rect width="1000" height="760" fill="#c4c2bc"></rect>
      <ellipse cx="500" cy="390" rx="360" ry="270" fill="#d9d4cb" stroke="#5c584f" stroke-width="3"></ellipse>
      <path d="M500 78 L448 150 L552 150 Z" fill="#d9d4cb" stroke="#5c584f" stroke-width="3"></path>
      <ellipse cx="150" cy="390" rx="36" ry="58" fill="#cfc8bc" stroke="#5c584f" stroke-width="2"></ellipse>
      <ellipse cx="850" cy="390" rx="36" ry="58" fill="#cfc8bc" stroke="#5c584f" stroke-width="2"></ellipse>
      <ellipse cx="500" cy="300" rx="54" ry="34" fill="#efe8dc" stroke="#8a8174" stroke-width="2"></ellipse>
      <ellipse cx="500" cy="390" rx="96" ry="58" fill="#f3eee6" stroke="#8a8174" stroke-width="2"></ellipse>
      <path d="M452 448 L500 530 L548 448" fill="#efe8dc" stroke="#8a8174" stroke-width="2"></path>
      <path class="vor-link" data-link="right" d="M198 392 L250 408 L445 430 L570 368 L772 228" fill="none" stroke="#c4562a" stroke-width="4" stroke-linecap="round"></path>
      <path class="vor-link" data-link="right" d="M570 368 L500 318 L455 276 L390 214" fill="none" stroke="#c4562a" stroke-width="4" stroke-linecap="round"></path>
      <path class="vor-link" data-link="left" d="M802 392 L750 408 L555 430 L430 368 L228 228" fill="none" stroke="#c4562a" stroke-width="4" stroke-linecap="round"></path>
      <path class="vor-link" data-link="left" d="M430 368 L500 340 L545 276 L610 214" fill="none" stroke="#c4562a" stroke-width="4" stroke-linecap="round"></path>
      ${eye(320, 196, 'r')}
      ${eye(680, 196, 'l')}
      ${muscle(250, 196, 292, 196, 'r-lr')}
      ${muscle(348, 196, 400, 210, 'r-mr')}
      ${muscle(600, 210, 652, 196, 'l-mr')}
      ${muscle(708, 196, 750, 196, 'l-lr')}
      ${canal(198, 392, 'r')}
      ${canal(802, 392, 'l')}
      ${nodes()}
      <g data-badges>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<text class="vor-badge" data-badge="${n}" text-anchor="middle"></text>`).join('')}</g>
      <g data-inset>
        <rect x="36" y="548" width="300" height="176" rx="8" fill="#f7f5f0" stroke="#5c584f"></rect>
        <text x="52" y="574" font-size="15" font-weight="600" fill="#222" data-inset-title>R horizontal canal</text>
        <circle cx="186" cy="650" r="48" fill="none" stroke="#5c584f" stroke-width="8"></circle>
        <path data-flow d="M150 614 C170 590 210 590 230 620" fill="none" stroke="#c4562a" stroke-width="3" marker-end="url(#vor-arrow)"></path>
        <path data-cupula d="M186 602 L186 650" stroke="#8c2f1b" stroke-width="4" stroke-linecap="round"></path>
        <circle cx="186" cy="602" r="7" fill="#8c2f1b"></circle>
      </g>
      <defs>
        <marker id="vor-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0 0 L8 4 L0 8 Z" fill="#c4562a"></path>
        </marker>
      </defs>
    </svg>
    <div class="vor-seq">
      <p class="vor-seq-caption"><span class="vor-seq-main" data-seq-main></span><span class="vor-seq-sub" data-seq-sub></span></p>
      <div class="vor-seq-track" aria-hidden="true"><div class="vor-seq-fill" data-seq-fill></div></div>
      <p class="vor-seq-scale"><span>0 ms</span><span data-i18n="vor.sequenceLatency">7–15 ms</span></p>
      <div class="vor-seq-steps" data-seq-steps></div>
    </div>
  `;
}

function eye(cx: number, cy: number, side: 'r' | 'l'): string {
  return `
    <g data-eye="${side}">
      <ellipse cx="${cx}" cy="${cy}" rx="42" ry="34" fill="#f7f5f0" stroke="#222" stroke-width="2"></ellipse>
      <circle cx="${cx}" cy="${cy}" r="16" fill="#6e8f92"></circle>
      <circle data-pupil="${side}" cx="${cx}" cy="${cy}" r="7" fill="#222"></circle>
    </g>`;
}

function muscle(x1: number, y1: number, x2: number, y2: number, id: string): string {
  return `<line data-node="${id}" class="vor-muscle" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#b9a898" stroke-width="8" stroke-linecap="round"></line>`;
}

function canal(cx: number, cy: number, side: 'r' | 'l'): string {
  return `
    <g data-canal="${side}">
      <ellipse cx="${cx}" cy="${cy}" rx="46" ry="28" fill="none" stroke="#8a8174" stroke-width="5"></ellipse>
      <circle cx="${cx + (side === 'r' ? 34 : -34)}" cy="${cy + 8}" r="10" fill="#efe8dc" stroke="#5c584f"></circle>
    </g>`;
}

function nodes(): string {
  return Object.entries(AT)
    .map(([id, [x, y]]) => {
      return `<g data-spot="${id}"><circle class="vor-spot" cx="${x}" cy="${y}" r="16" fill="#efe8dc" stroke="#5c584f"></circle><g data-pulses="${id}">${pulses(x, y)}</g></g>`;
    })
    .join('');
}

function pulses(x: number, y: number): string {
  return [0, 1, 2, 3]
    .map((i) => `<circle class="vor-pulse" cx="${x + 22 + i * 8}" cy="${y - 18}" r="3" data-pulse="${i}"></circle>`)
    .join('');
}

export function paintBoard(host: HTMLElement, paint: BoardPaint): void {
  host.querySelectorAll<SVGElement>('[data-spot]').forEach((spot) => {
    const id = spot.dataset.spot ?? '';
    const tone = paint.activeNodes.get(id);
    const circle = spot.querySelector('circle');
    if (!circle) return;
    circle.classList.toggle('is-warm', tone === 'warm');
    circle.classList.toggle('is-cool', tone === 'cool');
    circle.classList.toggle('is-broken', paint.broken.has(id));
    const on = paint.current > 0 && paint.steps[paint.current - 1]?.nodes.some((node) => node.id === id);
    circle.classList.toggle('is-now', on);
    const count = tone === 'warm' ? Math.round(paint.rate * 4) : tone === 'cool' ? 1 : 0;
    spot.querySelectorAll<SVGElement>('[data-pulse]').forEach((dot) => {
      const index = Number(dot.dataset.pulse);
      dot.classList.toggle('is-on', index < count);
      dot.classList.toggle('is-cool', tone === 'cool' && index === 0);
    });
  });
  host.querySelectorAll<SVGElement>('[data-node]').forEach((line) => {
    const id = line.dataset.node ?? '';
    const tone = paint.activeNodes.get(id);
    line.classList.toggle('is-warm', tone === 'warm');
    line.classList.toggle('is-cool', tone === 'cool');
  });
  const gaze = Math.max(-26, Math.min(26, paint.gazePx));
  for (const side of ['r', 'l'] as const) {
    const pupil = host.querySelector<SVGCircleElement>(`[data-pupil="${side}"]`);
    const home = side === 'r' ? 320 : 680;
    if (pupil) pupil.setAttribute('cx', String(home + gaze));
  }
  const cupula = host.querySelector<SVGPathElement>('[data-cupula]');
  if (cupula) {
    const bend = Math.max(-32, Math.min(32, paint.cupulaDeg));
    const tipX = 186 + Math.sin((bend * Math.PI) / 180) * 48;
    const tipY = 650 - Math.cos((bend * Math.PI) / 180) * 48;
    cupula.setAttribute('d', `M${tipX} ${tipY} L186 650`);
  }
  const flow = host.querySelector<SVGPathElement>('[data-flow]');
  if (flow) {
    flow.setAttribute('d', paint.flow >= 0 ? 'M150 614 C170 590 210 590 230 620' : 'M230 620 C210 590 170 590 150 614');
    flow.style.opacity = paint.flow === 0 ? '0.25' : '1';
  }
  const title = host.querySelector('[data-inset-title]');
  if (title) title.textContent = paint.insetSide === 'right' ? 'R horizontal canal' : 'L horizontal canal';
  const main = host.querySelector('[data-seq-main]');
  const sub = host.querySelector('[data-seq-sub]');
  if (main) main.textContent = paint.captionMain;
  if (sub) {
    sub.textContent = paint.captionSub;
    sub.toggleAttribute('hidden', paint.captionSub.length === 0);
  }
  const fill = host.querySelector<HTMLElement>('[data-seq-fill]');
  if (fill) fill.style.width = `${Math.max(0, Math.min(1, paint.progress)) * 100}%`;
  const steps = host.querySelector('[data-seq-steps]');
  if (steps && steps.childElementCount !== paint.steps.length) {
    steps.innerHTML = paint.steps
      .map((step) => `<button type="button" data-step="${step.n}">${step.n}</button>`)
      .join('');
  }
  steps?.querySelectorAll('button').forEach((button) => {
    const n = Number(button.dataset.step);
    button.classList.toggle('is-on', n <= paint.revealed);
    button.setAttribute('aria-current', n === paint.current ? 'step' : 'false');
  });
  host.querySelectorAll<SVGElement>('[data-link]').forEach((link) => {
    const side = link.dataset.link;
    link.classList.toggle('is-quiet', side !== paint.turn);
    link.classList.toggle('is-broken', paint.broken.size > 0 && side === paint.turn);
  });
  host.querySelectorAll<SVGTextElement>('[data-badge]').forEach((badge) => {
    const n = Number(badge.dataset.badge);
    const step = paint.steps.find((item) => item.n === n);
    const id = step?.nodes.find((node) => node.tone === 'warm')?.id;
    const at = id ? AT[id] : undefined;
    if (!id || !at || paint.revealed < 1) {
      badge.textContent = '';
      return;
    }
    badge.textContent = String(n);
    badge.setAttribute('opacity', n <= paint.revealed ? '1' : '0.28');
    badge.setAttribute('x', String(at[0]));
    badge.setAttribute('y', String(at[1] + 5));
    badge.classList.toggle('is-on', n <= paint.revealed && paint.activeNodes.get(id) === 'warm');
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
