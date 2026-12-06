import type {
  BadgeTone,
  CapturedCat,
  CatLibraryFolder,
  LibraryBackupPayload,
} from '../types/cat';
import { isValidJpegOrPngDataUrl, sanitizeUserText } from '../utils/imageSecurity';

const DB_NAME = 'catscan-library-db';
const DB_VERSION = 1;
const STORE_CATS = 'cats';
const STORE_LIBRARIES = 'libraries';

const DEFAULT_LIBRARIES: CatLibraryFolder[] = [
  {
    id: 'lib-street-cats',
    name: 'Street Cats',
    icon: 'paw',
    tone: 'peach',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'lib-my-cats',
    name: 'My Cats',
    icon: 'heart',
    tone: 'berry',
    createdAt: '2026-01-01T00:00:01.000Z',
  },
  {
    id: 'lib-world-travels',
    name: 'World Travels',
    icon: 'globe',
    tone: 'sage',
    createdAt: '2026-01-01T00:00:02.000Z',
  },
];

let dbInstancePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbInstancePromise) return dbInstancePromise;

  dbInstancePromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_LIBRARIES)) {
        const libStore = db.createObjectStore(STORE_LIBRARIES, { keyPath: 'id' });
        for (const starter of DEFAULT_LIBRARIES) {
          libStore.put(starter);
        }
      }
      if (!db.objectStoreNames.contains(STORE_CATS)) {
        const catStore = db.createObjectStore(STORE_CATS, { keyPath: 'id' });
        catStore.createIndex('capturedAt', 'capturedAt', { unique: false });
        catStore.createIndex('libraryId', 'libraryId', { unique: false });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbInstancePromise = null;
      reject(new Error('Failed to open local cat library database.'));
    };
  });

  return dbInstancePromise;
}

export function resetDbConnectionForTests(): void {
  dbInstancePromise = null;
}

export async function listLibraries(): Promise<CatLibraryFolder[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_LIBRARIES, 'readonly');
    const req = tx.objectStore(STORE_LIBRARIES).getAll();
    req.onsuccess = () => {
      const items = (req.result as CatLibraryFolder[]) ?? [];
      items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      resolve(items);
    };
    req.onerror = () => reject(new Error('Could not read cat libraries.'));
  });
}

export async function createLibrary(input: {
  name: string;
  icon: CatLibraryFolder['icon'];
  tone: BadgeTone;
}): Promise<CatLibraryFolder> {
  const cleanName = sanitizeUserText(input.name, 32);
  if (!cleanName) {
    throw new Error('Please give your cat library a short name.');
  }

  const folder: CatLibraryFolder = {
    id: `lib-${crypto.randomUUID()}`,
    name: cleanName,
    icon: input.icon,
    tone: input.tone,
    createdAt: new Date().toISOString(),
  };

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_LIBRARIES, 'readwrite');
    tx.objectStore(STORE_LIBRARIES).put(folder);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error('Could not save new library.'));
  });

  return folder;
}

export async function deleteLibrary(libraryId: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_LIBRARIES, STORE_CATS], 'readwrite');
    tx.objectStore(STORE_LIBRARIES).delete(libraryId);

    // Reassign cats in this folder back to 'all' so zero photos are lost
    const catStore = tx.objectStore(STORE_CATS);
    const index = catStore.index('libraryId');
    const cursorReq = index.openCursor(IDBKeyRange.only(libraryId));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        const updated: CapturedCat = { ...(cursor.value as CapturedCat), libraryId: 'all' };
        cursor.update(updated);
        cursor.continue();
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error('Could not remove library.'));
  });
}

export async function listCapturedCats(): Promise<CapturedCat[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CATS, 'readonly');
    const req = tx.objectStore(STORE_CATS).getAll();
    req.onsuccess = () => {
      const items = (req.result as CapturedCat[]) ?? [];
      items.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
      resolve(items);
    };
    req.onerror = () => reject(new Error('Could not load saved cats.'));
  });
}

