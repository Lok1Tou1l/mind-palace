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
  nowTimestamp,
  type PlotAct,
  type PlotBeat,
  type PlotBeatType,
  type PlotStatus,
  type ReferenceItem,
  type ReferenceSection,
  type ReferenceType,
  type Scene,
  type SceneStatus,
  timestampToMs,
  type WorldCategory,
  type WorldEntry,
} from '../types/models';

export const LOCAL_UID = 'local_offline_user';

const SAMPLE_COVER = '/src/assets/images/cover_glass_archipelago_1797950793176.jpg';
const SAMPLE_WORLD_IMG = '/src/assets/images/world_basalt_citadel_1797950794145.jpg';
const SAMPLE_CHAR_MAREN = '/src/assets/images/char_maren_portrait_1797950795464.jpg';
const SAMPLE_CHAR_SOREN = '/src/assets/images/char_soren_portrait_1797950795413.jpg';

function sanitizeImages(urls: string[]): string[] {
  return urls
    .map((u) => (u ?? '').trim())
    .filter((u) => u.length > 0 && u.length <= LIMITS.url)
    .slice(0, LIMITS.maxImages);
}

function sortBooks(items: Book[]): Book[] {
  return [...items].sort((a, b) => timestampToMs(b.updatedAt) - timestampToMs(a.updatedAt));
}

async function upsertBookInList(book: Book): Promise<void> {
  const existing = await loadOfflineBooks(LOCAL_UID);
  const idx = existing.findIndex((b) => b.id === book.id);
  const next = idx >= 0 ? existing.map((b, i) => (i === idx ? book : b)) : [book, ...existing];
  await saveOfflineBooks(LOCAL_UID, sortBooks(next));
}

/**
 * One-time safety migration: folds any books previously cached under a legacy
 * Firestore user ID in IndexedDB into the local-first shelf so no work is lost.
 */
export async function migrateLegacyCachedBooks(legacyUid: string): Promise<number> {
  if (!legacyUid || legacyUid === LOCAL_UID) return 0;
  const legacyBooks = await loadOfflineBooks(legacyUid);
  if (legacyBooks.length === 0) return 0;

  const currentBooks = await loadOfflineBooks(LOCAL_UID);
  const existingIds = new Set(currentBooks.map((b) => b.id));
  const legacyBundles = await loadAllLocalBundles(legacyUid);

  const mergedBooks = [...currentBooks];
  let migrated = 0;

  for (const lb of legacyBooks) {
    if (!existingIds.has(lb.id)) {
      const normalized: Book = { ...lb, ownerId: LOCAL_UID };
      mergedBooks.push(normalized);
      const bundle = legacyBundles.find((b) => b.book.id === lb.id);
      if (bundle) {
        await saveOfflineBundle(LOCAL_UID, { ...bundle, book: normalized });
      }
      migrated++;
    }
    await deleteOfflineBundle(legacyUid, lb.id);
  }

  await saveOfflineBooks(LOCAL_UID, sortBooks(mergedBooks));
  await saveOfflineBooks(legacyUid, []);
  return migrated;
}

// --- Books ---
export async function listBooks(): Promise<Book[]> {
  return sortBooks(await loadOfflineBooks(LOCAL_UID));
}

export async function listAllBookBundles(): Promise<BookBundle[]> {
  const books = await listBooks();
  const bundles: BookBundle[] = [];
  for (const book of books) {
    const bundle = await loadBookBundle(book);
    bundles.push(bundle);
  }
  return bundles;
}

export async function createBook(input: {
  title: string;
  subtitle?: string;
  genre?: string;
  status?: BookStatus;
  logline?: string;
  themes?: string;
  coverUrl?: string;
  targetWords?: number;
}): Promise<Book> {
  const id = makeId('book');
  const now = nowTimestamp();
  const base: Book = {
    id,
    ownerId: LOCAL_UID,
    title: clampStr(input.title.trim() || 'Untitled Book', LIMITS.bookTitle),
    subtitle: clampStr((input.subtitle ?? '').trim(), LIMITS.bookSubtitle),
    genre: clampStr((input.genre ?? '').trim(), LIMITS.bookGenre),
    status: input.status ?? ('Concept' as BookStatus),
    logline: clampStr((input.logline ?? '').trim(), LIMITS.bookLogline),
    themes: clampStr((input.themes ?? '').trim(), LIMITS.bookThemes),
    coverUrl: clampStr((input.coverUrl ?? '').trim(), LIMITS.url),
    targetWords: Math.max(0, Math.min(LIMITS.targetWordsMax, Number(input.targetWords) || 60000)),
    createdAt: now,
    updatedAt: now,
  };

  await upsertBookInList(base);
  await saveOfflineBundle(LOCAL_UID, {
    book: base,
    world: [],
    characters: [],
    plot: [],
    scenes: [],
    references: [],
  });
  return base;
}

