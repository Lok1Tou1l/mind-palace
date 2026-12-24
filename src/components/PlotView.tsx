import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FileText, GitBranch, GripVertical, Plus, Trash2 } from 'lucide-react';
import { LoadingMark } from './LoadingMark';
import { MediaAttachments } from './MediaAttachments';
import {
  type Character,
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
  type Scene,
  type WorldEntry,
} from '../types/models';

interface PlotViewProps {
  beats: PlotBeat[];
  scenes: Scene[];
  characters: Character[];
  world: WorldEntry[];
  references: ReferenceItem[];
  onCreate: (input: { act: PlotAct; beatType: PlotBeatType; order: number; title: string }) => Promise<PlotBeat>;
  onUpdate: (
    beatId: string,
    patch: Partial<Omit<PlotBeat, 'id' | 'ownerId' | 'bookId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onReorder: (orderedIds: string[]) => Promise<void>;
  onDelete: (beatId: string) => Promise<void>;
  onJumpToScene: (sceneId: string) => void;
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
  scenes,
  characters,
  world,
  references,
  onCreate,
  onUpdate,
  onReorder,
  onDelete,
  onJumpToScene,
  onAddReference,
  onDeleteReference,
}: PlotViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(beats[0]?.id ?? null);
  const [collapsedActs, setCollapsedActs] = useState<Record<string, boolean>>({});
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const sortedBeats = useMemo(() => [...beats].sort((a, b) => a.order - b.order), [beats]);
  const selected = beats.find((b) => b.id === selectedId) ?? sortedBeats[0] ?? null;

