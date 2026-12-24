import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ArrowLeft, Download, LogOut, Plus, RefreshCw } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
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
  listBooks,
  loadBookBundle,
  OFFLINE_UID,
  seedSampleBook,
  syncLocalBooksToCloud,
  updateBook,
  updateCharacter,
  updatePlotBeat,
  updateScene,
  updateWorldEntry,
} from './lib/dataService';
import {
  isOfflineModePreferred,
  loadOfflineBooks,
  saveOfflineBooks,
  saveOfflineBundle,
  setOfflineModePreferred,
} from './lib/offlineStore';
import { setWindowTitle } from './lib/platform';
import {
  type Book,
  type BookBundle,
  type BookStatus,
  type Character,
  type CharacterRole,
  countWords,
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
import { BrandMark } from './components/BrandMark';
import { LandingView } from './components/LandingView';
import { LibraryView } from './components/LibraryView';
import { BookOverviewView } from './components/BookOverviewView';
import { WorldView } from './components/WorldView';
import { CharactersView } from './components/CharactersView';
import { PlotView } from './components/PlotView';
import { ScenesView } from './components/ScenesView';
import { ExportModal } from './components/ExportModal';
import { PrintDocument } from './components/PrintDocument';

const WORKSPACE_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'world', label: 'World' },
  { id: 'characters', label: 'Characters' },
  { id: 'plot', label: 'Plot' },
  { id: 'scenes', label: 'Scenes' },
];

function FolioApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [offlineMode, setOfflineMode] = useState<boolean>(() => isOfflineModePreferred());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [books, setBooks] = useState<Book[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);

  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [bundle, setBundle] = useState<BookBundle | null>(null);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [showExportModal, setShowExportModal] = useState(false);

  const [pendingLocalCount, setPendingLocalCount] = useState(0);
  const [syncingLocal, setSyncingLocal] = useState(false);

  const effectiveUid = user?.uid ?? (offlineMode ? OFFLINE_UID : null);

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

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setOfflineMode(false);
        setOfflineModePreferred(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshBooks = useCallback(async (uid: string) => {
    setLoadingBooks(true);
    try {
      const list = await listBooks(uid);
      setBooks(list);
      if (uid !== OFFLINE_UID) {
        const localOnly = await loadOfflineBooks(OFFLINE_UID);
        setPendingLocalCount(localOnly.length);
      } else {
        setPendingLocalCount(0);
      }
    } finally {
      setLoadingBooks(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && effectiveUid) {
      void refreshBooks(effectiveUid);
    }
  }, [authReady, effectiveUid, refreshBooks]);

  // Persist local IndexedDB mirrors whenever books or bundle change
  useEffect(() => {
    if (!effectiveUid || loadingBooks) return;
    void saveOfflineBooks(effectiveUid, books);
  }, [effectiveUid, books, loadingBooks]);

  useEffect(() => {
    if (!effectiveUid || !bundle || loadingBundle) return;
    void saveOfflineBundle(effectiveUid, bundle);
  }, [effectiveUid, bundle, loadingBundle]);

  useEffect(() => {
    if (activeBook?.title) {
      setWindowTitle(`${activeBook.title} — Writer's Mind Palace`);
    } else {
      setWindowTitle("Writer's Mind Palace — Book Planning & Story Architecture");
    }
  }, [activeBook?.title]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setOfflineMode(false);
      setOfflineModePreferred(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleContinueOffline = () => {
    setOfflineMode(true);
    setOfflineModePreferred(true);
    setAuthError('');
  };

  const handleExitSession = async () => {
    if (user) {
      await signOut(auth);
    }
    setOfflineMode(false);
    setOfflineModePreferred(false);
    setBooks([]);
    setActiveBook(null);
    setBundle(null);
  };

  const handleSyncLocalBooks = async () => {
    if (!user || !isOnline) return;
    setSyncingLocal(true);
    try {
      await syncLocalBooksToCloud(user.uid);
      setPendingLocalCount(0);
      await refreshBooks(user.uid);
    } finally {
      setSyncingLocal(false);
    }
  };

  const handleOpenBook = async (book: Book) => {
    if (!effectiveUid) return;
    setActiveBook(book);
    setActiveTab('overview');
    setLoadingBundle(true);
    try {
      const loaded = await loadBookBundle(effectiveUid, book);
      setBundle(loaded);
    } finally {
      setLoadingBundle(false);
    }
  };

  const handleBackToLibrary = () => {
    setActiveBook(null);
    setBundle(null);
    if (effectiveUid) void refreshBooks(effectiveUid);
  };

  const handleCreateBook = async (input: {
    title: string;
    subtitle: string;
    genre: string;
    status: BookStatus;
    logline: string;
    themes: string;
    coverUrl: string;
    targetWords: number;
  }) => {
    if (!effectiveUid) return;
    const created = await createBook(effectiveUid, input);
    const nextBooks = [created, ...books];
    setBooks(nextBooks);
    await saveOfflineBooks(effectiveUid, nextBooks);
    const emptyBundle: BookBundle = {
      book: created,
      world: [],
      characters: [],
      plot: [],
      scenes: [],
      references: [],
    };
    await saveOfflineBundle(effectiveUid, emptyBundle);
    setActiveBook(created);
    setBundle(emptyBundle);
    setActiveTab('overview');
  };

  const handleDeleteBook = async (bookId: string) => {
    if (!effectiveUid) return;
    await deleteBookWithChildren(effectiveUid, bookId);
    const nextBooks = books.filter((b) => b.id !== bookId);
    setBooks(nextBooks);
    await saveOfflineBooks(effectiveUid, nextBooks);
    if (activeBook?.id === bookId) {
      setActiveBook(null);
      setBundle(null);
    }
  };

  const handleSeedSample = async () => {
    if (!effectiveUid) return;
    const seededBundle = await seedSampleBook(effectiveUid);
    const nextBooks = [seededBundle.book, ...books];
    setBooks(nextBooks);
    await saveOfflineBooks(effectiveUid, nextBooks);
    setActiveBook(seededBundle.book);
    setBundle(seededBundle);
    setActiveTab('overview');
  };

  // --- Book Overview Updates ---
  const handleUpdateBook = async (patch: Partial<Book>) => {
    if (!effectiveUid || !activeBook) return;
    await updateBook(effectiveUid, activeBook.id, patch);
    setActiveBook((prev) => (prev ? { ...prev, ...patch } : prev));
    setBundle((prev) => (prev ? { ...prev, book: { ...prev.book, ...patch } } : prev));
    setBooks((prev) => prev.map((b) => (b.id === activeBook.id ? { ...b, ...patch } : b)));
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
    if (!effectiveUid || !activeBook) return;
    const created = await createReference(effectiveUid, activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, references: [created, ...prev.references] } : prev));
  };

  const handleDeleteReference = async (refId: string) => {
    if (!effectiveUid || !activeBook) return;
    await deleteReference(effectiveUid, activeBook.id, refId);
    setBundle((prev) =>
      prev ? { ...prev, references: prev.references.filter((r) => r.id !== refId) } : prev
    );
  };

  // --- World ---
  const handleCreateWorld = async (input: { title: string; category: WorldCategory }): Promise<WorldEntry> => {
    if (!effectiveUid || !activeBook) throw new Error('No active book.');
    const created = await createWorldEntry(effectiveUid, activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, world: [...prev.world, created] } : prev));
    return created;
  };

  const handleUpdateWorld = async (entryId: string, patch: Partial<WorldEntry>) => {
    if (!effectiveUid || !activeBook) return;
    await updateWorldEntry(effectiveUid, activeBook.id, entryId, patch);
    setBundle((prev) =>
      prev ? { ...prev, world: prev.world.map((w) => (w.id === entryId ? { ...w, ...patch } : w)) } : prev
    );
  };

  const handleDeleteWorld = async (entryId: string) => {
    if (!effectiveUid || !activeBook) return;
    await deleteWorldEntry(effectiveUid, activeBook.id, entryId);
    setBundle((prev) => (prev ? { ...prev, world: prev.world.filter((w) => w.id !== entryId) } : prev));
  };

  // --- Characters ---
  const handleCreateCharacter = async (input: { name: string; role: CharacterRole }): Promise<Character> => {
    if (!effectiveUid || !activeBook) throw new Error('No active book.');
    const created = await createCharacter(effectiveUid, activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, characters: [...prev.characters, created] } : prev));
    return created;
  };

  const handleUpdateCharacter = async (charId: string, patch: Partial<Character>) => {
    if (!effectiveUid || !activeBook) return;
    await updateCharacter(effectiveUid, activeBook.id, charId, patch);
    setBundle((prev) =>
      prev
        ? { ...prev, characters: prev.characters.map((c) => (c.id === charId ? { ...c, ...patch } : c)) }
        : prev
    );
  };

  const handleDeleteCharacter = async (charId: string) => {
    if (!effectiveUid || !activeBook) return;
    await deleteCharacter(effectiveUid, activeBook.id, charId);
    setBundle((prev) =>
      prev ? { ...prev, characters: prev.characters.filter((c) => c.id !== charId) } : prev
    );
  };

  // --- Plot ---
  const handleCreatePlot = async (input: {
    act: PlotAct;
    beatType: PlotBeatType;
    order: number;
    title: string;
  }): Promise<PlotBeat> => {
    if (!effectiveUid || !activeBook) throw new Error('No active book.');
    const created = await createPlotBeat(effectiveUid, activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, plot: [...prev.plot, created] } : prev));
    return created;
  };

  const handleUpdatePlot = async (beatId: string, patch: Partial<PlotBeat>) => {
    if (!effectiveUid || !activeBook) return;
    await updatePlotBeat(effectiveUid, activeBook.id, beatId, patch);
    setBundle((prev) =>
      prev ? { ...prev, plot: prev.plot.map((b) => (b.id === beatId ? { ...b, ...patch } : b)) } : prev
    );
  };

  const handleDeletePlot = async (beatId: string) => {
    if (!effectiveUid || !activeBook) return;
    await deletePlotBeat(effectiveUid, activeBook.id, beatId);
    setBundle((prev) => (prev ? { ...prev, plot: prev.plot.filter((b) => b.id !== beatId) } : prev));
  };

  // --- Scenes ---
  const handleCreateScene = async (input: { order: number; chapter: string; title: string }): Promise<Scene> => {
    if (!effectiveUid || !activeBook) throw new Error('No active book.');
    const created = await createScene(effectiveUid, activeBook.id, input);
    setBundle((prev) => (prev ? { ...prev, scenes: [...prev.scenes, created] } : prev));
    return created;
  };

  const handleUpdateScene = async (sceneId: string, patch: Partial<Scene>) => {
    if (!effectiveUid || !activeBook) return;
    const finalPatch = patch.content !== undefined ? { ...patch, wordCount: countWords(patch.content) } : patch;
    await updateScene(effectiveUid, activeBook.id, sceneId, finalPatch);
    setBundle((prev) =>
      prev
        ? { ...prev, scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...finalPatch } : s)) }
        : prev
    );
  };

  const handleDeleteScene = async (sceneId: string) => {
    if (!effectiveUid || !activeBook) return;
    await deleteScene(effectiveUid, activeBook.id, sceneId);
    setBundle((prev) => (prev ? { ...prev, scenes: prev.scenes.filter((s) => s.id !== sceneId) } : prev));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex flex-col items-center justify-center gap-3">
        <BrandMark size="lg" />
        <p className="font-serif text-xl text-[#8C8982]">Writer's Mind Palace</p>
      </div>
    );
  }

  if (!effectiveUid) {
    return (
      <LandingView
        onSignIn={handleSignIn}
        onContinueOffline={handleContinueOffline}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const sessionNote = !isOnline
    ? 'Offline · Saved locally'
    : offlineMode
    ? 'Local session · Saved on this device'
    : '';

  return (
    <div className="min-h-screen bg-[#FAFAF9] text-[#181715]">
      <div className="no-print flex flex-col min-h-screen">
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="h-16 px-6 md:px-10 border-b border-[#E6E4DF] bg-[#FAFAF9]/95 sticky top-0 z-30 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={handleBackToLibrary}
            className="inline-flex items-center gap-2.5 font-serif text-xl font-medium tracking-tight text-[#181715] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark size="md" />
            Writer's Mind Palace
          </button>

          {activeBook ? (
            <nav className="hidden md:flex items-center gap-7 text-sm">
              {WORKSPACE_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-[#181715] font-medium border-[#181715]'
                        : 'text-[#64625D] border-transparent hover:text-[#181715]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-7 text-sm text-[#64625D]">
              {offlineMode && isOnline && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={signingIn}
                  className="hover:text-[#181715] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {signingIn ? 'Signing in...' : 'Sign in to sync'}
                </button>
              )}
              <button
                type="button"
                onClick={handleExitSession}
                className="inline-flex items-center gap-1.5 hover:text-[#181715] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {user ? 'Sign out' : 'Exit offline'}
              </button>
            </nav>
          )}

          {activeBook ? (
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              disabled={!bundle}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New book
            </button>
          )}
        </header>

        {/* Quiet offline / local-sync notice when relevant */}
        {(sessionNote || (user && pendingLocalCount > 0 && isOnline)) && !activeBook && (
          <div className="bg-white border-b border-[#E6E4DF] px-6 md:px-10 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[#64625D]">
            <span>
              {sessionNote ||
                `${pendingLocalCount} offline ${pendingLocalCount === 1 ? 'book is' : 'books are'} saved locally on this device.`}
            </span>
            {user && pendingLocalCount > 0 && isOnline && (
              <button
                type="button"
                onClick={handleSyncLocalBooks}
                disabled={syncingLocal}
                className="inline-flex items-center gap-1.5 text-[#1E3A8A] hover:underline font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${syncingLocal ? 'animate-spin' : ''}`} />
                {syncingLocal ? 'Syncing...' : 'Upload to account'}
              </button>
            )}
          </div>
        )}

        {/* Sub-bar inside Book Workspace (Breadcrumb + Mobile Tabs) */}
        {activeBook && (
          <div className="border-b border-[#E6E4DF] bg-white px-6 md:px-10 py-2.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <button
                type="button"
                onClick={handleBackToLibrary}
                className="inline-flex items-center gap-1 text-[#64625D] hover:text-[#181715] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Library
              </button>
              <span aria-hidden="true" className="text-[#C8C4BA]">/</span>
              <span className="font-serif text-sm text-[#181715] truncate">{activeBook.title}</span>
              {sessionNote && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline text-[#C8C4BA]">·</span>
                  <span className="hidden sm:inline text-[#8C8982] whitespace-nowrap shrink-0">{sessionNote}</span>
                </>
              )}
            </div>

            <div className="flex md:hidden items-center gap-1 overflow-x-auto">
              {WORKSPACE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1 text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id ? 'bg-[#181715] text-white' : 'text-[#64625D]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExitSession}
              className="hidden md:inline-flex items-center gap-1 text-xs text-[#8C8982] hover:text-[#181715] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              {user ? 'Sign out' : 'Exit offline'}
            </button>
          </div>
        )}

        {/* Active View */}
        <div className="flex-1">
          {!activeBook ? (
            <LibraryView
              books={books}
              loading={loadingBooks}
              onOpenBook={handleOpenBook}
              onCreateBook={handleCreateBook}
              onDeleteBook={handleDeleteBook}
              onSeedSample={handleSeedSample}
              showNewModal={showNewModal}
              setShowNewModal={setShowNewModal}
            />
          ) : loadingBundle || !bundle ? (
            <div className="max-w-5xl mx-auto px-6 md:px-10 py-16">
              <p className="text-sm text-[#8C8982]">Opening book notes...</p>
            </div>
          ) : activeTab === 'overview' ? (
            <BookOverviewView
              bundle={bundle}
              onUpdateBook={handleUpdateBook}
              onNavigateTab={setActiveTab}
              onAddReference={handleAddReference}
              onDeleteReference={handleDeleteReference}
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
              references={bundle.references}
              onCreate={handleCreatePlot}
              onUpdate={handleUpdatePlot}
              onDelete={handleDeletePlot}
              onAddReference={handleAddReference}
              onDeleteReference={handleDeleteReference}
            />
          ) : (
            <ScenesView
              scenes={bundle.scenes}
              characters={bundle.characters}
              references={bundle.references}
              onCreate={handleCreateScene}
              onUpdate={handleUpdateScene}
              onDelete={handleDeleteScene}
              onAddReference={handleAddReference}
              onDeleteReference={handleDeleteReference}
            />
          )}
        </div>

        {showExportModal && bundle && (
          <ExportModal bundle={bundle} onClose={() => setShowExportModal(false)} />
        )}
      </div>

      {/* Print-only Full Book Layout */}
      {bundle && <PrintDocument bundle={bundle} />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FolioApp />
    </ErrorBoundary>
  );
}
