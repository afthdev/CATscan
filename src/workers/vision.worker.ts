import {
  env,
  AutoTokenizer,
  AutoProcessor,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
  RawImage,
  type Processor,
  type PreTrainedModel,
} from '@huggingface/transformers';
import { CAT_BREEDS } from '../data/catBreeds';
import {
  scoreAndCalibrateBreeds,
  softmaxWithScale,
  type CoatLengthId,
  type CoatPatternId,
} from '../utils/breedScoring';

// Serve ONNX WebAssembly files strictly from same-origin /ort/ (no external script CDNs).
env.allowLocalModels = false;
if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.wasmPaths = '/ort/';
  env.backends.onnx.wasm.numThreads = 1;
}

const MODEL_ID = 'Xenova/clip-vit-base-patch32';

const GATEKEEPER_LABELS = [
  { isCat: true, text: 'a photo of a real cat, kitten, or feline face and fur' },
  { isCat: true, text: 'a close-up portrait or full-body photo of a domestic cat' },
  { isCat: true, text: 'a sleeping, sitting, or standing cat indoors or outdoors' },
  { isCat: true, text: 'an illustration or clear picture of a cat' },
  { isCat: false, text: 'a photo of a dog, puppy, or canine' },
  { isCat: false, text: 'a photo of a person, human face, hand, or selfie without any cat' },
  { isCat: false, text: 'a photo of a room, desk, screen, food, cup, plant, or object with no cat' },
  { isCat: false, text: 'a photo of a street, car, building, sky, or landscape without animals' },
];

const COAT_PATTERNS: Array<{ id: CoatPatternId; label: string; text: string }> = [
  { id: 'solid', label: 'Solid Coat', text: 'a cat with solid single-color fur coat without stripes or spots' },
  { id: 'tabby', label: 'Striped Tabby', text: 'a tabby cat with classic or mackerel stripes and forehead M pattern' },
  { id: 'colorpoint', label: 'Colorpoint', text: 'a colorpoint cat with pale body and darker face mask, ears, and paws' },
  { id: 'bicolor', label: 'Bicolor / Tuxedo', text: 'a two-tone bicolor cat with crisp white chest or white patches' },
  { id: 'calico', label: 'Tricolor Calico', text: 'a calico cat with distinct white, orange, and black patches' },
  { id: 'spotted', label: 'Spotted / Rosetted', text: 'a spotted cat with leopard rosettes or distinct dark spots' },
  { id: 'tortie', label: 'Tortoiseshell', text: 'a mottled black and orange amber tortoiseshell cat' },
];

const COAT_LENGTHS: Array<{ id: CoatLengthId; text: string }> = [
  { id: 'Short', text: 'a shorthaired cat with sleek close-lying short fur' },
  { id: 'Long', text: 'a fluffy longhaired cat with dense plush or flowing long fur and neck ruff' },
  { id: 'Hairless', text: 'a hairless cat with smooth or wrinkled bare skin and no fur' },
  { id: 'Curly', text: 'a rex cat with wavy rippled or curly short fur' },
];

const EYE_COLORS = [
  { label: 'Golden / Amber', text: 'a cat with warm golden, copper, or amber yellow eyes' },
  { label: 'Sapphire Blue', text: 'a cat with bright blue eyes' },
  { label: 'Emerald Green', text: 'a cat with green or hazel-green eyes' },
];

interface CachedEmbeddings {
  dim: number;
  gatekeeperVectors: Float32Array[];
  breedVectors: Float32Array[];
  coatVectors: Float32Array[];
  coatLengthVectors: Float32Array[];
  eyeVectors: Float32Array[];
}

let processorPromise: Promise<Processor> | null = null;
let visionModelPromise: Promise<PreTrainedModel> | null = null;
let cachedEmbeddingsPromise: Promise<CachedEmbeddings> | null = null;
let isModelReady = false;

function l2Normalize(vec: Float32Array): Float32Array {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq) || 1;
  const out = new Float32Array(vec.length);
  for (let i = 0; i < vec.length; i++) {
    out[i] = vec[i] / norm;
  }
  return out;
}

