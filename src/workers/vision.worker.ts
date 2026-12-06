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
  { isCat: true, text: 'an illustration or clear picture of a cat' },
  { isCat: false, text: 'a photo of a dog, puppy, or canine' },
  { isCat: false, text: 'a photo of a person, human face, hand, or selfie without any cat' },
  { isCat: false, text: 'a photo of a room, desk, screen, food, cup, plant, or object with no cat' },
  { isCat: false, text: 'a photo of a street, car, building, sky, or landscape without animals' },
];

const COAT_PATTERNS = [
  { label: 'Solid Coat', text: 'a cat with solid single-color fur coat without stripes or spots' },
  { label: 'Striped Tabby', text: 'a tabby cat with classic or mackerel stripes and forehead M pattern' },
  { label: 'Colorpoint', text: 'a colorpoint cat with pale body and darker face mask, ears, and paws' },
  { label: 'Bicolor / Tuxedo', text: 'a two-tone bicolor cat with crisp white chest or white patches' },
  { label: 'Tricolor Calico', text: 'a calico cat with distinct white, orange, and black patches' },
  { label: 'Spotted / Rosetted', text: 'a spotted cat with leopard rosettes or distinct dark spots' },
  { label: 'Tortoiseshell', text: 'a mottled black and orange amber tortoiseshell cat' },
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
  eyeVectors: Float32Array[];
}

let processorPromise: Promise<Processor> | null = null;
let visionModelPromise: Promise<PreTrainedModel> | null = null;
let cachedEmbeddingsPromise: Promise<CachedEmbeddings> | null = null;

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

function softmaxWithScale(scores: number[], scale: number): number[] {
  const scaled = scores.map((s) => s * scale);
  const maxVal = Math.max(...scaled);
  const exps = scaled.map((v) => Math.exp(v - maxVal));
  const total = exps.reduce((acc, v) => acc + v, 0) || 1;
  return exps.map((v) => v / total);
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

        // Prompt ensembling per breed: combine concise breed template + detailed morphological prompt
        const primaryPrompts = CAT_BREEDS.map((b) => b.clipPrompt);
        const secondaryPrompts = CAT_BREEDS.map(
          (b) => `a clear close-up photo of a ${b.name} cat (${b.origin}), ${b.coatLength.toLowerCase()} fur`,
        );

        const primaryEncoded = await encodeTexts(primaryPrompts);
        const secondaryEncoded = await encodeTexts(secondaryPrompts);

        const breedVectors = CAT_BREEDS.map((_, idx) => {
          const p = primaryEncoded.vectors[idx];
          const s = secondaryEncoded.vectors[idx];
          const blended = new Float32Array(dim);
          for (let d = 0; d < dim; d++) {
            blended[d] = p[d] * 0.65 + s[d] * 0.35;
          }
          return l2Normalize(blended);
        });

        const coatRes = await encodeTexts(COAT_PATTERNS.map((c) => c.text));
        const eyeRes = await encodeTexts(EYE_COLORS.map((e) => e.text));

        postProgress('Cat Vision AI ready!', 100);

        return {
          dim,
          gatekeeperVectors: gateRes.vectors,
          breedVectors,
          coatVectors: coatRes.vectors,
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
  return { processor, visionModel, embeddings };
}

export interface WorkerAnalyzeResponse {
  isCat: boolean;
  catConfidence: number;
  rankedBreeds: Array<{ breedId: string; confidence: number }>;
  coatPattern: string;
  eyeColor: string;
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

async function analyzeDataUrl(imageDataUrl: string): Promise<WorkerAnalyzeResponse> {
  const { processor, visionModel, embeddings } = await ensureReady();

  const blob = dataUrlToBlob(imageDataUrl);
  const rawImage = await RawImage.fromBlob(blob);

  const imageInputs = await processor(rawImage);
  const visionOut = (await visionModel(imageInputs)) as {
    image_embeds: { data: Float32Array };
  };

  const imgVec = l2Normalize(visionOut.image_embeds.data);

  // 1. Cat Gatekeeper check
  const gateSimilarities = embeddings.gatekeeperVectors.map((tv) => dotProduct(imgVec, tv));
  const gateProbs = softmaxWithScale(gateSimilarities, 90);
  let catProb = 0;
  for (let i = 0; i < GATEKEEPER_LABELS.length; i++) {
    if (GATEKEEPER_LABELS[i].isCat) {
      catProb += gateProbs[i];
    }
  }

  if (catProb < 0.45) {
    return {
      isCat: false,
      catConfidence: Math.round(catProb * 100),
      rankedBreeds: [],
      coatPattern: '',
      eyeColor: '',
    };
  }

  // 2. 32-Breed & World Coat Type classification
  const breedSimilarities = embeddings.breedVectors.map((bv) => dotProduct(imgVec, bv));
  const breedProbs = softmaxWithScale(breedSimilarities, 68);

  const ranked = CAT_BREEDS.map((b, idx) => ({
    breedId: b.id,
    rawScore: breedProbs[idx],
  })).sort((a, b) => b.rawScore - a.rawScore);

  const topThree = ranked.slice(0, 3).map((item) => ({
    breedId: item.breedId,
    confidence: Math.max(1, Math.min(99, Math.round(item.rawScore * 100))),
  }));

  // 3. Auxiliary Coat & Eye Traits
  const coatSims = embeddings.coatVectors.map((cv) => dotProduct(imgVec, cv));
  const bestCoatIdx = coatSims.indexOf(Math.max(...coatSims));

  const eyeSims = embeddings.eyeVectors.map((ev) => dotProduct(imgVec, ev));
  const bestEyeIdx = eyeSims.indexOf(Math.max(...eyeSims));

  return {
    isCat: true,
    catConfidence: Math.round(catProb * 100),
    rankedBreeds: topThree,
    coatPattern: COAT_PATTERNS[bestCoatIdx]?.label ?? 'Classic Coat',
    eyeColor: EYE_COLORS[bestEyeIdx]?.label ?? 'Expressive',
  };
}

self.onmessage = async (event: MessageEvent) => {
  const msg = event.data as { id: string; type: 'warmup' | 'analyze'; imageDataUrl?: string };
  if (!msg || typeof msg.id !== 'string') return;

  try {
    if (msg.type === 'warmup') {
      await ensureReady();
      self.postMessage({ id: msg.id, type: 'warmup-complete' });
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