export async function saveCapturedCat(cat: CapturedCat): Promise<CapturedCat> {
  if (!isValidJpegOrPngDataUrl(cat.photoDataUrl) || !isValidJpegOrPngDataUrl(cat.thumbnailDataUrl)) {
    throw new Error('Invalid cat photo format.');
  }

  const sanitized: CapturedCat = {
    ...cat,
    nickname: sanitizeUserText(cat.nickname, 36) || cat.analysis.primaryMatch.name,
    locationLabel: sanitizeUserText(cat.locationLabel, 60),
    notes: sanitizeUserText(cat.notes, 280),
  };

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CATS, 'readwrite');
    tx.objectStore(STORE_CATS).put(sanitized);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error('Could not save cat to library.'));
  });

  return sanitized;
}

export async function updateCapturedCat(
  catId: string,
  patch: Partial<Pick<CapturedCat, 'nickname' | 'libraryId' | 'locationLabel' | 'spotTag' | 'notes' | 'isFavorite'>>,
): Promise<CapturedCat> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CATS, 'readwrite');
    const store = tx.objectStore(STORE_CATS);
    const getReq = store.get(catId);

    getReq.onsuccess = () => {
      const existing = getReq.result as CapturedCat | undefined;
      if (!existing) {
        reject(new Error('Cat entry not found.'));
        return;
      }

      const updated: CapturedCat = {
        ...existing,
        ...(patch.nickname !== undefined
          ? { nickname: sanitizeUserText(patch.nickname, 36) || existing.nickname }
          : {}),
        ...(patch.libraryId !== undefined ? { libraryId: sanitizeUserText(patch.libraryId, 64) || 'all' } : {}),
        ...(patch.locationLabel !== undefined
          ? { locationLabel: sanitizeUserText(patch.locationLabel, 60) }
          : {}),
        ...(patch.spotTag !== undefined ? { spotTag: patch.spotTag } : {}),
        ...(patch.notes !== undefined ? { notes: sanitizeUserText(patch.notes, 280) } : {}),
        ...(patch.isFavorite !== undefined ? { isFavorite: Boolean(patch.isFavorite) } : {}),
      };

      store.put(updated);
      tx.oncomplete = () => resolve(updated);
    };

    tx.onerror = () => reject(new Error('Could not update cat entry.'));
  });
}

export async function deleteCapturedCat(catId: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CATS, 'readwrite');
    tx.objectStore(STORE_CATS).delete(catId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error('Could not delete cat from library.'));
  });
}

export async function exportLibraryBackup(): Promise<LibraryBackupPayload> {
  const [libraries, cats] = await Promise.all([listLibraries(), listCapturedCats()]);
  return {
    app: 'CATscan',
    version: 1,
    exportedAt: new Date().toISOString(),
    libraries,
    cats,
  };
}

const VALID_ICONS = new Set<CatLibraryFolder['icon']>([
  'paw',
  'heart',
  'globe',
  'coffee',
  'home',
  'sparkles',
]);
const VALID_TONES = new Set<BadgeTone>(['peach', 'sage', 'amber', 'slate', 'lavender', 'berry']);
const VALID_SPOT_TAGS = new Set<CapturedCat['spotTag']>(['Street', 'Cat Cafe', 'Home', 'Park', 'Travel', '']);

