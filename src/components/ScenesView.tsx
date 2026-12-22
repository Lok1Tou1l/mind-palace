import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Plus, Trash2 } from 'lucide-react';
import { MediaAttachments } from './MediaAttachments';
import {
  type Character,
  countWords,
  type ReferenceItem,
  type ReferenceSection,
  type ReferenceType,
  SCENE_STATUSES,
  type Scene,
  type SceneStatus,
} from '../types/models';

interface ScenesViewProps {
  scenes: Scene[];
  characters: Character[];
  references: ReferenceItem[];
  onCreate: (input: { order: number; chapter: string; title: string }) => Promise<Scene>;
  onUpdate: (
    sceneId: string,
    patch: Partial<
      Pick<
        Scene,
        'order' | 'chapter' | 'title' | 'povCharacterId' | 'povName' | 'setting' | 'status' | 'synopsis' | 'content' | 'wordCount' | 'imageUrls'
      >
    >
  ) => Promise<void>;
  onDelete: (sceneId: string) => Promise<void>;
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

export function ScenesView({
  scenes,
  characters,
  references,
  onCreate,
  onUpdate,
  onDelete,
  onAddReference,
  onDeleteReference,
}: ScenesViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(scenes[0]?.id ?? null);
  const [proseFont, setProseFont] = useState<'serif' | 'sans'>('serif');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const sortedScenes = useMemo(() => [...scenes].sort((a, b) => a.order - b.order), [scenes]);
  const selected = scenes.find((s) => s.id === selectedId) ?? sortedScenes[0] ?? null;
  const totalWords = useMemo(() => scenes.reduce((sum, s) => sum + (s.wordCount || 0), 0), [scenes]);

  const [draft, setDraft] = useState({
    chapter: selected?.chapter ?? 'Chapter 1',
    title: selected?.title ?? '',
    povCharacterId: selected?.povCharacterId ?? '',
    povName: selected?.povName ?? '',
    setting: selected?.setting ?? '',
    status: selected?.status ?? ('Idea' as SceneStatus),
    synopsis: selected?.synopsis ?? '',
    content: selected?.content ?? '',
    imageUrls: selected?.imageUrls ?? [],
  });

  useEffect(() => {
    if (selected) {
      setSelectedId(selected.id);
      setDraft({
        chapter: selected.chapter,
        title: selected.title,
        povCharacterId: selected.povCharacterId,
        povName: selected.povName,
        setting: selected.setting,
        status: selected.status,
        synopsis: selected.synopsis,
        content: selected.content,
        imageUrls: selected.imageUrls,
      });
    } else {
      setSelectedId(null);
    }
  }, [selected?.id]);

  const liveWordCount = useMemo(() => countWords(draft.content), [draft.content]);

  const handleNew = async () => {
    const nextOrder = sortedScenes.length > 0 ? sortedScenes[sortedScenes.length - 1].order + 1 : 0;
    const chapter = sortedScenes.length > 0 ? sortedScenes[sortedScenes.length - 1].chapter || 'Chapter 1' : 'Chapter 1';
    const created = await onCreate({ order: nextOrder, chapter, title: 'Untitled Scene' });
    setSelectedId(created.id);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await onUpdate(selected.id, {
        ...draft,
        wordCount: countWords(draft.content),
      });
      setSavedNotice('Saved');
      setTimeout(() => setSavedNotice(''), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (sceneId: string, direction: -1 | 1) => {
    const idx = sortedScenes.findIndex((s) => s.id === sceneId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sortedScenes.length) return;
    const a = sortedScenes[idx];
    const b = sortedScenes[swapIdx];
    await Promise.all([
      onUpdate(a.id, { order: swapIdx }),
      onUpdate(b.id, { order: idx }),
    ]);
  };

  const handlePovChange = (charId: string) => {
    const found = characters.find((c) => c.id === charId);
    setDraft((p) => ({
      ...p,
      povCharacterId: charId,
      povName: found?.name ?? '',
    }));
  };

  const handleImagesChange = async (next: string[]) => {
    setDraft((p) => ({ ...p, imageUrls: next }));
    if (selected) await onUpdate(selected.id, { imageUrls: next });
  };

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-10 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6E4DF]">
        <div>
          <h1 className="font-serif text-3xl text-[#181715]">Scenes</h1>
          <p className="text-xs text-[#64625D] mt-1 tabular-nums">
            {scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'} · {totalWords.toLocaleString()} words drafted
          </p>
        </div>
        <button
          type="button"
          onClick={handleNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New scene
        </button>
      </div>

      {scenes.length === 0 ? (
        <div className="border border-dashed border-[#D4D1C9] bg-white py-20 px-6 text-center mt-6">
          <FileText className="w-6 h-6 text-[#8C8982] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#181715]">Draft your first scene</h2>
          <p className="text-sm text-[#64625D] mt-2 max-w-md mx-auto">
            Capture scene synopses, link POV characters, attach visual inspiration, and write inside a calm distraction-free sheet.
          </p>
          <button
            type="button"
            onClick={handleNew}
            className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add first scene
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-6">
          {/* Scene Order Sidebar */}
          <aside className="lg:col-span-4 xl:col-span-3 space-y-2 border-t lg:border-t-0 lg:border-r border-[#E6E4DF] lg:pr-5">
            {sortedScenes.map((scene, idx) => {
              const isActive = selected?.id === scene.id;
              return (
                <div
                  key={scene.id}
                  onClick={() => setSelectedId(scene.id)}
                  className={`p-3.5 border transition-colors cursor-pointer ${
                    isActive ? 'bg-white border-[#181715]' : 'bg-transparent border-[#E6E4DF] hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-[#8C8982] tabular-nums">
                        {String(idx + 1).padStart(2, '0')} · {scene.chapter || 'Chapter'}
                      </p>
                      <h3 className="font-serif text-base text-[#181715] mt-0.5 leading-snug">
                        {scene.title}
                      </h3>
                      <p className="text-[11px] text-[#64625D] mt-1 tabular-nums">
                        {scene.status} · {(scene.wordCount || 0).toLocaleString()} words
                      </p>
                    </div>
                    <div className="flex flex-col gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMove(scene.id, -1)}
                        aria-label="Move scene up"
                        className="p-1 text-[#8C8982] hover:text-[#181715] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedScenes.length - 1}
                        onClick={() => void handleMove(scene.id, 1)}
                        aria-label="Move scene down"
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

          {/* Focused Writing Sheet */}
          <section className="lg:col-span-8 xl:col-span-9">
            {selected ? (
              <div className="bg-white border border-[#E6E4DF] p-6 md:p-8 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <input
                    type="text"
                    value={draft.chapter}
                    onChange={(e) => setDraft((p) => ({ ...p, chapter: e.target.value }))}
                    placeholder="Chapter 1"
                    className="sm:col-span-3 px-3 py-2 text-xs font-mono bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                  />
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Scene title"
                    className="sm:col-span-9 font-serif text-2xl text-[#181715] bg-transparent border-b border-transparent hover:border-[#E6E4DF] focus:border-[#181715] pb-1 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#8C8982] mb-1">POV Character</label>
                    <select
                      value={draft.povCharacterId}
                      onChange={(e) => handlePovChange(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                    >
                      <option value="">None / Omniscient</option>
                      {characters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#8C8982] mb-1">Setting</label>
                    <input
                      type="text"
                      value={draft.setting}
                      onChange={(e) => setDraft((p) => ({ ...p, setting: e.target.value }))}
                      placeholder="Location & time of day"
                      className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#8C8982] mb-1">Status</label>
                    <select
                      value={draft.status}
                      onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value as SceneStatus }))}
                      className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                    >
                      {SCENE_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#8C8982] mb-1">Synopsis</label>
                  <textarea
                    rows={2}
                    value={draft.synopsis}
                    onChange={(e) => setDraft((p) => ({ ...p, synopsis: e.target.value }))}
                    placeholder="Quick summary of the scene objective and turn..."
                    className="w-full px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-4 mb-2">
                    <label className="text-xs text-[#8C8982]">
                      Draft / Scene Notes <span className="font-mono ml-2 tabular-nums">{liveWordCount.toLocaleString()} words</span>
                    </label>
                    <div className="flex items-center gap-1 bg-[#F3F2EF] p-0.5">
                      <button
                        type="button"
                        onClick={() => setProseFont('serif')}
                        className={`px-2 py-1 text-[11px] font-medium cursor-pointer ${
                          proseFont === 'serif' ? 'bg-white text-[#181715]' : 'text-[#64625D]'
                        }`}
                      >
                        Serif
                      </button>
                      <button
                        type="button"
                        onClick={() => setProseFont('sans')}
                        className={`px-2 py-1 text-[11px] font-medium cursor-pointer ${
                          proseFont === 'sans' ? 'bg-white text-[#181715]' : 'text-[#64625D]'
                        }`}
                      >
                        Sans
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={14}
                    value={draft.content}
                    onChange={(e) => setDraft((p) => ({ ...p, content: e.target.value }))}
                    placeholder="Begin writing the scene..."
                    className={`w-full px-5 py-4 text-[15px] leading-[1.75] bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y ${
                      proseFont === 'serif' ? 'font-serif' : 'font-sans'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => void onDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#8C8982] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete scene
                  </button>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#8C8982]">{savedNotice}</span>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Saving...' : 'Save scene'}
                    </button>
                  </div>
                </div>

                <MediaAttachments
                  imageUrls={draft.imageUrls}
                  onChangeImages={handleImagesChange}
                  references={references}
                  targetSection="Scenes"
                  targetId={selected.id}
                  onAddReference={onAddReference}
                  onDeleteReference={onDeleteReference}
                />
              </div>
            ) : (
              <p className="text-sm text-[#8C8982] py-10">Select a scene to write.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