function dotProduct(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

function blendVectors(vectors: Float32Array[], weights: number[], dim: number): Float32Array {
  const blended = new Float32Array(dim);
  for (let i = 0; i < vectors.length; i++) {
    const vec = vectors[i];
    const w = weights[i] ?? 1;
    for (let d = 0; d < dim; d++) {
      blended[d] += vec[d] * w;
    }
  }
  return l2Normalize(blended);
}

function flipRawImageHorizontal(image: RawImage): RawImage {
  const { width, height, channels, data } = image;
  const flipped = new Uint8ClampedArray(data.length);
  const rowStride = width * channels;
  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowStride;
    for (let x = 0; x < width; x++) {
      const srcIdx = rowOffset + x * channels;
      const dstIdx = rowOffset + (width - 1 - x) * channels;
      for (let c = 0; c < channels; c++) {
        flipped[dstIdx + c] = data[srcIdx + c];
      }
    }
  }
  return new RawImage(flipped, width, height, channels);
}

function postProgress(stage: string, percent: number) {
  self.postMessage({
    type: 'progress',
    stage,
    percent: Math.max(0, Math.min(100, Math.round(percent))),
  });
}

async function ensureReady(): Promise<{
  processor: Processor;
  visionModel: PreTrainedModel;
  embeddings: CachedEmbeddings;
}> {
  if (!processorPromise || !visionModelPromise || !cachedEmbeddingsPromise) {
    const fileProgress = new Map<string, number>();
    const onProgress = (info: { status?: string; file?: string; progress?: number }) => {
      if (info.file && typeof info.progress === 'number') {
        fileProgress.set(info.file, info.progress);
        let sum = 0;
        for (const val of fileProgress.values()) sum += val;
        const avg = sum / Math.max(1, fileProgress.size);
        postProgress('Downloading cat vision AI weights (cached offline after first run)…', avg);
      }
    };

    postProgress('Waking up on-device Cat Vision AI…', 8);

    processorPromise = AutoProcessor.from_pretrained(MODEL_ID, {
      progress_callback: onProgress,
    });

    visionModelPromise = CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, {
      dtype: 'q8',
      progress_callback: onProgress,
    });

    cachedEmbeddingsPromise = (async () => {
      const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID, {
        progress_callback: onProgress,
      });
      const textModel = await CLIPTextModelWithProjection.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        progress_callback: onProgress,
      });

      try {
        postProgress('Calibrating 32 feline breed & coat signatures…', 90);

        const encodeTexts = async (texts: string[]): Promise<{ vectors: Float32Array[]; dim: number }> => {
          const inputs = tokenizer(texts, { padding: true, truncation: true });
          const output = (await textModel(inputs)) as {
            text_embeds: { data: Float32Array; dims: number[] };
          };
          const dim = output.text_embeds.dims[1];
          const raw = output.text_embeds.data;
          const vectors: Float32Array[] = [];
          for (let i = 0; i < texts.length; i++) {
            const slice = raw.slice(i * dim, (i + 1) * dim);
            vectors.push(l2Normalize(slice));
          }
          return { vectors, dim };
        };

        const gateRes = await encodeTexts(GATEKEEPER_LABELS.map((g) => g.text));
        const dim = gateRes.dim;

        // 4-template visual prompt ensembling per breed (pure visual descriptors)
        const promptTemplate1 = CAT_BREEDS.map((b) => b.clipPrompt);
        const promptTemplate2 = CAT_BREEDS.map(
          (b) => `a crisp close-up portrait of a ${b.name} cat focusing on its face, ears, and eyes`,
        );
        const promptTemplate3 = CAT_BREEDS.map(
          (b) => `a full-body photo of a ${b.name} cat showing its ${b.coatLength.toLowerCase()} coat and build`,
        );
        const promptTemplate4 = CAT_BREEDS.map((b) =>
          b.aliases.length > 0
            ? `a natural daylight photo of a ${b.aliases[0]} ${b.name} cat`
            : `a natural daylight photo of a ${b.name} cat`,
        );

        const [enc1, enc2, enc3, enc4] = await Promise.all([
          encodeTexts(promptTemplate1),
          encodeTexts(promptTemplate2),
          encodeTexts(promptTemplate3),
          encodeTexts(promptTemplate4),
        ]);

        const breedVectors = CAT_BREEDS.map((_, idx) =>
          blendVectors(
            [enc1.vectors[idx], enc2.vectors[idx], enc3.vectors[idx], enc4.vectors[idx]],
            [0.4, 0.25, 0.2, 0.15],
            dim,
          ),
        );

        const coatRes = await encodeTexts(COAT_PATTERNS.map((c) => c.text));
        const coatLenRes = await encodeTexts(COAT_LENGTHS.map((l) => l.text));
        const eyeRes = await encodeTexts(EYE_COLORS.map((e) => e.text));

        postProgress('Cat Vision AI ready!', 100);
        isModelReady = true;

        return {
          dim,
          gatekeeperVectors: gateRes.vectors,
          breedVectors,
          coatVectors: coatRes.vectors,
          coatLengthVectors: coatLenRes.vectors,
          eyeVectors: eyeRes.vectors,
        };
      } finally {
        // Free ~50 MB of mobile memory immediately once text vectors are cached
        await textModel.dispose();
      }
    })();
  }

  const [processor, visionModel, embeddings] = await Promise.all([
    processorPromise,
    visionModelPromise,
    cachedEmbeddingsPromise,
  ]);
  isModelReady = true;
  return { processor, visionModel, embeddings };
}

