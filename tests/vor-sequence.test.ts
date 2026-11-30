import { describe, expect, it } from 'vitest';
import { brokenIds, sequenceCaption, yawSequence } from '../src/vor/sequence';

describe('horizontal turn sequence', () => {
  it('walks a right turn from the cupula to a leftward eye movement in 15 ms', () => {
    const steps = yawSequence('right');
    expect(steps.map((step) => step.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(steps[0].nodes.map((node) => node.id)).toEqual(['rhc', 'lhc']);
    expect(steps[0].nodes.map((node) => node.tone)).toEqual(['warm', 'cool']);
    expect(steps.map((step) => step.nodes.find((node) => node.tone === 'warm')?.id)).toEqual([
      'rhc',
      'rhc-amp',
      'rvn-h',
      'l-vi',
      'l-lr',
      'mlf-rh',
      'r-iii-mr',
      'r-mr',
      'r-eye',
    ]);
    expect(steps[0].ms).toBe(0);
    expect(steps[8].ms).toBe(15);
    expect(steps[8].captionEn).toMatch(/left/i);
  });

  it('mirrors the chain for a left turn', () => {
    const steps = yawSequence('left');
    expect(steps[0].nodes[0]).toEqual({ id: 'lhc', tone: 'warm' });
    expect(steps[4].nodes[0].id).toBe('r-lr');
    expect(steps[7].nodes[0].id).toBe('l-mr');
    expect(steps[8].captionKo).toContain('오른쪽');
  });

  it('keeps Korean as the second line when both languages are on', () => {
    const line = sequenceCaption(yawSequence('right')[2], { en: true, ko: true });
    expect(line.main).toMatch(/medial vestibular/i);
    expect(line.sub).toContain('내측전정핵');
  });

  it('marks the lesioned afferent limb as broken', () => {
    expect(brokenIds('right')).toEqual(['rhc', 'rhc-amp', 'rvn-h']);
    expect(brokenIds('left')).toContain('lhc');
    expect(brokenIds('off')).toEqual([]);
  });
});
