export interface DesktopAuthResult {
  accessToken: string;
  expiresIn?: number | null;
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoUrl?: string | null;
}

export interface LocalBackupFileInfo {
  id: string;
  name: string;
  bookId: string;
  bookTitle: string;
  modifiedTime: string;
  size: number;
}

interface TauriInternals {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const internals = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__;
  if (!internals?.invoke) {
    throw new Error('Desktop bridge is unavailable. Please restart the app and try again.');
  }
  return internals.invoke<T>(cmd, args);
}

export async function invokeDesktopGoogleSignIn(clientId?: string): Promise<DesktopAuthResult> {
  return tauriInvoke<DesktopAuthResult>('google_drive_sign_in_desktop', {
    clientId: clientId?.trim() || null,
  });
}

export function invokePickBackupFolder(): Promise<string | null> {
  return tauriInvoke<string | null>('pick_backup_folder');
}

export function invokeGetBackupFolder(): Promise<string | null> {
  return tauriInvoke<string | null>('get_backup_folder');
}

export function invokeClearBackupFolder(): Promise<void> {
  return tauriInvoke<void>('clear_backup_folder');
}

export function invokeOpenBackupFolder(): Promise<void> {
  return tauriInvoke<void>('open_backup_folder');
}

export function invokeSaveFolderBackup(args: {
  fileName: string;
  jsonContent: string;
  bookId?: string;
}): Promise<LocalBackupFileInfo> {
  return tauriInvoke<LocalBackupFileInfo>('save_local_folder_backup', {
    fileName: args.fileName,
    jsonContent: args.jsonContent,
    bookId: args.bookId ?? null,
  });
}

export function invokeListFolderBackups(): Promise<LocalBackupFileInfo[]> {
  return tauriInvoke<LocalBackupFileInfo[]>('list_local_folder_backups');
}

export function invokeReadFolderBackup(fileName: string): Promise<string> {
  return tauriInvoke<string>('read_local_folder_backup', { fileName });
}

export function invokeDeleteFolderBackup(fileName: string): Promise<void> {
  return tauriInvoke<void>('delete_local_folder_backup', { fileName });
}

/**
 * Ensures bundled static asset paths under /src/assets/ resolve cleanly both on
 * standard web hosting and inside Tauri's local desktop webview protocol.
 */
export function resolveAssetPath(url: string): string {
  if (!url) return url;
  if (isTauri() && url.startsWith('/src/assets/')) {
    return `.${url}`;
  }
  return url;
}

export function setWindowTitle(title: string): void {
  if (typeof document !== 'undefined') {
    document.title = title;
  }
}
