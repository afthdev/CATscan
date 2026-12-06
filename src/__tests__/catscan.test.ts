import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { CAT_BREEDS, findBreedProfile } from '../data/catBreeds';
import {
  createLibrary,
  deleteCapturedCat,
  deleteLibrary,
  exportLibraryBackup,
  importLibraryBackup,
  listCapturedCats,
  listLibraries,
  resetDbConnectionForTests,
  saveCapturedCat,
  updateCapturedCat,
} from '../services/catLibraryDb';
import type { CapturedCat } from '../types/cat';
import {
  computeObjectFitCoverRect,
  detectImageMagicMime,
  isValidJpegOrPngDataUrl,
  sanitizeUserText,
} from '../utils/imageSecurity';
import { scoreAndCalibrateBreeds, type CoatLengthId, type CoatPatternId } from '../utils/breedScoring';
import { getMatchConfidenceInfo } from '../utils/matchConfidence';
import type http from 'node:http';
import { EventEmitter } from 'node:events';
import { handleBffRequest, verifyImageMagicBytes } from '../../server/index.mjs';

const VALID_TINY_JPEG_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

function makeSampleCat(overrides?: Partial<CapturedCat>): CapturedCat {
  return {
    id: `cat-${crypto.randomUUID()}`,
    nickname: 'Mochi',
    photoDataUrl: VALID_TINY_JPEG_DATA_URL,
    thumbnailDataUrl: VALID_TINY_JPEG_DATA_URL,
    libraryId: 'lib-street-cats',
    locationLabel: 'Kyoto',
    spotTag: 'Street',
    notes: 'Sunbathing on temple steps',
    isFavorite: false,
    capturedAt: '2026-12-06T04:00:00.000Z',
    analysis: {
      engine: 'on-device-clip',
      primaryMatch: {
        breedId: 'calico-cat',
        name: 'Calico Cat (Tricolor)',
        category: 'World Coat Type',
        confidence: 93,
        origin: 'Worldwide',
        coatLength: 'Short',
        temperament: ['Spunky', 'Loyal', 'Lucky'],
        description: 'Living patchwork quilt cat.',
        funFact: 'Nearly all calicos are female.',
        tone: 'peach',
      },
      alternatives: [],
    },
    ...overrides,
  };
}

describe('Image & Input Security Validation', () => {
  it('verifies binary magic headers for JPEG, PNG, and WebP and rejects HTML/SVG/scripts', () => {
    const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webpHeader = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    const disguisedScript = new TextEncoder().encode('<script>alert(1)</script>');

    expect(detectImageMagicMime(jpegHeader)).toBe('image/jpeg');
    expect(detectImageMagicMime(pngHeader)).toBe('image/png');
    expect(detectImageMagicMime(webpHeader)).toBe('image/webp');
    expect(detectImageMagicMime(disguisedScript)).toBeNull();

    expect(verifyImageMagicBytes(Buffer.from(jpegHeader))).toBe('image/jpeg');
    expect(verifyImageMagicBytes(Buffer.from(disguisedScript))).toBeNull();
  });

  it('strips control characters and enforces strict length limits', () => {
    const raw = '  Mochi\u0000\u0007 the Cat  ';
    expect(sanitizeUserText(raw, 10)).toBe('Mochi the ');
    expect(isValidJpegOrPngDataUrl('javascript:alert(1)')).toBe(false);
    expect(isValidJpegOrPngDataUrl(VALID_TINY_JPEG_DATA_URL)).toBe(true);
  });
});

