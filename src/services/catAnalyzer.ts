import { CAT_BREEDS, findBreedProfile } from '../data/catBreeds';
import type { BreedPrediction, CatAnalysisResult, CatCategory } from '../types/cat';
import { sanitizeUserText } from '../utils/imageSecurity';
import type { WorkerAnalyzeResponse, WorkerProbeResponse } from '../workers/vision.worker';

export type AnalysisProgressCallback = (stage: string, percent: number) => void;

export interface LiveCameraDetection {
  isCat: boolean;
  catConfidence: number;
  breedName: string | null;
  matchConfidence: number;
}

interface PendingJob {
  resolve: (value: WorkerAnalyzeResponse | WorkerProbeResponse) => void;
  reject: (reason: Error) => void;
}

let visionWorker: Worker | null = null;
let bffCapabilityCache: boolean | null = null;
let onDeviceVisionReady = false;
let probeInFlight = false;
const pendingJobs = new Map<string, PendingJob>();
const progressListeners = new Set<AnalysisProgressCallback>();

export function isOnDeviceVisionReady(): boolean {
  return onDeviceVisionReady;
}

function getOrCreateWorker(): Worker {
  if (!visionWorker) {
    visionWorker = new Worker(new URL('../workers/vision.worker.ts', import.meta.url), {
      type: 'module',
    });

    visionWorker.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        id?: string;
        type?: string;
        stage?: string;
        percent?: number;
        result?: WorkerAnalyzeResponse;
        probeResult?: WorkerProbeResponse;
        error?: string;
      };

      if (data.type === 'progress' && typeof data.stage === 'string' && typeof data.percent === 'number') {
        for (const listener of progressListeners) {
          listener(data.stage, data.percent);
        }
        return;
      }

      if (!data.id) return;
      const pending = pendingJobs.get(data.id);
      if (!pending) return;
      pendingJobs.delete(data.id);

      if (data.type === 'error') {
        pending.reject(new Error(data.error || 'Vision worker failed.'));
      } else if (data.type === 'warmup-complete') {
        onDeviceVisionReady = true;
        pending.resolve({
          isCat: true,
          catConfidence: 100,
          rankedBreeds: [],
          coatPattern: '',
          eyeColor: '',
        });
      } else if (data.type === 'probe-result' && data.probeResult) {
        pending.resolve(data.probeResult);
      } else if (data.result) {
        onDeviceVisionReady = true;
        pending.resolve(data.result);
      }
    };

    visionWorker.onerror = () => {
      for (const [, job] of pendingJobs) {
        job.reject(new Error('Could not start on-device AI worker. Check your connection for first-time setup.'));
      }
      pendingJobs.clear();
    };
  }
  return visionWorker;
}

export function warmupOnDeviceVision(onProgress?: AnalysisProgressCallback): void {
  if (onProgress) progressListeners.add(onProgress);
  const worker = getOrCreateWorker();
  const id = `warmup-${crypto.randomUUID()}`;
  pendingJobs.set(id, {
    resolve: () => {
      if (onProgress) progressListeners.delete(onProgress);
    },
    reject: () => {
      if (onProgress) progressListeners.delete(onProgress);
    },
  });
  worker.postMessage({ id, type: 'warmup' });
}

async function isGeminiBffConfigured(): Promise<boolean> {
  if (bffCapabilityCache !== null) return bffCapabilityCache;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 900);
  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      bffCapabilityCache = false;
      return false;
    }
    const json = (await res.json()) as { geminiConfigured?: boolean };
    bffCapabilityCache = Boolean(json.geminiConfigured);
    return bffCapabilityCache;
  } catch {
    bffCapabilityCache = false;
    return false;
  } finally {
    window.clearTimeout(timeout);
  }
}