export async function updateBook(
  bookId: string,
  patch: Partial<Pick<Book, 'title' | 'subtitle' | 'genre' | 'status' | 'logline' | 'themes' | 'coverUrl' | 'targetWords' | 'archived'>>
): Promise<Book | null> {
  const books = await loadOfflineBooks(LOCAL_UID);
  const current = books.find((b) => b.id === bookId);
  if (!current) return null;

  const updated: Book = {
    ...current,
    ...(patch.title !== undefined ? { title: clampStr(patch.title.trim() || 'Untitled Book', LIMITS.bookTitle) } : {}),
    ...(patch.subtitle !== undefined ? { subtitle: clampStr(patch.subtitle, LIMITS.bookSubtitle) } : {}),
    ...(patch.genre !== undefined ? { genre: clampStr(patch.genre, LIMITS.bookGenre) } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.logline !== undefined ? { logline: clampStr(patch.logline, LIMITS.bookLogline) } : {}),
    ...(patch.themes !== undefined ? { themes: clampStr(patch.themes, LIMITS.bookThemes) } : {}),
    ...(patch.coverUrl !== undefined ? { coverUrl: clampStr(patch.coverUrl.trim(), LIMITS.url) } : {}),
    ...(patch.archived !== undefined ? { archived: patch.archived } : {}),
    ...(patch.targetWords !== undefined
      ? { targetWords: Math.max(0, Math.min(LIMITS.targetWordsMax, Math.round(Number(patch.targetWords) || 0))) }
      : {}),
    updatedAt: nowTimestamp(),
  };

  await upsertBookInList(updated);
  const bundle = await loadOfflineBundle(LOCAL_UID, bookId);
  if (bundle) {
    await saveOfflineBundle(LOCAL_UID, { ...bundle, book: updated });
  }
  return updated;
}

export async function deleteBookWithChildren(bookId: string): Promise<void> {
  const books = await loadOfflineBooks(LOCAL_UID);
  await saveOfflineBooks(
    LOCAL_UID,
    books.filter((b) => b.id !== bookId)
  );
  await deleteOfflineBundle(LOCAL_UID, bookId);
}