describe('World Cat Breed & Coat Catalog', () => {
  it('covers 30+ purebred and world domestic cat profiles with accurate lookup', () => {
    expect(CAT_BREEDS.length).toBeGreaterThanOrEqual(30);
    expect(findBreedProfile('British Shorthair')?.id).toBe('british-shorthair');
    expect(findBreedProfile('Oyen')?.id).toBe('orange-tabby');
    expect(findBreedProfile('Mi-Ke Cat')?.id).toBe('japanese-bobtail');
    expect(findBreedProfile('Seal Point Siamese')?.id).toBe('siamese');
  });

  it('maps match percentages to clear high, medium, and low explanation tiers', () => {
    expect(getMatchConfidenceInfo(91).tier).toBe('high');
    expect(getMatchConfidenceInfo(60).tier).toBe('medium');
    expect(getMatchConfidenceInfo(32).tier).toBe('low');
  });

  it('calibrates clear CLIP breed matches above 75% and preserves probability sum', () => {
    const baseSims = CAT_BREEDS.map(() => 0.235);
    const siameseIdx = CAT_BREEDS.findIndex((b) => b.id === 'siamese');
    const birmanIdx = CAT_BREEDS.findIndex((b) => b.id === 'birman');
    baseSims[siameseIdx] = 0.298;
    baseSims[birmanIdx] = 0.281;

    const uniformLengths: Record<CoatLengthId, number> = {
      Short: 0.82,
      Long: 0.12,
      Hairless: 0.03,
      Curly: 0.03,
    };
    const colorpointPatterns: Record<CoatPatternId, number> = {
      solid: 0.05,
      tabby: 0.04,
      colorpoint: 0.78,
      bicolor: 0.05,
      calico: 0.03,
      spotted: 0.03,
      tortie: 0.02,
    };

    const ranked = scoreAndCalibrateBreeds({
      breeds: CAT_BREEDS,
      breedSimilarities: baseSims,
      catProb: 0.94,
      coatLengthProbs: uniformLengths,
      coatPatternProbs: colorpointPatterns,
    });

    expect(ranked[0].breedId).toBe('siamese');
    expect(ranked[0].confidence).toBeGreaterThanOrEqual(75);
    const totalProb = ranked.reduce((acc, r) => acc + r.rawProbability, 0);
    expect(totalProb).toBeCloseTo(1, 5);
  });

  it('scores ambiguous cousin ties in the Likely/Mix band and weak shots under 45%', () => {
    const tieSims = CAT_BREEDS.map(() => 0.245);
    const ragdollIdx = CAT_BREEDS.findIndex((b) => b.id === 'ragdoll');
    const birmanIdx = CAT_BREEDS.findIndex((b) => b.id === 'birman');
    tieSims[ragdollIdx] = 0.285;
    tieSims[birmanIdx] = 0.282;

    const longCoatLengths: Record<CoatLengthId, number> = {
      Short: 0.08,
      Long: 0.84,
      Hairless: 0.04,
      Curly: 0.04,
    };
    const colorpointPatterns: Record<CoatPatternId, number> = {
      solid: 0.05,
      tabby: 0.04,
      colorpoint: 0.76,
      bicolor: 0.08,
      calico: 0.03,
      spotted: 0.02,
      tortie: 0.02,
    };

    const tieRanked = scoreAndCalibrateBreeds({
      breeds: CAT_BREEDS,
      breedSimilarities: tieSims,
      catProb: 0.88,
      coatLengthProbs: longCoatLengths,
      coatPatternProbs: colorpointPatterns,
    });
    expect(tieRanked[0].confidence).toBeGreaterThanOrEqual(45);
    expect(tieRanked[0].confidence).toBeLessThan(75);

    const weakSims = CAT_BREEDS.map((_, idx) => (idx === 0 ? 0.251 : 0.244));
    const weakRanked = scoreAndCalibrateBreeds({
      breeds: CAT_BREEDS,
      breedSimilarities: weakSims,
      catProb: 0.45,
      coatLengthProbs: { Short: 0.26, Long: 0.26, Hairless: 0.24, Curly: 0.24 },
      coatPatternProbs: {
        solid: 0.16,
        tabby: 0.15,
        colorpoint: 0.14,
        bicolor: 0.14,
        calico: 0.14,
        spotted: 0.14,
        tortie: 0.13,
      },
    });
    expect(weakRanked[0].confidence).toBeLessThan(45);
  });

  it('computes object-fit cover crop rectangles accurately for camera viewfinder capture', () => {
    // 16:9 wide stream (1280x720) inside a 3:4 portrait viewfinder (360x480)
    const wideInPortrait = computeObjectFitCoverRect(1280, 720, 360, 480);
    expect(wideInPortrait).toEqual({ sx: 370, sy: 0, sw: 540, sh: 720 });

    // Tall stream (720x1280) inside a 4:3 viewfinder (400x300)
    const tallInLandscape = computeObjectFitCoverRect(720, 1280, 400, 300);
    expect(tallInLandscape).toEqual({ sx: 0, sy: 370, sw: 720, sh: 540 });
  });
});