function mapPredictionFromCatalogOrRaw(
  rawName: string,
  confidence: number,
  overrides?: {
    category?: string;
    origin?: string;
    coatLength?: string;
    temperament?: string[];
    description?: string;
    funFact?: string;
  },
): BreedPrediction {
  const matched = findBreedProfile(rawName);
  const safeConfidence = Math.max(1, Math.min(99, Math.round(confidence)));

  if (matched) {
    return {
      breedId: matched.id,
      name: matched.name,
      category: matched.category,
      confidence: safeConfidence,
      origin: overrides?.origin ? sanitizeUserText(overrides.origin, 60) : matched.origin,
      coatLength: overrides?.coatLength ? sanitizeUserText(overrides.coatLength, 30) : matched.coatLength,
      temperament:
        overrides?.temperament && overrides.temperament.length >= 2
          ? overrides.temperament.slice(0, 3).map((t) => sanitizeUserText(t, 24))
          : [...matched.temperament],
      description: overrides?.description
        ? sanitizeUserText(overrides.description, 260)
        : matched.description,
      funFact: overrides?.funFact ? sanitizeUserText(overrides.funFact, 220) : matched.funFact,
      tone: matched.tone,
    };
  }

  const normalizedCategory: CatCategory =
    overrides?.category === 'Purebred' || overrides?.category === 'Natural Breed'
      ? overrides.category
      : 'World Coat Type';

  return {
    breedId: sanitizeUserText(rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 50) || 'domestic-cat',
    name: sanitizeUserText(rawName, 60) || 'Domestic Cat',
    category: normalizedCategory,
    confidence: safeConfidence,
    origin: sanitizeUserText(overrides?.origin || 'Worldwide', 60),
    coatLength: sanitizeUserText(overrides?.coatLength || 'Short', 30),
    temperament:
      overrides?.temperament && overrides.temperament.length > 0
        ? overrides.temperament.slice(0, 3).map((t) => sanitizeUserText(t, 24))
        : ['Curious', 'Affectionate', 'Charming'],
    description: sanitizeUserText(
      overrides?.description ||
        'A lovely feline companion with distinctive features spotted through CATscan.',
      260,
    ),
    funFact: sanitizeUserText(
      overrides?.funFact || 'Every cat’s nose pad has a ridge pattern as unique as a human fingerprint!',
      220,
    ),
    tone: 'peach',
  };
}

