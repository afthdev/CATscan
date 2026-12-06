export type CatCategory = 'Purebred' | 'Natural Breed' | 'World Coat Type';

export type BadgeTone = 'peach' | 'sage' | 'amber' | 'slate' | 'lavender' | 'berry';

export interface CatBreedProfile {
  id: string;
  name: string;
  category: CatCategory;
  clipPrompt: string;
  aliases: string[];
  origin: string;
  coatLength: 'Short' | 'Medium' | 'Long' | 'Hairless' | 'Curly';
  temperament: [string, string, string];
  description: string;
  funFact: string;
  tone: BadgeTone;
}

export interface BreedPrediction {
  breedId: string;
  name: string;
  category: CatCategory;
  confidence: number; // 0 to 100
  origin: string;
  coatLength: string;
  temperament: string[];
  description: string;
  funFact: string;
  tone: BadgeTone;
}

export type AnalysisEngine = 'gemini-vision' | 'on-device-clip';

export interface CatAnalysisResult {
  isCat: boolean;
  rejectionReason?: string;
  engine: AnalysisEngine;
  primaryMatch: BreedPrediction | null;
  alternatives: BreedPrediction[];
  coatPattern?: string;
  coatColor?: string;
  eyeColor?: string;
  summaryNote?: string;
  analyzedAt: string;
}

export interface CatLibraryFolder {
  id: string;
  name: string;
  icon: 'paw' | 'heart' | 'globe' | 'coffee' | 'home' | 'sparkles';
  tone: BadgeTone;
  createdAt: string;
}

export interface CapturedCat {
  id: string;
  nickname: string;
  photoDataUrl: string;
  thumbnailDataUrl: string;
  libraryId: string; // 'all' or a CatLibraryFolder.id
  locationLabel: string;
  spotTag: 'Street' | 'Cat Cafe' | 'Home' | 'Park' | 'Travel' | '';
  notes: string;
  isFavorite: boolean;
  capturedAt: string;
  analysis: {
    engine: AnalysisEngine;
    primaryMatch: BreedPrediction;
    alternatives: BreedPrediction[];
    coatPattern?: string;
    coatColor?: string;
    eyeColor?: string;
    summaryNote?: string;
  };
}

export interface LibraryBackupPayload {
  app: 'CATscan';
  version: 1;
  exportedAt: string;
  libraries: CatLibraryFolder[];
  cats: CapturedCat[];
}
