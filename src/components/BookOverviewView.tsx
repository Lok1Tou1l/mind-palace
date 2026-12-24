import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Upload } from 'lucide-react';
import { LoadingMark } from './LoadingMark';
import { SmartImage } from './SmartImage';
import { saveLocalImage } from '../lib/localImages';
import {
  BOOK_STATUSES,
  type Book,
  type BookBundle,
  type BookStatus,
  formatRelativeDate,
  timestampToMs,
  type WorkspaceTab,
} from '../types/models';

interface BookOverviewViewProps {
  bundle: BookBundle;
  onUpdateBook: (patch: Partial<Book>) => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onContinueWriting: (sceneId?: string) => void;
}

export function BookOverviewView({
  bundle,
  onUpdateBook,
  onNavigateTab,
  onContinueWriting,
}: BookOverviewViewProps) {
  const { book, world, characters, plot, scenes, references } = bundle;
  const totalWords = scenes.reduce((sum, s) => sum + (s.wordCount || 0), 0);
  const progressPct = book.targetWords > 0 ? Math.min(100, Math.round((totalWords / book.targetWords) * 100)) : 0;

  const [editingDetails, setEditingDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const coverRef = useRef<HTMLInputElement>(null);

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

  const lastEditedScene = useMemo(() => {
    if (scenes.length === 0) return null;
    return [...scenes].sort((a, b) => timestampToMs(b.updatedAt) - timestampToMs(a.updatedAt))[0];
  }, [scenes]);

  const recentItems = useMemo(() => {
    const items: { id: string; title: string; kind: string; tab: WorkspaceTab; updatedAt: number }[] = [];
    world.forEach((w) => items.push({ id: `w-${w.id}`, title: w.title, kind: 'World', tab: 'world', updatedAt: timestampToMs(w.updatedAt) }));
    characters.forEach((c) => items.push({ id: `c-${c.id}`, title: c.name, kind: 'Character', tab: 'characters', updatedAt: timestampToMs(c.updatedAt) }));
    plot.forEach((p) => items.push({ id: `p-${p.id}`, title: p.title, kind: 'Plot', tab: 'plot', updatedAt: timestampToMs(p.updatedAt) }));
    scenes.forEach((s) => items.push({ id: `s-${s.id}`, title: s.title, kind: 'Scene', tab: 'scenes', updatedAt: timestampToMs(s.updatedAt) }));
    return items.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
  }, [characters, plot, scenes, world]);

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

  const sectionShortcuts: { tab: WorkspaceTab; title: string; meta: string }[] = [
    { tab: 'world', title: 'World Building', meta: `${world.length} ${world.length === 1 ? 'entry' : 'entries'}` },
    { tab: 'characters', title: 'Characters', meta: `${characters.length} ${characters.length === 1 ? 'profile' : 'profiles'}` },
    { tab: 'plot', title: 'Plot Outline', meta: `${plot.length} ${plot.length === 1 ? 'beat' : 'beats'}` },
    { tab: 'scenes', title: 'Scenes', meta: `${scenes.length} ${scenes.length === 1 ? 'scene' : 'scenes'}` },
    { tab: 'references', title: 'References', meta: `${references.length} ${references.length === 1 ? 'item' : 'items'}` },
  ];

  return (
    <div className="max-w-[1040px] mx-auto px-6 md:px-10 py-10 md:py-14 space-y-14">
      {/* 1. Book Identity */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
        <div className="md:col-span-4 lg:col-span-3 space-y-3">
          <div className="aspect-[3/4] rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
            <SmartImage
              src={draft.coverUrl}
              alt={draft.title}
              fallbackTitle={draft.title}
              fallbackSubtitle={draft.genre || draft.status}
              className="w-full h-full object-cover"
            />
          </div>
          <input ref={coverRef} type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => coverRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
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
                className="text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="md:col-span-8 lg:col-span-9 flex flex-col justify-center pt-1">
          <p className="text-xs text-[var(--text-secondary)]">
            {[book.genre || 'Untitled Genre', book.status, `Updated ${formatRelativeDate(book.updatedAt)}`].join(' · ')}
          </p>
          <h1 className="font-serif text-4xl md:text-5xl leading-[1.08] text-[var(--text-primary)] tracking-tight mt-3">
            {book.title}
          </h1>
          {book.subtitle && (
            <p className="font-serif italic text-xl text-[var(--text-secondary)] mt-2">{book.subtitle}</p>
          )}
          <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed mt-5 max-w-2xl">
            {book.logline || 'Add a short premise to keep the heart of this story close at hand.'}
          </p>

          {/* 2. Main Action */}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onContinueWriting(lastEditedScene?.id)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-[8px] text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer"
            >
              Continue Writing
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setEditingDetails((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-[8px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
            >
              Book details
              {editingDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </section>

      {/* Collapsible Book Details Editor */}
      {editingDetails && (
        <section className="rounded-[12px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 md:p-7 space-y-5 animate-dialog-in">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">Title</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">Subtitle</label>
              <input
                type="text"
                value={draft.subtitle}
                onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">Genre</label>
              <input
                type="text"
                value={draft.genre}
                onChange={(e) => setDraft((p) => ({ ...p, genre: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">Status</label>
              <select
                value={draft.status}
                onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value as BookStatus }))}
                className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {BOOK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">Writing Target</label>
              <input
                type="number"
                min={0}
                max={1000000}
                step={500}
                value={draft.targetWords}
                onChange={(e) => setDraft((p) => ({ ...p, targetWords: Number(e.target.value) }))}
                className="w-full px-3.5 py-2 rounded-[8px] text-sm font-mono tabular-nums bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1.5">Synopsis / Logline</label>
            <textarea
              rows={3}
              value={draft.logline}
              onChange={(e) => setDraft((p) => ({ ...p, logline: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-[8px] text-sm leading-relaxed bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">Themes &amp; Motifs</label>
              <input
                type="text"
                value={draft.themes}
                onChange={(e) => setDraft((p) => ({ ...p, themes: e.target.value }))}
                placeholder="Memory, exile, duty..."
                className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">Cover URL</label>
              <input
                type="text"
                value={draft.coverUrl}
                onChange={(e) => setDraft((p) => ({ ...p, coverUrl: e.target.value }))}
                placeholder="https://..."
                className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            {savedNotice && <span className="text-xs text-[var(--success)]">{savedNotice}</span>}
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="px-5 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 cursor-pointer"
            >
              {saving ? <LoadingMark inline size="xs" label="Saving..." /> : 'Save details'}
            </button>
          </div>
        </section>
      )}

      {/* 3. Progress Bar */}
      <section className="py-6 border-t border-b border-[var(--border-subtle)] space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Current word count</p>
            <p className="font-serif text-3xl text-[var(--text-primary)] tabular-nums mt-0.5">
              {totalWords.toLocaleString()}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[var(--text-muted)]">Writing target</p>
            <p className="text-sm font-mono text-[var(--text-secondary)] tabular-nums mt-1">
              {book.targetWords > 0 ? `${book.targetWords.toLocaleString()} words · ${progressPct}%` : 'No target set'}
            </p>
          </div>
        </div>
        {book.targetWords > 0 && (
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-secondary)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </section>

      {/* 4. Workspace Shortcuts */}
      <section>
        <h2 className="font-serif text-2xl text-[var(--text-primary)] mb-5">Your workspace</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sectionShortcuts.map((s) => (
            <button
              key={s.tab}
              type="button"
              onClick={() => onNavigateTab(s.tab)}
              className="group p-5 rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)]/70 hover:bg-[var(--bg-elevated)] text-left transition-colors cursor-pointer"
            >
              <p className="font-serif text-xl text-[var(--text-primary)] group-hover:text-[var(--accent-secondary)] transition-colors">
                {s.title}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">{s.meta}</p>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Recently Edited */}
      {recentItems.length > 0 && (
        <section>
          <h2 className="font-serif text-2xl text-[var(--text-primary)] mb-4">Recently edited</h2>
          <ul className="divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
            {recentItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onNavigateTab(item.tab)}
                  className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:text-[var(--accent-secondary)] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-serif text-lg text-[var(--text-primary)]">{item.title}</span>
                    <span className="text-xs text-[var(--text-muted)] ml-3">{item.kind}</span>
                  </div>
                  <span className="text-xs text-[var(--text-muted)] tabular-nums shrink-0">
                    {formatRelativeDate(item.updatedAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