async function analyzeViaGeminiBff(imageDataUrl: string): Promise<CatAnalysisResult | null> {
  const canUseBff = await isGeminiBffConfigured();
  if (!canUseBff) return null;

  try {
    const res = await fetch('/api/analyze-cat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ imageDataUrl }),
    });

    if (!res.ok) {
      return null;
    }

    const payload = (await res.json()) as {
      ok?: boolean;
      result?: {
        isCat?: boolean;
        rejectionReason?: string;
        coatPattern?: string;
        coatColor?: string;
        eyeColor?: string;
        summaryNote?: string;
        primaryMatch?: {
          name?: string;
          category?: string;
          confidence?: number;
          origin?: string;
          coatLength?: string;
          temperament?: string[];
          description?: string;
          funFact?: string;
        };
        alternatives?: Array<{ name?: string; confidence?: number }>;
      };
    };

    const r = payload.result;
    if (!r) return null;

    if (!r.isCat) {
      return {
        isCat: false,
        rejectionReason: sanitizeUserText(
          r.rejectionReason || 'No kitty spotted in this frame! Try pointing your camera closer to a cat.',
          180,
        ),
        engine: 'gemini-vision',
        primaryMatch: null,
        alternatives: [],
        analyzedAt: new Date().toISOString(),
      };
    }

    const primaryRaw = r.primaryMatch;
    if (!primaryRaw?.name) return null;

    const primaryMatch = mapPredictionFromCatalogOrRaw(
      primaryRaw.name,
      primaryRaw.confidence ?? 88,
      primaryRaw,
    );

    const alternatives = (r.alternatives ?? [])
      .filter((alt) => alt.name && alt.name.toLowerCase() !== primaryMatch.name.toLowerCase())
      .slice(0, 2)
      .map((alt) => mapPredictionFromCatalogOrRaw(alt.name || 'Domestic Cat', alt.confidence ?? 8));

    return {
      isCat: true,
      engine: 'gemini-vision',
      primaryMatch,
      alternatives,
      coatPattern: r.coatPattern ? sanitizeUserText(r.coatPattern, 40) : undefined,
      coatColor: r.coatColor ? sanitizeUserText(r.coatColor, 40) : undefined,
      eyeColor: r.eyeColor ? sanitizeUserText(r.eyeColor, 40) : undefined,
      summaryNote: r.summaryNote ? sanitizeUserText(r.summaryNote, 200) : undefined,
      analyzedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function probeCameraFrame(imageDataUrl: string): Promise<LiveCameraDetection | null> {
  if (!onDeviceVisionReady || probeInFlight) return null;
  probeInFlight = true;
  const worker = getOrCreateWorker();
  const id = `probe-${crypto.randomUUID()}`;

  try {
    const res = (await new Promise<WorkerProbeResponse>((resolve, reject) => {
      pendingJobs.set(id, {
        resolve: (value) => resolve(value as WorkerProbeResponse),
        reject,
      });
      worker.postMessage({ id, type: 'probe', imageDataUrl });
    }));

    const breed = res.topBreedId ? CAT_BREEDS.find((b) => b.id === res.topBreedId) : null;
    return {
      isCat: res.isCat,
      catConfidence: res.catConfidence,
      breedName: breed?.name ?? null,
      matchConfidence: res.topConfidence,
    };
  } catch {
    return null;
  } finally {
    probeInFlight = false;
  }
}

async function analyzeViaOnDeviceClip(
  imageDataUrl: string,
  onProgress?: AnalysisProgressCallback,
): Promise<CatAnalysisResult> {
  if (onProgress) progressListeners.add(onProgress);
  const worker = getOrCreateWorker();
  const id = `scan-${crypto.randomUUID()}`;

  try {
    const workerRes = (await new Promise<WorkerAnalyzeResponse>((resolve, reject) => {
      pendingJobs.set(id, {
        resolve: (value) => resolve(value as WorkerAnalyzeResponse),
        reject,
      });
      worker.postMessage({ id, type: 'analyze', imageDataUrl });
    }));

    if (!workerRes.isCat || workerRes.rankedBreeds.length === 0) {
      return {
        isCat: false,
        rejectionReason:
          'Hmm, our whiskers didn’t spot a cat in this photo! Try getting a clearer view of the kitty.',
        engine: 'on-device-clip',
        primaryMatch: null,
        alternatives: [],
        analyzedAt: new Date().toISOString(),
      };
    }

    const [top, ...rest] = workerRes.rankedBreeds;
    const primaryCatalog =
      CAT_BREEDS.find((b) => b.id === top.breedId) ?? CAT_BREEDS[0];

    const primaryMatch: BreedPrediction = {
      breedId: primaryCatalog.id,
      name: primaryCatalog.name,
      category: primaryCatalog.category,
      confidence: top.confidence,
      origin: primaryCatalog.origin,
      coatLength: primaryCatalog.coatLength,
      temperament: [...primaryCatalog.temperament],
      description: primaryCatalog.description,
      funFact: primaryCatalog.funFact,
      tone: primaryCatalog.tone,
    };

    const alternatives: BreedPrediction[] = rest.slice(0, 2).map((item) => {
      const cat = CAT_BREEDS.find((b) => b.id === item.breedId) ?? CAT_BREEDS[0];
      return {
        breedId: cat.id,
        name: cat.name,
        category: cat.category,
        confidence: item.confidence,
        origin: cat.origin,
        coatLength: cat.coatLength,
        temperament: [...cat.temperament],
        description: cat.description,
        funFact: cat.funFact,
        tone: cat.tone,
      };
    });

    return {
      isCat: true,
      engine: 'on-device-clip',
      primaryMatch,
      alternatives,
      coatPattern: workerRes.coatPattern,
      eyeColor: workerRes.eyeColor,
      summaryNote: `${primaryMatch.coatLength} coat · ${workerRes.coatPattern} · ${workerRes.eyeColor} eyes`,
      analyzedAt: new Date().toISOString(),
    };
  } finally {
    if (onProgress) progressListeners.delete(onProgress);
  }
}

export async function analyzeCatPhoto(
  imageDataUrl: string,
  onProgress?: AnalysisProgressCallback,
): Promise<CatAnalysisResult> {
  onProgress?.('Checking CATscan vision engine…', 5);

  const cloudResult = await analyzeViaGeminiBff(imageDataUrl);
  if (cloudResult) {
    onProgress?.('Analysis complete!', 100);
    return cloudResult;
  }

  return analyzeViaOnDeviceClip(imageDataUrl, onProgress);
}
