import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Plus, Search } from 'lucide-react';
import {
  type AppUser,
  clearAccessToken,
  googleSignIn,
  googleSignInRedirect,
  googleSignOut,
  initGoogleAuth,
  isEmbeddedFrame,
} from './lib/firebase';
import {
  createBook,
  createCharacter,
  createPlotBeat,
  createReference,
  createScene,
  createWorldEntry,
  deleteBookWithChildren,
  deleteCharacter,
  deletePlotBeat,
  deleteReference,
  deleteScene,
  deleteWorldEntry,
  listAllBookBundles,
  listBooks,
  loadBookBundle,
  migrateLegacyCachedBooks,
  reorderPlotBeats,
  saveRestoredBookBundle,
  seedSampleBook,
  updateBook,
  updateCharacter,
  updatePlotBeat,
  updateScene,
  updateWorldEntry,
} from './lib/dataService';
import {
  backupBookToDrive,
  DriveAuthError,
  getLastDriveBackupTime,
  isAutoBackupEnabled,
  resetDriveCache,
  setAutoBackupEnabled,
} from './lib/driveBackup';
import {
  backupBookToFolder,
  clearBackupFolder,
  getBackupFolder,
  getLastFolderBackupTime,
  pickBackupFolder,
} from './lib/folderBackup';
import { isOfflineModePreferred, setOfflineModePreferred } from './lib/offlineStore';
import { applyThemeToDocument, loadPreferences, savePreferences, type UserPreferences } from './lib/preferences';
import { isTauri, setWindowTitle } from './lib/platform';
import {
  type Book,
  type BookBundle,
  type Character,
  type CharacterRole,
  countWords,
  formatRelativeDate,
  type PlotAct,
  type PlotBeat,
  type PlotBeatType,
  type ReferenceSection,
  type ReferenceType,
  type Scene,
  type WorldCategory,
  type WorldEntry,
  type WorkspaceTab,
} from './types/models';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IntroSplash } from './components/IntroSplash';
import { LoadingMark, LoadingOverlay } from './components/LoadingMark';
import { AppSidebar, type LibraryFilter } from './components/AppSidebar';
import { CommandPalette } from './components/CommandPalette';
import { SettingsModal } from './components/SettingsModal';
import { LandingView } from './components/LandingView';
import { LibraryView } from './components/LibraryView';
import { BookOverviewView } from './components/BookOverviewView';
import { WorldView } from './components/WorldView';
import { CharactersView } from './components/CharactersView';
import { PlotView } from './components/PlotView';
import { ScenesView } from './components/ScenesView';
import { ReferencesView } from './components/ReferencesView';
import { ExportModal } from './components/ExportModal';
import { DriveBackupModal } from './components/DriveBackupModal';
import { PrintDocument } from './components/PrintDocument';

const TAB_LABELS: Record<WorkspaceTab, string> = {
  overview: 'Overview',
  world: 'World Building',
  characters: 'Characters',
  plot: 'Plot Outline',
  scenes: 'Writing Studio',
  references: 'References',
  export: 'Export Center',
};

const AUTO_BACKUP_DEBOUNCE_MS = 2500;

