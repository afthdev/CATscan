const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB max raw upload before canvas resize
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * Inspects binary magic bytes to verify an image buffer is genuinely JPEG, PNG, or WebP.
 * Prevents polyglot / disguised non-image uploads.
 */
export function detectImageMagicMime(bytes: Uint8Array): SupportedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export async function validateUploadedImageFile(file: File): Promise<SupportedImageMime> {
  if (file.size <= 0) {
    throw new Error('Selected photo is empty.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Photo is too large. Please pick an image under 8 MB.');
  }
  if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Unsupported file format. Please choose a JPEG, PNG, or WebP photo.');
  }

  const headerSlice = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const detectedMime = detectImageMagicMime(headerSlice);
  if (!detectedMime) {
    throw new Error('Invalid image file header. Please select a valid JPEG, PNG, or WebP photo.');
  }
  return detectedMime;
}

export interface NormalizedCatImages {
  photoDataUrl: string;
  thumbnailDataUrl: string;
}

/**
 * Re-encodes any image source through an offscreen canvas to strip EXIF/GPS metadata,
 * strip embedded scripts/chunks, and normalize resolution for AI analysis & IndexedDB storage.
 */
export async function normalizeImageFromFile(file: File): Promise<NormalizedCatImages> {
  await validateUploadedImageFile(file);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    return renderNormalizedPair(img);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function renderNormalizedPair(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
): NormalizedCatImages {
  const rawWidth =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const rawHeight =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

  if (!rawWidth || !rawHeight) {
    throw new Error('Camera frame is not ready yet. Give it a second and try again!');
  }

  const photoDataUrl = drawScaledJpeg(source, rawWidth, rawHeight, 960, 0.86);
  const thumbnailDataUrl = drawSquareThumbnailJpeg(source, rawWidth, rawHeight, 360, 0.8);
  return { photoDataUrl, thumbnailDataUrl };
}

function drawScaledJpeg(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxEdge: number,
  quality: number,
): string {
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas graphics context.');
  }
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

function drawSquareThumbnailJpeg(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  size: number,
  quality: number,
): string {
  const cropEdge = Math.min(srcW, srcH);
  const sx = Math.round((srcW - cropEdge) / 2);
  const sy = Math.round((srcH - cropEdge) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas graphics context.');
  }
  ctx.drawImage(source, sx, sy, cropEdge, cropEdge, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', quality);
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

/**
 * Sanitizes plain-text user fields (nickname, location, notes, library name)
 * by stripping control characters and enforcing length limits.
 */
export function sanitizeUserText(input: string, maxLength: number): string {
  const cleaned = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  return cleaned.slice(0, maxLength);
}

export function isValidJpegOrPngDataUrl(value: unknown, maxChars = 4_500_000): value is string {
  if (typeof value !== 'string' || value.length > maxChars) return false;
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}
