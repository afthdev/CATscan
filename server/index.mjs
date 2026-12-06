import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Security rule: Servers MUST listen on 127.0.0.1 / localhost during testing and local execution.
const HOST = '127.0.0.1';
const PORT = Number(process.env.BFF_PORT || 8787);
const MAX_BODY_BYTES = 4_500_000; // ~4.5 MB JSON ceiling
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 24;

const ALLOWED_ORIGINS = new Set(
  [
    'http://127.0.0.1:5173',
    'http://localhost:5173',
    'http://127.0.0.1:4173',
    'http://localhost:4173',
    process.env.ALLOWED_ORIGIN,
  ].filter(Boolean),
);

// TODO(security): CATscan stores cat libraries locally in browser IndexedDB with zero user accounts.
// If multi-user cloud sync is added in the future, add OAuth2/OIDC or Argon2 authentication,
// __Host- HttpOnly SameSite session cookies with Synchronizer/Double-Submit CSRF tokens, MFA,
// leaked-password checks, parameterized DB queries over mTLS, and sandboxed malware/CDR scanning.

/**
 * Resolves GEMINI_API_KEY strictly server-side (environment -> optional gitignored local file).
 * Never falls back to a hardcoded literal key.
 */
function resolveGeminiApiKey() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0) {
    return process.env.GEMINI_API_KEY.trim();
  }
  const secretFile = path.join(__dirname, '..', '.gemini_api_key');
  if (fs.existsSync(secretFile)) {
    const fileKey = fs.readFileSync(secretFile, 'utf-8').trim();
    if (fileKey.length > 0) return fileKey;
  }
  return null;
}

const rateBuckets = new Map();

function checkRateLimit(clientKey) {
  const now = Date.now();
  const entry = rateBuckets.get(clientKey);
  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(clientKey, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function verifyImageMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

function setSecurityHeaders(req, res) {
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const origin = req.headers.origin;
  const sameHostHttps = req.headers.host ? `https://${req.headers.host}` : null;
  if (origin && (ALLOWED_ORIGINS.has(origin) || (sameHostHttps && origin === sameHostHttps))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
}

function sendJson(req, res, statusCode, payload) {
  setSecurityHeaders(req, res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(req.body ? JSON.parse(req.body) : {});
    } catch {
      return Promise.reject(Object.assign(new Error('Malformed JSON payload'), { statusCode: 400 }));
    }
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload exceeds size limit'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('Malformed JSON payload'), { statusCode: 400 }));
      }
    });

    req.on('error', () => {
      reject(Object.assign(new Error('Request stream failed'), { statusCode: 400 }));
    });
  });
}

async function callGeminiCatVision(apiKey, mimeType, base64Data) {
  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

  const systemPrompt = [
    'You are CATscan, a veterinary-grade feline breed and coat pattern specialist.',
    'Examine the image carefully:',
    '1. Determine whether a real cat (or clear photo/illustration of a cat) is present (`isCat`). If no cat is visible, set `isCat` to false and give a short playful `rejectionReason`.',
    '2. Identify the most accurate cat breed OR domestic cat coat type (for mixed/street cats, specify exact coat type like "Orange Tabby (Ginger)", "Tuxedo Cat (Bicolor)", "Calico Cat (Tricolor)", "Tortoiseshell (Tortie)", "Brown / Grey Tabby (Domestic)", "Black Cat / Bombay", "Cow Cat (Spotted Bicolor)", or purebred breed such as "British Shorthair", "Siamese", "Ragdoll", "Maine Coon", "Scottish Fold", "Bengal", "Persian", "Sphynx", "Russian Blue", "Abyssinian", "Norwegian Forest Cat", "Birman", "Exotic Shorthair", "American Shorthair", "Devon Rex", "Japanese Bobtail", "Munchkin").',
    '3. Provide confidence (0-100), up to 2 runner-up alternatives with realistic confidence scores, coatPattern, coatColor, eyeColor, origin, coatLength ("Short", "Medium", "Long", "Hairless", or "Curly"), 3 short temperament traits, a concise 1-2 sentence description, a 1-sentence funFact, and a brief visual observation summaryNote.',
    'Respond ONLY with valid JSON matching the requested schema.',
  ].join('\n');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Analyze this image for CATscan and return the structured JSON profile.' },
            { inlineData: { mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.15,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          required: ['isCat'],
          properties: {
            isCat: { type: 'BOOLEAN' },
            rejectionReason: { type: 'STRING' },
            coatPattern: { type: 'STRING' },
            coatColor: { type: 'STRING' },
            eyeColor: { type: 'STRING' },
            summaryNote: { type: 'STRING' },
            primaryMatch: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                category: { type: 'STRING' },
                confidence: { type: 'NUMBER' },
                origin: { type: 'STRING' },
                coatLength: { type: 'STRING' },
                temperament: { type: 'ARRAY', items: { type: 'STRING' } },
                description: { type: 'STRING' },
                funFact: { type: 'STRING' },
              },
            },
            alternatives: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' },
                  confidence: { type: 'NUMBER' },
                },
              },
            },
          },
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error('Upstream vision model returned a non-200 status');
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty vision response');
  }
  return JSON.parse(rawText);
}

export async function handleBffRequest(req, res) {
  const clientIp = req.socket?.remoteAddress || 'local';
  if (!checkRateLimit(clientIp)) {
    return sendJson(req, res, 429, { error: 'Too many scan requests. Please wait a moment.' });
  }

  if (req.method === 'OPTIONS') {
    setSecurityHeaders(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  // Allow-list strictly GET and POST
  if (req.method !== 'GET' && req.method !== 'POST') {
    return sendJson(req, res, 405, { error: 'Method not allowed.' });
  }

  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    const apiKey = resolveGeminiApiKey();
    return sendJson(req, res, 200, {
      ok: true,
      geminiConfigured: Boolean(apiKey),
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/analyze-cat') {
    const apiKey = resolveGeminiApiKey();
    if (!apiKey) {
      return sendJson(req, res, 503, {
        error: 'Cloud vision key is not configured; use on-device vision engine.',
        fallbackToOnDevice: true,
      });
    }

    try {
      const body = await readJsonBody(req);
      const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        imageDataUrl,
      );
      if (!match) {
        return sendJson(req, res, 400, { error: 'Invalid image payload format.' });
      }

      const base64Data = match[2];
      const binaryBuffer = Buffer.from(base64Data, 'base64');
      if (binaryBuffer.length === 0 || binaryBuffer.length > 3_500_000) {
        return sendJson(req, res, 413, { error: 'Image exceeds allowed size limit.' });
      }

      const verifiedMime = verifyImageMagicBytes(binaryBuffer);
      if (!verifiedMime) {
        return sendJson(req, res, 400, { error: 'Image failed binary header verification.' });
      }

      const visionJson = await callGeminiCatVision(apiKey, verifiedMime, base64Data);
      return sendJson(req, res, 200, { ok: true, result: visionJson });
    } catch (err) {
      const statusCode =
        err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
          ? err.statusCode
          : 502;
      return sendJson(req, res, statusCode, {
        error: statusCode < 500 ? 'Invalid scan request.' : 'Vision service unavailable.',
        fallbackToOnDevice: statusCode >= 500,
      });
    }
  }

  return sendJson(req, res, 404, { error: 'Not found.' });
}

export function createBffServer() {
  return http.createServer(handleBffRequest);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createBffServer();
  server.listen(PORT, HOST, () => {
    process.stdout.write(`CATscan BFF listening securely on http://${HOST}:${PORT}\n`);
  });
}