function MindPalaceApp() {
  const [prefs, setPrefs] = useState<UserPreferences>(() => {
    const loaded = loadPreferences();
    applyThemeToDocument(loaded.theme);
    return loaded;
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [offlineMode, setOfflineMode] = useState<boolean>(() => isOfflineModePreferred());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [popupBlocked, setPopupBlocked] = useState(false);
  const isEmbedded = useMemo(() => isEmbeddedFrame(), []);

  const [books, setBooks] = useState<Book[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('all');
  const [showNewModal, setShowNewModal] = useState(false);

  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [bundle, setBundle] = useState<BookBundle | null>(null);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [pendingSceneId, setPendingSceneId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDriveModal, setShowDriveModal] = useState(false);

  const [autoBackup, setAutoBackup] = useState<boolean>(() => isAutoBackupEnabled());
  const [backingUp, setBackingUp] = useState(false);
  const [backupError, setBackupError] = useState('');
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() => getLastDriveBackupTime());

  const isDesktop = useMemo(() => isTauri(), []);
  const [backupFolder, setBackupFolder] = useState<string | null>(null);
  const [lastFolderBackupAt, setLastFolderBackupAt] = useState<number | null>(() => getLastFolderBackupTime());

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('wmp_intro_shown') !== '1';
    } catch {
      return true;
    }
  });

  const pendingBookIdsRef = useRef<Set<string>>(new Set());
  const backupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const driveTokenRef = useRef<string | null>(null);
  const backupFolderRef = useRef<string | null>(null);
  const autoBackupRef = useRef<boolean>(autoBackup);
  const isOnlineRef = useRef<boolean>(isOnline);

  driveTokenRef.current = driveToken;
  backupFolderRef.current = backupFolder;
  autoBackupRef.current = autoBackup;
  isOnlineRef.current = isOnline;

  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      if (patch.theme) applyThemeToDocument(patch.theme);
      savePreferences(next);
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    updatePrefs({ theme: prefs.theme === 'midnight' ? 'paper' : 'midnight' });
  }, [prefs.theme, updatePrefs]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleFinishIntro = useCallback(() => {
    setShowIntro(false);
    try {
      sessionStorage.setItem('wmp_intro_shown', '1');
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const hasEnteredApp = Boolean(user || offlineMode);
  const localBookIds = useMemo(() => new Set(books.map((b) => b.id)), [books]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleAuthFailure = useCallback((err: unknown) => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return;
    }

    if (code === 'auth/popup-blocked' || msg.includes('auth/popup-blocked')) {
      setPopupBlocked(true);
      setAuthError(
        isEmbedded
          ? 'Your browser blocked the Google sign-in pop-up inside this preview window. Open the app in a new tab or allow pop-ups and try again, or click "Work offline" to write locally.'
          : 'Your browser blocked the Google sign-in pop-up. Allow pop-ups for this site and try again, or use redirect sign-in below.'
      );
      return;
    }

    setPopupBlocked(false);
    if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      setAuthError(
        `This domain (${host}) is not authorized in Google Sign-In yet. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, or click "Work offline" to write locally right away.`
      );
      return;
    }

    setAuthError(msg);
  }, [isEmbedded]);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (nextUser, token) => {
        setUser(nextUser);
        setDriveToken(token);
        if (nextUser) {
          setOfflineMode(false);
          setOfflineModePreferred(false);
        }
        setAuthReady(true);
      },
      handleAuthFailure
    );
    return unsub;
  }, [handleAuthFailure]);

  useEffect(() => {
    if (!isDesktop) return;
    void getBackupFolder()
      .then((folder) => setBackupFolder(folder))
      .catch(() => setBackupFolder(null));
  }, [isDesktop]);

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setDriveToken(null);
    setBackupError('Drive session expired. Reconnect to resume auto-backup.');
  }, []);

  const refreshBooks = useCallback(async (legacyUid?: string) => {
    setLoadingBooks(true);
    try {
      if (legacyUid) {
        await migrateLegacyCachedBooks(legacyUid);
      }
      const list = await listBooks();
      setBooks(list);
    } finally {
      setLoadingBooks(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && hasEnteredApp) {
      void refreshBooks(user?.uid);
    }
  }, [authReady, hasEnteredApp, user?.uid, refreshBooks]);

  useEffect(() => {
    if (activeBook?.title) {
      setWindowTitle(`${activeBook.title} — Writer's Mind Palace`);
    } else {
      setWindowTitle("Writer's Mind Palace — Book Planning & Story Architecture");
    }
  }, [activeBook?.title]);

  const flushPendingBackups = useCallback(async () => {
    const token = driveTokenRef.current;
    const folder = backupFolderRef.current;
    const canDrive = Boolean(token && isOnlineRef.current);
    const canFolder = Boolean(folder);
    if ((!canDrive && !canFolder) || pendingBookIdsRef.current.size === 0) return;

    const ids = Array.from(pendingBookIdsRef.current);
    pendingBookIdsRef.current.clear();

    setBackingUp(true);
    setBackupError('');
    try {
      const currentBooks = await listBooks();
      for (const bookId of ids) {
        const target = currentBooks.find((b) => b.id === bookId);
        if (!target) continue;
        const fullBundle = await loadBookBundle(target);
        if (canFolder) {
          await backupBookToFolder(fullBundle);
          setLastFolderBackupAt(Date.now());
        }
        if (canDrive && token) {
          await backupBookToDrive(token, fullBundle);
          setLastBackupAt(Date.now());
        }
      }
    } catch (err) {
      ids.forEach((id) => pendingBookIdsRef.current.add(id));
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
      } else {
        setBackupError(err instanceof Error ? err.message : 'Auto-backup failed.');
      }
    } finally {
      setBackingUp(false);
    }
  }, [handleAuthExpired]);

  const scheduleAutoBackup = useCallback(
    (bookId: string) => {
      pendingBookIdsRef.current.add(bookId);
      const canDrive = Boolean(driveTokenRef.current && isOnlineRef.current);
      const canFolder = Boolean(backupFolderRef.current);
      if ((!canDrive && !canFolder) || !autoBackupRef.current) return;

      if (backupTimerRef.current) clearTimeout(backupTimerRef.current);
      backupTimerRef.current = setTimeout(() => {
        void flushPendingBackups();
      }, AUTO_BACKUP_DEBOUNCE_MS);
    },
    [flushPendingBackups]
  );

  useEffect(() => {
    const canDrive = Boolean(driveToken && isOnline);
    const canFolder = Boolean(backupFolder);
    if ((canDrive || canFolder) && autoBackup && pendingBookIdsRef.current.size > 0) {
      void flushPendingBackups();
    }
  }, [driveToken, backupFolder, autoBackup, isOnline, flushPendingBackups]);

  useEffect(() => {
    return () => {
      if (backupTimerRef.current) clearTimeout(backupTimerRef.current);
    };
  }, []);

  const handleBackupAllNow = useCallback(async () => {
    const token = driveTokenRef.current;
    if (!token || !isOnlineRef.current) return;

    setBackingUp(true);
    setBackupError('');
    try {
      const allBundles = await listAllBookBundles();
      for (const b of allBundles) {
        await backupBookToDrive(token, b);
      }
      pendingBookIdsRef.current.clear();
      setLastBackupAt(Date.now());
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
      } else {
        setBackupError(err instanceof Error ? err.message : 'Backup failed.');
      }
    } finally {
      setBackingUp(false);
    }
  }, [handleAuthExpired]);

  const handleBackupAllToFolder = useCallback(async () => {
    if (!backupFolderRef.current) return;
    setBackingUp(true);
    setBackupError('');
    try {
      const allBundles = await listAllBookBundles();
      for (const b of allBundles) {
        await backupBookToFolder(b);
      }
      pendingBookIdsRef.current.clear();
      setLastFolderBackupAt(Date.now());
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Backup folder sync failed.');
      throw err;
    } finally {
      setBackingUp(false);
    }
  }, []);

  const handlePickBackupFolder = useCallback(async () => {
    try {
      const picked = await pickBackupFolder();
      if (picked) {
        setBackupFolder(picked);
        setBackupError('');
      }
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Could not select backup folder.');
    }
  }, []);

  const handleClearBackupFolder = useCallback(async () => {
    try {
      await clearBackupFolder();
      setBackupFolder(null);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Could not disconnect backup folder.');
    }
  }, []);

  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError('');
    setPopupBlocked(false);
    setBackupError('');
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setDriveToken(result.accessToken);
      setOfflineMode(false);
      setOfflineModePreferred(false);
      await refreshBooks(result.user.uid);
    } catch (err) {
      handleAuthFailure(err);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignInRedirect = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError('');
    setPopupBlocked(false);
    setBackupError('');
    try {
      await googleSignInRedirect();
    } catch (err) {
      handleAuthFailure(err);
      setSigningIn(false);
    }
  };

  const handleToggleAutoBackup = (enabled: boolean) => {
    setAutoBackup(enabled);
    setAutoBackupEnabled(enabled);
    if (enabled && driveToken && isOnline && pendingBookIdsRef.current.size > 0) {
      void flushPendingBackups();
    }
  };

  const handleContinueOffline = () => {
    setOfflineMode(true);
    setOfflineModePreferred(true);
    setAuthError('');
  };

  const handleExitSession = async () => {
    if (backupTimerRef.current) clearTimeout(backupTimerRef.current);
    pendingBookIdsRef.current.clear();
    resetDriveCache();
    setDriveToken(null);
    setBackupError('');
    setFocusMode(false);
    if (user) {
      await googleSignOut();
    }
    setOfflineMode(false);
    setOfflineModePreferred(false);
    setBooks([]);
    setActiveBook(null);
    setBundle(null);
  };

  const handleRestoreBundle = async (restored: BookBundle) => {
    const saved = await saveRestoredBookBundle(restored);
    await refreshBooks();
    if (activeBook?.id === saved.book.id) {
      setActiveBook(saved.book);
      setBundle(saved);
    }
  };

  const handleOpenBook = async (book: Book, tab: WorkspaceTab = 'overview') => {
    setActiveBook(book);
    setActiveTab(tab);
    setFocusMode(false);
    updatePrefs({ lastBookId: book.id, lastSection: tab });
    setLoadingBundle(true);
    try {
      const loaded = await loadBookBundle(book);
      setBundle(loaded);
    } finally {
      setLoadingBundle(false);
    }
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    if (tab !== 'scenes') setFocusMode(false);
    updatePrefs({ lastSection: tab });
  };

  const handleBackToLibrary = () => {
    setActiveBook(null);
    setBundle(null);
    setFocusMode(false);
    updatePrefs({ lastBookId: null });
    void refreshBooks();
  };

  const handleCreateBook = async (input: {
    title: string;
    subtitle: string;
    genre: string;
    logline: string;
    coverUrl: string;
  }) => {
    const created = await createBook({
      ...input,
      status: 'Concept',
      themes: '',
      targetWords: 65000,
    });
    setBooks((prev) => [created, ...prev]);
    const emptyBundle: BookBundle = {
      book: created,
      world: [],
      characters: [],
      plot: [],
      scenes: [],
      references: [],
    };
    setActiveBook(created);
    setBundle(emptyBundle);
    setActiveTab('overview');
    scheduleAutoBackup(created.id);
  };

  const handleToggleArchive = async (bookId: string, archived: boolean) => {
    const updated = await updateBook(bookId, { archived });
    if (updated) {
      setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));
      scheduleAutoBackup(bookId);
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    await deleteBookWithChildren(bookId);
    pendingBookIdsRef.current.delete(bookId);
    setBooks((prev) => prev.filter((b) => b.id !== bookId));
    if (activeBook?.id === bookId) {
      setActiveBook(null);
      setBundle(null);
    }
  };

  const handleSeedSample = async () => {
    const seededBundle = await seedSampleBook();
    setBooks((prev) => [seededBundle.book, ...prev]);
    setActiveBook(seededBundle.book);
    setBundle(seededBundle);
    setActiveTab('overview');
    scheduleAutoBackup(seededBundle.book.id);
  };

  // --- Book Overview Updates ---
  const handleUpdateBook = async (patch: Partial<Book>) => {
    if (!activeBook) return;
    const updated = await updateBook(activeBook.id, patch);
    const nextBook = updated ?? { ...activeBook, ...patch };
    setActiveBook(nextBook);
    setBundle((prev) => (prev ? { ...prev, book: nextBook } : prev));
    setBooks((prev) => prev.map((b) => (b.id === activeBook.id ? nextBook : b)));
    scheduleAutoBackup(activeBook.id);
  };

  // --- References ---
  const handleAddReference = async (input: {
    title: string;
    refType: ReferenceType;
    targetSection: ReferenceSection;
    targetId: string;
    url: string;
    notes: string;
  }) => {
    if (!activeBook) return;
    const created = await createReference(activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, references: [created, ...prev.references] } : prev));
    scheduleAutoBackup(activeBook.id);
  };

  const handleDeleteReference = async (refId: string) => {
    if (!activeBook) return;
    await deleteReference(activeBook.id, refId);
    setBundle((prev) =>
      prev ? { ...prev, references: prev.references.filter((r) => r.id !== refId) } : prev
    );
    scheduleAutoBackup(activeBook.id);
  };

  // --- World ---
  const handleCreateWorld = async (input: { title: string; category: WorldCategory }): Promise<WorldEntry> => {
    if (!activeBook) throw new Error('No active book.');
    const created = await createWorldEntry(activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, world: [...prev.world, created] } : prev));
    scheduleAutoBackup(activeBook.id);
    return created;
  };

  const handleUpdateWorld = async (entryId: string, patch: Partial<WorldEntry>) => {
    if (!activeBook) return;
    await updateWorldEntry(activeBook.id, entryId, patch);
    setBundle((prev) =>
      prev ? { ...prev, world: prev.world.map((w) => (w.id === entryId ? { ...w, ...patch } : w)) } : prev
    );
    scheduleAutoBackup(activeBook.id);
  };

  const handleDeleteWorld = async (entryId: string) => {
    if (!activeBook) return;
    await deleteWorldEntry(activeBook.id, entryId);
    setBundle((prev) => (prev ? { ...prev, world: prev.world.filter((w) => w.id !== entryId) } : prev));
    scheduleAutoBackup(activeBook.id);
  };

  // --- Characters ---
  const handleCreateCharacter = async (input: { name: string; role: CharacterRole }): Promise<Character> => {
    if (!activeBook) throw new Error('No active book.');
    const created = await createCharacter(activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, characters: [...prev.characters, created] } : prev));
    scheduleAutoBackup(activeBook.id);
    return created;
  };

  const handleUpdateCharacter = async (
    charId: string,
    patch: Partial<Omit<Character, 'id' | 'ownerId' | 'bookId' | 'createdAt' | 'updatedAt'>>
  ) => {
    if (!activeBook) return;
    await updateCharacter(activeBook.id, charId, patch);
    setBundle((prev) =>
      prev
        ? { ...prev, characters: prev.characters.map((c) => (c.id === charId ? { ...c, ...patch } : c)) }
        : prev
    );
    scheduleAutoBackup(activeBook.id);
  };

  const handleDeleteCharacter = async (charId: string) => {
    if (!activeBook) return;
    await deleteCharacter(activeBook.id, charId);
    setBundle((prev) =>
      prev ? { ...prev, characters: prev.characters.filter((c) => c.id !== charId) } : prev
    );
    scheduleAutoBackup(activeBook.id);
  };

  // --- Plot ---
  const handleCreatePlot = async (input: {
    act: PlotAct;
    beatType: PlotBeatType;
    order: number;
    title: string;
  }): Promise<PlotBeat> => {
    if (!activeBook) throw new Error('No active book.');
    const created = await createPlotBeat(activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, plot: [...prev.plot, created] } : prev));
    scheduleAutoBackup(activeBook.id);
    return created;
  };

  const handleUpdatePlot = async (
    beatId: string,
    patch: Partial<Omit<PlotBeat, 'id' | 'ownerId' | 'bookId' | 'createdAt' | 'updatedAt'>>
  ) => {
    if (!activeBook) return;
    await updatePlotBeat(activeBook.id, beatId, patch);
    setBundle((prev) =>
      prev ? { ...prev, plot: prev.plot.map((b) => (b.id === beatId ? { ...b, ...patch } : b)) } : prev
    );
    scheduleAutoBackup(activeBook.id);
  };

  const handleReorderPlot = async (orderedIds: string[]) => {
    if (!activeBook) return;
    await reorderPlotBeats(activeBook.id, orderedIds);
    setBundle((prev) => {
      if (!prev) return prev;
      const rank = new Map(orderedIds.map((id, i) => [id, i]));
      const plot = [...prev.plot]
        .map((p) => (rank.has(p.id) ? { ...p, order: rank.get(p.id)! } : p))
        .sort((a, b) => a.order - b.order);
      return { ...prev, plot };
    });
    scheduleAutoBackup(activeBook.id);
  };

  const handleDeletePlot = async (beatId: string) => {
    if (!activeBook) return;
    await deletePlotBeat(activeBook.id, beatId);
    setBundle((prev) => (prev ? { ...prev, plot: prev.plot.filter((b) => b.id !== beatId) } : prev));
    scheduleAutoBackup(activeBook.id);
  };

  // --- Scenes ---
  const handleCreateScene = async (input: { order: number; chapter: string; title: string }): Promise<Scene> => {
    if (!activeBook) throw new Error('No active book.');
    const created = await createScene(activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, scenes: [...prev.scenes, created] } : prev));
    scheduleAutoBackup(activeBook.id);
    return created;
  };

  const handleUpdateScene = async (sceneId: string, patch: Partial<Scene>) => {
    if (!activeBook) return;
    const finalPatch = patch.content !== undefined ? { ...patch, wordCount: countWords(patch.content) } : patch;
    await updateScene(activeBook.id, sceneId, finalPatch);
    setBundle((prev) =>
      prev
        ? { ...prev, scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...finalPatch } : s)) }
        : prev
    );
    scheduleAutoBackup(activeBook.id);
  };

  const handleDeleteScene = async (sceneId: string) => {
    if (!activeBook) return;
    await deleteScene(activeBook.id, sceneId);
    setBundle((prev) => (prev ? { ...prev, scenes: prev.scenes.filter((s) => s.id !== sceneId) } : prev));
    scheduleAutoBackup(activeBook.id);
  };

  const handleJumpToScene = (sceneId?: string) => {
    if (sceneId) setPendingSceneId(sceneId);
    handleSelectTab('scenes');
  };

  const isDriveConnected = Boolean(driveToken && isOnline) || Boolean(isDesktop && backupFolder);
  const backupStatusLabel = backingUp
    ? 'Backing up...'
    : isDesktop && backupFolder
    ? !autoBackup
      ? 'Folder ready'
      : lastFolderBackupAt
      ? `Synced ${formatRelativeDate(lastFolderBackupAt)}`
      : 'Folder synced'
    : isDesktop
    ? 'Choose backup folder'
    : !isOnline
    ? 'Saved locally'
    : !driveToken
    ? user
      ? 'Reconnect Drive'
      : 'Connect Drive'
    : !autoBackup
    ? 'Drive connected'
    : lastBackupAt
    ? `Backed up ${formatRelativeDate(lastBackupAt)}`
    : 'Drive ready';

  return (
    <>
      {showIntro && <IntroSplash onFinish={handleFinishIntro} />}
      {signingIn && <LoadingOverlay fullScreen label="Connecting Google Drive..." />}
      {!authReady ? (
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
          <LoadingMark size="lg" label="Opening Writer's Mind Palace..." />
        </div>
      ) : !hasEnteredApp ? (
        <LandingView
          onSignIn={handleSignIn}
          onSignInRedirect={handleSignInRedirect}
          onContinueOffline={handleContinueOffline}
          signingIn={signingIn}
          authError={authError}
          popupBlocked={popupBlocked}
          isEmbedded={isEmbedded}
        />
      ) : (
        <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
          <div className="no-print flex min-h-screen">
            {/* Persistent 240px Desktop Sidebar (Hidden in Writing Studio Focus Mode) */}
            {!focusMode && (
              <AppSidebar
                activeBook={activeBook}
                activeTab={activeTab}
                libraryFilter={libraryFilter}
                collapsed={prefs.sidebarCollapsed}
                mobileOpen={mobileNavOpen}
                backupStatusLabel={backupStatusLabel}
                isDriveConnected={isDriveConnected}
                isSignedIn={Boolean(user)}
                onToggleCollapsed={() => updatePrefs({ sidebarCollapsed: !prefs.sidebarCollapsed })}
                onCloseMobile={() => setMobileNavOpen(false)}
                onSelectLibraryFilter={setLibraryFilter}
                onSelectTab={handleSelectTab}
                onBackToLibrary={handleBackToLibrary}
                onOpenCommandPalette={() => setShowCommandPalette(true)}
                onOpenDriveModal={() => setShowDriveModal(true)}
                onOpenSettings={() => setShowSettings(true)}
                onExitSession={() => void handleExitSession()}
              />
            )}

            {/* Main Content Shell */}
            <div className="flex-1 flex flex-col min-w-0">
              {/* Quiet 64px Top Header (Hidden in Focus Mode) */}
              {!focusMode && (
                <header className="h-16 px-5 md:px-8 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/95 sticky top-0 z-30 flex items-center justify-between gap-4 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileNavOpen(true)}
                      aria-label="Open navigation"
                      className="md:hidden p-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer shrink-0"
                    >
                      <Menu className="w-4 h-4" />
                    </button>
                    {activeBook ? (
                      <div className="flex items-center gap-2 text-xs min-w-0">
                        <button
                          type="button"
                          onClick={handleBackToLibrary}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Library
                        </button>
                        <span aria-hidden="true" className="text-[var(--text-muted)]">/</span>
                        <span className="text-[var(--text-primary)] truncate max-w-[200px] sm:max-w-[300px]">
                          {activeBook.title}
                        </span>
                        <span aria-hidden="true" className="hidden sm:inline text-[var(--text-muted)]">/</span>
                        <span className="hidden sm:inline text-[var(--text-secondary)] whitespace-nowrap shrink-0">
                          {TAB_LABELS[activeTab]}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {libraryFilter === 'all' ? 'All Books' : libraryFilter === 'recent' ? 'Recent' : 'Archived'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowCommandPalette(true)}
                      aria-label="Quick search"
                      className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Ctrl K</span>
                    </button>

                    {!activeBook ? (
                      <button
                        type="button"
                        onClick={() => setShowNewModal(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        New Book
                      </button>
                    ) : null}
                  </div>
                </header>
              )}

              {/* Quiet Drive Reconnect Notice */}
              {!focusMode && ((user && !driveToken && isOnline) || backupError) && !activeBook && (
                <div className="bg-[var(--bg-secondary)]/70 border-b border-[var(--border-subtle)] px-6 md:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
                  <span className={backupError ? 'text-[var(--error)]' : ''}>
                    {backupError ||
                      'Your books are saved locally. Reconnect Google Drive to resume automatic backups.'}
                  </span>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => void handleSignIn()}
                      disabled={signingIn}
                      className="text-[var(--accent-secondary)] hover:underline font-medium cursor-pointer disabled:opacity-50"
                    >
                      Reconnect Drive
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDriveModal(true)}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Backups
                    </button>
                  </div>
                </div>
              )}

              {/* Active View */}
              <div className="flex-1 flex flex-col">
                {!activeBook ? (
                  <LibraryView
                    books={books}
                    loading={loadingBooks}
                    filterMode={libraryFilter}
                    onOpenBook={(book) => void handleOpenBook(book)}
                    onCreateBook={handleCreateBook}
                    onToggleArchive={handleToggleArchive}
                    onDeleteBook={handleDeleteBook}
                    onSeedSample={handleSeedSample}
                    showNewModal={showNewModal}
                    setShowNewModal={setShowNewModal}
                  />
                ) : loadingBundle || !bundle ? (
                  <div className="flex-1 flex items-center justify-center py-24">
                    <LoadingMark size="md" label="Opening book..." />
                  </div>
                ) : activeTab === 'overview' ? (
                  <BookOverviewView
                    bundle={bundle}
                    onUpdateBook={handleUpdateBook}
                    onNavigateTab={handleSelectTab}
                    onContinueWriting={handleJumpToScene}
                  />
                ) : activeTab === 'world' ? (
                  <WorldView
                    entries={bundle.world}
                    references={bundle.references}
                    onCreate={handleCreateWorld}
                    onUpdate={handleUpdateWorld}
                    onDelete={handleDeleteWorld}
                    onAddReference={handleAddReference}
                    onDeleteReference={handleDeleteReference}
                  />
                ) : activeTab === 'characters' ? (
                  <CharactersView
                    characters={bundle.characters}
                    references={bundle.references}
                    onCreate={handleCreateCharacter}
                    onUpdate={handleUpdateCharacter}
                    onDelete={handleDeleteCharacter}
                    onAddReference={handleAddReference}
                    onDeleteReference={handleDeleteReference}
                  />
                ) : activeTab === 'plot' ? (
                  <PlotView
                    beats={bundle.plot}
                    scenes={bundle.scenes}
                    characters={bundle.characters}
                    world={bundle.world}
                    references={bundle.references}
                    onCreate={handleCreatePlot}
                    onUpdate={handleUpdatePlot}
                    onReorder={handleReorderPlot}
                    onDelete={handleDeletePlot}
                    onJumpToScene={handleJumpToScene}
                    onAddReference={handleAddReference}
                    onDeleteReference={handleDeleteReference}
                  />
                ) : activeTab === 'scenes' ? (
                  <ScenesView
                    scenes={bundle.scenes}
                    characters={bundle.characters}
                    references={bundle.references}
                    prefs={prefs}
                    focusMode={focusMode}
                    initialSceneId={pendingSceneId}
                    onToggleFocusMode={() => setFocusMode((f) => !f)}
                    onUpdatePrefs={updatePrefs}
                    onCreate={handleCreateScene}
                    onUpdate={handleUpdateScene}
                    onDelete={handleDeleteScene}
                    onAddReference={handleAddReference}
                    onDeleteReference={handleDeleteReference}
                  />
                ) : activeTab === 'references' ? (
                  <ReferencesView
                    references={bundle.references}
                    onAddReference={handleAddReference}
                    onDeleteReference={handleDeleteReference}
                  />
                ) : (
                  <ExportModal bundle={bundle} inline />
                )}
              </div>
            </div>

            {showCommandPalette && (
              <CommandPalette
                books={books}
                activeBundle={bundle}
                theme={prefs.theme}
                onClose={() => setShowCommandPalette(false)}
                onOpenBook={(book) => void handleOpenBook(book)}
                onNewBook={() => {
                  handleBackToLibrary();
                  setShowNewModal(true);
                }}
                onNavigateTab={handleSelectTab}
                onOpenSettings={() => setShowSettings(true)}
                onToggleTheme={handleToggleTheme}
              />
            )}

            {showSettings && (
              <SettingsModal
                prefs={prefs}
                user={user}
                isDriveConnected={isDriveConnected}
                isOnline={isOnline}
                autoBackup={autoBackup}
                lastBackupAt={lastBackupAt}
                bookCount={books.length}
                onUpdatePrefs={updatePrefs}
                onToggleAutoBackup={handleToggleAutoBackup}
                onOpenDriveModal={() => setShowDriveModal(true)}
                onReconnectDrive={handleSignIn}
                onSignInRedirect={handleSignInRedirect}
                authError={authError}
                popupBlocked={popupBlocked}
                isEmbedded={isEmbedded}
                isDesktop={isDesktop}
                backupFolder={backupFolder}
                lastFolderBackupAt={lastFolderBackupAt}
                onPickBackupFolder={handlePickBackupFolder}
                onClose={() => setShowSettings(false)}
              />
            )}

            {showDriveModal && (
              <DriveBackupModal
                user={user}
                accessToken={driveToken}
                isOnline={isOnline}
                localBookIds={localBookIds}
                autoBackup={autoBackup}
                lastBackupAt={lastBackupAt}
                backingUp={backingUp}
                onToggleAutoBackup={handleToggleAutoBackup}
                onReconnectDrive={handleSignIn}
                onSignInRedirect={handleSignInRedirect}
                onBackupAll={handleBackupAllNow}
                onRestoreBundle={handleRestoreBundle}
                onAuthExpired={handleAuthExpired}
                authError={authError}
                popupBlocked={popupBlocked}
                isEmbedded={isEmbedded}
                isDesktop={isDesktop}
                backupFolder={backupFolder}
                lastFolderBackupAt={lastFolderBackupAt}
                onPickBackupFolder={handlePickBackupFolder}
                onClearBackupFolder={handleClearBackupFolder}
                onBackupAllToFolder={handleBackupAllToFolder}
                onClose={() => setShowDriveModal(false)}
              />
            )}
          </div>

          {/* Print-only Full Book Layout */}
          {bundle && <PrintDocument bundle={bundle} />}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MindPalaceApp />
    </ErrorBoundary>
  );
}
