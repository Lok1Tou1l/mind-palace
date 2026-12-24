import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { invokeDesktopGoogleSignIn, isTauri } from './platform';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const REDIRECT_PENDING_KEY = 'wmp_auth_redirect_pending';

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  provider: 'firebase' | 'desktop';
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

if (!isTauri()) {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Ignore if browser blocks persistent auth storage
  });
}

const googleProvider = new GoogleAuthProvider();
SCOPES.forEach((scope) => googleProvider.addScope(scope));
googleProvider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedDesktopUser: AppUser | null = null;

function fromFirebaseUser(user: User): AppUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    provider: 'firebase',
  };
}

export function isEmbeddedFrame(): boolean {
  if (isTauri()) return false;
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearAccessToken(): void {
  cachedAccessToken = null;
}

export function initGoogleAuth(
  onUserSession: (user: AppUser | null, accessToken: string | null) => void,
  onAuthError?: (error: unknown) => void
): () => void {
  // Desktop Tauri uses system-browser loopback OAuth with in-memory tokens.
  if (isTauri()) {
    onUserSession(cachedDesktopUser, cachedAccessToken);
    return () => {};
  }

  let redirectPending = false;
  if (!isEmbeddedFrame()) {
    try {
      redirectPending = sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
      if (redirectPending) {
        sessionStorage.removeItem(REDIRECT_PENDING_KEY);
      }
    } catch {
      redirectPending = false;
    }
  }

  let active = true;

  if (redirectPending) {
    isSigningIn = true;
    void getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (result) {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.accessToken) {
            cachedAccessToken = credential.accessToken;
            onUserSession(fromFirebaseUser(result.user), cachedAccessToken);
            return;
          }
          onUserSession(fromFirebaseUser(result.user), null);
        } else {
          onUserSession(auth.currentUser ? fromFirebaseUser(auth.currentUser) : null, null);
        }
      })
      .catch((err) => {
        if (!active) return;
        onAuthError?.(err);
        onUserSession(auth.currentUser ? fromFirebaseUser(auth.currentUser) : null, null);
      })
      .finally(() => {
        isSigningIn = false;
      });
  }

  const unsub = onAuthStateChanged(auth, (user) => {
    if (!active) return;
    if (!user) {
      cachedAccessToken = null;
      if (!isSigningIn) {
        onUserSession(null, null);
      }
      return;
    }
    if (cachedAccessToken) {
      onUserSession(fromFirebaseUser(user), cachedAccessToken);
    } else if (!isSigningIn) {
      // User session persisted, but in-memory Drive access token needs reconnection after reload.
      onUserSession(fromFirebaseUser(user), null);
    }
  });

  return () => {
    active = false;
    unsub();
  };
}

export async function googleSignIn(): Promise<{ user: AppUser; accessToken: string }> {
  if (isTauri()) {
    isSigningIn = true;
    try {
      const desktopClientId = import.meta.env.VITE_GOOGLE_DESKTOP_CLIENT_ID as string | undefined;
      const result = await invokeDesktopGoogleSignIn(desktopClientId);
      const desktopUser: AppUser = {
        uid: result.uid,
        email: result.email ?? null,
        displayName: result.displayName ?? null,
        photoURL: result.photoUrl ?? null,
        provider: 'desktop',
      };
      cachedAccessToken = result.accessToken;
      cachedDesktopUser = desktopUser;
      return { user: desktopUser, accessToken: result.accessToken };
    } finally {
      isSigningIn = false;
    }
  }

  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Drive permission token. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: fromFirebaseUser(result.user), accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function googleSignInRedirect(): Promise<void> {
  if (isTauri()) {
    await googleSignIn();
    return;
  }

  isSigningIn = true;
  try {
    sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
  } catch {
    // Ignore storage errors
  }
  try {
    await signInWithRedirect(auth, googleProvider);
  } catch (err) {
    isSigningIn = false;
    try {
      sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    } catch {
      // Ignore storage errors
    }
    throw err;
  }
}

export async function googleSignOut(): Promise<void> {
  cachedAccessToken = null;
  cachedDesktopUser = null;
  if (!isTauri()) {
    await auth.signOut();
  }
}
