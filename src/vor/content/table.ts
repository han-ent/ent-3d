export type DizzinessRow = {
  id: string;
  endOrgan: string;
  nerve: string;
  measure: string;
  normal: string;
  cutoff: string;
  uvh: string;
  bppv: string;
  central: string;
  band: string;
  grade: string;
  source: string;
};

/** Split a CSV row, keeping commas that sit inside quotes. */
export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      cells.push(current);
      current = '';
    } else current += char;
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

export function parseDizzinessTable(text: string): DizzinessRow[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.slice(1).map((line) => {
    const [id, endOrgan, nerve, measure, normal, cutoff, uvh, bppv, central, band, grade, source] = splitCsvLine(line);
    return {
      id: id ?? '',
      endOrgan: endOrgan ?? '',
      nerve: nerve ?? '',
      measure: measure ?? '',
      normal: normal ?? '',
      cutoff: cutoff ?? '',
      uvh: uvh ?? '',
      bppv: bppv ?? '',
      central: central ?? '',
      band: band ?? '',
      grade: grade ?? '',
      source: source ?? '',
    };
  });
}

export type VhitCutoffs = { gainBelow: number; asymmetryAbove: number; bvpBelow: number; numbersAreGradeC: boolean };

/** Numeric vHIT cutoffs. The concept is grade A; these numbers are grade C and vary by lab. */
export function vhitCutoffs(rows: readonly DizzinessRow[]): VhitCutoffs {
  const row = rows.find((item) => item.id === 'vhit');
  const text = row?.cutoff ?? '';
  const gain = Number(text.match(/gain\s*<\s*([0-9.]+)/i)?.[1] ?? '0.7');
  const asymmetry = Number(text.match(/>\s*([0-9.]+)/)?.[1] ?? '0.3');
  const bvp = Number(text.match(/BVP\s*<\s*([0-9.]+)/i)?.[1] ?? '0.6');
  return {
    gainBelow: gain,
    asymmetryAbove: asymmetry,
    bvpBelow: bvp,
    numbersAreGradeC: (row?.grade ?? '').includes('C'),
  };
}

export function vhitCall(gain: number, other: number | null, cutoffs: VhitCutoffs): { low: boolean; asymmetric: boolean; bvp: boolean } {
  const low = gain < cutoffs.gainBelow;
  const asymmetric = other !== null && Math.abs(gain - other) > cutoffs.asymmetryAbove;
  const bvp = other !== null && gain < cutoffs.bvpBelow && other < cutoffs.bvpBelow;
  return { low, asymmetric, bvp };
}

/** Covert saccades start while the head is still moving. Overt saccades start after it stops. */
export function saccadeTiming(catchingUp: boolean, headDegPerSec: number): 'none' | 'covert' | 'overt' {
  if (!catchingUp) return 'none';
  return headDegPerSec >= 80 ? 'covert' : 'overt';
}
