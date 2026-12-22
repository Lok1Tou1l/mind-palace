import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  deleteOfflineBundle,
  loadAllLocalBundles,
  loadOfflineBooks,
  loadOfflineBundle,
  saveOfflineBooks,
  saveOfflineBundle,
} from './offlineStore';
import {
  type Book,
  type BookBundle,
  type BookStatus,
  type Character,
  type CharacterRole,
  clampStr,
  countWords,
  LIMITS,
  makeId,
  type PlotAct,
  type PlotBeat,
  type PlotBeatType,
  type PlotStatus,
  type ReferenceItem,
  type ReferenceSection,
  type ReferenceType,
  type Scene,
  type SceneStatus,
  type WorldCategory,
  type WorldEntry,
} from '../types/models';

export const OFFLINE_UID = 'local_offline_user';

const SAMPLE_COVER = '/src/assets/images/cover_glass_archipelago_1797950793176.jpg';
const SAMPLE_WORLD_IMG = '/src/assets/images/world_basalt_citadel_1797950794145.jpg';
const SAMPLE_CHAR_MAREN = '/src/assets/images/char_maren_portrait_1797950795464.jpg';
const SAMPLE_CHAR_SOREN = '/src/assets/images/char_soren_portrait_1797950795413.jpg';

function isLocalOnly(uid: string): boolean {
  return uid === OFFLINE_UID;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

function sanitizeImages(urls: string[]): string[] {
  return urls
    .map((u) => (u ?? '').trim())
    .filter((u) => u.length > 0 && u.length <= LIMITS.url)
    .slice(0, LIMITS.maxImages);
}

/**
 * Runs a Firestore mutation without stalling the UI when the browser is offline.
 * Firestore's persistentLocalCache queues the write locally and syncs it automatically
 * upon reconnection.
 */
async function runWrite(promise: Promise<void>, op: OperationType, path: string): Promise<void> {
  if (isBrowserOffline()) {
    promise.catch((err) => {
      console.warn(`Queued offline write failed for ${path}:`, err);
    });
    return;
  }
  try {
    await promise;
  } catch (error) {
    handleFirestoreError(error, op, path);
  }
}

function sortBooks(items: Book[]): Book[] {
  return [...items].sort((a, b) => {
    const getMs = (ts?: unknown) => {
      if (!ts) return 0;
      if (typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
        return (ts as { toMillis: () => number }).toMillis();
      }
      if (typeof (ts as { _ms?: number })._ms === 'number') return (ts as { _ms: number })._ms;
      return 0;
    };
    return getMs(b.updatedAt) - getMs(a.updatedAt);
  });
}

// --- Books ---
export async function listBooks(uid: string): Promise<Book[]> {
  if (isLocalOnly(uid)) {
    return sortBooks(await loadOfflineBooks(uid));
  }

  const cached = await loadOfflineBooks(uid);
  if (isBrowserOffline() && cached.length > 0) {
    return sortBooks(cached);
  }

  const path = 'books';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const items = sortBooks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Book, 'id'>) })));
    await saveOfflineBooks(uid, items);
    return items;
  } catch (error) {
    if (cached.length > 0 || isBrowserOffline()) {
      return sortBooks(cached);
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBook(
  uid: string,
  input: {
    title: string;
    subtitle?: string;
    genre?: string;
    status?: BookStatus;
    logline?: string;
    themes?: string;
    coverUrl?: string;
    targetWords?: number;
  }
): Promise<Book> {
  const id = makeId('book');
  const path = `books/${id}`;
  const base: Book = {
    id,
    ownerId: uid,
    title: clampStr(input.title.trim() || 'Untitled Book', LIMITS.bookTitle),
    subtitle: clampStr((input.subtitle ?? '').trim(), LIMITS.bookSubtitle),
    genre: clampStr((input.genre ?? '').trim(), LIMITS.bookGenre),
    status: input.status ?? ('Concept' as BookStatus),
    logline: clampStr((input.logline ?? '').trim(), LIMITS.bookLogline),
    themes: clampStr((input.themes ?? '').trim(), LIMITS.bookThemes),
    coverUrl: clampStr((input.coverUrl ?? '').trim(), LIMITS.url),
    targetWords: Math.max(0, Math.min(LIMITS.targetWordsMax, Number(input.targetWords) || 60000)),
  };

  if (!isLocalOnly(uid)) {
    const payload = {
      ownerId: uid,
      title: base.title,
      subtitle: base.subtitle,
      genre: base.genre,
      status: base.status,
      logline: base.logline,
      themes: base.themes,
      coverUrl: base.coverUrl,
      targetWords: base.targetWords,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await runWrite(setDoc(doc(db, 'books', id), payload), OperationType.CREATE, path);
  }

  return base;
}

export async function updateBook(
  uid: string,
  bookId: string,
  patch: Partial<Pick<Book, 'title' | 'subtitle' | 'genre' | 'status' | 'logline' | 'themes' | 'coverUrl' | 'targetWords'>>
): Promise<void> {
  if (isLocalOnly(uid)) return;

  const path = `books/${bookId}`;
  const updateData: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) updateData.title = clampStr(patch.title.trim() || 'Untitled Book', LIMITS.bookTitle);
  if (patch.subtitle !== undefined) updateData.subtitle = clampStr(patch.subtitle, LIMITS.bookSubtitle);
  if (patch.genre !== undefined) updateData.genre = clampStr(patch.genre, LIMITS.bookGenre);
  if (patch.status !== undefined) updateData.status = patch.status;
  if (patch.logline !== undefined) updateData.logline = clampStr(patch.logline, LIMITS.bookLogline);
  if (patch.themes !== undefined) updateData.themes = clampStr(patch.themes, LIMITS.bookThemes);
  if (patch.coverUrl !== undefined) updateData.coverUrl = clampStr(patch.coverUrl.trim(), LIMITS.url);
  if (patch.targetWords !== undefined) {
    updateData.targetWords = Math.max(0, Math.min(LIMITS.targetWordsMax, Math.round(Number(patch.targetWords) || 0)));
  }
  await runWrite(updateDoc(doc(db, 'books', bookId), updateData), OperationType.UPDATE, path);
}

export async function deleteBookWithChildren(uid: string, bookId: string): Promise<void> {
  await deleteOfflineBundle(uid, bookId);
  if (isLocalOnly(uid)) return;

  const subcollections = ['world', 'characters', 'plot', 'scenes', 'references'] as const;
  const runDelete = async () => {
    for (const sub of subcollections) {
      const q = query(collection(db, 'books', bookId, sub), where('ownerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    await deleteDoc(doc(db, 'books', bookId));
  };

  await runWrite(runDelete(), OperationType.DELETE, `books/${bookId}`);
}

// --- Load Full Book Bundle ---
export async function loadBookBundle(uid: string, book: Book): Promise<BookBundle> {
  const bookId = book.id;
  const cached = await loadOfflineBundle(uid, bookId);

  if (isLocalOnly(uid)) {
    return (
      cached ?? {
        book,
        world: [],
        characters: [],
        plot: [],
        scenes: [],
        references: [],
      }
    );
  }

  if (isBrowserOffline() && cached) {
    return cached;
  }

  try {
    const [worldSnap, charSnap, plotSnap, sceneSnap, refSnap] = await Promise.all([
      getDocs(query(collection(db, 'books', bookId, 'world'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'books', bookId, 'characters'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'books', bookId, 'plot'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'books', bookId, 'scenes'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'books', bookId, 'references'), where('ownerId', '==', uid), limit(150))),
    ]);

    const world = worldSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WorldEntry, 'id'>) }))
      .sort((a, b) => a.title.localeCompare(b.title));
    const characters = charSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Character, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const plot = plotSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PlotBeat, 'id'>) }))
      .sort((a, b) => a.order - b.order);
    const scenes = sceneSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Scene, 'id'>) }))
      .sort((a, b) => a.order - b.order);
    const references = refSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ReferenceItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));

    const bundle: BookBundle = { book, world, characters, plot, scenes, references };
    await saveOfflineBundle(uid, bundle);
    return bundle;
  } catch (error) {
    if (cached) return cached;
    if (isBrowserOffline()) {
      return { book, world: [], characters: [], plot: [], scenes: [], references: [] };
    }
    handleFirestoreError(error, OperationType.LIST, `books/${bookId}`);
  }
}