describe('IndexedDB Cat Library & Collections Store', () => {
  afterEach(() => {
    resetDbConnectionForTests();
  });

  it('creates custom libraries, saves cats, updates favorites, and preserves cats when a folder is deleted', async () => {
    const initialLibs = await listLibraries();
    expect(initialLibs.length).toBeGreaterThanOrEqual(3);

    const customLib = await createLibrary({
      name: 'Istanbul Cats',
      icon: 'globe',
      tone: 'amber',
    });
    expect(customLib.name).toBe('Istanbul Cats');

    const saved = await saveCapturedCat(makeSampleCat({ libraryId: customLib.id }));
    expect(saved.nickname).toBe('Mochi');

    const updated = await updateCapturedCat(saved.id, { isFavorite: true, nickname: 'Yuzu' });
    expect(updated.isFavorite).toBe(true);
    expect(updated.nickname).toBe('Yuzu');

    // Deleting custom folder keeps the cat safely in 'all'
    await deleteLibrary(customLib.id);
    const catsAfterFolderDelete = await listCapturedCats();
    const preserved = catsAfterFolderDelete.find((c) => c.id === saved.id);
    expect(preserved?.libraryId).toBe('all');

    // Backup & Restore validation
    const backup = await exportLibraryBackup();
    expect(backup.app).toBe('CATscan');

    await deleteCapturedCat(saved.id);
    expect((await listCapturedCats()).find((c) => c.id === saved.id)).toBeUndefined();

    const restoredStats = await importLibraryBackup(JSON.stringify(backup));
    expect(restoredStats.catsCount).toBeGreaterThanOrEqual(1);
  });
});

describe('Secure BFF Server Posture', () => {
  function invokeHandler(method: string, url: string) {
    const req = Object.assign(new EventEmitter(), {
      method,
      url,
      headers: { origin: 'http://127.0.0.1:5173' },
      socket: { remoteAddress: '127.0.0.1' },
    }) as unknown as http.IncomingMessage;

    const headers = new Map<string, string>();
    let statusCode = 200;
    let bodyText = '';

    const res = {
      setHeader(k: string, v: string) {
        headers.set(k.toLowerCase(), v);
      },
      writeHead(code: number, extra?: Record<string, string>) {
        statusCode = code;
        if (extra) {
          for (const [k, v] of Object.entries(extra)) {
            headers.set(k.toLowerCase(), v);
          }
        }
      },
      end(chunk?: string) {
        if (chunk) bodyText += chunk;
      },
    } as unknown as http.ServerResponse;

    return handleBffRequest(req, res).then(() => ({ statusCode, headers, bodyText }));
  }

  it('enforces strict security headers, CORS allow-list, and HTTP method allow-list', async () => {
    const healthRes = await invokeHandler('GET', '/api/health');
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(healthRes.headers.get('x-frame-options')).toBe('DENY');
    expect(healthRes.headers.get('cache-control')).toBe('no-store');
    expect(healthRes.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:5173');

    const disallowedRes = await invokeHandler('DELETE', '/api/health');
    expect(disallowedRes.statusCode).toBe(405);
  });
});