// --- Load / Restore Full Book Bundle ---
export async function loadBookBundle(book: Book): Promise<BookBundle> {
  const cached = await loadOfflineBundle(LOCAL_UID, book.id);
  if (!cached) {
    return {
      book,
      world: [],
      characters: [],
      plot: [],
      scenes: [],
      references: [],
    };
  }
  return {
    book: cached.book ?? book,
    world: [...(cached.world ?? [])].sort((a, b) => a.title.localeCompare(b.title)),
    characters: [...(cached.characters ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    plot: [...(cached.plot ?? [])].sort((a, b) => a.order - b.order),
    scenes: [...(cached.scenes ?? [])].sort((a, b) => a.order - b.order),
    references: [...(cached.references ?? [])].sort((a, b) => timestampToMs(b.createdAt) - timestampToMs(a.createdAt)),
  };
}

export async function saveRestoredBookBundle(bundle: BookBundle): Promise<BookBundle> {
  const now = nowTimestamp();
  const normalizedBook: Book = {
    ...bundle.book,
    ownerId: LOCAL_UID,
    updatedAt: bundle.book.updatedAt ?? now,
    createdAt: bundle.book.createdAt ?? now,
  };
  const normalized: BookBundle = {
    book: normalizedBook,
    world: (bundle.world ?? []).map((w) => ({ ...w, ownerId: LOCAL_UID, bookId: normalizedBook.id })),
    characters: (bundle.characters ?? []).map((c) => ({ ...c, ownerId: LOCAL_UID, bookId: normalizedBook.id })),
    plot: (bundle.plot ?? []).map((p) => ({ ...p, ownerId: LOCAL_UID, bookId: normalizedBook.id })),
    scenes: (bundle.scenes ?? []).map((s) => ({ ...s, ownerId: LOCAL_UID, bookId: normalizedBook.id })),
    references: (bundle.references ?? []).map((r) => ({ ...r, ownerId: LOCAL_UID, bookId: normalizedBook.id })),
  };
  await upsertBookInList(normalizedBook);
  await saveOfflineBundle(LOCAL_UID, normalized);
  return normalized;
}

// --- Internal Bundle Mutator ---
async function mutateBundle(bookId: string, updater: (bundle: BookBundle) => BookBundle): Promise<BookBundle | null> {
  const books = await loadOfflineBooks(LOCAL_UID);
  const book = books.find((b) => b.id === bookId);
  if (!book) return null;
  const current = await loadBookBundle(book);
  const updated = updater(current);
  const stampedBook: Book = { ...updated.book, updatedAt: nowTimestamp() };
  const finalBundle: BookBundle = { ...updated, book: stampedBook };
  await upsertBookInList(stampedBook);
  await saveOfflineBundle(LOCAL_UID, finalBundle);
  return finalBundle;
}

// --- World Building ---
export async function createWorldEntry(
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
  const now = nowTimestamp();
  const entry: WorldEntry = {
    id: makeId('world'),
    ownerId: LOCAL_UID,
    bookId,
    title: clampStr(input.title.trim() || 'Untitled Entry', LIMITS.worldTitle),
    category: input.category,
    summary: clampStr(input.summary ?? '', LIMITS.worldSummary),
    details: clampStr(input.details ?? '', LIMITS.worldDetails),
    notes: clampStr(input.notes ?? '', LIMITS.worldNotes),
    imageUrls: sanitizeImages(input.imageUrls ?? []),
    createdAt: now,
    updatedAt: now,
  };
  await mutateBundle(bookId, (b) => ({ ...b, world: [...b.world, entry] }));
  return entry;
}

export async function updateWorldEntry(
  bookId: string,
  entryId: string,
  patch: Partial<Pick<WorldEntry, 'title' | 'category' | 'summary' | 'details' | 'notes' | 'imageUrls' | 'tags' | 'relatedEntryIds'>>
): Promise<void> {
  await mutateBundle(bookId, (b) => ({
    ...b,
    world: b.world.map((w) =>
      w.id !== entryId
        ? w
        : {
            ...w,
            ...(patch.title !== undefined ? { title: clampStr(patch.title.trim() || 'Untitled Entry', LIMITS.worldTitle) } : {}),
            ...(patch.category !== undefined ? { category: patch.category } : {}),
            ...(patch.summary !== undefined ? { summary: clampStr(patch.summary, LIMITS.worldSummary) } : {}),
            ...(patch.details !== undefined ? { details: clampStr(patch.details, LIMITS.worldDetails) } : {}),
            ...(patch.notes !== undefined ? { notes: clampStr(patch.notes, LIMITS.worldNotes) } : {}),
            ...(patch.imageUrls !== undefined ? { imageUrls: sanitizeImages(patch.imageUrls) } : {}),
            ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
            ...(patch.relatedEntryIds !== undefined ? { relatedEntryIds: patch.relatedEntryIds } : {}),
            updatedAt: nowTimestamp(),
          }
    ),
  }));
}

export async function deleteWorldEntry(bookId: string, entryId: string): Promise<void> {
  await mutateBundle(bookId, (b) => ({ ...b, world: b.world.filter((w) => w.id !== entryId) }));
}

// --- Characters ---
export async function createCharacter(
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
  const now = nowTimestamp();
  const char: Character = {
    id: makeId('char'),
    ownerId: LOCAL_UID,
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
    createdAt: now,
    updatedAt: now,
  };
  await mutateBundle(bookId, (b) => ({ ...b, characters: [...b.characters, char] }));
  return char;
}

export async function updateCharacter(
  bookId: string,
  characterId: string,
  patch: Partial<Omit<Character, 'id' | 'ownerId' | 'bookId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  await mutateBundle(bookId, (b) => ({
    ...b,
    characters: b.characters.map((c) =>
      c.id !== characterId
        ? c
        : {
            ...c,
            ...patch,
            ...(patch.name !== undefined ? { name: clampStr(patch.name.trim() || 'Untitled Character', LIMITS.charName) } : {}),
            ...(patch.ageOrigin !== undefined ? { ageOrigin: clampStr(patch.ageOrigin, LIMITS.charAgeOrigin) } : {}),
            ...(patch.archetype !== undefined ? { archetype: clampStr(patch.archetype, LIMITS.charArchetype) } : {}),
            ...(patch.goal !== undefined ? { goal: clampStr(patch.goal, LIMITS.charGoal) } : {}),
            ...(patch.flaw !== undefined ? { flaw: clampStr(patch.flaw, LIMITS.charFlaw) } : {}),
            ...(patch.appearance !== undefined ? { appearance: clampStr(patch.appearance, LIMITS.charAppearance) } : {}),
            ...(patch.backstory !== undefined ? { backstory: clampStr(patch.backstory, LIMITS.charBackstory) } : {}),
            ...(patch.relationships !== undefined ? { relationships: clampStr(patch.relationships, LIMITS.charRelationships) } : {}),
            ...(patch.portraitUrl !== undefined ? { portraitUrl: clampStr(patch.portraitUrl.trim(), LIMITS.url) } : {}),
            ...(patch.imageUrls !== undefined ? { imageUrls: sanitizeImages(patch.imageUrls) } : {}),
            updatedAt: nowTimestamp(),
          }
    ),
  }));
}

