import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  Bold,
  ChevronDown,
  ChevronUp,
  FileText,
  Heading2,
  Italic,
  List,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Quote,
  Trash2,
} from 'lucide-react';
import { LoadingMark } from './LoadingMark';
import { MediaAttachments } from './MediaAttachments';
import type { EditorAlignChoice, EditorFontChoice, UserPreferences } from '../lib/preferences';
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
  prefs: UserPreferences;
  focusMode: boolean;
  initialSceneId?: string | null;
  onToggleFocusMode: () => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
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

const FONT_CLASS: Record<EditorFontChoice, string> = {
  literata: 'font-editor',
  cormorant: 'font-serif',
  inter: 'font-sans',
};

export function ScenesView({
  scenes,
  characters,
  references,
  prefs,
  focusMode,
  initialSceneId,
  onToggleFocusMode,
  onUpdatePrefs,
  onCreate,
  onUpdate,
  onDelete,
  onAddReference,
  onDeleteReference,
}: ScenesViewProps) {
  const sortedScenes = useMemo(() => [...scenes].sort((a, b) => a.order - b.order), [scenes]);
  const [selectedId, setSelectedId] = useState<string | null>(initialSceneId ?? sortedScenes[0]?.id ?? null);
  const [navOpen, setNavOpen] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty'>('saved');

  const selected = scenes.find((s) => s.id === selectedId) ?? sortedScenes[0] ?? null;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  const latestDraftRef = useRef<{ sceneId: string; data: typeof draft } | null>(null);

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
    if (initialSceneId && scenes.some((s) => s.id === initialSceneId)) {
      setSelectedId(initialSceneId);
    }
  }, [initialSceneId, scenes]);

  const flushSave = useCallback(async () => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    const pending = latestDraftRef.current;
    if (!dirtyRef.current || !pending) return;
    dirtyRef.current = false;
    setSaveState('saving');
    try {
      await onUpdate(pending.sceneId, {
        ...pending.data,
        wordCount: countWords(pending.data.content),
      });
      setSaveState('saved');
    } catch {
      dirtyRef.current = true;
      setSaveState('dirty');
    }
  }, [onUpdate]);

  // Flush pending edits before switching scenes
  const handleSelectScene = async (nextId: string) => {
    if (nextId === selected?.id) return;
    await flushSave();
    setSelectedId(nextId);
  };

  useEffect(() => {
    if (selected) {
      setSelectedId(selected.id);
      const next = {
        chapter: selected.chapter,
        title: selected.title,
        povCharacterId: selected.povCharacterId,
        povName: selected.povName,
        setting: selected.setting,
        status: selected.status,
        synopsis: selected.synopsis,
        content: selected.content,
        imageUrls: selected.imageUrls,
      };
      setDraft(next);
      latestDraftRef.current = { sceneId: selected.id, data: next };
      dirtyRef.current = false;
      setSaveState('saved');
    } else {
      setSelectedId(null);
      latestDraftRef.current = null;
    }
  }, [selected?.id]);

  // Reliable autosave on tab close / reload
  useEffect(() => {
    const onBeforeUnload = () => {
      if (dirtyRef.current) {
        void flushSave();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      void flushSave();
    };
  }, [flushSave]);

  const updateDraftField = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => {
    if (!selected) return;
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      latestDraftRef.current = { sceneId: selected.id, data: next };
      return next;
    });
    dirtyRef.current = true;
    setSaveState('dirty');
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      void flushSave();
    }, 650);
  };

  const applyFormat = (before: string, after = before, placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el || !selected) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const current = draft.content;
    const selectedText = current.slice(start, end) || placeholder;
    const next = `${current.slice(0, start)}${before}${selectedText}${after}${current.slice(end)}`;
    updateDraftField('content', next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selectedText.length);
    });
  };

  const liveWordCount = useMemo(() => countWords(draft.content), [draft.content]);
  const readMinutes = Math.max(1, Math.round(liveWordCount / 230));

  const handleNew = async () => {
    await flushSave();
    const nextOrder = sortedScenes.length > 0 ? sortedScenes[sortedScenes.length - 1].order + 1 : 0;
    const chapter = sortedScenes.length > 0 ? sortedScenes[sortedScenes.length - 1].chapter || 'Chapter 1' : 'Chapter 1';
    const created = await onCreate({ order: nextOrder, chapter, title: 'Untitled Scene' });
    setSelectedId(created.id);
  };

  const handlePovChange = (charId: string) => {
    const found = characters.find((c) => c.id === charId);
    if (!selected) return;
    setDraft((prev) => {
      const next = { ...prev, povCharacterId: charId, povName: found?.name ?? '' };
      latestDraftRef.current = { sceneId: selected.id, data: next };
      return next;
    });
    dirtyRef.current = true;
    setSaveState('dirty');
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => void flushSave(), 400);
  };

  const handleImagesChange = async (next: string[]) => {
    setDraft((p) => ({ ...p, imageUrls: next }));
    if (selected) await onUpdate(selected.id, { imageUrls: next });
  };

  if (scenes.length === 0) {
    return (
      <div className="max-w-[780px] mx-auto px-6 py-24 text-center">
        <FileText className="w-7 h-7 text-[var(--text-muted)] mx-auto mb-4" />
        <h1 className="font-serif text-4xl text-[var(--text-primary)]">Writing Studio</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-3 max-w-md mx-auto leading-relaxed">
          Every story starts with a single scene. Open a quiet page with live word count, custom typography, and automatic local saving.
        </p>
        <button
          type="button"
          onClick={() => void handleNew()}
          className="mt-7 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Write your first scene
        </button>
      </div>
    );
  }

  return (
    <div className={`flex flex-1 ${focusMode ? 'min-h-screen bg-[var(--bg-primary)]' : 'min-h-[calc(100vh-64px)]'}`}>
      {/* Left Scene Navigator (Hidden in Focus Mode or when collapsed) */}
      {!focusMode && navOpen && (
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45">
          <div className="px-4 py-4 flex items-center justify-between border-b border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-[var(--text-muted)]">
              Scenes
            </span>
            <button
              type="button"
              onClick={() => setNavOpen(false)}
              aria-label="Hide scene list"
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {sortedScenes.map((scene, idx) => {
              const isActive = selected?.id === scene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => void handleSelectScene(scene.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-[8px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <p className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums truncate">
                    {String(idx + 1).padStart(2, '0')} · {scene.chapter || 'Chapter'}
                  </p>
                  <p className="font-serif text-[16px] leading-snug truncate mt-0.5">{scene.title}</p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                    {(scene.wordCount || 0).toLocaleString()} words
                  </p>
                </button>
              );
            })}
          </div>
          <div className="p-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => void handleNew()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[8px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New scene
            </button>
          </div>
        </aside>
      )}

      {/* Main Writing Surface */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Minimal Formatting & Focus Toolbar */}
        <div
          className={`h-12 px-4 md:px-8 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4 shrink-0 ${
            focusMode ? 'bg-[var(--bg-primary)]' : 'bg-[var(--bg-primary)]/90'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto">
            {!focusMode && !navOpen && (
              <button
                type="button"
                onClick={() => setNavOpen(true)}
                aria-label="Show scene list"
                className="hidden lg:inline-flex p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer mr-1"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            {/* Mobile scene selector */}
            {!focusMode && (
              <select
                value={selected?.id ?? ''}
                onChange={(e) => void handleSelectScene(e.target.value)}
                className="lg:hidden px-2.5 py-1 rounded-[6px] text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] max-w-[160px]"
              >
                {sortedScenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => applyFormat('**', '**', 'bold')}
              title="Bold"
              className="p-1.5 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormat('*', '*', 'italic')}
              title="Italic"
              className="p-1.5 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormat('\n## ', '', 'Heading')}
              title="Heading"
              className="p-1.5 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <Heading2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormat('\n> ', '', 'Quote')}
              title="Block quote"
              className="p-1.5 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <Quote className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormat('\n- ', '', 'List item')}
              title="Bullet list"
              className="p-1.5 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <List className="w-3.5 h-3.5" />
            </button>

            <span className="h-4 w-px bg-[var(--border-subtle)] mx-1.5 shrink-0" aria-hidden="true" />

            <select
              value={prefs.editorFont}
              onChange={(e) => onUpdatePrefs({ editorFont: e.target.value as EditorFontChoice })}
              aria-label="Editor font"
              className="px-2 py-1 rounded-[6px] text-xs bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none cursor-pointer"
            >
              <option value="literata">Literata</option>
              <option value="cormorant">Cormorant</option>
              <option value="inter">Inter</option>
            </select>

            <div className="hidden sm:flex items-center gap-0.5">
              {(['left', 'center', 'justify'] as EditorAlignChoice[]).map((al) => {
                const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignJustify;
                return (
                  <button
                    key={al}
                    type="button"
                    onClick={() => onUpdatePrefs({ editorAlign: al })}
                    title={`Align ${al}`}
                    className={`p-1.5 rounded-[6px] cursor-pointer ${
                      prefs.editorAlign === al
                        ? 'text-[var(--accent-secondary)] bg-[var(--accent-soft)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!focusMode && (
              <button
                type="button"
                onClick={() => setDetailsOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
              >
                Details
                {detailsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleFocusMode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {focusMode ? 'Exit focus' : 'Focus'}
            </button>
          </div>
        </div>

        {/* Collapsible Scene Details */}
        {!focusMode && detailsOpen && selected && (
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/55 px-6 md:px-10 py-6">
            <div className="max-w-[780px] mx-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-[var(--text-muted)] mb-1">Chapter</label>
                  <input
                    type="text"
                    value={draft.chapter}
                    onChange={(e) => updateDraftField('chapter', e.target.value)}
                    className="w-full px-3 py-1.5 rounded-[6px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-muted)] mb-1">POV Character</label>
                  <select
                    value={draft.povCharacterId}
                    onChange={(e) => handlePovChange(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-[6px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  >
                    <option value="">Omniscient / None</option>
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-muted)] mb-1">Setting</label>
                  <input
                    type="text"
                    value={draft.setting}
                    onChange={(e) => updateDraftField('setting', e.target.value)}
                    className="w-full px-3 py-1.5 rounded-[6px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-muted)] mb-1">Status</label>
                  <select
                    value={draft.status}
                    onChange={(e) => updateDraftField('status', e.target.value as SceneStatus)}
                    className="w-full px-3 py-1.5 rounded-[6px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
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
                <label className="block text-[11px] text-[var(--text-muted)] mb-1">Synopsis</label>
                <textarea
                  rows={2}
                  value={draft.synopsis}
                  onChange={(e) => updateDraftField('synopsis', e.target.value)}
                  placeholder="Scene objective and turn..."
                  className="w-full px-3 py-2 rounded-[6px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none resize-y"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void onDelete(selected.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete scene
                </button>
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
          </div>
        )}

        {/* Large Central Writing Canvas */}
        <div className="flex-1 overflow-y-auto px-6 md:px-12 py-12 md:py-16">
          <div className="max-w-[740px] mx-auto">
            <p className="text-[11px] tracking-[0.08em] uppercase text-[var(--text-muted)] mb-2">
              {draft.chapter || 'Chapter'}
              {draft.povName ? ` · ${draft.povName}` : ''}
            </p>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => updateDraftField('title', e.target.value)}
              placeholder="Scene title"
              className="w-full font-serif text-4xl md:text-[44px] leading-tight text-[var(--text-primary)] bg-transparent focus:outline-none mb-8"
            />
            <textarea
              ref={textareaRef}
              value={draft.content}
              onChange={(e) => updateDraftField('content', e.target.value)}
              placeholder="Your story continues..."
              style={{
                fontSize: `${prefs.editorSize}px`,
                lineHeight: prefs.editorLineHeight,
                textAlign: prefs.editorAlign,
              }}
              className={`w-full min-h-[60vh] bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none resize-none ${FONT_CLASS[prefs.editorFont]}`}
            />
          </div>
        </div>

        {/* Quiet Bottom Status Bar */}
        <div className="h-10 px-6 md:px-10 border-t border-[var(--border-subtle)] bg-[var(--bg-primary)] flex items-center justify-between text-[11px] text-[var(--text-muted)] shrink-0">
          <span className="tabular-nums">
            {liveWordCount.toLocaleString()} words · {readMinutes} min read
          </span>
          <span>
            {saveState === 'saving' ? (
              <LoadingMark inline size="xs" label="Saving..." />
            ) : saveState === 'dirty' ? (
              'Unsaved changes...'
            ) : (
              'Saved locally'
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
