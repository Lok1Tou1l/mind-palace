import type { BookBundle } from '../types/models';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const BACKUP_FOLDER_NAME = "Writer's Mind Palace Backups";
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const APP_TAG_KEY = 'wmpApp';
const APP_TAG_VAL = 'writers-mind-palace';
const BOOK_ID_KEY = 'wmpBookId';

const AUTO_BACKUP_PREF_KEY = 'wmp_drive_auto_backup';
const LAST_BACKUP_KEY = 'wmp_drive_last_backup_at';

export interface DriveBackupFile {
  id: string;
  name: string;
  bookId: string;
  bookTitle: string;
  modifiedTime: string;
  size?: number;
}

export interface BackupPayload {
  version: 1;
  app: "Writer's Mind Palace";
  backedUpAt: string;
  bundle: BookBundle;
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please reconnect to resume backups.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

let cachedFolderId: string | null = null;
const cachedFileIdsByBook = new Map<string, string>();

export function resetDriveCache(): void {
  cachedFolderId = null;
  cachedFileIdsByBook.clear();
}

export function isAutoBackupEnabled(): boolean {
  try {
    const val = localStorage.getItem(AUTO_BACKUP_PREF_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setAutoBackupEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_BACKUP_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function getLastDriveBackupTime(): number | null {
  try {
    const val = localStorage.getItem(LAST_BACKUP_KEY);
    return val ? Number(val) : null;
  } catch {
    return null;
  }
}

function setLastDriveBackupTime(ms: number): void {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(ms));
  } catch {
    // Ignore storage errors
  }
}

function sanitizeFileName(title: string, bookId: string): string {
  const cleanTitle = (title || 'Untitled Book')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .trim()
    .slice(0, 60);
  const safeId = bookId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return `${cleanTitle || 'Untitled Book'} (${safeId}).wmp.json`;
}

async function driveFetch(url: string, token: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });

  if (res.status === 401) {
    resetDriveCache();
    throw new DriveAuthError();
  }

  return res;
}

async function readDriveError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body?.error?.message) return body.error.message;
  } catch {
    // Ignore JSON parse error
  }
  return fallback;
}