export interface WorkerAnalyzeResponse {
  isCat: boolean;
  catConfidence: number;
  rankedBreeds: Array<{ breedId: string; confidence: number }>;
  coatPattern: string;
  eyeColor: string;
}

export interface WorkerProbeResponse {
  isCat: boolean;
  catConfidence: number;
  topBreedId: string | null;
  topConfidence: number;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Invalid image data URL.');
  }
  const meta = dataUrl.slice(0, commaIdx);
  const mimeMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64$/.exec(meta);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binaryStr = atob(dataUrl.slice(commaIdx + 1));
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function encodeImageView(
  rawImage: RawImage,
  processor: Processor,
  visionModel: PreTrainedModel,
): Promise<Float32Array> {
  const imageInputs = await processor(rawImage);
  const visionOut = (await visionModel(imageInputs)) as {
    image_embeds: { data: Float32Array };
  };
  return l2Normalize(visionOut.image_embeds.data);
}

function scoreEmbedding(
  imgVec: Float32Array,
  embeddings: CachedEmbeddings,
): {
  isCat: boolean;
  catProb: number;
  ranked: Array<{ breedId: string; confidence: number }>;
  coatPattern: string;
  eyeColor: string;
} {
  // 1. Cat Gatekeeper check
  const gateSimilarities = embeddings.gatekeeperVectors.map((tv) => dotProduct(imgVec, tv));
  const gateProbs = softmaxWithScale(gateSimilarities, 95);
  let catProb = 0;
  for (let i = 0; i < GATEKEEPER_LABELS.length; i++) {
    if (GATEKEEPER_LABELS[i].isCat) {
      catProb += gateProbs[i];
    }
  }

  if (catProb < 0.42) {
    return {
      isCat: false,
      catProb,
      ranked: [],
      coatPattern: '',
      eyeColor: '',
    };
  }

  // 2. Auxiliary Visual Traits (Coat Pattern, Coat Length, Eye Color)
  const coatSims = embeddings.coatVectors.map((cv) => dotProduct(imgVec, cv));
  const coatProbsArr = softmaxWithScale(coatSims, 85);
  const coatPatternProbs = {} as Record<CoatPatternId, number>;
  let bestCoatIdx = 0;
  for (let i = 0; i < COAT_PATTERNS.length; i++) {
    coatPatternProbs[COAT_PATTERNS[i].id] = coatProbsArr[i];
    if (coatSims[i] > coatSims[bestCoatIdx]) bestCoatIdx = i;
  }

  const coatLenSims = embeddings.coatLengthVectors.map((lv) => dotProduct(imgVec, lv));
  const coatLenProbsArr = softmaxWithScale(coatLenSims, 85);
  const coatLengthProbs = {} as Record<CoatLengthId, number>;
  for (let i = 0; i < COAT_LENGTHS.length; i++) {
    coatLengthProbs[COAT_LENGTHS[i].id] = coatLenProbsArr[i];
  }

  const eyeSims = embeddings.eyeVectors.map((ev) => dotProduct(imgVec, ev));
  const bestEyeIdx = eyeSims.indexOf(Math.max(...eyeSims));

  // 3. Attribute-aware & calibrated 32-Breed scoring
  const breedSimilarities = embeddings.breedVectors.map((bv) => dotProduct(imgVec, bv));
  const ranked = scoreAndCalibrateBreeds({
    breeds: CAT_BREEDS,
    breedSimilarities,
    catProb,
    coatLengthProbs,
    coatPatternProbs,
  });

  return {
    isCat: true,
    catProb,
    ranked: ranked.slice(0, 3).map((r) => ({ breedId: r.breedId, confidence: r.confidence })),
    coatPattern: COAT_PATTERNS[bestCoatIdx]?.label ?? 'Classic Coat',
    eyeColor: EYE_COLORS[bestEyeIdx]?.label ?? 'Expressive',
  };
}