// --- World Building ---
export async function createWorldEntry(
  uid: string,
  bookId: string,
  input: {
    title: string;
    category: WorldCategory;
    summary?: string;
    details?: string;
    notes?: string;
    imageUrls?: string[];
  }
): Promise<WorldEntry> {
  const id = makeId('world');
  const entry: WorldEntry = {
    id,
    ownerId: uid,
    bookId,
    title: clampStr(input.title.trim() || 'Untitled Entry', LIMITS.worldTitle),
    category: input.category,
    summary: clampStr(input.summary ?? '', LIMITS.worldSummary),
    details: clampStr(input.details ?? '', LIMITS.worldDetails),
    notes: clampStr(input.notes ?? '', LIMITS.worldNotes),
    imageUrls: sanitizeImages(input.imageUrls ?? []),
  };
  if (!isLocalOnly(uid)) {
    const path = `books/${bookId}/world/${id}`;
    await runWrite(
      setDoc(doc(db, 'books', bookId, 'world', id), {
        ownerId: uid,
        bookId,
        title: entry.title,
        category: entry.category,
        summary: entry.summary,
        details: entry.details,
        notes: entry.notes,
        imageUrls: entry.imageUrls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      OperationType.CREATE,
      path
    );
  }
  return entry;
}

export async function updateWorldEntry(
  uid: string,
  bookId: string,
  entryId: string,
  patch: Partial<Pick<WorldEntry, 'title' | 'category' | 'summary' | 'details' | 'notes' | 'imageUrls'>>
): Promise<void> {
  if (isLocalOnly(uid)) return;
  const path = `books/${bookId}/world/${entryId}`;
  const data: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) data.title = clampStr(patch.title.trim() || 'Untitled Entry', LIMITS.worldTitle);
  if (patch.category !== undefined) data.category = patch.category;
  if (patch.summary !== undefined) data.summary = clampStr(patch.summary, LIMITS.worldSummary);
  if (patch.details !== undefined) data.details = clampStr(patch.details, LIMITS.worldDetails);
  if (patch.notes !== undefined) data.notes = clampStr(patch.notes, LIMITS.worldNotes);
  if (patch.imageUrls !== undefined) data.imageUrls = sanitizeImages(patch.imageUrls);
  await runWrite(updateDoc(doc(db, 'books', bookId, 'world', entryId), data), OperationType.UPDATE, path);
}

export async function deleteWorldEntry(uid: string, bookId: string, entryId: string): Promise<void> {
  if (isLocalOnly(uid)) return;
  await runWrite(deleteDoc(doc(db, 'books', bookId, 'world', entryId)), OperationType.DELETE, `books/${bookId}/world/${entryId}`);
}

// --- Characters ---
export async function createCharacter(
  uid: string,
  bookId: string,
  input: {
    name: string;
    role: CharacterRole;
    ageOrigin?: string;
    archetype?: string;
    goal?: string;
    flaw?: string;
    appearance?: string;
    backstory?: string;
    relationships?: string;
    portraitUrl?: string;
    imageUrls?: string[];
  }
): Promise<Character> {
  const id = makeId('char');
  const char: Character = {
    id,
    ownerId: uid,
    bookId,
    name: clampStr(input.name.trim() || 'Untitled Character', LIMITS.charName),
    role: input.role,
    ageOrigin: clampStr(input.ageOrigin ?? '', LIMITS.charAgeOrigin),
    archetype: clampStr(input.archetype ?? '', LIMITS.charArchetype),
    goal: clampStr(input.goal ?? '', LIMITS.charGoal),
    flaw: clampStr(input.flaw ?? '', LIMITS.charFlaw),
    appearance: clampStr(input.appearance ?? '', LIMITS.charAppearance),
    backstory: clampStr(input.backstory ?? '', LIMITS.charBackstory),
    relationships: clampStr(input.relationships ?? '', LIMITS.charRelationships),
    portraitUrl: clampStr((input.portraitUrl ?? '').trim(), LIMITS.url),
    imageUrls: sanitizeImages(input.imageUrls ?? []),
  };
  if (!isLocalOnly(uid)) {
    const path = `books/${bookId}/characters/${id}`;
    await runWrite(
      setDoc(doc(db, 'books', bookId, 'characters', id), {
        ownerId: uid,
        bookId,
        name: char.name,
        role: char.role,
        ageOrigin: char.ageOrigin,
        archetype: char.archetype,
        goal: char.goal,
        flaw: char.flaw,
        appearance: char.appearance,
        backstory: char.backstory,
        relationships: char.relationships,
        portraitUrl: char.portraitUrl,
        imageUrls: char.imageUrls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      OperationType.CREATE,
      path
    );
  }
  return char;
}

export async function updateCharacter(
  uid: string,
  bookId: string,
  characterId: string,
  patch: Partial<
    Pick<
      Character,
      'name' | 'role' | 'ageOrigin' | 'archetype' | 'goal' | 'flaw' | 'appearance' | 'backstory' | 'relationships' | 'portraitUrl' | 'imageUrls'
    >
  >
): Promise<void> {
  if (isLocalOnly(uid)) return;
  const path = `books/${bookId}/characters/${characterId}`;
  const data: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) data.name = clampStr(patch.name.trim() || 'Untitled Character', LIMITS.charName);
  if (patch.role !== undefined) data.role = patch.role;
  if (patch.ageOrigin !== undefined) data.ageOrigin = clampStr(patch.ageOrigin, LIMITS.charAgeOrigin);
  if (patch.archetype !== undefined) data.archetype = clampStr(patch.archetype, LIMITS.charArchetype);
  if (patch.goal !== undefined) data.goal = clampStr(patch.goal, LIMITS.charGoal);
  if (patch.flaw !== undefined) data.flaw = clampStr(patch.flaw, LIMITS.charFlaw);
  if (patch.appearance !== undefined) data.appearance = clampStr(patch.appearance, LIMITS.charAppearance);
  if (patch.backstory !== undefined) data.backstory = clampStr(patch.backstory, LIMITS.charBackstory);
  if (patch.relationships !== undefined) data.relationships = clampStr(patch.relationships, LIMITS.charRelationships);
  if (patch.portraitUrl !== undefined) data.portraitUrl = clampStr(patch.portraitUrl.trim(), LIMITS.url);
  if (patch.imageUrls !== undefined) data.imageUrls = sanitizeImages(patch.imageUrls);
  await runWrite(updateDoc(doc(db, 'books', bookId, 'characters', characterId), data), OperationType.UPDATE, path);
}

export async function deleteCharacter(uid: string, bookId: string, characterId: string): Promise<void> {
  if (isLocalOnly(uid)) return;
  await runWrite(deleteDoc(doc(db, 'books', bookId, 'characters', characterId)), OperationType.DELETE, `books/${bookId}/characters/${characterId}`);
}

// --- Plot Beats ---
export async function createPlotBeat(
  uid: string,
  bookId: string,
  input: {
    act: PlotAct;
    beatType: PlotBeatType;
    order: number;
    title: string;
    status?: PlotStatus;
    summary?: string;
    notes?: string;
    imageUrls?: string[];
  }
): Promise<PlotBeat> {
  const id = makeId('plot');
  const beat: PlotBeat = {
    id,
    ownerId: uid,
    bookId,
    act: input.act,
    beatType: input.beatType,
    order: Math.max(0, Math.min(10000, Math.round(input.order))),
    title: clampStr(input.title.trim() || 'Untitled Beat', LIMITS.plotTitle),
    status: input.status ?? ('Outline' as PlotStatus),
    summary: clampStr(input.summary ?? '', LIMITS.plotSummary),
    notes: clampStr(input.notes ?? '', LIMITS.plotNotes),
    imageUrls: sanitizeImages(input.imageUrls ?? []),
  };
  if (!isLocalOnly(uid)) {
    const path = `books/${bookId}/plot/${id}`;
    await runWrite(
      setDoc(doc(db, 'books', bookId, 'plot', id), {
        ownerId: uid,
        bookId,
        act: beat.act,
        beatType: beat.beatType,
        order: beat.order,
        title: beat.title,
        status: beat.status,
        summary: beat.summary,
        notes: beat.notes,
        imageUrls: beat.imageUrls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      OperationType.CREATE,
      path
    );
  }
  return beat;
}

export async function updatePlotBeat(
  uid: string,
  bookId: string,
  beatId: string,
  patch: Partial<Pick<PlotBeat, 'act' | 'beatType' | 'order' | 'title' | 'status' | 'summary' | 'notes' | 'imageUrls'>>
): Promise<void> {
  if (isLocalOnly(uid)) return;
  const path = `books/${bookId}/plot/${beatId}`;
  const data: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.act !== undefined) data.act = patch.act;
  if (patch.beatType !== undefined) data.beatType = patch.beatType;
  if (patch.order !== undefined) data.order = Math.max(0, Math.min(10000, Math.round(patch.order)));
  if (patch.title !== undefined) data.title = clampStr(patch.title.trim() || 'Untitled Beat', LIMITS.plotTitle);
  if (patch.status !== undefined) data.status = patch.status;
  if (patch.summary !== undefined) data.summary = clampStr(patch.summary, LIMITS.plotSummary);
  if (patch.notes !== undefined) data.notes = clampStr(patch.notes, LIMITS.plotNotes);
  if (patch.imageUrls !== undefined) data.imageUrls = sanitizeImages(patch.imageUrls);
  await runWrite(updateDoc(doc(db, 'books', bookId, 'plot', beatId), data), OperationType.UPDATE, path);
}

export async function deletePlotBeat(uid: string, bookId: string, beatId: string): Promise<void> {
  if (isLocalOnly(uid)) return;
  await runWrite(deleteDoc(doc(db, 'books', bookId, 'plot', beatId)), OperationType.DELETE, `books/${bookId}/plot/${beatId}`);
}

// --- Scenes ---
export async function createScene(
  uid: string,
  bookId: string,
  input: {
    order: number;
    chapter?: string;
    title: string;
    povCharacterId?: string;
    povName?: string;
    setting?: string;
    status?: SceneStatus;
    synopsis?: string;
    content?: string;
    imageUrls?: string[];
  }
): Promise<Scene> {
  const id = makeId('scene');
  const content = clampStr(input.content ?? '', LIMITS.sceneContent);
  const scene: Scene = {
    id,
    ownerId: uid,
    bookId,
    order: Math.max(0, Math.min(10000, Math.round(input.order))),
    chapter: clampStr(input.chapter ?? 'Chapter 1', LIMITS.sceneChapter),
    title: clampStr(input.title.trim() || 'Untitled Scene', LIMITS.sceneTitle),
    povCharacterId: clampStr(input.povCharacterId ?? '', LIMITS.idMax),
    povName: clampStr(input.povName ?? '', LIMITS.scenePovName),
    setting: clampStr(input.setting ?? '', LIMITS.sceneSetting),
    status: input.status ?? ('Idea' as SceneStatus),
    synopsis: clampStr(input.synopsis ?? '', LIMITS.sceneSynopsis),
    content,
    wordCount: Math.min(LIMITS.sceneWordCountMax, countWords(content)),
    imageUrls: sanitizeImages(input.imageUrls ?? []),
  };
  if (!isLocalOnly(uid)) {
    const path = `books/${bookId}/scenes/${id}`;
    await runWrite(
      setDoc(doc(db, 'books', bookId, 'scenes', id), {
        ownerId: uid,
        bookId,
        order: scene.order,
        chapter: scene.chapter,
        title: scene.title,
        povCharacterId: scene.povCharacterId,
        povName: scene.povName,
        setting: scene.setting,
        status: scene.status,
        synopsis: scene.synopsis,
        content: scene.content,
        wordCount: scene.wordCount,
        imageUrls: scene.imageUrls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      OperationType.CREATE,
      path
    );
  }
  return scene;
}

export async function updateScene(
  uid: string,
  bookId: string,
  sceneId: string,
  patch: Partial<
    Pick<
      Scene,
      'order' | 'chapter' | 'title' | 'povCharacterId' | 'povName' | 'setting' | 'status' | 'synopsis' | 'content' | 'wordCount' | 'imageUrls'
    >
  >
): Promise<void> {
  if (isLocalOnly(uid)) return;
  const path = `books/${bookId}/scenes/${sceneId}`;
  const data: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.order !== undefined) data.order = Math.max(0, Math.min(10000, Math.round(patch.order)));
  if (patch.chapter !== undefined) data.chapter = clampStr(patch.chapter, LIMITS.sceneChapter);
  if (patch.title !== undefined) data.title = clampStr(patch.title.trim() || 'Untitled Scene', LIMITS.sceneTitle);
  if (patch.povCharacterId !== undefined) data.povCharacterId = clampStr(patch.povCharacterId, LIMITS.idMax);
  if (patch.povName !== undefined) data.povName = clampStr(patch.povName, LIMITS.scenePovName);
  if (patch.setting !== undefined) data.setting = clampStr(patch.setting, LIMITS.sceneSetting);
  if (patch.status !== undefined) data.status = patch.status;
  if (patch.synopsis !== undefined) data.synopsis = clampStr(patch.synopsis, LIMITS.sceneSynopsis);
  if (patch.content !== undefined) {
    const clamped = clampStr(patch.content, LIMITS.sceneContent);
    data.content = clamped;
    data.wordCount = Math.min(LIMITS.sceneWordCountMax, countWords(clamped));
  } else if (patch.wordCount !== undefined) {
    data.wordCount = Math.max(0, Math.min(LIMITS.sceneWordCountMax, Math.round(patch.wordCount)));
  }
  if (patch.imageUrls !== undefined) data.imageUrls = sanitizeImages(patch.imageUrls);
  await runWrite(updateDoc(doc(db, 'books', bookId, 'scenes', sceneId), data), OperationType.UPDATE, path);
}

export async function deleteScene(uid: string, bookId: string, sceneId: string): Promise<void> {
  if (isLocalOnly(uid)) return;
  await runWrite(deleteDoc(doc(db, 'books', bookId, 'scenes', sceneId)), OperationType.DELETE, `books/${bookId}/scenes/${sceneId}`);
}

// --- References ---
export async function createReference(
  uid: string,
  bookId: string,
  input: {
    title: string;
    refType: ReferenceType;
    targetSection: ReferenceSection;
    targetId?: string;
    url?: string;
    notes?: string;
  }
): Promise<ReferenceItem> {
  const id = makeId('ref');
  const refItem: ReferenceItem = {
    id,
    ownerId: uid,
    bookId,
    title: clampStr(input.title.trim() || 'Untitled Reference', LIMITS.refTitle),
    refType: input.refType,
    targetSection: input.targetSection,
    targetId: clampStr(input.targetId ?? '', LIMITS.idMax),
    url: clampStr((input.url ?? '').trim(), LIMITS.refUrl),
    notes: clampStr(input.notes ?? '', LIMITS.refNotes),
  };
  if (!isLocalOnly(uid)) {
    const path = `books/${bookId}/references/${id}`;
    await runWrite(
      setDoc(doc(db, 'books', bookId, 'references', id), {
        ownerId: uid,
        bookId,
        title: refItem.title,
        refType: refItem.refType,
        targetSection: refItem.targetSection,
        targetId: refItem.targetId,
        url: refItem.url,
        notes: refItem.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      OperationType.CREATE,
      path
    );
  }
  return refItem;
}

export async function deleteReference(uid: string, bookId: string, refId: string): Promise<void> {
  if (isLocalOnly(uid)) return;
  await runWrite(deleteDoc(doc(db, 'books', bookId, 'references', refId)), OperationType.DELETE, `books/${bookId}/references/${refId}`);
}

// --- Explicit Sample Book Seeder ---
export async function seedSampleBook(uid: string): Promise<BookBundle> {
  const book = await createBook(uid, {
    title: 'The Salt Observatory',
    subtitle: 'A Novel of Tidal Memory & Forgotten Maps',
    genre: 'Literary Speculative',
    status: 'Outlining',
    logline:
      'When a coastal archivist discovers brass tide-charts predicting vanished islands, she enlists a disgraced cartographer to trace a lost sea-wall settlement before the autumn equinox submerges its archive.',
    themes: 'Memory vs. erosion, quiet ambition, institutional silence, stewardship',
    coverUrl: SAMPLE_COVER,
    targetWords: 78000,
  });

  const bookId = book.id;
  const w1Id = makeId('world');
  const w2Id = makeId('world');
  const c1Id = makeId('char');
  const c2Id = makeId('char');
  const p1Id = makeId('plot');
  const p2Id = makeId('plot');
  const p3Id = makeId('plot');
  const s1Id = makeId('scene');
  const s2Id = makeId('scene');
  const r1Id = makeId('ref');
  const r2Id = makeId('ref');

  const s1Content = `The brass pendulum inside the tide drum had stopped forty years before Maren arrived, yet the room still kept a slow mechanical rhythm. Every twelve seconds the sea drove a pocket of cold air up the drainage shaft, rattling the loose pane behind the chart table.

She laid her linen gloves beside the ledger and penciled the final serial number onto the inventory sheet. Twenty-four cabinets cataloged. Twenty-four cabinets accounted for. All that remained was to sign the decommissioning seal and catch the evening launch back to the mainland.

When she pressed her palm against the base of Cabinet Nine to steady the folding ladder, the oak panel gave half an inch. Not a latch—just warped timber shifting away from salt damp. Behind it rested a matte copper cylinder, green at the collar, no heavier than a loaf of winter bread.`;

  const s2Content = `Soren did not look up from the engine housing when she walked down the wet concrete pier. Rain gathered in the seam of his collar and fell steadily onto a grease-stained wrench.

"The ministry sent a launch already," he said.

"They sent a ferry clerk with a rubber stamp," Maren replied, stopping two paces from the mooring cleat. "I brought the 1933 depth sheet."`;

  const world: WorldEntry[] = [
    {
      id: w1Id,
      ownerId: uid,
      bookId,
      title: 'Kaldor Basalt Observatory',
      category: 'Locations',
      summary: 'A brutalist stone tide-station and harbor wall bolted into the northern slate cliffs.',
      details: 'Founded: 1894\nElevation: 42m above mean tide\nAccess: Single causeway flooded twice daily\nKey feature: Brass harmonic tide drum',
      notes:
        'Built to chart anomalous drift currents across the outer sea stacks. Its lower vaults sit beneath the high-water mark, humming softly whenever low-pressure fronts roll in from the shelf.\n\nMost of the original logbooks were moved inland in 1962, though local boatmen claim the cellar annex still holds slate etchings of three islands struck from official maritime atlases.',
      imageUrls: [SAMPLE_WORLD_IMG],
    },
    {
      id: w2Id,
      ownerId: uid,
      bookId,
      title: 'The Harmonic Tide Index',
      category: 'History & Lore',
      summary: 'A forgotten reckoning system linking barometric pressure, sea-fog density, and vanished skerries.',
      details: 'Era: Late Maritime Survey (1898–1934)\nStatus: Discontinued & sealed\nCustodians: Third Coastal Commission',
      notes:
        'Unlike standard admiralty tables, the Harmonic Index measured recurring pockets of dead water where compass bearings drifted east by four degrees. Surveyors were ordered to redact the appendices after a supply schooner disappeared during the equinox of 1933.',
      imageUrls: [],
    },
  ];

  const characters: Character[] = [
    {
      id: c1Id,
      ownerId: uid,
      bookId,
      name: 'Maren Halvorsen',
      role: 'Protagonist',
      ageOrigin: '34 · Bergen & Kaldor Station',
      archetype: 'The Reluctant Archivist',
      goal: 'Authenticate the missing 1933 survey plates before the coastal station is decommissioned.',
      flaw: 'Withholds trust until evidence is absolute, isolating her from the only allies who know the water.',
      appearance: 'Dark hair loosely pinned back, charcoal merino turtleneck, ink stains across her left thumb knuckle, carries a weathered linen field ledger.',
      backstory:
        'Trained as a hydrographic archivist, Maren spent seven quiet years digitizing harbor records after her father—a former lighthouse engineer—left his coastal post without explanation. Accepting the decommissioning survey at Kaldor was meant to be a clean closure.',
      relationships: 'Soren Lind (guarded alliance, later mentor-turned-rival on whether to publish the maps).\nDirector Nygard (former supervisor pressing her to certify the archive as empty).',
      portraitUrl: SAMPLE_CHAR_MAREN,
      imageUrls: [],
    },
    {
      id: c2Id,
      ownerId: uid,
      bookId,
      name: 'Soren Lind',
      role: 'Supporting',
      ageOrigin: '46 · Outer Archipelago',
      archetype: 'The Disgraced Cartographer',
      goal: 'Prove his contested soundings were accurate while keeping the outer reef sheltered from salvage crews.',
      flaw: 'Stubborn nostalgia; prefers guarding a secret ruin over letting anyone revise his version of the past.',
      appearance: 'Short graying beard, slate-navy linen jacket, salt-worn brass dividers kept inside his breast pocket.',
      backstory:
        'Dismissed from the maritime board ten years ago for submitting soundings that contradicted satellite bathymetry. Now pilots a small steel launch between the stacks and quietly maintains the breakwater steps.',
      relationships: 'Maren Halvorsen (initially suspicious of her ministry credentials, softens once she spots the watermark on plate IV).',
      portraitUrl: SAMPLE_CHAR_SOREN,
      imageUrls: [],
    },
  ];

  const plot: PlotBeat[] = [
    {
      id: p1Id,
      ownerId: uid,
      bookId,
      act: 'Act I',
      beatType: 'Inciting Incident',
      order: 0,
      title: 'Plate IV Behind the Lead Cabinet',
      status: 'Outline',
      summary: 'During the final inventory at Kaldor Observatory, Maren uncovers a sealed copper map tube omitted from the ministry ledger.',
      notes: 'The etching shows a curved harbor basin centered on coordinates currently marked as open water.',
      imageUrls: [],
    },
    {
      id: p2Id,
      ownerId: uid,
      bookId,
      act: 'Act II',
      beatType: 'Midpoint',
      order: 1,
      title: 'First Crossing at Slack Water',
      status: 'Idea',
      summary: 'Soren agrees to run Maren out to the basalt stacks during the lowest neap tide of the decade.',
      notes: 'They discover iron mooring rings driven horizontally into rock five fathoms above the ancient shelf line—evidence that the observatory logs recorded real landfall.',
      imageUrls: [],
    },
    {
      id: p3Id,
      ownerId: uid,
      bookId,
      act: 'Act III',
      beatType: 'Climax',
      order: 2,
      title: 'Equinox Surge in the Lower Vault',
      status: 'Idea',
      summary: 'With the autumn storm arriving six hours ahead of forecast, Maren must choose which ledger plates to carry out before the seawall floods.',
      notes: 'The climax hinges on preservation vs. human safety—echoing her father’s final entry.',
      imageUrls: [],
    },
  ];

  const scenes: Scene[] = [
    {
      id: s1Id,
      ownerId: uid,
      bookId,
      order: 0,
      chapter: 'Chapter 1',
      title: 'The Quiet Tide Drum',
      povCharacterId: c1Id,
      povName: 'Maren Halvorsen',
      setting: 'Kaldor Basalt Observatory — Upper Chart Room',
      status: 'Drafted',
      synopsis: 'Maren completes the final inventory on a foggy afternoon and accidentally discovers the hidden copper map tube behind Cabinet Nine.',
      content: s1Content,
      wordCount: countWords(s1Content),
      imageUrls: [SAMPLE_WORLD_IMG],
    },
    {
      id: s2Id,
      ownerId: uid,
      bookId,
      order: 1,
      chapter: 'Chapter 2',
      title: 'Conversation on the Seawall',
      povCharacterId: c1Id,
      povName: 'Maren Halvorsen',
      setting: 'Harbor Seawall, Low Tide',
      status: 'Drafted',
      synopsis: 'Maren confronts Soren at the breakwater and persuades him to inspect the 1933 survey rubbing.',
      content: s2Content,
      wordCount: countWords(s2Content),
      imageUrls: [],
    },
  ];

  const references: ReferenceItem[] = [
    {
      id: r1Id,
      ownerId: uid,
      bookId,
      title: 'On Tide-Predicting Machines (1876)',
      refType: 'Book',
      targetSection: 'World',
      targetId: w2Id,
      url: '',
      notes: 'Historical inspiration for Lord Kelvin’s brass harmonic analyzers and analog tidal prediction drums.',
    },
    {
      id: r2Id,
      ownerId: uid,
      bookId,
      title: 'Atmosphere Note — Coastal Brutalism',
      refType: 'Quote',
      targetSection: 'General',
      targetId: '',
      url: '',
      notes: '"The sea does not erase masonry abruptly; it teaches it to hold the silence of salt."',
    },
  ];

  if (!isLocalOnly(uid)) {
    const now = serverTimestamp();
    const batch = writeBatch(db);
    world.forEach((w) => batch.set(doc(db, 'books', bookId, 'world', w.id), { ...w, createdAt: now, updatedAt: now }));
    characters.forEach((c) => batch.set(doc(db, 'books', bookId, 'characters', c.id), { ...c, createdAt: now, updatedAt: now }));
    plot.forEach((p) => batch.set(doc(db, 'books', bookId, 'plot', p.id), { ...p, createdAt: now, updatedAt: now }));
    scenes.forEach((s) => batch.set(doc(db, 'books', bookId, 'scenes', s.id), { ...s, createdAt: now, updatedAt: now }));
    references.forEach((r) => batch.set(doc(db, 'books', bookId, 'references', r.id), { ...r, createdAt: now, updatedAt: now }));
    await runWrite(batch.commit(), OperationType.WRITE, `books/${bookId}`);
  }

  const bundle: BookBundle = { book, world, characters, plot, scenes, references };
  await saveOfflineBundle(uid, bundle);
  return bundle;
}

// --- Upload Offline-Only Books into Cloud Account ---
export async function syncLocalBooksToCloud(targetUid: string): Promise<number> {
  if (isLocalOnly(targetUid) || isBrowserOffline()) return 0;
  const localBooks = await loadOfflineBooks(OFFLINE_UID);
  if (localBooks.length === 0) return 0;

  const localBundles = await loadAllLocalBundles(OFFLINE_UID);
  let migrated = 0;

  for (const lb of localBooks) {
    const existingBundle = localBundles.find((b) => b.book.id === lb.id);
    const createdBook = await createBook(targetUid, {
      title: lb.title,
      subtitle: lb.subtitle,
      genre: lb.genre,
      status: lb.status,
      logline: lb.logline,
      themes: lb.themes,
      coverUrl: lb.coverUrl,
      targetWords: lb.targetWords,
    });

    if (existingBundle) {
      const now = serverTimestamp();
      const batch = writeBatch(db);
      const bookId = createdBook.id;
      existingBundle.world.forEach((w) => {
        const id = makeId('world');
        batch.set(doc(db, 'books', bookId, 'world', id), {
          ownerId: targetUid, bookId, title: w.title, category: w.category, summary: w.summary, details: w.details, notes: w.notes, imageUrls: sanitizeImages(w.imageUrls), createdAt: now, updatedAt: now,
        });
      });
      existingBundle.characters.forEach((c) => {
        const id = makeId('char');
        batch.set(doc(db, 'books', bookId, 'characters', id), {
          ownerId: targetUid, bookId, name: c.name, role: c.role, ageOrigin: c.ageOrigin, archetype: c.archetype, goal: c.goal, flaw: c.flaw, appearance: c.appearance, backstory: c.backstory, relationships: c.relationships, portraitUrl: c.portraitUrl, imageUrls: sanitizeImages(c.imageUrls), createdAt: now, updatedAt: now,
        });
      });
      existingBundle.plot.forEach((p) => {
        const id = makeId('plot');
        batch.set(doc(db, 'books', bookId, 'plot', id), {
          ownerId: targetUid, bookId, act: p.act, beatType: p.beatType, order: p.order, title: p.title, status: p.status, summary: p.summary, notes: p.notes, imageUrls: sanitizeImages(p.imageUrls), createdAt: now, updatedAt: now,
        });
      });
      existingBundle.scenes.forEach((s) => {
        const id = makeId('scene');
        batch.set(doc(db, 'books', bookId, 'scenes', id), {
          ownerId: targetUid, bookId, order: s.order, chapter: s.chapter, title: s.title, povCharacterId: s.povCharacterId, povName: s.povName, setting: s.setting, status: s.status, synopsis: s.synopsis, content: s.content, wordCount: s.wordCount, imageUrls: sanitizeImages(s.imageUrls), createdAt: now, updatedAt: now,
        });
      });
      existingBundle.references.forEach((r) => {
        const id = makeId('ref');
        batch.set(doc(db, 'books', bookId, 'references', id), {
          ownerId: targetUid, bookId, title: r.title, refType: r.refType, targetSection: r.targetSection, targetId: r.targetId, url: r.url, notes: r.notes, createdAt: now, updatedAt: now,
        });
      });
      await runWrite(batch.commit(), OperationType.WRITE, `books/${bookId}`);
    }
    await deleteOfflineBundle(OFFLINE_UID, lb.id);
    migrated++;
  }

  await saveOfflineBooks(OFFLINE_UID, []);
  return migrated;
}
