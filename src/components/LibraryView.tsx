import React, { useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, BookOpen, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { LoadingMark, LoadingOverlay } from './LoadingMark';
import { SmartImage } from './SmartImage';
import { saveLocalImage } from '../lib/localImages';
import type { LibraryFilter } from './AppSidebar';
import {
  type Book,
  formatRelativeDate,
  isValidImageOrLinkUrl,
  timestampToMs,
} from '../types/models';

interface LibraryViewProps {
  books: Book[];
  loading: boolean;
  filterMode: LibraryFilter;
  onOpenBook: (book: Book) => void;
  onCreateBook: (input: {
    title: string;
    subtitle: string;
    genre: string;
    logline: string;
    coverUrl: string;
  }) => Promise<void>;
  onToggleArchive: (bookId: string, archived: boolean) => Promise<void>;
  onDeleteBook: (bookId: string) => Promise<void>;
  onSeedSample: () => Promise<void>;
  showNewModal: boolean;
  setShowNewModal: (open: boolean) => void;
}

const HEADINGS: Record<LibraryFilter, { title: string; subtitle: string }> = {
  all: { title: 'Your Library', subtitle: 'A quiet place for your next story.' },
  recent: { title: 'Recent Books', subtitle: 'Pick up where you left off.' },
  archived: { title: 'Archived', subtitle: 'Completed or paused projects kept out of view.' },
};

export function LibraryView({
  books,
  loading,
  filterMode,
  onOpenBook,
  onCreateBook,
  onToggleArchive,
  onDeleteBook,
  onSeedSample,
  showNewModal,
  setShowNewModal,
}: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Minimal Book Creation state (allow creating an empty book with just a title!)
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [genre, setGenre] = useState('');
  const [logline, setLogline] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const visibleBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = books.filter((b) => (filterMode === 'archived' ? Boolean(b.archived) : !b.archived));

    if (filterMode === 'recent') {
      list = [...list].sort((a, b) => timestampToMs(b.updatedAt) - timestampToMs(a.updatedAt)).slice(0, 8);
    }

    if (!q) return list;
    return list.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        b.genre.toLowerCase().includes(q) ||
        b.logline.toLowerCase().includes(q)
    );
  }, [books, filterMode, search]);

  const resetForm = () => {
    setTitle('');
    setSubtitle('');
    setGenre('');
    setLogline('');
    setCoverUrl('');
    setFormError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim() || 'Untitled Book';
    if (coverUrl.trim() && !isValidImageOrLinkUrl(coverUrl)) {
      setFormError('Cover URL must start with https:// or http://.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      await onCreateBook({
        title: finalTitle,
        subtitle: subtitle.trim(),
        genre: genre.trim(),
        logline: logline.trim(),
        coverUrl: coverUrl.trim(),
      });
      resetForm();
      setShowNewModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ref = await saveLocalImage(file);
      setCoverUrl(ref);
      setFormError('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      if (coverFileRef.current) coverFileRef.current.value = '';
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedSample();
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteBook(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const copy = HEADINGS[filterMode];

  return (
    <main className="max-w-[1040px] mx-auto px-6 md:px-10 py-10 md:py-14">
      {(seeding || submitting || deleting) && (
        <LoadingOverlay
          fullScreen
          label={
            seeding
              ? 'Creating sample book...'
              : deleting
              ? 'Deleting book...'
              : 'Creating book...'
          }
        />
      )}

      {/* Calm Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-4xl md:text-[42px] leading-tight text-[var(--text-primary)] tracking-tight">
            {copy.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-2">
            {copy.subtitle}
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter books..."
            className="w-56 pl-9 pr-3 py-2 rounded-[8px] text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* Count Line */}
      <div className="flex items-center justify-between pt-6 pb-5">
        <p className="text-xs text-[var(--text-muted)] tabular-nums">
          {visibleBooks.length} {visibleBooks.length === 1 ? 'book' : 'books'}
        </p>
        {books.length === 0 && !loading && (
          <button
            type="button"
            onClick={() => void handleSeed()}
            disabled={seeding}
            className="text-xs text-[var(--accent-secondary)] hover:underline cursor-pointer disabled:opacity-50"
          >
            Load sample book
          </button>
        )}
      </div>

      {/* Shelf */}
      {loading ? (
        <div className="py-24 flex items-center justify-center">
          <LoadingMark size="md" label="Opening your shelf..." />
        </div>
      ) : visibleBooks.length === 0 ? (
        <div className="py-24 px-6 text-center rounded-[16px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45">
          <BookOpen className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-4" />
          <h2 className="font-serif text-2xl text-[var(--text-primary)]">
            {filterMode === 'archived'
              ? 'No archived books'
              : search.trim()
              ? 'No matching books'
              : 'Every story starts somewhere.'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-md mx-auto leading-relaxed">
            {filterMode === 'archived'
              ? 'Archive finished or paused books anytime to keep your active shelf calm.'
              : search.trim()
              ? 'Try another title or genre.'
              : "You haven't created a book yet. Start with an empty project or explore a sample book."}
          </p>
          {filterMode !== 'archived' && !search.trim() && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create your first book
              </button>
              <button
                type="button"
                onClick={() => void handleSeed()}
                disabled={seeding}
                className="px-4 py-2.5 rounded-[8px] text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Explore sample book
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
          {visibleBooks.map((book) => (
            <article key={book.id} className="group flex flex-col">
              <div className="relative aspect-[3/4] rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden mb-4 transition-colors group-hover:border-[var(--accent-primary)]/60">
                <SmartImage
                  src={book.coverUrl}
                  alt={book.title}
                  fallbackTitle={book.title}
                  fallbackSubtitle={book.genre || book.status}
                  onClick={() => onOpenBook(book)}
                  className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onToggleArchive(book.id, !book.archived);
                    }}
                    title={book.archived ? 'Restore to library' : 'Archive book'}
                    aria-label={book.archived ? `Restore ${book.title}` : `Archive ${book.title}`}
                    className="p-2 rounded-[6px] bg-[var(--bg-primary)]/85 border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                  >
                    {book.archived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDelete(book);
                    }}
                    title="Delete book"
                    aria-label={`Delete ${book.title}`}
                    className="p-2 rounded-[6px] bg-[var(--bg-primary)]/85 border border-[var(--border-subtle)] text-[var(--text-primary)] hover:text-[var(--error)] hover:border-[var(--error)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenBook(book)}
                className="text-left cursor-pointer"
              >
                <h2 className="font-serif text-[23px] leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-secondary)] transition-colors">
                  {book.title}
                </h2>
              </button>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {[book.genre || 'Untitled Genre', book.status, formatRelativeDate(book.updatedAt)].join(' · ')}
              </p>
            </article>
          ))}
        </div>
      )}

      {/* New Book Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 bg-[var(--overlay-bg)] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowNewModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[12px] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 md:p-7 shadow-2xl animate-dialog-in"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
              <h2 className="font-serif text-2xl text-[var(--text-primary)]">New Book</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                aria-label="Close"
                className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-5">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1.5">Book title</label>
                <input
                  type="text"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Untitled"
                  className="w-full px-3.5 py-2.5 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1.5">Subtitle (optional)</label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Series or subtitle"
                    className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1.5">Genre</label>
                  <input
                    type="text"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder="e.g. Literary Fantasy"
                    className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1.5">Short description</label>
                <textarea
                  rows={2}
                  value={logline}
                  onChange={(e) => setLogline(e.target.value)}
                  placeholder="Optional premise — you can fill this in later..."
                  className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">Cover image (optional)</label>
                  <input
                    ref={coverFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => coverFileRef.current?.click()}
                    className="inline-flex items-center gap-1 text-xs text-[var(--accent-secondary)] hover:underline cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    Upload
                  </button>
                </div>
                <input
                  type="text"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="Paste an image URL (https://...)"
                  className="w-full px-3.5 py-2 rounded-[8px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              {formError && <p className="text-xs text-[var(--error)]">{formError}</p>}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowNewModal(false);
                  }}
                  className="px-4 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Create book
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-[var(--overlay-bg)] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[12px] w-full max-w-md p-6 shadow-2xl animate-dialog-in"
          >
            <h3 className="font-serif text-xl text-[var(--text-primary)]">Delete book?</h3>
            <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
              This will permanently remove <strong className="text-[var(--text-primary)]">{confirmDelete.title}</strong> and all of its world entries, characters, plot beats, scenes, and references from this device.
            </p>
            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteConfirm()}
                disabled={deleting}
                className="px-4 py-2 rounded-[8px] text-xs font-medium text-[#17131F] bg-[var(--error)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
