import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import type { Book, BookBundle, WorkspaceTab } from '../types/models';
import type { AppTheme } from '../lib/preferences';

interface CommandItem {
  id: string;
  label: string;
  sublabel: string;
  group: string;
  icon: typeof Search;
  action: () => void;
}

interface CommandPaletteProps {
  books: Book[];
  activeBundle: BookBundle | null;
  theme: AppTheme;
  onClose: () => void;
  onOpenBook: (book: Book) => void;
  onNewBook: () => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
}

export function CommandPalette({
  books,
  activeBundle,
  theme,
  onClose,
  onOpenBook,
  onNewBook,
  onNavigateTab,
  onOpenSettings,
  onToggleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    // Actions
    list.push({
      id: 'act-new-book',
      label: 'Create new book',
      sublabel: 'Start an empty book project',
      group: 'Actions',
      icon: Plus,
      action: () => {
        onClose();
        onNewBook();
      },
    });
    if (activeBundle) {
      list.push({
        id: 'act-export',
        label: 'Open Export Center',
        sublabel: `Export ${activeBundle.book.title}`,
        group: 'Actions',
        icon: Download,
        action: () => {
          onNavigateTab('export');
          onClose();
        },
      });
    }
    list.push({
      id: 'act-theme',
      label: theme === 'midnight' ? 'Switch to Paper & Ink (Light)' : 'Switch to Midnight Library (Dark)',
      sublabel: 'Appearance theme',
      group: 'Actions',
      icon: theme === 'midnight' ? Sun : Moon,
      action: () => {
        onToggleTheme();
        onClose();
      },
    });
    list.push({
      id: 'act-settings',
      label: 'Open Settings',
      sublabel: 'Appearance, writing, storage & sync',
      group: 'Actions',
      icon: Settings,
      action: () => {
        onClose();
        onOpenSettings();
      },
    });

    // Active Book Navigation
    if (activeBundle) {
      activeBundle.world.forEach((w) =>
        list.push({
          id: `w-${w.id}`,
          label: w.title,
          sublabel: `World · ${w.category}`,
          group: 'World Building',
          icon: Globe,
          action: () => {
            onNavigateTab('world');
            onClose();
          },
        })
      );
      activeBundle.characters.forEach((c) =>
        list.push({
          id: `c-${c.id}`,
          label: c.name,
          sublabel: `Character · ${c.role}`,
          group: 'Characters',
          icon: Users,
          action: () => {
            onNavigateTab('characters');
            onClose();
          },
        })
      );
      activeBundle.plot.forEach((p) =>
        list.push({
          id: `p-${p.id}`,
          label: p.title,
          sublabel: `Plot · ${p.act}`,
          group: 'Plot Outline',
          icon: GitBranch,
          action: () => {
            onNavigateTab('plot');
            onClose();
          },
        })
      );
      activeBundle.scenes.forEach((s) =>
        list.push({
          id: `s-${s.id}`,
          label: s.title,
          sublabel: `Scene · ${s.chapter}`,
          group: 'Scenes',
          icon: FileText,
          action: () => {
            onNavigateTab('scenes');
            onClose();
          },
        })
      );
      activeBundle.references.forEach((r) =>
        list.push({
          id: `r-${r.id}`,
          label: r.title,
          sublabel: `Reference · ${r.refType}`,
          group: 'References',
          icon: ImageIcon,
          action: () => {
            onNavigateTab('references');
            onClose();
          },
        })
      );
    }

    // Books
    books.forEach((b) =>
      list.push({
        id: `b-${b.id}`,
        label: b.title,
        sublabel: `${b.genre || 'Book'} · ${b.status}`,
        group: 'Library',
        icon: BookOpen,
        action: () => {
          onOpenBook(b);
          onClose();
        },
      })
    );

    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 14);
    return list
      .filter((item) => item.label.toLowerCase().includes(q) || item.sublabel.toLowerCase().includes(q) || item.group.toLowerCase().includes(q))
      .slice(0, 18);
  }, [activeBundle, books, onClose, onNewBook, onNavigateTab, onOpenBook, onOpenSettings, onToggleTheme, query, theme]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, items, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--overlay-bg)] flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[12px] overflow-hidden shadow-2xl animate-dialog-in"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a book, character, scene, or action..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <kbd className="text-[10px] font-mono text-[var(--text-muted)] px-1.5 py-0.5 rounded-[4px] border border-[var(--border-subtle)]">
            Esc
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--text-muted)]">
              No matching books, entries, or commands.
            </p>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[8px] text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-[var(--accent-secondary)]' : 'text-[var(--text-muted)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate text-[var(--text-primary)]">{item.label}</p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">{item.sublabel}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] shrink-0">{item.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