export async function deleteCharacter(bookId: string, characterId: string): Promise<void> {
  await mutateBundle(bookId, (b) => ({ ...b, characters: b.characters.filter((c) => c.id !== characterId) }));
}

// --- Plot Beats ---
export async function createPlotBeat(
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
  const now = nowTimestamp();
  const beat: PlotBeat = {
    id: makeId('plot'),
    ownerId: LOCAL_UID,
    bookId,
    act: input.act,
    beatType: input.beatType,
    order: Math.max(0, Math.min(10000, Math.round(input.order))),
    title: clampStr(input.title.trim() || 'Untitled Beat', LIMITS.plotTitle),
    status: input.status ?? ('Outline' as PlotStatus),
    summary: clampStr(input.summary ?? '', LIMITS.plotSummary),
    notes: clampStr(input.notes ?? '', LIMITS.plotNotes),
    imageUrls: sanitizeImages(input.imageUrls ?? []),
    createdAt: now,
    updatedAt: now,
  };
  await mutateBundle(bookId, (b) => ({ ...b, plot: [...b.plot, beat] }));
  return beat;
}

export async function updatePlotBeat(
  bookId: string,
  beatId: string,
  patch: Partial<Omit<PlotBeat, 'id' | 'ownerId' | 'bookId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  await mutateBundle(bookId, (b) => ({
    ...b,
    plot: b.plot.map((p) =>
      p.id !== beatId
        ? p
        : {
            ...p,
            ...patch,
            ...(patch.order !== undefined ? { order: Math.max(0, Math.min(10000, Math.round(patch.order))) } : {}),
            ...(patch.title !== undefined ? { title: clampStr(patch.title.trim() || 'Untitled Beat', LIMITS.plotTitle) } : {}),
            ...(patch.summary !== undefined ? { summary: clampStr(patch.summary, LIMITS.plotSummary) } : {}),
            ...(patch.notes !== undefined ? { notes: clampStr(patch.notes, LIMITS.plotNotes) } : {}),
            ...(patch.imageUrls !== undefined ? { imageUrls: sanitizeImages(patch.imageUrls) } : {}),
            updatedAt: nowTimestamp(),
          }
    ),
  }));
}

export async function reorderPlotBeats(bookId: string, orderedIds: string[]): Promise<void> {
  const rank = new Map(orderedIds.map((id, idx) => [id, idx]));
  await mutateBundle(bookId, (b) => ({
    ...b,
    plot: [...b.plot]
      .map((p) => (rank.has(p.id) ? { ...p, order: rank.get(p.id)!, updatedAt: nowTimestamp() } : p))
      .sort((a, bBeat) => a.order - bBeat.order),
  }));
}

