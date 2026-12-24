import { useState } from 'react';
import { Cloud, CloudOff, Download, FolderSync, HardDrive, Info, Moon, Palette, Sun, Type, X } from 'lucide-react';
import type { AppUser } from '../lib/firebase';
import { listAllBookBundles } from '../lib/dataService';
import { getShortFolderName } from '../lib/folderBackup';
import type { EditorAlignChoice, EditorFontChoice, UserPreferences } from '../lib/preferences';
import { formatRelativeDate } from '../types/models';

type SettingsSection = 'appearance' | 'writing' | 'storage' | 'sync' | 'application';

interface SettingsModalProps {
  prefs: UserPreferences;
  user: AppUser | null;
  isDriveConnected: boolean;
  isOnline: boolean;
  autoBackup: boolean;
  lastBackupAt: number | null;
  bookCount: number;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onToggleAutoBackup: (enabled: boolean) => void;
  onOpenDriveModal: () => void;
  onReconnectDrive: () => Promise<void>;
  onSignInRedirect?: () => Promise<void>;
  onClose: () => void;
  authError?: string;
  popupBlocked?: boolean;
  isEmbedded?: boolean;
  isDesktop?: boolean;
  backupFolder?: string | null;
  lastFolderBackupAt?: number | null;
  onPickBackupFolder?: () => Promise<void>;
}

const SECTIONS: { id: SettingsSection; label: string; icon: typeof Palette }[] = [
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'writing', label: 'Writing', icon: Type },
  { id: 'storage', label: 'Storage', icon: HardDrive },
  { id: 'sync', label: 'Synchronization', icon: Cloud },
  { id: 'application', label: 'Application', icon: Info },
];