export async function importLibraryBackup(rawJson: string): Promise<{ librariesCount: number; catsCount: number }> {
  if (rawJson.length > 50_000_000) {
    throw new Error('Backup file is too large.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Backup file is not valid JSON.');
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as { app?: unknown }).app !== 'CATscan' ||
    !Array.isArray((parsed as { libraries?: unknown }).libraries) ||
    !Array.isArray((parsed as { cats?: unknown }).cats)
  ) {
    throw new Error('This file is not a valid CATscan library backup.');
  }

  const data = parsed as LibraryBackupPayload;
  const safeLibraries: CatLibraryFolder[] = [];
  for (const lib of data.libraries.slice(0, 100)) {
    if (!lib || typeof lib.id !== 'string' || typeof lib.name !== 'string') continue;
    safeLibraries.push({
      id: sanitizeUserText(lib.id, 64),
      name: sanitizeUserText(lib.name, 32) || 'Collection',
      icon: VALID_ICONS.has(lib.icon) ? lib.icon : 'paw',
      tone: VALID_TONES.has(lib.tone) ? lib.tone : 'peach',
      createdAt: typeof lib.createdAt === 'string' ? sanitizeUserText(lib.createdAt, 40) : new Date().toISOString(),
    });
  }

  const safeCats: CapturedCat[] = [];
  for (const cat of data.cats.slice(0, 500)) {
    if (
      !cat ||
      typeof cat.id !== 'string' ||
      !isValidJpegOrPngDataUrl(cat.photoDataUrl) ||
      !isValidJpegOrPngDataUrl(cat.thumbnailDataUrl) ||
      !cat.analysis?.primaryMatch?.name
    ) {
      continue;
    }

    const pm = cat.analysis.primaryMatch;
    safeCats.push({
      id: sanitizeUserText(cat.id, 64),
      nickname: sanitizeUserText(cat.nickname || pm.name, 36),
      photoDataUrl: cat.photoDataUrl,
      thumbnailDataUrl: cat.thumbnailDataUrl,
      libraryId: sanitizeUserText(cat.libraryId || 'all', 64),
      locationLabel: sanitizeUserText(cat.locationLabel || '', 60),
      spotTag: VALID_SPOT_TAGS.has(cat.spotTag) ? cat.spotTag : '',
      notes: sanitizeUserText(cat.notes || '', 280),
      isFavorite: Boolean(cat.isFavorite),
      capturedAt:
        typeof cat.capturedAt === 'string' ? sanitizeUserText(cat.capturedAt, 40) : new Date().toISOString(),
      analysis: {
        engine: cat.analysis.engine === 'gemini-vision' ? 'gemini-vision' : 'on-device-clip',
        primaryMatch: {
          breedId: sanitizeUserText(pm.breedId || 'cat', 50),
          name: sanitizeUserText(pm.name, 60),
          category:
            pm.category === 'Purebred' || pm.category === 'Natural Breed'
              ? pm.category
              : 'World Coat Type',
          confidence: Math.max(1, Math.min(99, Math.round(Number(pm.confidence) || 80))),
          origin: sanitizeUserText(pm.origin || 'Worldwide', 60),
          coatLength: sanitizeUserText(pm.coatLength || 'Short', 30),
          temperament: Array.isArray(pm.temperament)
            ? pm.temperament.slice(0, 3).map((t) => sanitizeUserText(String(t), 24))
            : ['Curious', 'Sweet', 'Friendly'],
          description: sanitizeUserText(pm.description || '', 260),
          funFact: sanitizeUserText(pm.funFact || '', 220),
          tone: VALID_TONES.has(pm.tone) ? pm.tone : 'peach',
        },
        alternatives: Array.isArray(cat.analysis.alternatives)
          ? cat.analysis.alternatives.slice(0, 2).map((alt) => ({
              breedId: sanitizeUserText(alt.breedId || 'cat', 50),
              name: sanitizeUserText(alt.name || 'Domestic Cat', 60),
              category:
                alt.category === 'Purebred' || alt.category === 'Natural Breed'
                  ? alt.category
                  : 'World Coat Type',
              confidence: Math.max(1, Math.min(99, Math.round(Number(alt.confidence) || 10))),
              origin: sanitizeUserText(alt.origin || 'Worldwide', 60),
              coatLength: sanitizeUserText(alt.coatLength || 'Short', 30),
              temperament: ['Sweet', 'Curious', 'Calm'],
              description: sanitizeUserText(alt.description || '', 260),
              funFact: sanitizeUserText(alt.funFact || '', 220),
              tone: VALID_TONES.has(alt.tone) ? alt.tone : 'slate',
            }))
          : [],
        coatPattern: cat.analysis.coatPattern ? sanitizeUserText(cat.analysis.coatPattern, 40) : undefined,
        coatColor: cat.analysis.coatColor ? sanitizeUserText(cat.analysis.coatColor, 40) : undefined,
        eyeColor: cat.analysis.eyeColor ? sanitizeUserText(cat.analysis.eyeColor, 40) : undefined,
        summaryNote: cat.analysis.summaryNote ? sanitizeUserText(cat.analysis.summaryNote, 200) : undefined,
      },
    });
  }

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_LIBRARIES, STORE_CATS], 'readwrite');
    const libStore = tx.objectStore(STORE_LIBRARIES);
    const catStore = tx.objectStore(STORE_CATS);
    for (const lib of safeLibraries) libStore.put(lib);
    for (const cat of safeCats) catStore.put(cat);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error('Could not import backup into library.'));
  });

  return { librariesCount: safeLibraries.length, catsCount: safeCats.length };
}