  const [draft, setDraft] = useState({
    title: selected?.title ?? '',
    act: selected?.act ?? ('Act I' as PlotAct),
    chapter: selected?.chapter ?? '',
    beatType: selected?.beatType ?? ('Setup' as PlotBeatType),
    status: selected?.status ?? ('Outline' as PlotStatus),
    povCharacterId: selected?.povCharacterId ?? '',
    linkedSceneIds: selected?.linkedSceneIds ?? [],
    relatedCharacterIds: selected?.relatedCharacterIds ?? [],
    relatedWorldIds: selected?.relatedWorldIds ?? [],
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
        chapter: selected.chapter ?? '',
        beatType: selected.beatType,
        status: selected.status,
        povCharacterId: selected.povCharacterId ?? '',
        linkedSceneIds: selected.linkedSceneIds ?? [],
        relatedCharacterIds: selected.relatedCharacterIds ?? [],
        relatedWorldIds: selected.relatedWorldIds ?? [],
        summary: selected.summary,
        notes: selected.notes,
        imageUrls: selected.imageUrls,
      });
    } else {
      setSelectedId(null);
    }
  }, [selected?.id]);

  const handleNew = async (act: PlotAct = 'Act I') => {
    const nextOrder = sortedBeats.length > 0 ? sortedBeats[sortedBeats.length - 1].order + 1 : 0;
    const created = await onCreate({ act, beatType: 'Rising Action', order: nextOrder, title: 'Untitled Beat' });
    setSelectedId(created.id);
    setCollapsedActs((prev) => ({ ...prev, [act]: false }));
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

  const handleDrop = async (targetId: string) => {
    setDragOverId(null);
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const ids = sortedBeats.map((b) => b.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedId);
    setDraggedId(null);
    await onReorder(ids);
  };

  const toggleIdIn = (key: 'linkedSceneIds' | 'relatedCharacterIds' | 'relatedWorldIds', id: string) => {
    setDraft((prev) => {
      const curr = prev[key];
      return {
        ...prev,
        [key]: curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id],
      };
    });
  };

  const handleImagesChange = async (next: string[]) => {
    setDraft((p) => ({ ...p, imageUrls: next }));
    if (selected) await onUpdate(selected.id, { imageUrls: next });
  };

  const actsWithBeats = useMemo(() => {
    const groups = new Map<PlotAct, PlotBeat[]>();
    PLOT_ACTS.forEach((act) => groups.set(act, []));
    sortedBeats.forEach((b) => {
      const list = groups.get(b.act) ?? [];
      list.push(b);
      groups.set(b.act, list);
    });
    return PLOT_ACTS.filter((act) => (groups.get(act)?.length ?? 0) > 0 || act === 'Act I' || act === 'Act II' || act === 'Act III').map((act) => ({
      act,
      items: groups.get(act) ?? [],
    }));
  }, [sortedBeats]);

  const fieldCls =
    'w-full px-3 py-2 rounded-[8px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none';

  return (
    <div className="max-w-[1120px] mx-auto px-6 md:px-10 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-4xl text-[var(--text-primary)] tracking-tight">Plot Outline</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1.5">
            Hierarchical acts, story beats, drag-and-drop sequence, and scene links.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleNew('Act I')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New beat
        </button>
      </div>

      {beats.length === 0 ? (
        <div className="mt-8 py-20 px-6 text-center rounded-[16px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40">
          <GitBranch className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-3" />
          <h2 className="font-serif text-2xl text-[var(--text-primary)]">Map your story arc</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-md mx-auto">
            Add plot beats beneath Act I, Act II, and Act III, then drag to reorder and link directly to scenes.
          </p>
          <button
            type="button"
            onClick={() => void handleNew('Act I')}
            className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add first beat
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8">
          {/* Left Hierarchical Outline */}
          <aside className="lg:col-span-5 xl:col-span-4 space-y-5">
            {actsWithBeats.map(({ act, items }) => {
              const isCollapsed = Boolean(collapsedActs[act]);
              return (
                <div key={act} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => setCollapsedActs((p) => ({ ...p, [act]: !p[act] }))}
                      className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.06em] uppercase text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      {act}
                      <span className="font-mono text-[10px] text-[var(--text-muted)] ml-1 tabular-nums">
                        {items.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleNew(act)}
                      aria-label={`Add beat to ${act}`}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--accent-secondary)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {!isCollapsed && (
                    <div className="space-y-1.5 pl-2">
                      {items.length === 0 ? (
                        <p className="text-[11px] text-[var(--text-muted)] px-3 py-2">No beats yet</p>
                      ) : (
                        items.map((beat) => {
                          const isActive = selected?.id === beat.id;
                          const isOver = dragOverId === beat.id && draggedId !== beat.id;
                          return (
                            <div
                              key={beat.id}
                              draggable
                              onDragStart={() => setDraggedId(beat.id)}
                              onDragOver={(e) => {
                                e.preventDefault();
                                setDragOverId(beat.id);
                              }}
                              onDragLeave={() => setDragOverId((prev) => (prev === beat.id ? null : prev))}
                              onDrop={() => void handleDrop(beat.id)}
                              onDragEnd={() => {
                                setDraggedId(null);
                                setDragOverId(null);
                              }}
                              onClick={() => setSelectedId(beat.id)}
                              className={`flex items-start gap-2.5 p-3 rounded-[8px] border transition-colors cursor-pointer ${
                                isOver
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                                  : isActive
                                  ? 'border-[var(--accent-primary)]/70 bg-[var(--bg-elevated)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 hover:bg-[var(--bg-secondary)]'
                              }`}
                            >
                              <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)] mt-1 shrink-0 cursor-grab" />
                              <div className="min-w-0 flex-1">
                                <p className="font-serif text-[17px] leading-snug text-[var(--text-primary)] truncate">
                                  {beat.title}
                                </p>
                                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                                  {[beat.chapter, beat.beatType, beat.status].filter(Boolean).join(' · ')}
                                </p>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </aside>

          {/* Right Beat Editor */}
          <section className="lg:col-span-7 xl:col-span-8">
            {selected ? (
              <div className="rounded-[12px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 md:p-8 space-y-5">
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Beat title"
                  className="w-full font-serif text-3xl text-[var(--text-primary)] bg-transparent border-b border-[var(--border-subtle)] pb-2 focus:border-[var(--accent-primary)] focus:outline-none"
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">Act</label>
                    <select value={draft.act} onChange={(e) => setDraft((p) => ({ ...p, act: e.target.value as PlotAct }))} className={fieldCls}>
                      {PLOT_ACTS.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">Chapter</label>
                    <input type="text" value={draft.chapter} onChange={(e) => setDraft((p) => ({ ...p, chapter: e.target.value }))} placeholder="Ch. 1" className={fieldCls} />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">Beat Type</label>
                    <select value={draft.beatType} onChange={(e) => setDraft((p) => ({ ...p, beatType: e.target.value as PlotBeatType }))} className={fieldCls}>
                      {PLOT_BEAT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">Status</label>
                    <select value={draft.status} onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value as PlotStatus }))} className={fieldCls}>
                      {PLOT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1.5">Summary</label>
                  <textarea
                    rows={3}
                    value={draft.summary}
                    onChange={(e) => setDraft((p) => ({ ...p, summary: e.target.value }))}
                    placeholder="What happens and how does it shift the story?"
                    className="w-full px-3.5 py-2.5 rounded-[8px] text-sm leading-relaxed bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1.5">Notes &amp; Alternatives</label>
                  <textarea
                    rows={7}
                    value={draft.notes}
                    onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Foreshadowing, payoffs, stakes..."
                    className="w-full px-4 py-3 rounded-[8px] font-editor text-[15px] leading-[1.7] bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
                  />
                </div>

                {/* Linked Scenes, Characters, Locations */}
                <div className="space-y-4 pt-3 border-t border-[var(--border-subtle)]">
                  {scenes.length > 0 && (
                    <div>
                      <label className="block text-xs text-[var(--text-muted)] mb-2">Linked Scenes</label>
                      <div className="flex flex-wrap gap-1.5">
                        {scenes.map((s) => {
                          const linked = draft.linkedSceneIds.includes(s.id);
                          return (
                            <div key={s.id} className="inline-flex items-center">
                              <button
                                type="button"
                                onClick={() => toggleIdIn('linkedSceneIds', s.id)}
                                className={`px-2.5 py-1 rounded-[6px] text-[11px] border transition-colors cursor-pointer ${
                                  linked
                                    ? 'bg-[var(--accent-soft)] border-[var(--accent-primary)]/60 text-[var(--accent-secondary)]'
                                    : 'bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {s.title}
                              </button>
                              {linked && (
                                <button
                                  type="button"
                                  onClick={() => onJumpToScene(s.id)}
                                  title="Open in Writing Studio"
                                  className="ml-1 p-1 text-[var(--accent-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {characters.length > 0 && (
                    <div>
                      <label className="block text-xs text-[var(--text-muted)] mb-2">Characters</label>
                      <div className="flex flex-wrap gap-1.5">
                        {characters.map((c) => {
                          const linked = draft.relatedCharacterIds.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => toggleIdIn('relatedCharacterIds', c.id)}
                              className={`px-2.5 py-1 rounded-[6px] text-[11px] border transition-colors cursor-pointer ${
                                linked
                                  ? 'bg-[var(--accent-soft)] border-[var(--accent-primary)]/60 text-[var(--accent-secondary)]'
                                  : 'bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {world.length > 0 && (
                    <div>
                      <label className="block text-xs text-[var(--text-muted)] mb-2">Locations &amp; Lore</label>
                      <div className="flex flex-wrap gap-1.5">
                        {world.map((w) => {
                          const linked = draft.relatedWorldIds.includes(w.id);
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => toggleIdIn('relatedWorldIds', w.id)}
                              className={`px-2.5 py-1 rounded-[6px] text-[11px] border transition-colors cursor-pointer ${
                                linked
                                  ? 'bg-[var(--accent-soft)] border-[var(--accent-primary)]/60 text-[var(--accent-secondary)]'
                                  : 'bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {w.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => void onDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete beat
                  </button>
                  <div className="flex items-center gap-3">
                    {savedNotice && <span className="text-xs text-[var(--success)]">{savedNotice}</span>}
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={saving}
                      className="px-5 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? <LoadingMark inline size="xs" label="Saving..." /> : 'Save beat'}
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
              <p className="text-sm text-[var(--text-muted)] py-10">Select a beat to edit.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
