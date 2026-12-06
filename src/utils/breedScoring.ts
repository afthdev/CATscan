import type { CatBreedProfile } from '../types/cat';

export type CoatPatternId =
  | 'solid'
  | 'tabby'
  | 'colorpoint'
  | 'bicolor'
  | 'calico'
  | 'spotted'
  | 'tortie';

export type CoatLengthId = 'Short' | 'Long' | 'Hairless' | 'Curly';

const BREED_PATTERN_HINTS: Record<string, CoatPatternId[]> = {
  'british-shorthair': ['solid', 'bicolor'],
  siamese: ['colorpoint'],
  ragdoll: ['colorpoint', 'bicolor'],
  persian: ['solid', 'colorpoint', 'tabby'],
  bengal: ['spotted', 'tabby'],
  'russian-blue': ['solid'],
  abyssinian: ['solid', 'tabby'],
  birman: ['colorpoint'],
  'american-shorthair': ['tabby'],
  'turkish-angora': ['solid'],
  himalayan: ['colorpoint'],
  burmese: ['solid'],
  savannah: ['spotted'],
  'japanese-bobtail': ['calico', 'bicolor'],
  'orange-tabby': ['tabby'],
  'classic-tabby': ['tabby'],
  'tuxedo-cat': ['bicolor'],
  'calico-cat': ['calico'],
  'tortoiseshell-cat': ['tortie'],
  'black-domestic': ['solid'],
  'white-domestic': ['solid'],
  'cow-cat': ['bicolor', 'spotted'],
};

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function softmaxWithScale(scores: number[], scale: number): number[] {
  if (scores.length === 0) return [];
  const scaled = scores.map((s) => s * scale);
  const maxVal = Math.max(...scaled);
  const exps = scaled.map((v) => Math.exp(v - maxVal));
  const total = exps.reduce((acc, v) => acc + v, 0) || 1;
  return exps.map((v) => v / total);
}

export interface BreedScoringInput {
  breeds: CatBreedProfile[];
  breedSimilarities: number[];
  catProb: number;
  coatLengthProbs: Record<CoatLengthId, number>;
  coatPatternProbs: Record<CoatPatternId, number>;
}

export interface RankedBreedScore {
  breedId: string;
  confidence: number;
  rawProbability: number;
  combinedScore: number;
}

/**
 * Fuses raw CLIP cosine similarities with visual coat-length and coat-pattern
 * evidence, then applies signal-calibrated temperature softmax across all 32 breeds.
 */
export function scoreAndCalibrateBreeds(input: BreedScoringInput): RankedBreedScore[] {
  const { breeds, breedSimilarities, catProb, coatLengthProbs, coatPatternProbs } = input;
  if (breeds.length === 0 || breedSimilarities.length !== breeds.length) {
    return [];
  }

  const bestLengthProb = Math.max(...Object.values(coatLengthProbs));
  const lengthSignalStrength = bestLengthProb > 0.34 ? 1 : 0.35;

  const combinedScores = breeds.map((breed, idx) => {
    const rawSim = breedSimilarities[idx];

    // Medium coats map proportionally between Short and Long
    const lenProb =
      breed.coatLength === 'Medium'
        ? (coatLengthProbs.Short + coatLengthProbs.Long) * 0.5
        : (coatLengthProbs[breed.coatLength] ?? 0.25);

    const lengthAdjustment = clamp((lenProb - 0.25) * 0.022 * lengthSignalStrength, -0.006, 0.017);

    let patternAdjustment = 0;
    const hints = BREED_PATTERN_HINTS[breed.id];
    if (hints && hints.length > 0) {
      const bestAffinity = Math.max(...hints.map((h) => coatPatternProbs[h] ?? 0));
      patternAdjustment = clamp((bestAffinity - 0.14) * 0.02, -0.003, 0.017);
    }

    return rawSim + lengthAdjustment + patternAdjustment;
  });

  const mean = combinedScores.reduce((acc, v) => acc + v, 0) / combinedScores.length;
  const variance =
    combinedScores.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / combinedScores.length;
  const std = Math.sqrt(variance);

  const sortedScores = [...combinedScores].sort((a, b) => b - a);
  const topScore = sortedScores[0];
  const zTop = std > 1e-6 ? (topScore - mean) / std : 0;

  // Calibrated CLIP logit scale: reaches Strong Match (75-95%) on clear shots,
  // Likely/Mix (45-70%) on look-alike cousins, and <45% on weak/distant frames.
  const catFactor = clamp((catProb - 0.38) / 0.48, 0.55, 1.08);
  const distinctFactor = clamp(0.76 + (zTop - 1.2) * 0.15, 0.72, 1.18);
  const effectiveScale = clamp(136 * catFactor * distinctFactor, 78, 172);

  const probs = softmaxWithScale(combinedScores, effectiveScale);

  return breeds
    .map((breed, idx) => ({
      breedId: breed.id,
      rawProbability: probs[idx],
      confidence: clamp(Math.round(probs[idx] * 100), 1, 99),
      combinedScore: combinedScores[idx],
    }))
    .sort((a, b) => b.rawProbability - a.rawProbability);
}
