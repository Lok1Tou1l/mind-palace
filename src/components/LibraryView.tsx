import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { saveLocalImage } from '../lib/localImages';
import {
  BOOK_STATUSES,
  type Book,
  type BookStatus,
  formatRelativeDate,
  isValidImageOrLinkUrl,
} from '../types/models';

interface LibraryViewProps {
  books: Book[];
  loading: boolean;
  onOpenBook: (book: Book) => void;
  onCreateBook: (input: {
    title: string;
    subtitle: string;
    genre: string;
    status: BookStatus;
    logline: string;
    themes: string;
    coverUrl: string;
    targetWords: number;
  }) => Promise<void>;
  onDeleteBook: (bookId: string) => Promise<void>;
  onSeedSample: () => Promise<void>;
  showNewModal: boolean;
  setShowNewModal: (open: boolean) => void;
}

export function LibraryView({
  books,
  loading,
  onOpenBook,
  onCreateBook,
  onDeleteBook,
  onSeedSample,
  showNewModal,
  setShowNewModal,
}: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BookStatus>('All');
  const [seeding, setSeeding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [genre, setGenre] = useState('');
  const [status, setStatus] = useState<BookStatus>('Concept');
  const [logline, setLogline] = useState('');
  const [themes, setThemes] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [targetWords, setTargetWords] = useState(65000);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        b.genre.toLowerCase().includes(q) ||
        b.logline.toLowerCase().includes(q)
      );
    });
  }, [books, search, statusFilter]);

  const resetForm = () => {
    setTitle('');
    setSubtitle('');
    setGenre('');
    setStatus('Concept');
    setLogline('');
    setThemes('');
    setCoverUrl('');
    setTargetWords(65000);
    setFormError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a book title.');
      return;
    }
    if (coverUrl.trim() && !isValidImageOrLinkUrl(coverUrl)) {
      setFormError('Cover URL must start with https:// or http://.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      await onCreateBook({
        title: title.trim(),
        subtitle: subtitle.trim(),
        genre: genre.trim(),
        status,
        logline: logline.trim(),
        themes: themes.trim(),
        coverUrl: coverUrl.trim(),
        targetWords,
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

  return (
    <main className="max-w-7xl mx-auto px-6 md:px-10 py-10 md:py-14">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#E6E4DF]">
        <div>
          <h1 className="font-serif text-3xl md:text-4xl text-[#181715] tracking-tight">Library</h1>
          <p className="text-sm text-[#64625D] mt-2">
            {books.length === 0
              ? 'Start a new book project or open a sample workspace.'
              : `${books.length} ${books.length === 1 ? 'book' : 'books'} in your archive`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {books.length === 0 && !loading && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="px-4 py-2 text-xs font-medium text-[#181715] bg-white border border-[#E6E4DF] hover:border-[#181715] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {seeding ? 'Creating sample...' : 'Load sample book'}
            </button>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8C8982] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles or genre..."
              className="w-56 pl-9 pr-3 py-2 text-xs bg-white border border-[#E6E4DF] focus:border-[#181715] transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Filter Segmented Control */}
      <div className="flex items-center gap-1 overflow-x-auto py-5">
        {(['All', ...BOOK_STATUSES] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === s
                ? 'bg-[#181715] text-white'
                : 'text-[#64625D] hover:text-[#181715] hover:bg-[#F3F2EF]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Book Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse space-y-3">
              <div className="aspect-[3/4] bg-[#ECEAE4]" />
              <div className="h-5 bg-[#ECEAE4] w-3/4" />
              <div className="h-3 bg-[#ECEAE4] w-1/2" />
            </div>
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="border border-dashed border-[#D4D1C9] bg-white py-20 px-6 text-center mt-2">
          <BookOpen className="w-6 h-6 text-[#8C8982] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#181715]">
            {books.length === 0 ? 'Your shelf is empty' : 'No matching books'}
          </h2>
          <p className="text-sm text-[#64625D] mt-2 max-w-md mx-auto">
            {books.length === 0
              ? 'Create your first book to organize world building, character profiles, plot outlines, and scenes.'
              : 'Try adjusting your search query or status filter.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New book
            </button>
            {books.length === 0 && (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="px-4 py-2 text-xs font-medium text-[#181715] bg-[#F3F2EF] hover:bg-[#E6E4DF] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {seeding ? 'Loading...' : 'Explore sample book'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-12 pt-2">
          {filteredBooks.map((book) => (
            <article key={book.id} className="group flex flex-col">
              <div className="relative aspect-[3/4] bg-[#F1EFEA] border border-[#E6E4DF] overflow-hidden mb-4">
                <SmartImage
                  src={book.coverUrl}
                  alt={book.title}
                  fallbackTitle={book.title}
                  fallbackSubtitle={book.genre || book.status}
                  onClick={() => onOpenBook(book)}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDelete(book);
                  }}
                  aria-label={`Delete ${book.title}`}
                  className="absolute top-3 right-3 p-2 bg-white/90 text-[#181715] hover:text-red-700 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => onOpenBook(book)}
                className="text-left group-hover:text-[#1E3A8A] transition-colors cursor-pointer"
              >
                <h2 className="font-serif text-xl leading-snug text-[#181715] group-hover:text-[#1E3A8A]">
                  {book.title}
                </h2>
              </button>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64625D] mt-1.5">
                {book.genre && (
                  <>
                    <span>{book.genre}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>{book.status}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatRelativeDate(book.updatedAt)}</span>
              </div>
              {book.logline && (
                <p className="text-xs text-[#8C8982] mt-2 leading-relaxed line-clamp-2">
                  {book.logline}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {/* New Book Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 bg-[#181715]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowNewModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E6E4DF] w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 md:p-8"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E6E4DF]">
              <h2 className="font-serif text-2xl text-[#181715]">New Book</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                aria-label="Close"
                className="p-1.5 text-[#64625D] hover:text-[#181715] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-5">
              <div>
                <label className="block text-xs font-medium text-[#181715] mb-1.5">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Working title"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#181715] mb-1.5">Subtitle</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Optional subtitle or series label"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#181715] mb-1.5">Genre</label>
                  <input
                    type="text"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder="e.g. Literary Fiction"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#181715] mb-1.5">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BookStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715]"
                  >
                    {BOOK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#181715] mb-1.5">Target Words</label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    step={1000}
                    value={targetWords}
                    onChange={(e) => setTargetWords(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715] font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#181715] mb-1.5">Logline</label>
                <textarea
                  rows={2}
                  value={logline}
                  onChange={(e) => setLogline(e.target.value)}
                  placeholder="One or two sentences summarizing the premise..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715] resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#181715] mb-1.5">Themes</label>
                <input
                  type="text"
                  value={themes}
                  onChange={(e) => setThemes(e.target.value)}
                  placeholder="Memory, exile, duty..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#181715]">Cover Picture</label>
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
                    className="inline-flex items-center gap-1 text-xs text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    Upload file
                  </button>
                </div>
                <input
                  type="text"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="Paste an image URL (https://...) or upload a cover"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715]"
                />
              </div>

              {formError && <p className="text-xs text-red-700">{formError}</p>}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E6E4DF]">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowNewModal(false);
                  }}
                  className="px-4 py-2 text-xs text-[#64625D] hover:text-[#181715] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? 'Creating...' : 'Create book'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#181715]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E6E4DF] w-full max-w-md p-6"
          >
            <h3 className="font-serif text-xl text-[#181715]">Delete book?</h3>
            <p className="text-sm text-[#64625D] mt-2 leading-relaxed">
              This will permanently remove <strong className="text-[#181715]">{confirmDelete.title}</strong> and all of its world entries, characters, plot beats, scenes, and references.
            </p>
            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs text-[#64625D] hover:text-[#181715] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