export function SettingsModal({
  prefs,
  user,
  isDriveConnected,
  isOnline,
  autoBackup,
  lastBackupAt,
  bookCount,
  onUpdatePrefs,
  onToggleAutoBackup,
  onOpenDriveModal,
  onReconnectDrive,
  onSignInRedirect,
  onClose,
  authError = '',
  popupBlocked = false,
  isEmbedded = false,
  isDesktop = false,
  backupFolder = null,
  lastFolderBackupAt = null,
  onPickBackupFolder,
}: SettingsModalProps) {
  const [section, setSection] = useState<SettingsSection>('appearance');
  const [exportNote, setExportNote] = useState('');

  const handleDownloadSnapshot = async () => {
    const allBundles = await listAllBookBundles();
    const blob = new Blob(
      [JSON.stringify({ app: "Writer's Mind Palace", exportedAt: new Date().toISOString(), books: allBundles }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `writers-mind-palace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNote('Full JSON snapshot downloaded.');
    setTimeout(() => setExportNote(''), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--overlay-bg)] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[85vh] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-[12px] overflow-hidden flex flex-col shadow-2xl animate-dialog-in"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <h2 id="settings-title" className="font-serif text-2xl text-[var(--text-primary)]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
          {/* Left Settings Nav */}
          <nav className="sm:w-52 shrink-0 p-3 border-b sm:border-b-0 sm:border-r border-[var(--border-subtle)] flex sm:flex-col gap-1 overflow-x-auto">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = section === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {s.label}
                </button>
              );
            })}
          </nav>

          {/* Right Panel */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {section === 'appearance' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-medium text-[var(--text-primary)]">Theme</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Choose between the dark Midnight Library palette or the warm Paper &amp; Ink light reading theme.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                    <button
                      type="button"
                      onClick={() => onUpdatePrefs({ theme: 'midnight' })}
                      className={`p-4 rounded-[10px] border text-left transition-colors cursor-pointer ${
                        prefs.theme === 'midnight'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                        <Moon className="w-4 h-4 text-[var(--accent-secondary)]" />
                        Midnight Library
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                        Obsidian plum, muted lavender, warm ivory.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdatePrefs({ theme: 'paper' })}
                      className={`p-4 rounded-[10px] border text-left transition-colors cursor-pointer ${
                        prefs.theme === 'paper'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                        <Sun className="w-4 h-4 text-[var(--warning)]" />
                        Paper &amp; Ink
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                        Warm linen paper, deep ink, plum accent.
                      </p>
                    </button>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-4 pt-4 border-t border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <p className="text-sm text-[var(--text-primary)] font-medium">Compact sidebar</p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Collapse the navigation sidebar to icons by default.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.sidebarCollapsed}
                    onChange={(e) => onUpdatePrefs({ sidebarCollapsed: e.target.checked })}
                    className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                </label>
              </div>
            )}

            {section === 'writing' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">Default Editor Font</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'literata', label: 'Literata', sample: 'font-editor' },
                        { id: 'cormorant', label: 'Cormorant', sample: 'font-serif text-base' },
                        { id: 'inter', label: 'Inter', sample: 'font-sans' },
                      ] as { id: EditorFontChoice; label: string; sample: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onUpdatePrefs({ editorFont: f.id })}
                        className={`px-3 py-3 rounded-[8px] border text-center transition-colors cursor-pointer ${
                          prefs.editorFont === f.id
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className={`block text-sm ${f.sample}`}>Aa</span>
                        <span className="block text-[11px] mt-1">{f.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-[var(--text-primary)] font-medium">Font Size</span>
                    <span className="font-mono text-[var(--text-secondary)] tabular-nums">{prefs.editorSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={22}
                    step={1}
                    value={prefs.editorSize}
                    onChange={(e) => onUpdatePrefs({ editorSize: Number(e.target.value) })}
                    className="w-full accent-[var(--accent-primary)] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-[var(--text-primary)] font-medium">Line Height</span>
                    <span className="font-mono text-[var(--text-secondary)] tabular-nums">{prefs.editorLineHeight.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.4}
                    max={2.1}
                    step={0.1}
                    value={prefs.editorLineHeight}
                    onChange={(e) => onUpdatePrefs({ editorLineHeight: Number(e.target.value) })}
                    className="w-full accent-[var(--accent-primary)] cursor-pointer"
                  />
                </div>

                <div>
                  <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">Alignment</h3>
                  <div className="inline-flex rounded-[8px] border border-[var(--border-subtle)] p-1 bg-[var(--bg-primary)] gap-1">
                    {(['left', 'center', 'justify'] as EditorAlignChoice[]).map((al) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => onUpdatePrefs({ editorAlign: al })}
                        className={`px-3 py-1.5 rounded-[6px] text-xs capitalize transition-colors cursor-pointer ${
                          prefs.editorAlign === al
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {al}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {section === 'storage' && (
              <div className="space-y-5">
                <div className="p-4 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Local IndexedDB Storage</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    Every book, world entry, character, plot beat, scene, and uploaded image lives directly on this device for instant offline writing.
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-3 tabular-nums">
                    {bookCount} {bookCount === 1 ? 'book' : 'books'} stored locally
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div>
                    <p className="text-sm text-[var(--text-primary)] font-medium">Full Backup Snapshot</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Download all books and notes as a single portable JSON file.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDownloadSnapshot()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download JSON
                  </button>
                </div>
                {exportNote && <p className="text-xs text-[var(--success)]">{exportNote}</p>}
              </div>
            )}

            {section === 'sync' && (
              <div className="space-y-5">
                {isDesktop && (
                  <div className="p-4 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-primary)] flex items-start gap-3">
                    <FolderSync
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        backupFolder ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {backupFolder
                          ? `Synced folder · ${getShortFolderName(backupFolder)}`
                          : 'No backup folder chosen yet'}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                        {backupFolder
                          ? lastFolderBackupAt
                            ? `Last synced ${formatRelativeDate(lastFolderBackupAt)}`
                            : 'Ready to auto-save .wmp.json backups with zero API keys.'
                          : 'Pick your Google Drive for Desktop, OneDrive, Dropbox, or iCloud folder for automatic backups with no sign-in required.'}
                      </p>
                      {onPickBackupFolder && (
                        <button
                          type="button"
                          onClick={() => void onPickBackupFolder()}
                          className="mt-3 px-3.5 py-1.5 rounded-[7px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] cursor-pointer"
                        >
                          {backupFolder ? 'Change backup folder' : 'Choose backup folder'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {!isDesktop && (
                  <div className="p-4 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-primary)] flex items-start gap-3">
                    {isDriveConnected && isOnline ? (
                      <Cloud className="w-4 h-4 text-[var(--success)] mt-0.5 shrink-0" />
                    ) : (
                      <CloudOff className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {isDriveConnected
                          ? `Google Drive connected${user?.email ? ` · ${user.email}` : ''}`
                          : user
                          ? `Reconnect Google Drive (${user.email ?? 'Signed in'})`
                          : 'Google Drive not connected'}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">
                        {lastBackupAt
                          ? `Last Drive backup ${formatRelativeDate(lastBackupAt)}`
                          : 'Backups save to your "Writer\'s Mind Palace Backups" folder.'}
                      </p>
                    </div>
                  </div>
                )}

                <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                  <div>
                    <p className="text-sm text-[var(--text-primary)] font-medium">Auto-backup changes</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Update your Google Drive backup automatically a few seconds after edits.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoBackup}
                    onChange={(e) => onToggleAutoBackup(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {!isDriveConnected && (
                    <button
                      type="button"
                      onClick={() => void onReconnectDrive()}
                      disabled={!isOnline}
                      className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-40 cursor-pointer"
                    >
                      {user ? 'Reconnect Drive' : 'Connect Google Drive'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDriveModal();
                    }}
                    className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                  >
                    Manage Drive backups
                  </button>
                </div>

                {authError && (
                  <div className="text-xs bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-[8px] px-3.5 py-2.5 leading-relaxed">
                    <p className="text-[var(--error)] font-medium">{authError}</p>
                    {popupBlocked && (
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        {isEmbedded ? (
                          <a
                            href={typeof window !== 'undefined' ? window.location.href : '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
                          >
                            Open app in new tab
                          </a>
                        ) : (
                          onSignInRedirect && (
                            <button
                              type="button"
                              onClick={() => void onSignInRedirect()}
                              className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                            >
                              Use redirect sign-in
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {section === 'application' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-medium text-[var(--text-primary)]">Keyboard Shortcuts</h3>
                  <div className="mt-3 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
                    {[
                      { label: 'Open Command Palette', keys: 'Ctrl + K' },
                      { label: 'Close open dialog', keys: 'Esc' },
                    ].map((row) => (
                      <div key={row.label} className="py-2.5 flex items-center justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">{row.label}</span>
                        <kbd className="font-mono text-[var(--text-primary)] px-2 py-0.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
                          {row.keys}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="text-xs text-[var(--text-muted)] pt-2">
                  Writer's Mind Palace · Midnight Library Edition
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
