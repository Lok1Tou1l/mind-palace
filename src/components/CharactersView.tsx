import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Plus, Trash2, Upload, Users } from 'lucide-react';
import { LoadingMark } from './LoadingMark';
import { MediaAttachments } from './MediaAttachments';
import { SmartImage } from './SmartImage';
import { saveLocalImage } from '../lib/localImages';
import {
  CHARACTER_ROLES,
  type Character,
  type CharacterRole,
  type ReferenceItem,
  type ReferenceSection,
  type ReferenceType,
} from '../types/models';

interface CharactersViewProps {
  characters: Character[];
  references: ReferenceItem[];
  onCreate: (input: { name: string; role: CharacterRole }) => Promise<Character>;
  onUpdate: (
    charId: string,
    patch: Partial<Omit<Character, 'id' | 'ownerId' | 'bookId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onDelete: (charId: string) => Promise<void>;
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

type SectionKey = 'identity' | 'personality' | 'story' | 'relationships' | 'media';

export function CharactersView({
  characters,
  references,
  onCreate,
  onUpdate,
  onDelete,
  onAddReference,
  onDeleteReference,
}: CharactersViewProps) {
  const [roleFilter, setRoleFilter] = useState<'All' | CharacterRole>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    identity: true,
    personality: true,
    story: false,
    relationships: false,
    media: false,
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const portraitFileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(
    () => characters.filter((c) => roleFilter === 'All' || c.role === roleFilter),
    [characters, roleFilter]
  );

  const selected = characters.find((c) => c.id === selectedId) ?? null;

  const [draft, setDraft] = useState({
    name: '',
    role: 'Supporting' as CharacterRole,
    aliases: '',
    age: '',
    species: '',
    ageOrigin: '',
    archetype: '',
    traits: '',
    strengths: '',
    weaknesses: '',
    motivations: '',
    fears: '',
    beliefs: '',
    goal: '',
    flaw: '',
    appearance: '',
    backstory: '',
    arc: '',
    storyStatus: '',
    firstAppearance: '',
    relationships: '',
    portraitUrl: '',
    imageUrls: [] as string[],
  });

  useEffect(() => {
    if (selected) {
      setDraft({
        name: selected.name,
        role: selected.role,
        aliases: selected.aliases ?? '',
        age: selected.age ?? '',
        species: selected.species ?? '',
        ageOrigin: selected.ageOrigin,
        archetype: selected.archetype,
        traits: selected.traits ?? '',
        strengths: selected.strengths ?? '',
        weaknesses: selected.weaknesses ?? '',
        motivations: selected.motivations ?? '',
        fears: selected.fears ?? '',
        beliefs: selected.beliefs ?? '',
        goal: selected.goal,
        flaw: selected.flaw,
        appearance: selected.appearance,
        backstory: selected.backstory,
        arc: selected.arc ?? '',
        storyStatus: selected.storyStatus ?? '',
        firstAppearance: selected.firstAppearance ?? '',
        relationships: selected.relationships,
        portraitUrl: selected.portraitUrl,
        imageUrls: selected.imageUrls,
      });
    }
  }, [selected?.id]);

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleNew = async () => {
    const role: CharacterRole = roleFilter === 'All' ? 'Supporting' : roleFilter;
    const created = await onCreate({ name: 'Untitled Character', role });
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

  const handlePortraitUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    const localRef = await saveLocalImage(file);
    setDraft((p) => ({ ...p, portraitUrl: localRef }));
    await onUpdate(selected.id, { portraitUrl: localRef });
    if (portraitFileRef.current) portraitFileRef.current.value = '';
  };

  const handleGalleryChange = async (next: string[]) => {
    setDraft((p) => ({ ...p, imageUrls: next }));
    if (selected) await onUpdate(selected.id, { imageUrls: next });
  };

  const fieldCls =
    'w-full px-3.5 py-2 rounded-[8px] text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none';

  const SectionHeader = ({ k, title, hint }: { k: SectionKey; title: string; hint: string }) => (
    <button
      type="button"
      onClick={() => toggleSection(k)}
      className="w-full py-4 flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] text-left cursor-pointer group"
    >
      <div>
        <h3 className="font-serif text-xl text-[var(--text-primary)] group-hover:text-[var(--accent-secondary)] transition-colors">
          {title}
        </h3>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">{hint}</p>
      </div>
      {openSections[k] ? (
        <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
      ) : (
        <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
      )}
    </button>
  );

  if (selected) {
    return (
      <div className="max-w-[960px] mx-auto px-6 md:px-10 py-10">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All characters
        </button>

        <div className="rounded-[12px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 md:p-9 space-y-6">
          {/* Top Identity Row */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-4 space-y-3">
              <div className="aspect-square rounded-[10px] bg-[var(--bg-primary)] border border-[var(--border-subtle)] overflow-hidden">
                <SmartImage
                  src={draft.portraitUrl}
                  alt={draft.name}
                  fallbackTitle={draft.name.slice(0, 2).toUpperCase()}
                  fallbackSubtitle={draft.role}
                  className="w-full h-full object-cover"
                />
              </div>
              <input ref={portraitFileRef} type="file" accept="image/*" onChange={handlePortraitUpload} className="hidden" />
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => portraitFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload portrait
                </button>
                {draft.portraitUrl && (
                  <button
                    type="button"
                    onClick={async () => {
                      setDraft((p) => ({ ...p, portraitUrl: '' }));
                      await onUpdate(selected.id, { portraitUrl: '' });
                    }}
                    className="text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="md:col-span-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Character name"
                  className="flex-1 font-serif text-3xl md:text-4xl text-[var(--text-primary)] bg-transparent border-b border-transparent hover:border-[var(--border-subtle)] focus:border-[var(--accent-primary)] pb-1 focus:outline-none"
                />
                <select
                  value={draft.role}
                  onChange={(e) => setDraft((p) => ({ ...p, role: e.target.value as CharacterRole }))}
                  className="px-3 py-2 rounded-[8px] text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {CHARACTER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Every field is optional — expand only the sections you need right now.
              </p>
              <textarea
                rows={2}
                value={draft.goal}
                onChange={(e) => setDraft((p) => ({ ...p, goal: e.target.value }))}
                placeholder="Core goal or want..."
                className={`${fieldCls} resize-y`}
              />
              <textarea
                rows={2}
                value={draft.flaw}
                onChange={(e) => setDraft((p) => ({ ...p, flaw: e.target.value }))}
                placeholder="Core flaw or internal tension..."
                className={`${fieldCls} resize-y`}
              />
            </div>
          </div>

          {/* Expandable: Identity */}
          <div>
            <SectionHeader k="identity" title="Identity" hint="Aliases, age, origin, species, appearance" />
            {openSections.identity && (
              <div className="space-y-4 pb-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Aliases</label>
                    <input type="text" value={draft.aliases} onChange={(e) => setDraft((p) => ({ ...p, aliases: e.target.value }))} className={fieldCls} />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Age</label>
                    <input type="text" value={draft.age} onChange={(e) => setDraft((p) => ({ ...p, age: e.target.value }))} className={fieldCls} />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Species</label>
                    <input type="text" value={draft.species} onChange={(e) => setDraft((p) => ({ ...p, species: e.target.value }))} className={fieldCls} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Origin</label>
                    <input type="text" value={draft.ageOrigin} onChange={(e) => setDraft((p) => ({ ...p, ageOrigin: e.target.value }))} className={fieldCls} />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Archetype</label>
                    <input type="text" value={draft.archetype} onChange={(e) => setDraft((p) => ({ ...p, archetype: e.target.value }))} className={fieldCls} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Appearance &amp; Voice</label>
                  <textarea rows={3} value={draft.appearance} onChange={(e) => setDraft((p) => ({ ...p, appearance: e.target.value }))} className={`${fieldCls} resize-y`} />
                </div>
              </div>
            )}
          </div>

          {/* Expandable: Personality */}
          <div>
            <SectionHeader k="personality" title="Personality" hint="Traits, strengths, weaknesses, motivations, fears, beliefs" />
            {openSections.personality && (
              <div className="space-y-4 pb-4">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Traits</label>
                  <input type="text" value={draft.traits} onChange={(e) => setDraft((p) => ({ ...p, traits: e.target.value }))} placeholder="Observant, guarded, dry-humored..." className={fieldCls} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Strengths</label>
                    <textarea rows={2} value={draft.strengths} onChange={(e) => setDraft((p) => ({ ...p, strengths: e.target.value }))} className={`${fieldCls} resize-y`} />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Weaknesses</label>
                    <textarea rows={2} value={draft.weaknesses} onChange={(e) => setDraft((p) => ({ ...p, weaknesses: e.target.value }))} className={`${fieldCls} resize-y`} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Motivations</label>
                    <textarea rows={2} value={draft.motivations} onChange={(e) => setDraft((p) => ({ ...p, motivations: e.target.value }))} className={`${fieldCls} resize-y`} />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Fears</label>
                    <textarea rows={2} value={draft.fears} onChange={(e) => setDraft((p) => ({ ...p, fears: e.target.value }))} className={`${fieldCls} resize-y`} />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Beliefs</label>
                    <textarea rows={2} value={draft.beliefs} onChange={(e) => setDraft((p) => ({ ...p, beliefs: e.target.value }))} className={`${fieldCls} resize-y`} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Expandable: Story */}
          <div>
            <SectionHeader k="story" title="Story" hint="Backstory, character arc, status, first appearance" />
            {openSections.story && (
              <div className="space-y-4 pb-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">Current Status</label>
                    <input type="text" value={draft.storyStatus} onChange={(e) => setDraft((p) => ({ ...p, storyStatus: e.target.value }))} placeholder="Alive, missing, exiled..." className={fieldCls} />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">First Appearance</label>
                    <input type="text" value={draft.firstAppearance} onChange={(e) => setDraft((p) => ({ ...p, firstAppearance: e.target.value }))} placeholder="Chapter 1, Scene 1" className={fieldCls} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Character Arc</label>
                  <textarea rows={3} value={draft.arc} onChange={(e) => setDraft((p) => ({ ...p, arc: e.target.value }))} className={`${fieldCls} resize-y`} />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Backstory</label>
                  <textarea rows={6} value={draft.backstory} onChange={(e) => setDraft((p) => ({ ...p, backstory: e.target.value }))} className={`${fieldCls} font-editor leading-[1.75] resize-y`} />
                </div>
              </div>
            )}
          </div>

          {/* Expandable: Relationships */}
          <div>
            <SectionHeader k="relationships" title="Relationships" hint="Allies, rivals, family ties, and dynamics" />
            {openSections.relationships && (
              <div className="pb-4">
                <textarea rows={4} value={draft.relationships} onChange={(e) => setDraft((p) => ({ ...p, relationships: e.target.value }))} placeholder="Name — relationship type & description..." className={`${fieldCls} resize-y`} />
              </div>
            )}
          </div>

          {/* Save Row */}
          <div className="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={async () => {
                await onDelete(selected.id);
                setSelectedId(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete character
            </button>
            <div className="flex items-center gap-3">
              {savedNotice && <span className="text-xs text-[var(--success)]">{savedNotice}</span>}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="px-5 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 cursor-pointer"
              >
                {saving ? <LoadingMark inline size="xs" label="Saving..." /> : 'Save profile'}
              </button>
            </div>
          </div>

          {/* Expandable: Media & References */}
          <div>
            <SectionHeader k="media" title="Images & References" hint="Moodboards, costume notes, and research links" />
            {openSections.media && (
              <MediaAttachments
                imageUrls={draft.imageUrls}
                onChangeImages={handleGalleryChange}
                references={references}
                targetSection="Characters"
                targetId={selected.id}
                onAddReference={onAddReference}
                onDeleteReference={onDeleteReference}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1040px] mx-auto px-6 md:px-10 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-4xl text-[var(--text-primary)] tracking-tight">Characters</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1.5">
            Cast profiles, motivations, portraits, and evolving arcs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleNew()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New character
        </button>
      </div>

      {/* Role Filter */}
      <div className="flex items-center gap-1 overflow-x-auto py-5">
        {(['All', ...CHARACTER_ROLES] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRoleFilter(r)}
            className={`px-3 py-1.5 rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              roleFilter === r
                ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {characters.length === 0 ? (
        <div className="py-20 px-6 text-center rounded-[16px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40">
          <Users className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-3" />
          <h2 className="font-serif text-2xl text-[var(--text-primary)]">Every story starts somewhere.</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-md mx-auto">
            You haven't added any characters yet. Start with the first person who belongs in your world.
          </p>
          <button
            type="button"
            onClick={() => void handleNew()}
            className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Create your first character
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((char) => (
            <button
              key={char.id}
              type="button"
              onClick={() => setSelectedId(char.id)}
              className="group text-left rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)]/70 hover:bg-[var(--bg-elevated)] p-5 flex items-start gap-4 transition-colors cursor-pointer"
            >
              <div className="w-20 h-20 rounded-[8px] shrink-0 bg-[var(--bg-primary)] border border-[var(--border-subtle)] overflow-hidden">
                <SmartImage
                  src={char.portraitUrl}
                  alt={char.name}
                  fallbackTitle={char.name.slice(0, 2).toUpperCase()}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-xl text-[var(--text-primary)] group-hover:text-[var(--accent-secondary)] transition-colors truncate">
                  {char.name}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                  {char.role}
                  {char.ageOrigin ? ` · ${char.ageOrigin}` : ''}
                </p>
                {char.goal && (
                  <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed line-clamp-2">
                    {char.goal}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
