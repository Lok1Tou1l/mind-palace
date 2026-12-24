import {
  Archive,
  ArrowLeft,
  BookOpen,
  Clock,
  Cloud,
  CloudOff,
  Download,
  FileText,
  GitBranch,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import type { Book, WorkspaceTab } from '../types/models';
import { BrandMark } from './BrandMark';

export type LibraryFilter = 'all' | 'recent' | 'archived';

interface AppSidebarProps {
  activeBook: Book | null;
  activeTab: WorkspaceTab;
  libraryFilter: LibraryFilter;
  collapsed: boolean;
  mobileOpen: boolean;
  backupStatusLabel: string;
  isDriveConnected: boolean;
  isSignedIn: boolean;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onSelectLibraryFilter: (filter: LibraryFilter) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onBackToLibrary: () => void;
  onOpenCommandPalette: () => void;
  onOpenDriveModal: () => void;
  onOpenSettings: () => void;
  onExitSession: () => void;
}

const BOOK_NAV_ITEMS: { id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'world', label: 'World Building', icon: Globe },
  { id: 'characters', label: 'Characters', icon: Users },
  { id: 'plot', label: 'Plot Outline', icon: GitBranch },
  { id: 'scenes', label: 'Scenes', icon: FileText },
  { id: 'references', label: 'References', icon: ImageIcon },
  { id: 'export', label: 'Export Center', icon: Download },
];

const LIBRARY_NAV_ITEMS: { id: LibraryFilter; label: string; icon: typeof BookOpen }[] = [
  { id: 'all', label: 'All Books', icon: BookOpen },
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'archived', label: 'Archived', icon: Archive },
];

export function AppSidebar({
  activeBook,
  activeTab,
  libraryFilter,
  collapsed,
  mobileOpen,
  backupStatusLabel,
  isDriveConnected,
  isSignedIn,
  onToggleCollapsed,
  onCloseMobile,
  onSelectLibraryFilter,
  onSelectTab,
  onBackToLibrary,
  onOpenCommandPalette,
  onOpenDriveModal,
  onOpenSettings,
  onExitSession,
}: AppSidebarProps) {
  const sidebarBody = (isMobileDrawer: boolean) => {
    const narrow = collapsed && !isMobileDrawer;
    return (
      <div className="flex flex-col h-full bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)] select-none">
        {/* Brand + Collapse */}
        <div
          className={`h-16 shrink-0 flex items-center border-b border-[var(--border-subtle)] ${
            narrow ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onBackToLibrary();
              if (isMobileDrawer) onCloseMobile();
            }}
            className="inline-flex items-center gap-2.5 min-w-0 cursor-pointer"
            title="Writer's Mind Palace"
          >
            <BrandMark size="sm" />
            {!narrow && (
              <span className="font-serif text-[17px] font-medium tracking-tight text-[var(--text-primary)] truncate">
                Writer's Mind Palace
              </span>
            )}
          </button>
          {!narrow && !isMobileDrawer && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Quick Search / Command Palette Trigger */}
        <div className={`px-3 pt-4 pb-2 ${narrow ? 'flex justify-center' : ''}`}>
          <button
            type="button"
            onClick={() => {
              onOpenCommandPalette();
              if (isMobileDrawer) onCloseMobile();
            }}
            title="Quick search (Ctrl+K)"
            className={`flex items-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors cursor-pointer ${
              narrow ? 'w-10 h-10 justify-center' : 'w-full px-3 py-2 justify-between gap-2 text-xs'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
              {!narrow && <span className="truncate">Search...</span>}
            </span>
            {!narrow && (
              <kbd className="text-[10px] font-mono text-[var(--text-muted)] px-1.5 py-0.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] shrink-0">
                Ctrl K
              </kbd>
            )}
          </button>
        </div>

        {/* Context Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {!activeBook ? (
            <>
              {!narrow && (
                <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-[0.08em] uppercase text-[var(--text-muted)]">
                  Library
                </p>
              )}
              {LIBRARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = libraryFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectLibraryFilter(item.id);
                      if (isMobileDrawer) onCloseMobile();
                    }}
                    title={item.label}
                    className={`w-full flex items-center gap-2.5 rounded-[8px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      narrow ? 'justify-center p-2.5' : 'px-2.5 py-2 text-[13px]'
                    } ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)] font-medium'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!narrow && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onBackToLibrary();
                  if (isMobileDrawer) onCloseMobile();
                }}
                title="Back to Library"
                className={`w-full flex items-center gap-2 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-150 cursor-pointer mb-3 ${
                  narrow ? 'justify-center p-2.5' : 'px-2.5 py-1.5 text-xs'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                {!narrow && <span className="truncate">Back to Library</span>}
              </button>

              {!narrow && (
                <div className="px-2.5 pb-2.5 mb-1 border-b border-[var(--border-subtle)]/70">
                  <p className="font-serif text-[17px] leading-snug text-[var(--text-primary)] truncate">
                    {activeBook.title}
                  </p>
                  {activeBook.genre && (
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">{activeBook.genre}</p>
                  )}
                </div>
              )}

              <div className="pt-1 space-y-0.5">
                {BOOK_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      title={item.label}
                      className={`w-full flex items-center gap-2.5 rounded-[8px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                        narrow ? 'justify-center p-2.5' : 'px-2.5 py-2 text-[13px]'
                      } ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)] font-medium'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!narrow && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </nav>

        {/* Bottom Utility Actions */}
        <div className="px-3 py-3 border-t border-[var(--border-subtle)] space-y-1 shrink-0">
          {narrow && !isMobileDrawer && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full flex justify-center p-2.5 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenDriveModal();
              if (isMobileDrawer) onCloseMobile();
            }}
            title={backupStatusLabel}
            className={`w-full flex items-center gap-2.5 rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer ${
              narrow ? 'justify-center p-2.5' : 'px-2.5 py-2 text-xs'
            }`}
          >
            {isDriveConnected ? (
              <Cloud className="w-4 h-4 shrink-0 text-[var(--success)]" />
            ) : (
              <CloudOff className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
            )}
            {!narrow && <span className="truncate">{backupStatusLabel}</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              if (isMobileDrawer) onCloseMobile();
            }}
            title="Settings"
            className={`w-full flex items-center gap-2.5 rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer ${
              narrow ? 'justify-center p-2.5' : 'px-2.5 py-2 text-xs'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
            {!narrow && <span className="truncate">Settings</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              onExitSession();
              if (isMobileDrawer) onCloseMobile();
            }}
            title={isSignedIn ? 'Sign out' : 'Exit offline'}
            className={`w-full flex items-center gap-2.5 rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer ${
              narrow ? 'justify-center p-2.5' : 'px-2.5 py-2 text-xs'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!narrow && <span className="truncate">{isSignedIn ? 'Sign out' : 'Exit offline'}</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden md:block shrink-0 h-screen sticky top-0 transition-[width] duration-150 ${
          collapsed ? 'w-[68px]' : 'w-[240px]'
        }`}
      >
        {sidebarBody(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[var(--overlay-bg)] flex"
          onClick={onCloseMobile}
        >
          <div className="w-[260px] max-w-[82vw] h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarBody(true)}
          </div>
        </div>
      )}
    </>
  );
}
