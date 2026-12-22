import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Link2, Plus, Trash2, Upload } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { saveLocalImage } from '../lib/localImages';
import {
  BOOK_STATUSES,
  type Book,
  type BookBundle,
  type BookStatus,
  REFERENCE_SECTIONS,
  REFERENCE_TYPES,
  type ReferenceSection,
  type ReferenceType,
  type WorkspaceTab,
} from '../types/models';

interface BookOverviewViewProps {
  bundle: BookBundle;
  onUpdateBook: (patch: Partial<Book>) => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onAddReference: (input: {
    title: string;
    refType: ReferenceType;
    targetSection: ReferenceSection;
    targetId: string;
    url: string;
    notes: string;
  }) => Promise<void>;
  onDeleteReference: (refId: string) => Promise<void>;
}

export function BookOverviewView({
  bundle,
  onUpdateBook,
  onNavigateTab,
  onAddReference,
  onDeleteReference,
}: BookOverviewViewProps) {
  const { book, world, characters, plot, scenes, references } = bundle;
  const totalWords = scenes.reduce((sum, s) => sum + (s.wordCount || 0), 0);
  const progressPct = book.targetWords > 0 ? Math.min(100, Math.round((totalWords / book.targetWords) * 100)) : 0;

  const [draft, setDraft] = useState({
    title: book.title,
    subtitle: book.subtitle,
    genre: book.genre,
    status: book.status,
    logline: book.logline,
    themes: book.themes,
    coverUrl: book.coverUrl,
    targetWords: book.targetWords,
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [refFilter, setRefFilter] = useState<'All' | ReferenceType>('All');
  const [showRefForm, setShowRefForm] = useState(false);
  const [refTitle, setRefTitle] = useState('');
  const [refType, setRefType] = useState<ReferenceType>('Link');
  const [refSection, setRefSection] = useState<ReferenceSection>('General');
  const [refUrl, setRefUrl] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const coverRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft({
      title: book.title,
      subtitle: book.subtitle,
      genre: book.genre,
      status: book.status,
      logline: book.logline,
      themes: book.themes,
      coverUrl: book.coverUrl,
      targetWords: book.targetWords,
    });
  }, [book.id, book.title, book.subtitle, book.genre, book.status, book.logline, book.themes, book.coverUrl, book.targetWords]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdateBook(draft);
      setSavedNotice('Saved');
      setTimeout(() => setSavedNotice(''), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const localRef = await saveLocalImage(file);
    setDraft((prev) => ({ ...prev, coverUrl: localRef }));
    await onUpdateBook({ coverUrl: localRef });
    if (coverRef.current) coverRef.current.value = '';
  };

  const handleAddRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refTitle.trim()) return;
    await onAddReference({
      title: refTitle.trim(),
      refType,
      targetSection: refSection,
      targetId: '',
      url: refUrl.trim(),
      notes: refNotes.trim(),
    });
    setRefTitle('');
    setRefUrl('');
    setRefNotes('');
    setShowRefForm(false);
  };

  const visibleRefs = references.filter((r) => refFilter === 'All' || r.refType === refFilter);

  return (
    <div className="max-w-6xl mx-auto px-6 md:px-10 py-10 space-y-12">
      {/* Main Split: Cover + Editable Book Sheet */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
        <div className="md:col-span-4 lg:col-span-3 space-y-3">
          <div className="aspect-[3/4] bg-[#F1EFEA] border border-[#E6E4DF] overflow-hidden">
            <SmartImage
              src={draft.coverUrl}
              alt={draft.title}
              fallbackTitle={draft.title}
              fallbackSubtitle={draft.genre || draft.status}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <input
              ref={coverRef}
              type="file"
              accept="image/*"
              onChange={handleCoverUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => coverRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-xs text-[#64625D] hover:text-[#181715] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Change cover
            </button>
            {draft.coverUrl && (
              <button
                type="button"
                onClick={async () => {
                  setDraft((p) => ({ ...p, coverUrl: '' }));
                  await onUpdateBook({ coverUrl: '' });
                }}
                className="text-xs text-[#8C8982] hover:text-red-700 cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
          <input
            type="text"
            value={draft.coverUrl}
            onChange={(e) => setDraft((p) => ({ ...p, coverUrl: e.target.value }))}
            onBlur={() => {
              if (draft.coverUrl !== book.coverUrl) void handleSave();
            }}
            placeholder="Cover image URL..."
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E6E4DF] focus:border-[#181715]"
          />
        </div>

        <div className="md:col-span-8 lg:col-span-9 space-y-5">
          <div>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              placeholder="Book title"
              className="w-full font-serif text-3xl md:text-4xl text-[#181715] bg-transparent border-b border-transparent hover:border-[#E6E4DF] focus:border-[#181715] pb-1 focus:outline-none"
            />
            <input
              type="text"
              value={draft.subtitle}
              onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
              placeholder="Add a subtitle or series note..."
              className="w-full font-serif italic text-lg text-[#64625D] bg-transparent border-b border-transparent hover:border-[#E6E4DF] focus:border-[#181715] py-1 mt-1 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <label className="block text-xs text-[#8C8982] mb-1">Genre</label>
              <input
                type="text"
                value={draft.genre}
                onChange={(e) => setDraft((p) => ({ ...p, genre: e.target.value }))}
                placeholder="Genre"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#8C8982] mb-1">Status</label>
              <select
                value={draft.status}
                onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value as BookStatus }))}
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
              <label className="block text-xs text-[#8C8982] mb-1">Target Word Count</label>
              <input
                type="number"
                min={0}
                max={1000000}
                step={500}
                value={draft.targetWords}
                onChange={(e) => setDraft((p) => ({ ...p, targetWords: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715] font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#8C8982] mb-1">Logline &amp; Premise</label>
            <textarea
              rows={3}
              value={draft.logline}
              onChange={(e) => setDraft((p) => ({ ...p, logline: e.target.value }))}
              placeholder="Summarize the central conflict, stakes, and hook..."
              className="w-full px-3 py-2.5 text-sm leading-relaxed bg-white border border-[#E6E4DF] focus:border-[#181715] resize-y"
            />
          </div>

          <div>
            <label className="block text-xs text-[#8C8982] mb-1">Themes &amp; Motifs</label>
            <input
              type="text"
              value={draft.themes}
              onChange={(e) => setDraft((p) => ({ ...p, themes: e.target.value }))}
              placeholder="Memory, identity, quiet ambition..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#E6E4DF] focus:border-[#181715]"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[#8C8982]">{savedNotice}</span>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save overview'}
            </button>
          </div>
        </div>
      </section>

      {/* Book Structure Index Row */}
      <section className="grid grid-cols-2 md:grid-cols-4 border-t border-b border-[#E6E4DF] divide-y md:divide-y-0 md:divide-x divide-[#E6E4DF]">
        <button
          type="button"
          onClick={() => onNavigateTab('world')}
          className="p-6 text-left hover:bg-white transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#8C8982]">World Building</p>
          <p className="font-serif text-3xl text-[#181715] mt-1 tabular-nums">{world.length}</p>
          <p className="text-xs text-[#64625D] mt-1">Locations, lore &amp; systems</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('characters')}
          className="p-6 text-left hover:bg-white transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#8C8982]">Characters</p>
          <p className="font-serif text-3xl text-[#181715] mt-1 tabular-nums">{characters.length}</p>
          <p className="text-xs text-[#64625D] mt-1">Profiles &amp; relationships</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('plot')}
          className="p-6 text-left hover:bg-white transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#8C8982]">Plot Outline</p>
          <p className="font-serif text-3xl text-[#181715] mt-1 tabular-nums">{plot.length}</p>
          <p className="text-xs text-[#64625D] mt-1">Acts, arcs &amp; beats</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('scenes')}
          className="p-6 text-left hover:bg-white transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#8C8982]">Scenes &amp; Draft</p>
          <p className="font-serif text-3xl text-[#181715] mt-1 tabular-nums">{scenes.length}</p>
          <p className="text-xs text-[#64625D] mt-1 tabular-nums">
            {totalWords.toLocaleString()} words{book.targetWords > 0 ? ` (${progressPct}%)` : ''}
          </p>
        </button>
      </section>

      {/* Book-wide References & Research Archive */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E6E4DF]">
          <div>
            <h2 className="font-serif text-2xl text-[#181715]">References &amp; Research</h2>
            <p className="text-xs text-[#64625D] mt-1">
              Links, citations, quotes, and notes gathered across every section of this book.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRefForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#181715] bg-white border border-[#E6E4DF] hover:border-[#181715] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Add reference
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto py-4">
          {(['All', ...REFERENCE_TYPES] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setRefFilter(type)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                refFilter === type
                  ? 'bg-[#181715] text-white'
                  : 'text-[#64625D] hover:text-[#181715] hover:bg-[#F3F2EF]'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {showRefForm && (
          <form onSubmit={handleAddRef} className="bg-white border border-[#E6E4DF] p-5 space-y-3 mb-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={refTitle}
                onChange={(e) => setRefTitle(e.target.value)}
                placeholder="Title or source name"
                className="sm:col-span-2 px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
              />
              <select
                value={refType}
                onChange={(e) => setRefType(e.target.value as ReferenceType)}
                className="px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
              >
                {REFERENCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={refSection}
                onChange={(e) => setRefSection(e.target.value as ReferenceSection)}
                className="px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
              >
                {REFERENCE_SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="url"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder="Optional URL (https://...)"
              className="w-full px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
            />
            <textarea
              rows={2}
              value={refNotes}
              onChange={(e) => setRefNotes(e.target.value)}
              placeholder="Excerpt, citation, or notes..."
              className="w-full px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRefForm(false)}
                className="px-3 py-1.5 text-xs text-[#64625D] hover:text-[#181715] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] cursor-pointer"
              >
                Save reference
              </button>
            </div>
          </form>
        )}

        {visibleRefs.length === 0 ? (
          <p className="text-sm text-[#8C8982] py-8 border-t border-[#E6E4DF]">
            No references saved under this filter yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#E6E4DF] border-t border-[#E6E4DF]">
            {visibleRefs.map((ref) => (
              <li key={ref.id} className="py-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium text-[#181715]">{ref.title}</span>
                    <span aria-hidden="true" className="text-[#8C8982]">·</span>
                    <span className="text-xs text-[#64625D]">{ref.refType}</span>
                    <span aria-hidden="true" className="text-[#8C8982]">·</span>
                    <span className="text-xs text-[#8C8982]">{ref.targetSection}</span>
                  </div>
                  {ref.notes && (
                    <p className="text-sm text-[#64625D] mt-1 leading-relaxed whitespace-pre-wrap max-w-3xl">
                      {ref.notes}
                    </p>
                  )}
                  {ref.url && (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-xs text-[#1E3A8A] hover:underline mt-1.5"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span className="truncate max-w-md">{ref.url}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteReference(ref.id)}
                  aria-label="Delete reference"
                  className="p-1.5 text-[#8C8982] hover:text-red-700 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
