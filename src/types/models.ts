export type BookStatus = 'Concept' | 'Outlining' | 'Drafting' | 'Revising' | 'Complete';
export const BOOK_STATUSES: BookStatus[] = ['Concept', 'Outlining', 'Drafting', 'Revising', 'Complete'];

export type WorldCategory =
  | 'Locations'
  | 'Kingdoms & Civilizations'
  | 'Cultures'
  | 'History & Events'
  | 'Magic & Tech'
  | 'Organizations'
  | 'History & Lore'
  | 'Factions'
  | 'Culture'
  | 'Other'
  | (string & {});
export const WORLD_CATEGORIES: string[] = [
  'Locations',
  'Kingdoms & Civilizations',
  'Cultures',
  'History & Events',
  'Magic & Tech',
  'Organizations',
];

export type CharacterRole = 'Protagonist' | 'Antagonist' | 'Supporting' | 'Minor';
export const CHARACTER_ROLES: CharacterRole[] = ['Protagonist', 'Antagonist', 'Supporting', 'Minor'];

export type PlotAct = 'Act I' | 'Act II' | 'Act III' | 'Epilogue' | 'Subplot';
export const PLOT_ACTS: PlotAct[] = ['Act I', 'Act II', 'Act III', 'Epilogue', 'Subplot'];

export type PlotBeatType =
  | 'Setup'
  | 'Inciting Incident'
  | 'Rising Action'
  | 'Midpoint'
  | 'Crisis'
  | 'Climax'
  | 'Resolution'
  | 'Subplot';
export const PLOT_BEAT_TYPES: PlotBeatType[] = [
  'Setup',
  'Inciting Incident',
  'Rising Action',
  'Midpoint',
  'Crisis',
  'Climax',
  'Resolution',
  'Subplot',
];

export type PlotStatus = 'Idea' | 'Outline' | 'Drafting' | 'Revised';
export const PLOT_STATUSES: PlotStatus[] = ['Idea', 'Outline', 'Drafting', 'Revised'];

export type SceneStatus = 'Idea' | 'Outlined' | 'Drafted' | 'Revised';
export const SCENE_STATUSES: SceneStatus[] = ['Idea', 'Outlined', 'Drafted', 'Revised'];

export type ReferenceType = 'Link' | 'Image' | 'Quote' | 'Book' | 'Note';
export const REFERENCE_TYPES: ReferenceType[] = ['Link', 'Image', 'Quote', 'Book', 'Note'];

export type ReferenceSection = 'General' | 'World' | 'Characters' | 'Plot' | 'Scenes';
export const REFERENCE_SECTIONS: ReferenceSection[] = ['General', 'World', 'Characters', 'Plot', 'Scenes'];

export const LIMITS = {
  bookTitle: 160,
  bookSubtitle: 240,
  bookGenre: 80,
  bookLogline: 1000,
  bookThemes: 500,
  url: 500,
  refUrl: 800,
  targetWordsMax: 1000000,
  worldTitle: 160,
  worldSummary: 600,
  worldDetails: 5000,
  worldNotes: 30000,
  charName: 120,
  charAgeOrigin: 160,
  charArchetype: 160,
  charGoal: 1000,
  charFlaw: 1000,
  charAppearance: 3000,
  charBackstory: 20000,
  charRelationships: 5000,
  plotTitle: 160,
  plotSummary: 2000,
  plotNotes: 20000,
  sceneChapter: 120,
  sceneTitle: 160,
  scenePovName: 120,
  sceneSetting: 240,
  sceneSynopsis: 2000,
  sceneContent: 100000,
  sceneWordCountMax: 50000,
  refTitle: 180,
  refNotes: 10000,
  maxImages: 8,
  idMax: 128,
} as const;

export type TimestampLike =
  | number
  | string
  | { _ms?: number; seconds?: number; nanoseconds?: number; toMillis?: () => number; toDate?: () => Date };

export function nowTimestamp(): { _ms: number } {
  return { _ms: Date.now() };
}

export function timestampToMs(ts?: TimestampLike): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (typeof ts._ms === 'number') return ts._ms;
  if (typeof ts.seconds === 'number') return ts.seconds * 1000 + Math.floor((ts.nanoseconds ?? 0) / 1e6);
  return 0;
}

export interface Book {
  id: string;
  ownerId: string;
  title: string;
  subtitle: string;
  genre: string;
  status: BookStatus;
  logline: string;
  themes: string;
  coverUrl: string;
  targetWords: number;
  archived?: boolean;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface WorldEntry {
  id: string;
  ownerId: string;
  bookId: string;
  title: string;
  category: WorldCategory;
  summary: string;
  details: string;
  notes: string;
  imageUrls: string[];
  tags?: string[];
  relatedEntryIds?: string[];
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface Character {
  id: string;
  ownerId: string;
  bookId: string;
  name: string;
  role: CharacterRole;
  ageOrigin: string;
  archetype: string;
  goal: string;
  flaw: string;
  appearance: string;
  backstory: string;
  relationships: string;
  portraitUrl: string;
  imageUrls: string[];
  // Optional expanded profile fields
  aliases?: string;
  age?: string;
  species?: string;
  traits?: string;
  strengths?: string;
  weaknesses?: string;
  motivations?: string;
  fears?: string;
  beliefs?: string;
  arc?: string;
  storyStatus?: string;
  firstAppearance?: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface PlotBeat {
  id: string;
  ownerId: string;
  bookId: string;
  act: PlotAct;
  beatType: PlotBeatType;
  order: number;
  title: string;
  status: PlotStatus;
  summary: string;
  notes: string;
  imageUrls: string[];
  // Optional hierarchy & relation links
  chapter?: string;
  povCharacterId?: string;
  relatedCharacterIds?: string[];
  relatedWorldIds?: string[];
  linkedSceneIds?: string[];
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface Scene {
  id: string;
  ownerId: string;
  bookId: string;
  order: number;
  chapter: string;
  title: string;
  povCharacterId: string;
  povName: string;
  setting: string;
  status: SceneStatus;
  synopsis: string;
  content: string;
  wordCount: number;
  imageUrls: string[];
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface ReferenceItem {
  id: string;
  ownerId: string;
  bookId: string;
  title: string;
  refType: ReferenceType;
  targetSection: ReferenceSection;
  targetId: string;
  url: string;
  notes: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface BookBundle {
  book: Book;
  world: WorldEntry[];
  characters: Character[];
  plot: PlotBeat[];
  scenes: Scene[];
  references: ReferenceItem[];
}

export type WorkspaceTab = 'overview' | 'world' | 'characters' | 'plot' | 'scenes' | 'references' | 'export';

export interface ExportOptions {
  includeOverview: boolean;
  includeWorld: boolean;
  includeCharacters: boolean;
  includePlot: boolean;
  includeScenes: boolean;
  includeReferences: boolean;
  includeImages: boolean;
}

export function clampStr(val: string, max: number): string {
  return (val ?? '').slice(0, max);
}

export function countWords(text: string): number {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function isValidImageOrLinkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('local://')) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatRelativeDate(ts?: TimestampLike): string {
  const ms = timestampToMs(ts);
  if (!ms || Number.isNaN(ms)) return 'Just now';
  const date = new Date(ms);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
