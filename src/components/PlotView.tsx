import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, GitBranch, Plus, Trash2 } from 'lucide-react';
import { MediaAttachments } from './MediaAttachments';
import {
  PLOT_ACTS,
  PLOT_BEAT_TYPES,
  PLOT_STATUSES,
  type PlotAct,
  type PlotBeat,
  type PlotBeatType,
  type PlotStatus,
  type ReferenceItem,
  type ReferenceSection,
  type ReferenceType,
} from '../types/models';

interface PlotViewProps {
  beats: PlotBeat[];
  references: ReferenceItem[];
  onCreate: (input: { act: PlotAct; beatType: PlotBeatType; order: number; title: string }) => Promise<PlotBeat>;
  onUpdate: (
    beatId: string,
    patch: Partial<Pick<PlotBeat, 'act' | 'beatType' | 'order' | 'title' | 'status' | 'summary' | 'notes' | 'imageUrls'>>
  ) => Promise<void>;
  onDelete: (beatId: string) => Promise<void>;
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

export function PlotView({
  beats,
  references,
  onCreate,
  onUpdate,
  onDelete,
  onAddReference,
  onDeleteReference,
}: PlotViewProps) {
  const [actFilter, setActFilter] = useState<'All' | PlotAct>('All');
  const [selectedId, setSelectedId] = useState<string | null>(beats[0]?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const sortedBeats = useMemo(() => [...beats].sort((a, b) => a.order - b.order), [beats]);
  const filtered = useMemo(
    () => sortedBeats.filter((b) => actFilter === 'All' || b.act === actFilter),
    [sortedBeats, actFilter]
  );

  const selected = beats.find((b) => b.id === selectedId) ?? filtered[0] ?? null;

  const [draft, setDraft] = useState({
    title: selected?.title ?? '',
    act: selected?.act ?? ('Act I' as PlotAct),
    beatType: selected?.beatType ?? ('Setup' as PlotBeatType),
    status: selected?.status ?? ('Outline' as PlotStatus),
    summary: selected?.summary ?? '',
    notes: selected?.notes ?? '',
    imageUrls: selected?.imageUrls ?? [],
  });

  useEffect(() => {
    if (selected) {
      setSelectedId(selected.id);
      setDraft({
        title: selected.title,
        act: selected.act,
        beatType: selected.beatType,
        status: selected.status,
        summary: selected.summary,
        notes: selected.notes,
        imageUrls: selected.imageUrls,
      });
    } else {
      setSelectedId(null);
    }
  }, [selected?.id]);

  const handleNew = async () => {
    const act: PlotAct = actFilter === 'All' ? 'Act I' : actFilter;
    const nextOrder = sortedBeats.length > 0 ? sortedBeats[sortedBeats.length - 1].order + 1 : 0;
    const created = await onCreate({ act, beatType: 'Rising Action', order: nextOrder, title: 'Untitled Beat' });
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

  const handleMove = async (beatId: string, direction: -1 | 1) => {
    const idx = sortedBeats.findIndex((b) => b.id === beatId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sortedBeats.length) return;
    const a = sortedBeats[idx];
    const b = sortedBeats[swapIdx];
    await Promise.all([
      onUpdate(a.id, { order: swapIdx }),
      onUpdate(b.id, { order: idx }),
    ]);
  };

  const handleImagesChange = async (next: string[]) => {
    setDraft((p) => ({ ...p, imageUrls: next }));
    if (selected) await onUpdate(selected.id, { imageUrls: next });
  };

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-10 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6E4DF]">
        <div>
          <h1 className="font-serif text-3xl text-[#181715]">Plot Outline</h1>
          <p className="text-xs text-[#64625D] mt-1">
            Arrange acts, turning points, and subplots in sequence.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New beat
        </button>
      </div>

      {/* Act Filter */}
      <div className="flex items-center gap-1 overflow-x-auto py-4">
        {(['All', ...PLOT_ACTS] as const).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setActFilter(a)}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              actFilter === a
                ? 'bg-[#181715] text-white'
                : 'text-[#64625D] hover:text-[#181715] hover:bg-[#F3F2EF]'
            }`}
          >
            {a}
          </button>
        ))}
      </div>

      {beats.length === 0 ? (
        <div className="border border-dashed border-[#D4D1C9] bg-white py-20 px-6 text-center mt-2">
          <GitBranch className="w-6 h-6 text-[#8C8982] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#181715]">Map your story arc</h2>
          <p className="text-sm text-[#64625D] mt-2 max-w-md mx-auto">
            Add plot beats across Act I, II, III, and subplots, then reorder them as your narrative evolves.
          </p>
          <button
            type="button"
            onClick={handleNew}
            className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add first beat
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-2">
          <aside className="lg:col-span-5 xl:col-span-4 space-y-2 border-t lg:border-t-0 lg:border-r border-[#E6E4DF] lg:pr-6">
            {filtered.map((beat) => {
              const globalIdx = sortedBeats.findIndex((x) => x.id === beat.id);
              const isActive = selected?.id === beat.id;
              return (
                <div
                  key={beat.id}
                  onClick={() => setSelectedId(beat.id)}
                  className={`p-3.5 border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white border-[#181715]'
                      : 'bg-transparent border-[#E6E4DF] hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-[#8C8982] tabular-nums">
                        {String(globalIdx + 1).padStart(2, '0')} · {beat.act} · {beat.beatType}
                      </p>
                      <h3 className="font-serif text-base text-[#181715] mt-1 leading-snug">
                        {beat.title}
                      </h3>
                      <p className="text-[11px] text-[#64625D] mt-1">{beat.status}</p>
                    </div>
                    <div className="flex flex-col gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={globalIdx === 0}
                        onClick={() => void handleMove(beat.id, -1)}
                        aria-label="Move beat up"
                        className="p-1 text-[#8C8982] hover:text-[#181715] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={globalIdx === sortedBeats.length - 1}
                        onClick={() => void handleMove(beat.id, 1)}
                        aria-label="Move beat down"
                        className="p-1 text-[#8C8982] hover:text-[#181715] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </aside>

          <section className="lg:col-span-7 xl:col-span-8">
            {selected ? (
              <div className="bg-white border border-[#E6E4DF] p-6 md:p-8 space-y-5">
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Beat title"
                  className="w-full font-serif text-2xl md:text-3xl text-[#181715] bg-transparent border-b border-transparent hover:border-[#E6E4DF] focus:border-[#181715] pb-1 focus:outline-none"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#8C8982] mb-1">Act</label>
                    <select
                      value={draft.act}
                      onChange={(e) => setDraft((p) => ({ ...p, act: e.target.value as PlotAct }))}
                      className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                    >
                      {PLOT_ACTS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#8C8982] mb-1">Beat Type</label>
                    <select
                      value={draft.beatType}
                      onChange={(e) => setDraft((p) => ({ ...p, beatType: e.target.value as PlotBeatType }))}
                      className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                    >
                      {PLOT_BEAT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#8C8982] mb-1">Status</label>
                    <select
                      value={draft.status}
                      onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value as PlotStatus }))}
                      className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                    >
                      {PLOT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#8C8982] mb-1.5">Summary</label>
                  <textarea
                    rows={3}
                    value={draft.summary}
                    onChange={(e) => setDraft((p) => ({ ...p, summary: e.target.value }))}
                    placeholder="What happens and how does it shift the story?"
                    className="w-full px-3 py-2.5 text-sm leading-relaxed bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8C8982] mb-1.5">Notes &amp; Alternatives</label>
                  <textarea
                    rows={8}
                    value={draft.notes}
                    onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Foreshadowing, payoffs, questions to resolve..."
                    className="w-full px-4 py-3 text-sm leading-relaxed bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => void onDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#8C8982] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete beat
                  </button>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#8C8982]">{savedNotice}</span>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Saving...' : 'Save beat'}
                    </button>
                  </div>
                </div>

                <MediaAttachments
                  imageUrls={draft.imageUrls}
                  onChangeImages={handleImagesChange}
                  references={references}
                  targetSection="Plot"
                  targetId={selected.id}
                  onAddReference={onAddReference}
                  onDeleteReference={onDeleteReference}
                />
              </div>
            ) : (
              <p className="text-sm text-[#8C8982] py-10">Select a beat to edit.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
