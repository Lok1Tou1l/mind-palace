import { useEffect, useMemo, useState } from 'react';
import { Globe, Plus, Trash2 } from 'lucide-react';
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
    patch: Partial<Pick<WorldEntry, 'title' | 'category' | 'summary' | 'details' | 'notes' | 'imageUrls'>>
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
  const [categoryFilter, setCategoryFilter] = useState<'All' | WorldCategory>('All');
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const filtered = useMemo(
    () => entries.filter((e) => categoryFilter === 'All' || e.category === categoryFilter),
    [entries, categoryFilter]
  );

  const selected = entries.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const [draft, setDraft] = useState({
    title: selected?.title ?? '',
    category: selected?.category ?? ('Locations' as WorldCategory),
    summary: selected?.summary ?? '',
    details: selected?.details ?? '',
    notes: selected?.notes ?? '',
    imageUrls: selected?.imageUrls ?? [],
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

  const handleImagesChange = async (next: string[]) => {
    setDraft((p) => ({ ...p, imageUrls: next }));
    if (selected) {
      await onUpdate(selected.id, { imageUrls: next });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-10 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6E4DF]">
        <div>
          <h1 className="font-serif text-3xl text-[#181715]">World Building</h1>
          <p className="text-xs text-[#64625D] mt-1">
            Locations, history, lore, factions, technology, and cultural notes.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New entry
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1 overflow-x-auto py-4">
        {(['All', ...WORLD_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === cat
                ? 'bg-[#181715] text-white'
                : 'text-[#64625D] hover:text-[#181715] hover:bg-[#F3F2EF]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {entries.length === 0 ? (
        <div className="border border-dashed border-[#D4D1C9] bg-white py-20 px-6 text-center mt-2">
          <Globe className="w-6 h-6 text-[#8C8982] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#181715]">Begin building your world</h2>
          <p className="text-sm text-[#64625D] mt-2 max-w-md mx-auto">
            Document places, rules, institutions, or cultural rituals with images and research references.
          </p>
          <button
            type="button"
            onClick={handleNew}
            className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add first entry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-2">
          {/* Left Index */}
          <aside className="lg:col-span-4 xl:col-span-3 space-y-1 border-t lg:border-t-0 lg:border-r border-[#E6E4DF] lg:pr-6">
            {filtered.length === 0 ? (
              <p className="text-xs text-[#8C8982] py-4">No entries in this category.</p>
            ) : (
              filtered.map((item) => {
                const isActive = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left px-3.5 py-3 border-b border-[#E6E4DF]/70 transition-colors cursor-pointer ${
                      isActive ? 'bg-white text-[#181715]' : 'text-[#64625D] hover:bg-[#F3F2EF]/60'
                    }`}
                  >
                    <p className={`font-serif text-base leading-snug ${isActive ? 'text-[#181715]' : 'text-[#181715]/80'}`}>
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#8C8982] mt-1">
                      {item.category}
                      {item.imageUrls.length > 0 ? ` · ${item.imageUrls.length} img` : ''}
                    </p>
                  </button>
                );
              })
            )}
          </aside>

          {/* Right Editor Sheet */}
          <section className="lg:col-span-8 xl:col-span-9">
            {selected ? (
              <div className="bg-white border border-[#E6E4DF] p-6 md:p-8 space-y-6">
                {draft.imageUrls[0] && (
                  <div className="aspect-[16/7] bg-[#F3F2EF] overflow-hidden border border-[#E6E4DF]">
                    <SmartImage src={draft.imageUrls[0]} alt={draft.title} className="w-full h-full object-cover" />
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Entry title"
                    className="flex-1 font-serif text-2xl md:text-3xl text-[#181715] bg-transparent border-b border-transparent hover:border-[#E6E4DF] focus:border-[#181715] pb-1 focus:outline-none"
                  />
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value as WorldCategory }))}
                    className="px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] self-start"
                  >
                    {WORLD_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#8C8982] mb-1.5">Short Summary</label>
                  <textarea
                    rows={2}
                    value={draft.summary}
                    onChange={(e) => setDraft((p) => ({ ...p, summary: e.target.value }))}
                    placeholder="One or two lines capturing what matters most..."
                    className="w-full px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8C8982] mb-1.5">Key Details &amp; Attributes</label>
                  <textarea
                    rows={3}
                    value={draft.details}
                    onChange={(e) => setDraft((p) => ({ ...p, details: e.target.value }))}
                    placeholder="Climate: Cold maritime&#10;Governance: Harbor Council&#10;Key landmarks: Basalt Pier"
                    className="w-full px-3 py-2 text-xs font-mono leading-relaxed bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8C8982] mb-1.5">Notes &amp; Lore</label>
                  <textarea
                    rows={9}
                    value={draft.notes}
                    onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Write freely about history, atmosphere, sensory details, or rules..."
                    className="w-full px-4 py-3 text-sm leading-relaxed bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => void onDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#8C8982] hover:text-red-700 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete entry
                  </button>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#8C8982]">{savedNotice}</span>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {saving ? 'Saving...' : 'Save changes'}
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
              <p className="text-sm text-[#8C8982] py-10">Select an entry to edit.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
