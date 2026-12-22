export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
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