export async function deletePlotBeat(bookId: string, beatId: string): Promise<void> {
  await mutateBundle(bookId, (b) => ({ ...b, plot: b.plot.filter((p) => p.id !== beatId) }));
}

// --- Scenes ---
export async function createScene(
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
  const now = nowTimestamp();
  const content = clampStr(input.content ?? '', LIMITS.sceneContent);
  const scene: Scene = {
    id: makeId('scene'),
    ownerId: LOCAL_UID,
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
    createdAt: now,
    updatedAt: now,
  };
  await mutateBundle(bookId, (b) => ({ ...b, scenes: [...b.scenes, scene] }));
  return scene;
}

export async function updateScene(
  bookId: string,
  sceneId: string,
  patch: Partial<
    Pick<
      Scene,
      'order' | 'chapter' | 'title' | 'povCharacterId' | 'povName' | 'setting' | 'status' | 'synopsis' | 'content' | 'wordCount' | 'imageUrls'
    >
  >
): Promise<void> {
  await mutateBundle(bookId, (b) => ({
    ...b,
    scenes: b.scenes.map((s) => {
      if (s.id !== sceneId) return s;
      const content = patch.content !== undefined ? clampStr(patch.content, LIMITS.sceneContent) : s.content;
      const wordCount =
        patch.content !== undefined
          ? Math.min(LIMITS.sceneWordCountMax, countWords(content))
          : patch.wordCount !== undefined
          ? Math.max(0, Math.min(LIMITS.sceneWordCountMax, Math.round(patch.wordCount)))
          : s.wordCount;
      return {
        ...s,
        ...(patch.order !== undefined ? { order: Math.max(0, Math.min(10000, Math.round(patch.order))) } : {}),
        ...(patch.chapter !== undefined ? { chapter: clampStr(patch.chapter, LIMITS.sceneChapter) } : {}),
        ...(patch.title !== undefined ? { title: clampStr(patch.title.trim() || 'Untitled Scene', LIMITS.sceneTitle) } : {}),
        ...(patch.povCharacterId !== undefined ? { povCharacterId: clampStr(patch.povCharacterId, LIMITS.idMax) } : {}),
        ...(patch.povName !== undefined ? { povName: clampStr(patch.povName, LIMITS.scenePovName) } : {}),
        ...(patch.setting !== undefined ? { setting: clampStr(patch.setting, LIMITS.sceneSetting) } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.synopsis !== undefined ? { synopsis: clampStr(patch.synopsis, LIMITS.sceneSynopsis) } : {}),
        content,
        wordCount,
        ...(patch.imageUrls !== undefined ? { imageUrls: sanitizeImages(patch.imageUrls) } : {}),
        updatedAt: nowTimestamp(),
      };
    }),
  }));
}

export async function deleteScene(bookId: string, sceneId: string): Promise<void> {
  await mutateBundle(bookId, (b) => ({ ...b, scenes: b.scenes.filter((s) => s.id !== sceneId) }));
}

// --- References ---
export async function createReference(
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
  const now = nowTimestamp();
  const refItem: ReferenceItem = {
    id: makeId('ref'),
    ownerId: LOCAL_UID,
    bookId,
    title: clampStr(input.title.trim() || 'Untitled Reference', LIMITS.refTitle),
    refType: input.refType,
    targetSection: input.targetSection,
    targetId: clampStr(input.targetId ?? '', LIMITS.idMax),
    url: clampStr((input.url ?? '').trim(), LIMITS.refUrl),
    notes: clampStr(input.notes ?? '', LIMITS.refNotes),
    createdAt: now,
    updatedAt: now,
  };
  await mutateBundle(bookId, (b) => ({ ...b, references: [refItem, ...b.references] }));
  return refItem;
}

export async function deleteReference(bookId: string, refId: string): Promise<void> {
  await mutateBundle(bookId, (b) => ({ ...b, references: b.references.filter((r) => r.id !== refId) }));
}

