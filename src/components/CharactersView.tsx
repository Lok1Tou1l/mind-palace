import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Plus, Trash2, Upload, Users } from 'lucide-react';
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
    patch: Partial<
      Pick<
        Character,
        'name' | 'role' | 'ageOrigin' | 'archetype' | 'goal' | 'flaw' | 'appearance' | 'backstory' | 'relationships' | 'portraitUrl' | 'imageUrls'
      >
    >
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
    role: 'Protagonist' as CharacterRole,
    ageOrigin: '',
    archetype: '',
    goal: '',
    flaw: '',
    appearance: '',
    backstory: '',
    relationships: '',
    portraitUrl: '',
    imageUrls: [] as string[],
  });

  useEffect(() => {
    if (selected) {
      setDraft({
        name: selected.name,
        role: selected.role,
        ageOrigin: selected.ageOrigin,
        archetype: selected.archetype,
        goal: selected.goal,
        flaw: selected.flaw,
        appearance: selected.appearance,
        backstory: selected.backstory,
        relationships: selected.relationships,
        portraitUrl: selected.portraitUrl,
        imageUrls: selected.imageUrls,
      });
    }
  }, [selected?.id]);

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
    if (selected) {
      await onUpdate(selected.id, { imageUrls: next });
    }
  };

  if (selected) {
    return (
      <div className="max-w-5xl mx-auto px-6 md:px-10 py-8">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-1.5 text-xs text-[#64625D] hover:text-[#181715] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All characters
        </button>

        <div className="bg-white border border-[#E6E4DF] p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-4 space-y-3">
              <div className="aspect-square bg-[#F1EFEA] border border-[#E6E4DF] overflow-hidden">
                <SmartImage
                  src={draft.portraitUrl}
                  alt={draft.name}
                  fallbackTitle={draft.name.slice(0, 2).toUpperCase()}
                  fallbackSubtitle={draft.role}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between">
                <input
                  ref={portraitFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePortraitUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => portraitFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs text-[#64625D] hover:text-[#181715] cursor-pointer"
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
                    className="text-xs text-[#8C8982] hover:text-red-700 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                type="text"
                value={draft.portraitUrl}
                onChange={(e) => setDraft((p) => ({ ...p, portraitUrl: e.target.value }))}
                placeholder="Or paste portrait URL..."
                className="w-full px-2.5 py-1.5 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
              />
            </div>

            <div className="md:col-span-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Character name"
                  className="flex-1 font-serif text-3xl text-[#181715] bg-transparent border-b border-transparent hover:border-[#E6E4DF] focus:border-[#181715] pb-1 focus:outline-none"
                />
                <select
                  value={draft.role}
                  onChange={(e) => setDraft((p) => ({ ...p, role: e.target.value as CharacterRole }))}
                  className="px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                >
                  {CHARACTER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#8C8982] mb-1">Age &amp; Origin</label>
                  <input
                    type="text"
                    value={draft.ageOrigin}
                    onChange={(e) => setDraft((p) => ({ ...p, ageOrigin: e.target.value }))}
                    placeholder="34 · Northern coast"
                    className="w-full px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#8C8982] mb-1">Archetype / Role Note</label>
                  <input
                    type="text"
                    value={draft.archetype}
                    onChange={(e) => setDraft((p) => ({ ...p, archetype: e.target.value }))}
                    placeholder="The Reluctant Archivist"
                    className="w-full px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#8C8982] mb-1">Goal &amp; Motivation</label>
                <textarea
                  rows={2}
                  value={draft.goal}
                  onChange={(e) => setDraft((p) => ({ ...p, goal: e.target.value }))}
                  placeholder="What do they want most?"
                  className="w-full px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
                />
              </div>

              <div>
                <label className="block text-xs text-[#8C8982] mb-1">Core Flaw / Tension</label>
                <textarea
                  rows={2}
                  value={draft.flaw}
                  onChange={(e) => setDraft((p) => ({ ...p, flaw: e.target.value }))}
                  placeholder="What stands in their own way?"
                  className="w-full px-3 py-2 text-sm bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-[#E6E4DF]">
            <div>
              <label className="block text-xs text-[#8C8982] mb-1.5">Appearance &amp; Voice</label>
              <textarea
                rows={3}
                value={draft.appearance}
                onChange={(e) => setDraft((p) => ({ ...p, appearance: e.target.value }))}
                placeholder="Clothing, posture, mannerisms, speech rhythm..."
                className="w-full px-3 py-2.5 text-sm leading-relaxed bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
              />
            </div>

            <div>
              <label className="block text-xs text-[#8C8982] mb-1.5">Backstory</label>
              <textarea
                rows={6}
                value={draft.backstory}
                onChange={(e) => setDraft((p) => ({ ...p, backstory: e.target.value }))}
                placeholder="History, formative moments, secrets..."
                className="w-full px-3 py-2.5 text-sm leading-relaxed bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
              />
            </div>

            <div>
              <label className="block text-xs text-[#8C8982] mb-1.5">Relationships</label>
              <textarea
                rows={3}
                value={draft.relationships}
                onChange={(e) => setDraft((p) => ({ ...p, relationships: e.target.value }))}
                placeholder="Allies, rivals, family ties..."
                className="w-full px-3 py-2.5 text-sm leading-relaxed bg-[#FAFAF9] border border-[#E6E4DF] focus:border-[#181715] resize-y"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={async () => {
                await onDelete(selected.id);
                setSelectedId(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#8C8982] hover:text-red-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete character
            </button>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#8C8982]">{savedNotice}</span>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save profile'}
              </button>
            </div>
          </div>

          <MediaAttachments
            imageUrls={draft.imageUrls}
            onChangeImages={handleGalleryChange}
            references={references}
            targetSection="Characters"
            targetId={selected.id}
            onAddReference={onAddReference}
            onDeleteReference={onDeleteReference}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-10 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6E4DF]">
        <div>
          <h1 className="font-serif text-3xl text-[#181715]">Characters</h1>
          <p className="text-xs text-[#64625D] mt-1">
            Cast profiles, motivations, portraits, and visual references.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New character
        </button>
      </div>

      {/* Role Filter */}
      <div className="flex items-center gap-1 overflow-x-auto py-4">
        {(['All', ...CHARACTER_ROLES] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRoleFilter(r)}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              roleFilter === r
                ? 'bg-[#181715] text-white'
                : 'text-[#64625D] hover:text-[#181715] hover:bg-[#F3F2EF]'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {characters.length === 0 ? (
        <div className="border border-dashed border-[#D4D1C9] bg-white py-20 px-6 text-center mt-2">
          <Users className="w-6 h-6 text-[#8C8982] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#181715]">No characters yet</h2>
          <p className="text-sm text-[#64625D] mt-2 max-w-md mx-auto">
            Create profiles for your cast with portraits, goals, flaws, and relationship notes.
          </p>
          <button
            type="button"
            onClick={handleNew}
            className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add first character
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-2">
          {filtered.map((char) => (
            <button
              key={char.id}
              type="button"
              onClick={() => setSelectedId(char.id)}
              className="group text-left bg-white border border-[#E6E4DF] hover:border-[#181715]/50 p-5 flex items-start gap-4 transition-colors cursor-pointer"
            >
              <div className="w-24 h-24 shrink-0 bg-[#F1EFEA] border border-[#E6E4DF] overflow-hidden">
                <SmartImage
                  src={char.portraitUrl}
                  alt={char.name}
                  fallbackTitle={char.name.slice(0, 2).toUpperCase()}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-xl text-[#181715] group-hover:text-[#1E3A8A] transition-colors truncate">
                  {char.name}
                </h2>
                <p className="text-xs text-[#64625D] mt-0.5 truncate">
                  {char.role}
                  {char.ageOrigin ? ` · ${char.ageOrigin}` : ''}
                </p>
                {char.goal && (
                  <p className="text-xs text-[#8C8982] mt-2.5 leading-relaxed line-clamp-2">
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
