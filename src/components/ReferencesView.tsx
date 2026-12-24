import React, { useMemo, useState } from 'react';
import { ExternalLink, Grid, Image as ImageIcon, Link2, List, Plus, Trash2, X } from 'lucide-react';
import {
  REFERENCE_SECTIONS,
  REFERENCE_TYPES,
  type ReferenceItem,
  type ReferenceSection,
  type ReferenceType,
} from '../types/models';
import { SmartImage } from './SmartImage';

interface ReferencesViewProps {
  references: ReferenceItem[];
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

export function ReferencesView({
  references,
  onAddReference,
  onDeleteReference,
}: ReferencesViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'gallery'>('list');
  const [typeFilter, setTypeFilter] = useState<'All' | ReferenceType>('All');
  const [sectionFilter, setSectionFilter] = useState<'All' | ReferenceSection>('All');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [refType, setRefType] = useState<ReferenceType>('Link');
  const [targetSection, setTargetSection] = useState<ReferenceSection>('General');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(
    () =>
      references.filter((r) => {
        if (typeFilter !== 'All' && r.refType !== typeFilter) return false;
        if (sectionFilter !== 'All' && r.targetSection !== sectionFilter) return false;
        return true;
      }),
    [references, typeFilter, sectionFilter]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAddReference({
      title: title.trim(),
      refType,
      targetSection,
      targetId: '',
      url: url.trim(),
      notes: notes.trim(),
    });
    setTitle('');
    setUrl('');
    setNotes('');
    setShowForm(false);
  };

  return (
    <div className="max-w-[1040px] mx-auto px-6 md:px-10 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-4xl text-[var(--text-primary)] tracking-tight">Visual References</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1.5">
            Moodboards, portraits, location photos, citations, and research attached to this book.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-[6px] transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('gallery')}
              aria-label="Gallery view"
              className={`p-1.5 rounded-[6px] transition-colors cursor-pointer ${
                viewMode === 'gallery'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer whitespace-nowrap"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm ? 'Close' : 'Add reference'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {(['All', ...REFERENCE_TYPES] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                typeFilter === t
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value as 'All' | ReferenceSection)}
          className="px-3 py-1.5 rounded-[8px] text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
        >
          <option value="All">All sections</option>
          {REFERENCE_SECTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 p-6 rounded-[12px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] space-y-4 animate-dialog-in"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title or source name"
              className="sm:col-span-2 px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <select
              value={refType}
              onChange={(e) => setRefType(e.target.value as ReferenceType)}
              className="px-3 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              {REFERENCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value as ReferenceSection)}
              className="px-3 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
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
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Optional link or image URL (https://...)"
            className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Excerpt, citation, or inspiration note..."
            className="w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] cursor-pointer"
            >
              Save reference
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="py-20 px-6 text-center rounded-[16px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40">
          <ImageIcon className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-3" />
          <h2 className="font-serif text-2xl text-[var(--text-primary)]">Keep inspiration close</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-md mx-auto">
            Gather images, quotes, links, and research notes for this book in one calm archive.
          </p>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add first reference
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <ul className="divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
          {filtered.map((ref) => (
            <li key={ref.id} className="py-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[var(--text-muted)]">
                  {[ref.refType, ref.targetSection].join(' · ')}
                </p>
                <h3 className="font-serif text-xl text-[var(--text-primary)] mt-1">{ref.title}</h3>
                {ref.notes && (
                  <p className="text-sm text-[var(--text-secondary)] mt-1.5 leading-relaxed whitespace-pre-wrap max-w-2xl">
                    {ref.notes}
                  </p>
                )}
                {ref.url && (
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-secondary)] hover:underline mt-2"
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
                className="p-2 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--error)] hover:bg-[var(--error-soft)] transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((ref) => (
            <article
              key={ref.id}
              className="rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden flex flex-col"
            >
              {ref.refType === 'Image' && ref.url ? (
                <div className="aspect-[4/3] bg-[var(--bg-primary)] overflow-hidden border-b border-[var(--border-subtle)]">
                  <SmartImage src={ref.url} alt={ref.title} className="w-full h-full object-cover" />
                </div>
              ) : null}
              <div className="p-5 flex-1 flex flex-col">
                <p className="text-[11px] text-[var(--text-muted)]">
                  {[ref.refType, ref.targetSection].join(' · ')}
                </p>
                <h3 className="font-serif text-xl text-[var(--text-primary)] mt-1">{ref.title}</h3>
                {ref.notes && (
                  <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed line-clamp-4 flex-1">
                    {ref.notes}
                  </p>
                )}
                <div className="flex items-center justify-between gap-2 pt-4 mt-auto">
                  {ref.url ? (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-xs text-[var(--accent-secondary)] hover:underline truncate"
                    >
                      Open link
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => void onDeleteReference(ref.id)}
                    aria-label="Delete reference"
                    className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
