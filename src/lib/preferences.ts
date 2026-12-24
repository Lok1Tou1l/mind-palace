import type { WorkspaceTab } from '../types/models';

export type AppTheme = 'midnight' | 'paper';
export type EditorFontChoice = 'literata' | 'cormorant' | 'inter';
export type EditorAlignChoice = 'left' | 'center' | 'justify';

export interface UserPreferences {
  theme: AppTheme;
  editorFont: EditorFontChoice;
  editorSize: number;
  editorLineHeight: number;
  editorAlign: EditorAlignChoice;
  sidebarCollapsed: boolean;
  lastBookId: string | null;
  lastSection: WorkspaceTab;
}

const PREFS_KEY = 'wmp_user_preferences_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'midnight',
  editorFont: 'literata',
  editorSize: 17,
  editorLineHeight: 1.8,
  editorAlign: 'left',
  sidebarCollapsed: false,
  lastBookId: null,
  lastSection: 'overview',
};

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      theme: parsed.theme === 'paper' ? 'paper' : 'midnight',
      editorFont:
        parsed.editorFont === 'cormorant' || parsed.editorFont === 'inter' ? parsed.editorFont : 'literata',
      editorSize:
        typeof parsed.editorSize === 'number' && parsed.editorSize >= 14 && parsed.editorSize <= 22
          ? parsed.editorSize
          : 17,
      editorLineHeight:
        typeof parsed.editorLineHeight === 'number' && parsed.editorLineHeight >= 1.4 && parsed.editorLineHeight <= 2.2
          ? parsed.editorLineHeight
          : 1.8,
      editorAlign:
        parsed.editorAlign === 'center' || parsed.editorAlign === 'justify' ? parsed.editorAlign : 'left',
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      lastBookId: typeof parsed.lastBookId === 'string' ? parsed.lastBookId : null,
      lastSection: isWorkspaceTab(parsed.lastSection) ? parsed.lastSection : 'overview',
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function isWorkspaceTab(val: unknown): val is WorkspaceTab {
  return (
    val === 'overview' ||
    val === 'world' ||
    val === 'characters' ||
    val === 'plot' ||
    val === 'scenes' ||
    val === 'references' ||
    val === 'export'
  );
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

export function applyThemeToDocument(theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.setAttribute('data-theme', theme);
  if (theme === 'midnight') {
    html.classList.add('dark');
  } else {
    html.classList.remove('dark');
  }
}
