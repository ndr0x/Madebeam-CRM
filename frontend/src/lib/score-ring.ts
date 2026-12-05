/** UI-only score severity. The account scoring formula lives in account-metrics.ts. */
export type ScoreBand = 'weak' | 'moderate' | 'strong' | 'unscored';

export function scoreBand(score: number | null): ScoreBand {
  if (score === null || !Number.isFinite(score)) return 'unscored';
  if (score < 40) return 'weak';
  if (score < 70) return 'moderate';
  return 'strong';
}

export function scoreBandLabel(band: ScoreBand): string {
  switch (band) {
    case 'weak': return 'Weak';
    case 'moderate': return 'Moderate';
    case 'strong': return 'Strong';
    case 'unscored': return 'Not scored';
  }
}