export async function ensureBackupFolder(token: string): Promise<string> {
  if (cachedFolderId) {
    // Verify folder still exists and is not trashed
    const check = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(cachedFolderId)}?fields=id,trashed`,
      token
    );
    if (check.ok) {
      const meta = (await check.json()) as { id?: string; trashed?: boolean };
      if (meta.id && !meta.trashed) return meta.id;
    }
    cachedFolderId = null;
  }

  const query = [
    `mimeType = '${FOLDER_MIME}'`,
    `name = '${BACKUP_FOLDER_NAME.replace(/'/g, "\\'")}'`,
    `trashed = false`,
  ].join(' and ');

  const searchRes = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name)&pageSize=5`,
    token
  );
  if (!searchRes.ok) {
    throw new Error(await readDriveError(searchRes, 'Could not locate your Google Drive backup folder.'));
  }

  const found = (await searchRes.json()) as { files?: { id: string; name: string }[] };
  if (found.files && found.files.length > 0) {
    cachedFolderId = found.files[0].id;
    return cachedFolderId;
  }

  const createRes = await driveFetch(`${DRIVE_API_BASE}/files?fields=id`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: FOLDER_MIME,
      appProperties: { [APP_TAG_KEY]: APP_TAG_VAL },
    }),
  });

  if (!createRes.ok) {
    throw new Error(await readDriveError(createRes, 'Could not create the backup folder in Google Drive.'));
  }

  const created = (await createRes.json()) as { id: string };
  cachedFolderId = created.id;
  return created.id;
}

async function findExistingBackupFileId(token: string, folderId: string, bookId: string): Promise<string | null> {
  const cached = cachedFileIdsByBook.get(bookId);
  if (cached) {
    const check = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(cached)}?fields=id,trashed`,
      token
    );
    if (check.ok) {
      const meta = (await check.json()) as { id?: string; trashed?: boolean };
      if (meta.id && !meta.trashed) return meta.id;
    }
    cachedFileIdsByBook.delete(bookId);
  }

  const query = [
    `'${folderId}' in parents`,
    `trashed = false`,
    `appProperties has { key='${BOOK_ID_KEY}' and value='${bookId.replace(/'/g, "\\'")}' }`,
  ].join(' and ');

  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name)&pageSize=5`,
    token
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { files?: { id: string }[] };
  const id = data.files?.[0]?.id ?? null;
  if (id) cachedFileIdsByBook.set(bookId, id);
  return id;
}

function buildMultipartBody(metadata: Record<string, unknown>, jsonPayload: string, boundary: string): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonPayload,
    `--${boundary}--`,
  ].join('\r\n');
}

export async function backupBookToDrive(token: string, bundle: BookBundle): Promise<DriveBackupFile> {
  const folderId = await ensureBackupFolder(token);
  const existingFileId = await findExistingBackupFileId(token, folderId, bundle.book.id);
  const fileName = sanitizeFileName(bundle.book.title, bundle.book.id);
  const nowIso = new Date().toISOString();

  const payload: BackupPayload = {
    version: 1,
    app: "Writer's Mind Palace",
    backedUpAt: nowIso,
    bundle,
  };
  const jsonText = JSON.stringify(payload, null, 2);
  const boundary = `wmp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const metadata: Record<string, unknown> = existingFileId
    ? {
        name: fileName,
        description: bundle.book.title,
        appProperties: {
          [APP_TAG_KEY]: APP_TAG_VAL,
          [BOOK_ID_KEY]: bundle.book.id,
          wmpTitle: bundle.book.title.slice(0, 100),
        },
      }
    : {
        name: fileName,
        parents: [folderId],
        description: bundle.book.title,
        appProperties: {
          [APP_TAG_KEY]: APP_TAG_VAL,
          [BOOK_ID_KEY]: bundle.book.id,
          wmpTitle: bundle.book.title.slice(0, 100),
        },
      };

  const url = existingFileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,modifiedTime,size`;

  const res = await driveFetch(url, token, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: buildMultipartBody(metadata, jsonText, boundary),
  });

  if (!res.ok) {
    throw new Error(await readDriveError(res, `Failed to back up "${bundle.book.title}" to Google Drive.`));
  }

  const saved = (await res.json()) as { id: string; name: string; modifiedTime?: string; size?: string };
  cachedFileIdsByBook.set(bundle.book.id, saved.id);
  setLastDriveBackupTime(Date.now());

  return {
    id: saved.id,
    name: saved.name,
    bookId: bundle.book.id,
    bookTitle: bundle.book.title,
    modifiedTime: saved.modifiedTime ?? nowIso,
    size: saved.size ? Number(saved.size) : undefined,
  };
}

export async function listDriveBackups(token: string): Promise<DriveBackupFile[]> {
  const folderId = await ensureBackupFolder(token);
  const query = [
    `'${folderId}' in parents`,
    `trashed = false`,
    `mimeType != '${FOLDER_MIME}'`,
  ].join(' and ');

  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&orderBy=modifiedTime desc&pageSize=100&fields=files(id,name,description,modifiedTime,size,appProperties)`,
    token
  );

  if (!res.ok) {
    throw new Error(await readDriveError(res, 'Could not load backups from Google Drive.'));
  }

  const data = (await res.json()) as {
    files?: {
      id: string;
      name: string;
      description?: string;
      modifiedTime?: string;
      size?: string;
      appProperties?: Record<string, string>;
    }[];
  };

  return (data.files ?? []).map((f) => {
    const bookId = f.appProperties?.[BOOK_ID_KEY] ?? '';
    if (bookId) cachedFileIdsByBook.set(bookId, f.id);
    const derivedTitle =
      f.appProperties?.wmpTitle ||
      f.description ||
      f.name.replace(/\s*\([^)]+\)\.wmp\.json$/i, '').replace(/\.wmp\.json$/i, '');
    return {
      id: f.id,
      name: f.name,
      bookId,
      bookTitle: derivedTitle || f.name,
      modifiedTime: f.modifiedTime ?? new Date().toISOString(),
      size: f.size ? Number(f.size) : undefined,
    };
  });
}

export async function downloadDriveBackup(token: string, fileId: string): Promise<BookBundle> {
  const res = await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`, token);
  if (!res.ok) {
    throw new Error(await readDriveError(res, 'Could not download this backup from Google Drive.'));
  }

  const parsed = (await res.json()) as Partial<BackupPayload> & Partial<BookBundle>;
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

export async function deleteDriveBackup(token: string, fileId: string, bookId?: string): Promise<void> {
  const res = await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, token, {
    method: 'DELETE',
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(await readDriveError(res, 'Could not delete the backup from Google Drive.'));
  }
  if (bookId) cachedFileIdsByBook.delete(bookId);
}
