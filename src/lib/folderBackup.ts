import type { BookBundle } from '../types/models';
import type { BackupPayload } from './driveBackup';
import {
  invokeClearBackupFolder,
  invokeDeleteFolderBackup,
  invokeGetBackupFolder,
  invokeListFolderBackups,
  invokeOpenBackupFolder,
  invokePickBackupFolder,
  invokeReadFolderBackup,
  invokeSaveFolderBackup,
  isTauri,
  type LocalBackupFileInfo,
} from './platform';

export type { LocalBackupFileInfo };

const FOLDER_LAST_BACKUP_KEY = 'wmp_folder_last_backup_at';

function sanitizeFileName(title: string, bookId: string): string {
  const cleanTitle = (title || 'Untitled Book')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .trim()
    .slice(0, 60);
  const safeId = bookId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return `${cleanTitle || 'Untitled Book'} (${safeId}).wmp.json`;
}

export function getLastFolderBackupTime(): number | null {
  try {
    const val = localStorage.getItem(FOLDER_LAST_BACKUP_KEY);
    return val ? Number(val) : null;
  } catch {
    return null;
  }
}

function setLastFolderBackupTime(ms: number): void {
  try {
    localStorage.setItem(FOLDER_LAST_BACKUP_KEY, String(ms));
  } catch {
    // Ignore storage errors
  }
}

export async function getBackupFolder(): Promise<string | null> {
  if (!isTauri()) return null;
  return invokeGetBackupFolder();
}

export async function pickBackupFolder(): Promise<string | null> {
  if (!isTauri()) return null;
  return invokePickBackupFolder();
}

export async function clearBackupFolder(): Promise<void> {
  if (!isTauri()) return;
  await invokeClearBackupFolder();
}

export async function openBackupFolder(): Promise<void> {
  if (!isTauri()) return;
  await invokeOpenBackupFolder();
}

export async function backupBookToFolder(bundle: BookBundle): Promise<LocalBackupFileInfo> {
  const fileName = sanitizeFileName(bundle.book.title, bundle.book.id);
  const payload: BackupPayload = {
    version: 1,
    app: "Writer's Mind Palace",
    backedUpAt: new Date().toISOString(),
    bundle,
  };
  const jsonContent = JSON.stringify(payload, null, 2);
  const saved = await invokeSaveFolderBackup({
    fileName,
    jsonContent,
    bookId: bundle.book.id,
  });
  setLastFolderBackupTime(Date.now());
  return saved;
}

export async function listFolderBackups(): Promise<LocalBackupFileInfo[]> {
  if (!isTauri()) return [];
  return invokeListFolderBackups();
}

export async function loadFolderBackup(fileName: string): Promise<BookBundle> {
  const raw = await invokeReadFolderBackup(fileName);
  const parsed = JSON.parse(raw) as Partial<BackupPayload> & Partial<BookBundle>;
  const bundle: BookBundle | null =
    parsed && parsed.bundle && parsed.bundle.book
      ? parsed.bundle
      : parsed && parsed.book
      ? {
          book: parsed.book,
          world: Array.isArray(parsed.world) ? parsed.world : [],
          characters: Array.isArray(parsed.characters) ? parsed.characters : [],
          plot: Array.isArray(parsed.plot) ? parsed.plot : [],
          scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
          references: Array.isArray(parsed.references) ? parsed.references : [],
        }
      : null;

  if (!bundle || !bundle.book?.id || !bundle.book?.title) {
    throw new Error('This backup file appears to be invalid or incomplete.');
  }

  return {
    book: bundle.book,
    world: Array.isArray(bundle.world) ? bundle.world : [],
    characters: Array.isArray(bundle.characters) ? bundle.characters : [],
    plot: Array.isArray(bundle.plot) ? bundle.plot : [],
    scenes: Array.isArray(bundle.scenes) ? bundle.scenes : [],
    references: Array.isArray(bundle.references) ? bundle.references : [],
  };
}

export async function deleteFolderBackup(fileName: string): Promise<void> {
  await invokeDeleteFolderBackup(fileName);
}

export function getShortFolderName(fullPath: string): string {
  const parts = fullPath.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || fullPath;
}
