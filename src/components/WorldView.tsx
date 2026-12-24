import { useEffect, useMemo, useState } from 'react';
import { Globe, Link2, Plus, Trash2, X } from 'lucide-react';
import { LoadingMark } from './LoadingMark';
import { MediaAttachments } from './MediaAttachments';
import { SmartImage } from './SmartImage';
import {
  type ReferenceItem,
  type ReferenceSection,
  type ReferenceType,
  WORLD_CATEGORIES,
  type WorldCategory,
  type WorldEntry,
} from '../types/models';

interface WorldViewProps {
  entries: WorldEntry[];
  references: ReferenceItem[];
  onCreate: (input: { title: string; category: WorldCategory }) => Promise<WorldEntry>;
  onUpdate: (
    entryId: string,
    patch: Partial<Pick<WorldEntry, 'title' | 'category' | 'summary' | 'details' | 'notes' | 'imageUrls' | 'tags' | 'relatedEntryIds'>>
  ) => Promise<void>;
  onDelete: (entryId: string) => Promise<void>;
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

export function WorldView({
  entries,
  references,
  onCreate,
  onUpdate,
  onDelete,
  onAddReference,
  onDeleteReference,
}: WorldViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | string>('All');
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [customCategory, setCustomCategory] = useState('');

  const allCategories = useMemo(() => {
    const set = new Set<string>(WORLD_CATEGORIES);
    entries.forEach((e) => {
      if (e.category) set.add(e.category);
    });
    return Array.from(set);
  }, [entries]);

  const filtered = useMemo(
    () => entries.filter((e) => categoryFilter === 'All' || e.category === categoryFilter),
    [entries, categoryFilter]
  );

  const selected = entries.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const [draft, setDraft] = useState({
    title: selected?.title ?? '',
    category: (selected?.category ?? 'Locations') as WorldCategory,
    summary: selected?.summary ?? '',
    details: selected?.details ?? '',
    notes: selected?.notes ?? '',
    imageUrls: selected?.imageUrls ?? [],
    tags: selected?.tags ?? [],
    relatedEntryIds: selected?.relatedEntryIds ?? [],
  });

  useEffect(() => {
    if (selected) {
      setSelectedId(selected.id);
      setDraft({
        title: selected.title,
        category: selected.category,
        summary: selected.summary,
        details: selected.details,
        notes: selected.notes,
        imageUrls: selected.imageUrls,
        tags: selected.tags ?? [],
        relatedEntryIds: selected.relatedEntryIds ?? [],
      });
    } else {
      setSelectedId(null);
    }
  }, [selected?.id]);

  const handleNew = async () => {
    const category: WorldCategory = categoryFilter === 'All' ? 'Locations' : categoryFilter;
    const created = await onCreate({ title: 'Untitled Entry', category });
    setSelectedId(created.id);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await onUpdate(selected.id, draft);
      setSavedNotice('Saved');
      setTimeout(() => setSavedNotice(''), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleAddTag = () => {
    const tag = tagInput.trim();
    if (!tag || draft.tags.includes(tag)) return;
    const next = [...draft.tags, tag];
    setDraft((p) => ({ ...p, tags: next }));
    setTagInput('');
  };

  const handleToggleRelated = (targetId: string) => {
    const next = draft.relatedEntryIds.includes(targetId)
      ? draft.relatedEntryIds.filter((id) => id !== targetId)
      : [...draft.relatedEntryIds, targetId];
    setDraft((p) => ({ ...p, relatedEntryIds: next }));
  };

  const handleImagesChange = async (next: string[]) => {
    setDraft((p) => ({ ...p, imageUrls: next }));
    if (selected) {
      await onUpdate(selected.id, { imageUrls: next });
    }
  };

  const linkableEntries = entries.filter((e) => e.id !== selected?.id);

  return (
    <div className="max-w-[1120px] mx-auto px-6 md:px-10 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-4xl text-[var(--text-primary)] tracking-tight">World Building</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1.5">
            Locations, civilizations, cultures, magic systems, and interconnected lore.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleNew()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New entry
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1 overflow-x-auto py-5">
        {(['All', ...allCategories] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === cat
                ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {entries.length === 0 ? (
        <div className="py-20 px-6 text-center rounded-[16px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40">
          <Globe className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-3" />
          <h2 className="font-serif text-2xl text-[var(--text-primary)]">Begin building your world</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-md mx-auto">
            Create your first location, civilization, or lore page—then link related entries together as your universe grows.
          </p>
          <button
            type="button"
            onClick={() => void handleNew()}
            className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add first entry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-1">
          {/* Left Encyclopedia Index */}
          <aside className="lg:col-span-4 xl:col-span-3 space-y-1">
            {filtered.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">No entries in this category.</p>
            ) : (
              filtered.map((item) => {
                const isActive = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left px-3.5 py-3 rounded-[8px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                        : 'text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-secondary)]'
                    }`}
                  >
                    <p className={`font-serif text-lg leading-snug ${isActive ? 'text-[var(--text-primary)]' : 'text-[var(--text-primary)]/85'}`}>
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {item.category}
                      {(item.relatedEntryIds?.length ?? 0) > 0 ? ` · ${item.relatedEntryIds?.length} linked` : ''}
                    </p>
                  </button>
                );
              })
            )}
          </aside>

          {/* Right Encyclopedia Page */}
          <section className="lg:col-span-8 xl:col-span-9">
            {selected ? (
              <div className="rounded-[12px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 md:p-9 space-y-6">
                {draft.imageUrls[0] && (
                  <div className="aspect-[16/7] rounded-[10px] bg-[var(--bg-primary)] overflow-hidden border border-[var(--border-subtle)]">
                    <SmartImage src={draft.imageUrls[0]} alt={draft.title} className="w-full h-full object-cover" />
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Entry title"
                    className="flex-1 font-serif text-3xl md:text-4xl text-[var(--text-primary)] bg-transparent focus:outline-none"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={allCategories.includes(draft.category) ? draft.category : '__custom__'}
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setDraft((p) => ({ ...p, category: e.target.value }));
                        }
                      }}
                      className="px-3 py-1.5 rounded-[8px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      {allCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Custom category quick entry */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customCategory.trim()) {
                        e.preventDefault();
                        setDraft((p) => ({ ...p, category: customCategory.trim() }));
                        setCustomCategory('');
                      }
                    }}
                    placeholder="Or set a custom category..."
                    className="w-56 px-3 py-1.5 rounded-[6px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  {customCategory.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((p) => ({ ...p, category: customCategory.trim() }));
                        setCustomCategory('');
                      }}
                      className="text-xs text-[var(--accent-secondary)] hover:underline cursor-pointer"
                    >
                      Apply
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1.5">Summary</label>
                  <textarea
                    rows={2}
                    value={draft.summary}
                    onChange={(e) => setDraft((p) => ({ ...p, summary: e.target.value }))}
                    placeholder="One or two lines capturing what defines this entry..."
                    className="w-full px-3.5 py-2.5 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1.5">Notes &amp; Description</label>
                  <textarea
                    rows={10}
                    value={draft.notes}
                    onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Write freely about history, atmosphere, sensory details, or laws..."
                    className="w-full px-4 py-3.5 rounded-[8px] font-editor text-[15px] leading-[1.75] bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1.5">Key Facts</label>
                  <textarea
                    rows={3}
                    value={draft.details}
                    onChange={(e) => setDraft((p) => ({ ...p, details: e.target.value }))}
                    placeholder="Climate: Cold maritime&#10;Governance: Harbor Council"
                    className="w-full px-3.5 py-2.5 rounded-[8px] text-xs font-mono leading-relaxed bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
                  />
                </div>

                {/* Tags */}
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-2">Tags</label>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    {draft.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] border-b border-[var(--border-subtle)] pb-0.5"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, tags: p.tags.filter((t) => t !== tag) }))}
                          aria-label={`Remove tag ${tag}`}
                          className="text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      placeholder="Add tag..."
                      className="w-44 px-3 py-1.5 rounded-[6px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="text-xs text-[var(--accent-secondary)] hover:underline cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Internal Links to Related World Entries */}
                {linkableEntries.length > 0 && (
                  <div className="pt-4 border-t border-[var(--border-subtle)]">
                    <label className="block text-xs text-[var(--text-muted)] mb-2">
                      Linked World Entries
                    </label>
                    {draft.relatedEntryIds.length > 0 && (
                      <div className="flex flex-wrap gap-3 mb-3">
                        {draft.relatedEntryIds.map((rid) => {
                          const target = entries.find((e) => e.id === rid);
                          if (!target) return null;
                          return (
                            <button
                              key={rid}
                              type="button"
                              onClick={() => setSelectedId(target.id)}
                              className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-secondary)] hover:underline cursor-pointer"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              {target.title}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {linkableEntries.map((item) => {
                        const linked = draft.relatedEntryIds.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleToggleRelated(item.id)}
                            className={`px-2.5 py-1 rounded-[6px] text-[11px] border transition-colors cursor-pointer ${
                              linked
                                ? 'bg-[var(--accent-soft)] border-[var(--accent-primary)]/60 text-[var(--accent-secondary)]'
                                : 'bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {linked ? `Linked: ${item.title}` : `+ ${item.title}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => void onDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--error)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete entry
                  </button>
                  <div className="flex items-center gap-3">
                    {savedNotice && <span className="text-xs text-[var(--success)]">{savedNotice}</span>}
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={saving}
                      className="px-5 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {saving ? <LoadingMark inline size="xs" label="Saving..." /> : 'Save changes'}
                    </button>
                  </div>
                </div>

                <MediaAttachments
                  imageUrls={draft.imageUrls}
                  onChangeImages={handleImagesChange}
                  references={references}
                  targetSection="World"
                  targetId={selected.id}
                  onAddReference={onAddReference}
                  onDeleteReference={onDeleteReference}
                />
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)] py-10">Select an entry to edit.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
