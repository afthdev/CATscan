export type MatchStrengthTier = 'high' | 'medium' | 'low';

export interface MatchConfidenceInfo {
  tier: MatchStrengthTier;
  badgeLabel: string;
  shortHint: string;
}

export function getMatchConfidenceInfo(confidence: number): MatchConfidenceInfo {
  const pct = Math.max(1, Math.min(99, Math.round(confidence)));

  if (pct >= 75) {
    return {
      tier: 'high',
      badgeLabel: `Strong Match · ${pct}%`,
      shortHint: 'Clear visual match — distinctive face, ear, and coat traits stood out strongly.',
    };
  }

  if (pct >= 45) {
    return {
      tier: 'medium',
      badgeLabel: `Likely / Mix · ${pct}%`,
      shortHint:
        'Good match, or this kitty shares visual traits across mixed or closely related breeds.',
    };
  }

  return {
    tier: 'low',
    badgeLabel: `Closest Guess · ${pct}%`,
    shortHint:
      'Could be a unique street mix or tricky lighting — a closer front shot of the face & coat helps!',
  };
}
