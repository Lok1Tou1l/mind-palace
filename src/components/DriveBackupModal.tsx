import { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  FolderOpen,
  FolderSync,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { AppUser } from '../lib/firebase';
import {
  deleteDriveBackup,
  downloadDriveBackup,
  DriveAuthError,
  type DriveBackupFile,
  listDriveBackups,
} from '../lib/driveBackup';
import {
  deleteFolderBackup,
  getShortFolderName,
  listFolderBackups,
  loadFolderBackup,
  type LocalBackupFileInfo,
  openBackupFolder,
} from '../lib/folderBackup';
import { type BookBundle, formatRelativeDate } from '../types/models';
import { LoadingMark } from './LoadingMark';

interface DriveBackupModalProps {
  user: AppUser | null;
  accessToken: string | null;
  isOnline: boolean;
  localBookIds: Set<string>;
  autoBackup: boolean;
  lastBackupAt: number | null;
  backingUp: boolean;
  onToggleAutoBackup: (enabled: boolean) => void;
  onReconnectDrive: () => Promise<void>;
  onSignInRedirect?: () => Promise<void>;
  onBackupAll: () => Promise<void>;
  onRestoreBundle: (bundle: BookBundle) => Promise<void>;
  onAuthExpired: () => void;
  onClose: () => void;
  authError?: string;
  popupBlocked?: boolean;
  isEmbedded?: boolean;
  isDesktop?: boolean;
  backupFolder?: string | null;
  lastFolderBackupAt?: number | null;
  onPickBackupFolder?: () => Promise<void>;
  onClearBackupFolder?: () => Promise<void>;
  onBackupAllToFolder?: () => Promise<void>;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DriveBackupModal({
  user,
  accessToken,
  isOnline,
  localBookIds,
  autoBackup,
  lastBackupAt,
  backingUp,
  onToggleAutoBackup,
  onReconnectDrive,
  onSignInRedirect,
  onBackupAll,
  onRestoreBundle,
  onAuthExpired,
  onClose,
  authError = '',
  popupBlocked = false,
  isEmbedded = false,
  isDesktop = false,
  backupFolder = null,
  lastFolderBackupAt = null,
  onPickBackupFolder,
  onClearBackupFolder,
  onBackupAllToFolder,
}: DriveBackupModalProps) {
  const [files, setFiles] = useState<DriveBackupFile[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DriveBackupFile | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<DriveBackupFile | null>(null);

  const [folderFiles, setFolderFiles] = useState<LocalBackupFileInfo[]>([]);
  const [loadingFolderList, setLoadingFolderList] = useState(false);
  const [folderError, setFolderError] = useState('');
  const [confirmFolderDelete, setConfirmFolderDelete] = useState<LocalBackupFileInfo | null>(null);
  const [confirmFolderRestore, setConfirmFolderRestore] = useState<LocalBackupFileInfo | null>(null);

  const loadFolderFiles = useCallback(async () => {
    if (!isDesktop || !backupFolder) {
      setFolderFiles([]);
      return;
    }
    setLoadingFolderList(true);
    setFolderError('');
    try {
      const list = await listFolderBackups();
      setFolderFiles(list);
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'Could not read backup folder.');
    } finally {
      setLoadingFolderList(false);
    }
  }, [isDesktop, backupFolder]);

  useEffect(() => {
    if (isDesktop && backupFolder) {
      void loadFolderFiles();
    } else {
      setFolderFiles([]);
    }
  }, [isDesktop, backupFolder, loadFolderFiles]);

  const handleBackupAllFolderClick = async () => {
    if (!onBackupAllToFolder) return;
    setActionNotice('');
    setFolderError('');
    try {
      await onBackupAllToFolder();
      await loadFolderFiles();
      setActionNotice('All local books saved to your backup folder.');
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'Could not write to backup folder.');
    }
  };

  const executeFolderRestore = async (file: LocalBackupFileInfo) => {
    setBusyFileId(file.id);
    setActionNotice('');
    setFolderError('');
    try {
      const bundle = await loadFolderBackup(file.name);
      await onRestoreBundle(bundle);
      setConfirmFolderRestore(null);
      setActionNotice(`Restored "${bundle.book.title}" from backup folder.`);
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'Could not restore backup file.');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleFolderRestoreClick = (file: LocalBackupFileInfo) => {
    if (file.bookId && localBookIds.has(file.bookId)) {
      setConfirmFolderRestore(file);
    } else {
      void executeFolderRestore(file);
    }
  };

  const executeFolderDelete = async (file: LocalBackupFileInfo) => {
    setBusyFileId(file.id);
    setActionNotice('');
    setFolderError('');
    try {
      await deleteFolderBackup(file.name);
      setFolderFiles((prev) => prev.filter((f) => f.id !== file.id));
      setConfirmFolderDelete(null);
      setActionNotice(`Deleted "${file.name}" from backup folder.`);
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'Could not delete backup file.');
    } finally {
      setBusyFileId(null);
    }
  };

  const loadFiles = useCallback(async () => {
    if (!accessToken || !isOnline) return;
    setLoadingList(true);
    setListError('');
    try {
      const list = await listDriveBackups(accessToken);
      setFiles(list);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
      } else {
        setListError(err instanceof Error ? err.message : 'Could not load Drive backups.');
      }
    } finally {
      setLoadingList(false);
    }
  }, [accessToken, isOnline, onAuthExpired]);

  useEffect(() => {
    if (accessToken && isOnline) {
      void loadFiles();
    }
  }, [accessToken, isOnline, loadFiles]);

  const handleBackupAllClick = async () => {
    setActionNotice('');
    setListError('');
    await onBackupAll();
    await loadFiles();
    setActionNotice('All local books backed up to Google Drive.');
  };

  const executeRestore = async (file: DriveBackupFile) => {
    if (!accessToken) return;
    setBusyFileId(file.id);
    setActionNotice('');
    setListError('');
    try {
      const bundle = await downloadDriveBackup(accessToken, file.id);
      await onRestoreBundle(bundle);
      setConfirmRestore(null);
      setActionNotice(`Restored "${bundle.book.title}" into your library.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
      } else {
        setListError(err instanceof Error ? err.message : 'Could not restore backup.');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const handleRestoreClick = (file: DriveBackupFile) => {
    if (file.bookId && localBookIds.has(file.bookId)) {
      setConfirmRestore(file);
    } else {
      void executeRestore(file);
    }
  };

  const executeDelete = async (file: DriveBackupFile) => {
    if (!accessToken) return;
    setBusyFileId(file.id);
    setActionNotice('');
    setListError('');
    try {
      await deleteDriveBackup(accessToken, file.id, file.bookId);
      setFiles((prev) => prev.filter((f) => f.id !== file.id));
      setConfirmDelete(null);
      setActionNotice(`Deleted "${file.bookTitle}" from Google Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
      } else {
        setListError(err instanceof Error ? err.message : 'Could not delete backup.');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--overlay-bg)] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-backup-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[12px] w-full max-w-2xl max-h-[88vh] overflow-y-auto p-6 md:p-7 shadow-2xl animate-dialog-in"
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
          <div>
            <h2 id="drive-backup-title" className="font-serif text-2xl text-[var(--text-primary)]">
              {isDesktop ? 'Backups & Cloud Folder Sync' : 'Google Drive Backups'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {isDesktop
                ? 'Choose a folder inside Google Drive for Desktop, OneDrive, Dropbox, or iCloud Drive for automatic backups with zero API keys or sign-in.'
                : (
                  <>
                    Books stay saved on this device and back up to your{' '}
                    <span className="text-[var(--text-primary)]">Writer&apos;s Mind Palace Backups</span> folder in Google Drive.
                  </>
                )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Zero-Key Sync Folder Section */}
        {isDesktop && (
          <div className="mt-5 space-y-4 pb-6 border-b border-[var(--border-subtle)]">
            <div className="p-4 rounded-[10px] bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <FolderSync
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    backupFolder ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {backupFolder ? getShortFolderName(backupFolder) : 'No backup folder selected'}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate" title={backupFolder ?? undefined}>
                    {backupFolder
                      ? lastFolderBackupAt
                        ? `Last synced ${formatRelativeDate(lastFolderBackupAt)} · ${backupFolder}`
                        : backupFolder
                      : 'Pick your Google Drive for Desktop, OneDrive, Dropbox, or local folder.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {backupFolder ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleBackupAllFolderClick()}
                      disabled={backingUp}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {backingUp ? (
                        <LoadingMark inline size="xs" label="Syncing..." />
                      ) : (
                        <>
                          <UploadCloud className="w-3.5 h-3.5" />
                          Back up all now
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void openBackupFolder()}
                      title="Open backup folder"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] text-xs text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Open
                    </button>
                    {onPickBackupFolder && (
                      <button
                        type="button"
                        onClick={() => void onPickBackupFolder()}
                        className="px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Change
                      </button>
                    )}
                    {onClearBackupFolder && (
                      <button
                        type="button"
                        onClick={() => void onClearBackupFolder()}
                        className="px-2.5 py-2 text-xs text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer"
                      >
                        Disconnect
                      </button>
                    )}
                  </>
                ) : (
                  onPickBackupFolder && (
                    <button
                      type="button"
                      onClick={() => void onPickBackupFolder()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Choose backup folder
                    </button>
                  )
                )}
              </div>
            </div>

            {folderError && (
              <p className="text-xs text-[var(--error)] bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-[8px] px-3 py-2">
                {folderError}
              </p>
            )}

            {backupFolder && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-medium tracking-[0.06em] uppercase text-[var(--text-muted)]">
                    Saved files in backup folder
                  </h3>
                  <button
                    type="button"
                    onClick={() => void loadFolderFiles()}
                    disabled={loadingFolderList}
                    className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Refresh
                  </button>
                </div>

                {loadingFolderList ? (
                  <div className="py-8 flex items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50">
                    <LoadingMark size="sm" label="Reading backup folder..." />
                  </div>
                ) : folderFiles.length === 0 ? (
                  <div className="py-8 px-6 text-center rounded-[10px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/40">
                    <p className="text-base text-[var(--text-primary)] font-serif">No backup files yet</p>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      Click &quot;Back up all now&quot; or edit a book to save your first `.wmp.json` file here.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[var(--border-subtle)] rounded-[10px] border border-[var(--border-subtle)] overflow-hidden">
                    {folderFiles.map((file) => {
                      const isBusy = busyFileId === file.id;
                      const existsLocally = Boolean(file.bookId && localBookIds.has(file.bookId));
                      return (
                        <li
                          key={file.id}
                          className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-primary)]/40 hover:bg-[var(--bg-secondary)] transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-base font-serif text-[var(--text-primary)] truncate">{file.bookTitle}</p>
                            <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                              Updated {formatRelativeDate(file.modifiedTime)}
                              {file.size ? ` · ${formatBytes(file.size)}` : ''}
                              {existsLocally ? ' · On this device' : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleFolderRestoreClick(file)}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] text-xs text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] disabled:opacity-40 transition-colors cursor-pointer"
                            >
                              {isBusy ? (
                                <LoadingMark inline size="xs" label="Working..." />
                              ) : (
                                <>
                                  <Download className="w-3 h-3" />
                                  Restore
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmFolderDelete(file)}
                              disabled={isBusy}
                              aria-label={`Delete backup ${file.bookTitle}`}
                              className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--error)] disabled:opacity-40 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {/* Auto-backup Toggle */}
        {isDesktop && (
          <label className="mt-4 flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm text-[var(--text-primary)] font-medium">Auto-backup changes</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Automatically update backups a few seconds after edits.
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoBackup}
              onChange={(e) => onToggleAutoBackup(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer shrink-0"
            />
          </label>
        )}

        {isDesktop && actionNotice && (
          <p className="mt-3 text-xs text-[var(--success)] bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-[8px] px-3 py-2">
            {actionNotice}
          </p>
        )}

        {/* Connection Summary (Primary on Web, Secondary collapsible note on Desktop) */}
        {!isDesktop ? (
        <>
        <div className="mt-5 p-4 rounded-[10px] bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            {accessToken && isOnline ? (
              <Cloud className="w-4 h-4 text-[var(--success)] mt-0.5 shrink-0" />
            ) : (
              <CloudOff className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                {accessToken
                  ? `Connected${user?.email ? ` · ${user.email}` : ''}`
                  : user
                  ? `Reconnect Google Drive${user.email ? ` (${user.email})` : ''}`
                  : 'Google Drive not connected'}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {!isOnline
                  ? 'You are currently offline. Local edits will back up once reconnected.'
                  : !accessToken
                  ? 'Reconnect Drive once per session to resume automatic backups.'
                  : lastBackupAt
                  ? `Last backup ${formatRelativeDate(lastBackupAt)}`
                  : 'Ready to back up your library.'}
              </p>
            </div>
          </div>

          {!accessToken ? (
            <button
              type="button"
              onClick={() => void onReconnectDrive()}
              disabled={!isOnline}
              className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              {user ? 'Reconnect Drive' : 'Connect Google Drive'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleBackupAllClick()}
              disabled={backingUp || !isOnline}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {backingUp ? (
                <LoadingMark inline size="xs" label="Backing up..." />
              ) : (
                <>
                  <UploadCloud className="w-3.5 h-3.5" />
                  Back up all now
                </>
              )}
            </button>
          )}
        </div>

        {/* Auto-backup Toggle */}
        <label className="mt-4 flex items-center justify-between gap-4 py-3 border-b border-[var(--border-subtle)] cursor-pointer">
          <div>
            <p className="text-sm text-[var(--text-primary)] font-medium">Auto-backup changes</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Automatically update a book's Drive backup a few seconds after edits.
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoBackup}
            onChange={(e) => onToggleAutoBackup(e.target.checked)}
            className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer shrink-0"
          />
        </label>

        {actionNotice && (
          <p className="mt-4 text-xs text-[var(--success)] bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-[8px] px-3 py-2">
            {actionNotice}
          </p>
        )}
        </>
        ) : (
          <details className="mt-4 pt-3 border-t border-[var(--border-subtle)]">
            <summary className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer select-none">
              Optional: Direct Google Drive API sign-in (requires Desktop OAuth Client ID)
            </summary>
            <div className="mt-3 p-4 rounded-[10px] bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                {accessToken && isOnline ? (
                  <Cloud className="w-4 h-4 text-[var(--success)] mt-0.5 shrink-0" />
                ) : (
                  <CloudOff className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {accessToken
                      ? `Connected${user?.email ? ` · ${user.email}` : ''}`
                      : 'Direct Drive API not connected'}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {lastBackupAt ? `Last Drive backup ${formatRelativeDate(lastBackupAt)}` : 'Optional alternative to synced backup folders.'}
                  </p>
                </div>
              </div>
              {!accessToken ? (
                <button
                  type="button"
                  onClick={() => void onReconnectDrive()}
                  disabled={!isOnline}
                  className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 cursor-pointer"
                >
                  Connect via browser
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleBackupAllClick()}
                  disabled={backingUp || !isOnline}
                  className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 cursor-pointer"
                >
                  Back up to Drive API
                </button>
              )}
            </div>
          </details>
        )}
        {authError && (
          <div className="mt-4 text-xs bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-[8px] px-3.5 py-2.5 leading-relaxed">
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
        {listError && (
          <p className="mt-4 text-xs text-[var(--error)] bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-[8px] px-3 py-2">
            {listError}
          </p>
        )}

        {/* Saved Backups List */}
        {accessToken && isOnline && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-medium tracking-[0.06em] uppercase text-[var(--text-muted)]">
                Backups in Google Drive
              </h3>
              <button
                type="button"
                onClick={() => void loadFiles()}
                disabled={loadingList}
                className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Refresh
              </button>
            </div>

            {loadingList ? (
              <div className="py-10 flex items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50">
                <LoadingMark size="sm" label="Reading Drive backups..." />
              </div>
            ) : files.length === 0 ? (
              <div className="py-10 px-6 text-center rounded-[10px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/40">
                <p className="text-base text-[var(--text-primary)] font-serif">No Drive backups yet</p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Click "Back up all now" or edit a book to create your first backup file in Google Drive.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] rounded-[10px] border border-[var(--border-subtle)] overflow-hidden">
                {files.map((file) => {
                  const isBusy = busyFileId === file.id;
                  const existsLocally = Boolean(file.bookId && localBookIds.has(file.bookId));
                  return (
                    <li
                      key={file.id}
                      className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-primary)]/40 hover:bg-[var(--bg-secondary)] transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-serif text-[var(--text-primary)] truncate">{file.bookTitle}</p>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                          Updated {formatRelativeDate(file.modifiedTime)}
                          {file.size ? ` · ${formatBytes(file.size)}` : ''}
                          {existsLocally ? ' · On this device' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRestoreClick(file)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] text-xs text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          {isBusy ? (
                            <LoadingMark inline size="xs" label="Working..." />
                          ) : (
                            <>
                              <Download className="w-3 h-3" />
                              Restore
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(file)}
                          disabled={isBusy}
                          aria-label={`Delete backup ${file.bookTitle} from Google Drive`}
                          className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--error)] disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Confirm Overwrite Local Book */}
        {confirmRestore && (
          <div
            className="fixed inset-0 z-[60] bg-[var(--overlay-bg)] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setConfirmRestore(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[12px] w-full max-w-md p-6 shadow-2xl animate-dialog-in"
            >
              <h3 className="font-serif text-xl text-[var(--text-primary)]">Replace local book?</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                A copy of <strong className="text-[var(--text-primary)]">{confirmRestore.bookTitle}</strong> already exists on this device. Restoring from Google Drive will replace your local version with the backup from{' '}
                {formatRelativeDate(confirmRestore.modifiedTime)}.
              </p>
              <div className="flex items-center justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setConfirmRestore(null)}
                  className="px-4 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void executeRestore(confirmRestore)}
                  disabled={busyFileId === confirmRestore.id}
                  className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 cursor-pointer"
                >
                  {busyFileId === confirmRestore.id ? (
                    <LoadingMark inline size="xs" label="Restoring..." />
                  ) : (
                    'Replace local copy'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirm Delete from Drive */}
        {confirmDelete && (
          <div
            className="fixed inset-0 z-[60] bg-[var(--overlay-bg)] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setConfirmDelete(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[12px] w-full max-w-md p-6 shadow-2xl animate-dialog-in"
            >
              <h3 className="font-serif text-xl text-[var(--text-primary)]">Delete backup from Google Drive?</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                This will permanently delete <strong className="text-[var(--text-primary)]">{confirmDelete.name}</strong> from your Google Drive backups folder. Your local copy on this device will not be affected.
              </p>
              <div className="flex items-center justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="px-4 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void executeDelete(confirmDelete)}
                  disabled={busyFileId === confirmDelete.id}
                  className="px-4 py-2 rounded-[8px] text-xs font-medium text-[#17131F] bg-[var(--error)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {busyFileId === confirmDelete.id ? (
                    <LoadingMark inline size="xs" label="Deleting..." />
                  ) : (
                    'Delete from Drive'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Confirm Overwrite Local Book from Backup Folder */}
        {confirmFolderRestore && (
          <div
            className="fixed inset-0 z-[60] bg-[var(--overlay-bg)] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setConfirmFolderRestore(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[12px] w-full max-w-md p-6 shadow-2xl animate-dialog-in"
            >
              <h3 className="font-serif text-xl text-[var(--text-primary)]">Replace local book?</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                A copy of <strong className="text-[var(--text-primary)]">{confirmFolderRestore.bookTitle}</strong> already exists on this device. Restoring will replace your local version with the backup from{' '}
                {formatRelativeDate(confirmFolderRestore.modifiedTime)}.
              </p>
              <div className="flex items-center justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setConfirmFolderRestore(null)}
                  className="px-4 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void executeFolderRestore(confirmFolderRestore)}
                  disabled={busyFileId === confirmFolderRestore.id}
                  className="px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 cursor-pointer"
                >
                  {busyFileId === confirmFolderRestore.id ? (
                    <LoadingMark inline size="xs" label="Restoring..." />
                  ) : (
                    'Replace local copy'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirm Delete from Backup Folder */}
        {confirmFolderDelete && (
          <div
            className="fixed inset-0 z-[60] bg-[var(--overlay-bg)] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setConfirmFolderDelete(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[12px] w-full max-w-md p-6 shadow-2xl animate-dialog-in"
            >
              <h3 className="font-serif text-xl text-[var(--text-primary)]">Delete backup file?</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                This will permanently delete <strong className="text-[var(--text-primary)]">{confirmFolderDelete.name}</strong> from your selected backup folder. Your book inside the app will not be affected.
              </p>
              <div className="flex items-center justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setConfirmFolderDelete(null)}
                  className="px-4 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void executeFolderDelete(confirmFolderDelete)}
                  disabled={busyFileId === confirmFolderDelete.id}
                  className="px-4 py-2 rounded-[8px] text-xs font-medium text-[#17131F] bg-[var(--error)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {busyFileId === confirmFolderDelete.id ? (
                    <LoadingMark inline size="xs" label="Deleting..." />
                  ) : (
                    'Delete file'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