// --- Explicit Sample Book Seeder ---
export async function seedSampleBook(): Promise<BookBundle> {
  const book = await createBook({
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
  const now = nowTimestamp();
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
      ownerId: LOCAL_UID,
      bookId,
      title: 'Kaldor Basalt Observatory',
      category: 'Locations',
      summary: 'A brutalist stone tide-station and harbor wall bolted into the northern slate cliffs.',
      details: 'Founded: 1894\nElevation: 42m above mean tide\nAccess: Single causeway flooded twice daily\nKey feature: Brass harmonic tide drum',
      notes:
        'Built to chart anomalous drift currents across the outer sea stacks. Its lower vaults sit beneath the high-water mark, humming softly whenever low-pressure fronts roll in from the shelf.\n\nMost of the original logbooks were moved inland in 1962, though local boatmen claim the cellar annex still holds slate etchings of three islands struck from official maritime atlases.',
      imageUrls: [SAMPLE_WORLD_IMG],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: w2Id,
      ownerId: LOCAL_UID,
      bookId,
      title: 'The Harmonic Tide Index',
      category: 'History & Lore',
      summary: 'A forgotten reckoning system linking barometric pressure, sea-fog density, and vanished skerries.',
      details: 'Era: Late Maritime Survey (1898–1934)\nStatus: Discontinued & sealed\nCustodians: Third Coastal Commission',
      notes:
        'Unlike standard admiralty tables, the Harmonic Index measured recurring pockets of dead water where compass bearings drifted east by four degrees. Surveyors were ordered to redact the appendices after a supply schooner disappeared during the equinox of 1933.',
      imageUrls: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const characters: Character[] = [
    {
      id: c1Id,
      ownerId: LOCAL_UID,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: c2Id,
      ownerId: LOCAL_UID,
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
      createdAt: now,
      updatedAt: now,
    },
  ];

  const plot: PlotBeat[] = [
    {
      id: p1Id,
      ownerId: LOCAL_UID,
      bookId,
      act: 'Act I',
      beatType: 'Inciting Incident',
      order: 0,
      title: 'Plate IV Behind the Lead Cabinet',
      status: 'Outline',
      summary: 'During the final inventory at Kaldor Observatory, Maren uncovers a sealed copper map tube omitted from the ministry ledger.',
      notes: 'The etching shows a curved harbor basin centered on coordinates currently marked as open water.',
      imageUrls: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: p2Id,
      ownerId: LOCAL_UID,
      bookId,
      act: 'Act II',
      beatType: 'Midpoint',
      order: 1,
      title: 'First Crossing at Slack Water',
      status: 'Idea',
      summary: 'Soren agrees to run Maren out to the basalt stacks during the lowest neap tide of the decade.',
      notes: 'They discover iron mooring rings driven horizontally into rock five fathoms above the ancient shelf line—evidence that the observatory logs recorded real landfall.',
      imageUrls: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: p3Id,
      ownerId: LOCAL_UID,
      bookId,
      act: 'Act III',
      beatType: 'Climax',
      order: 2,
      title: 'Equinox Surge in the Lower Vault',
      status: 'Idea',
      summary: 'With the autumn storm arriving six hours ahead of forecast, Maren must choose which ledger plates to carry out before the seawall floods.',
      notes: 'The climax hinges on preservation vs. human safety—echoing her father’s final entry.',
      imageUrls: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const scenes: Scene[] = [
    {
      id: s1Id,
      ownerId: LOCAL_UID,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s2Id,
      ownerId: LOCAL_UID,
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
      createdAt: now,
      updatedAt: now,
    },
  ];

  const references: ReferenceItem[] = [
    {
      id: r1Id,
      ownerId: LOCAL_UID,
      bookId,
      title: 'On Tide-Predicting Machines (1876)',
      refType: 'Book',
      targetSection: 'World',
      targetId: w2Id,
      url: '',
      notes: 'Historical inspiration for Lord Kelvin’s brass harmonic analyzers and analog tidal prediction drums.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: r2Id,
      ownerId: LOCAL_UID,
      bookId,
      title: 'Atmosphere Note — Coastal Brutalism',
      refType: 'Quote',
      targetSection: 'General',
      targetId: '',
      url: '',
      notes: '"The sea does not erase masonry abruptly; it teaches it to hold the silence of salt."',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const bundle: BookBundle = { book, world, characters, plot, scenes, references };
  await saveOfflineBundle(LOCAL_UID, bundle);
  return bundle;
}