async function analyzeDataUrl(imageDataUrl: string): Promise<WorkerAnalyzeResponse> {
  const { processor, visionModel, embeddings } = await ensureReady();

  postProgress('Examining full cat frame…', 45);
  const blob = dataUrlToBlob(imageDataUrl);
  const fullImage = await RawImage.fromBlob(blob);

  // Multi-crop + horizontal flip Test-Time Augmentation (TTA)
  const viewVectors: Float32Array[] = [];
  const viewWeights: number[] = [];

  const fullVec = await encodeImageView(fullImage, processor, visionModel);
  viewVectors.push(fullVec);
  viewWeights.push(0.4);

  const minSide = Math.min(fullImage.width, fullImage.height);
  if (minSide >= 120) {
    postProgress('Zooming into whiskers, ears & fur detail…', 68);
    const cropSize = Math.round(minSide * 0.74);
    const centerCrop = await fullImage.clone().center_crop(cropSize, cropSize);
    const centerVec = await encodeImageView(centerCrop, processor, visionModel);
    viewVectors.push(centerVec);
    viewWeights.push(0.4);

    const flippedCenter = flipRawImageHorizontal(centerCrop);
    const flippedVec = await encodeImageView(flippedCenter, processor, visionModel);
    viewVectors.push(flippedVec);
    viewWeights.push(0.2);
  }

  postProgress('Matching 32 feline breed & coat signatures…', 88);
  const imgVec = blendVectors(viewVectors, viewWeights, embeddings.dim);
  const scored = scoreEmbedding(imgVec, embeddings);

  postProgress('Analysis complete!', 100);

  return {
    isCat: scored.isCat,
    catConfidence: Math.round(scored.catProb * 100),
    rankedBreeds: scored.ranked,
    coatPattern: scored.coatPattern,
    eyeColor: scored.eyeColor,
  };
}

async function probeDataUrl(imageDataUrl: string): Promise<WorkerProbeResponse> {
  if (!isModelReady) {
    return { isCat: false, catConfidence: 0, topBreedId: null, topConfidence: 0 };
  }
  const { processor, visionModel, embeddings } = await ensureReady();
  const blob = dataUrlToBlob(imageDataUrl);
  const rawImage = await RawImage.fromBlob(blob);
  const imgVec = await encodeImageView(rawImage, processor, visionModel);
  const scored = scoreEmbedding(imgVec, embeddings);

  return {
    isCat: scored.isCat,
    catConfidence: Math.round(scored.catProb * 100),
    topBreedId: scored.ranked[0]?.breedId ?? null,
    topConfidence: scored.ranked[0]?.confidence ?? 0,
  };
}

self.onmessage = async (event: MessageEvent) => {
  const msg = event.data as {
    id: string;
    type: 'warmup' | 'analyze' | 'probe';
    imageDataUrl?: string;
  };
  if (!msg || typeof msg.id !== 'string') return;

  try {
    if (msg.type === 'warmup') {
      await ensureReady();
      self.postMessage({ id: msg.id, type: 'warmup-complete' });
      return;
    }

    if (msg.type === 'probe' && typeof msg.imageDataUrl === 'string') {
      const probeResult = await probeDataUrl(msg.imageDataUrl);
      self.postMessage({ id: msg.id, type: 'probe-result', probeResult });
      return;
    }

    if (msg.type === 'analyze' && typeof msg.imageDataUrl === 'string') {
      const result = await analyzeDataUrl(msg.imageDataUrl);
      self.postMessage({ id: msg.id, type: 'result', result });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'On-device cat vision analysis failed.';
    self.postMessage({ id: msg.id, type: 'error', error: message });
  }
};
