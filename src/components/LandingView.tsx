import { BrandMark } from './BrandMark';
import { SmartImage } from './SmartImage';

interface LandingViewProps {
  onSignIn: () => void;
  onSignInRedirect?: () => void;
  onContinueOffline: () => void;
  signingIn: boolean;
  authError: string;
  popupBlocked?: boolean;
  isEmbedded?: boolean;
}

const HERO_IMAGE = '/src/assets/images/hero_writer_desk_1797950793958.jpg';

function GoogleLogo() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function LandingView({
  onSignIn,
  onSignInRedirect,
  onContinueOffline,
  signingIn,
  authError,
  popupBlocked = false,
  isEmbedded = false,
}: LandingViewProps) {
  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col">
      {/* Top Bar Contract: 3 zones, gap-8 */}
      <header className="h-16 px-6 md:px-10 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/95 sticky top-0 z-30 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 font-serif text-xl font-medium tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0"
        >
          <BrandMark size="md" />
          Writer's Mind Palace
        </a>
        <nav className="hidden md:flex items-center gap-8 text-[13px] text-[var(--text-secondary)]">
          <a href="#sanctuary" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
            Structure
          </a>
          <a href="#studio" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
            Studio
          </a>
          <a href="#backups" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
            Backups
          </a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <GoogleLogo />
          {signingIn ? 'Signing in...' : 'Sign in with Google'}
        </button>
      </header>

      <main id="top" className="flex-1">
        {/* Quiet Split Hero */}
        <section className="max-w-6xl mx-auto px-6 md:px-10 pt-16 pb-20 md:pt-24 md:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs text-[var(--accent-secondary)] tracking-wide mb-4">
                Midnight Library · Story Architecture
              </p>
              <h1 className="font-serif text-[clamp(2.6rem,4.6vw,4.15rem)] leading-[1.06] tracking-tight text-[var(--text-primary)] max-w-xl">
                A quiet library for the worlds you write at night.
              </h1>
              <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed mt-6 max-w-lg">
                Gather world building, character archives, plot outlines, and distraction-free scenes inside one private space—stored locally on your device with automatic backups to Google Drive.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onContinueOffline}
                  className="px-6 py-3 rounded-[8px] text-sm font-medium text-[var(--accent-ink)] bg-[var(--accent-primary)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Work offline
                </button>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-[8px] text-sm font-medium text-[var(--text-primary)] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <GoogleLogo />
                  {signingIn ? 'Opening Google...' : 'Connect Google Drive'}
                </button>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-4">
                Private by default. Write immediately on this device or connect Drive to back up automatically.
              </p>

              {authError && (
                <div className="mt-5 max-w-lg rounded-[10px] border border-[var(--error)]/40 bg-[var(--error-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)]">
                  <p className="text-[var(--error)] font-medium">{authError}</p>
                  {popupBlocked && (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {isEmbedded ? (
                        <a
                          href={typeof window !== 'undefined' ? window.location.href : '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-3 py-1.5 rounded-[6px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
                        >
                          Open app in new tab
                        </a>
                      ) : (
                        onSignInRedirect && (
                          <button
                            type="button"
                            onClick={onSignInRedirect}
                            disabled={signingIn}
                            className="inline-flex items-center px-3 py-1.5 rounded-[6px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            Use redirect sign-in instead
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={onSignIn}
                        disabled={signingIn}
                        className="text-xs text-[var(--accent-secondary)] hover:underline cursor-pointer"
                      >
                        Try pop-up again
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className="w-full h-full min-h-[340px] lg:min-h-[430px] rounded-[16px] bg-[var(--bg-secondary)] overflow-hidden border border-[var(--border-subtle)] relative">
                <SmartImage
                  src={HERO_IMAGE}
                  alt="Writer's open notebook and fountain pen on a calm desk"
                  className="w-full h-full object-cover opacity-85"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#17131F]/60 via-transparent to-transparent" />
              </div>
            </div>
          </div>

          {/* 3-Column Quiet Overview */}
          <div id="sanctuary" className="grid grid-cols-1 md:grid-cols-3 gap-10 mt-24 pt-12 border-t border-[var(--border-subtle)]">
            <div>
              <p className="font-mono text-xs text-[var(--text-muted)] mb-2 tabular-nums">01</p>
              <h3 className="font-serif text-2xl text-[var(--text-primary)] mb-2">World &amp; Characters</h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Build a personal encyclopedia with internal links between locations and lore, paired with expandable character profiles.
              </p>
            </div>
            <div id="studio">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-2 tabular-nums">02</p>
              <h3 className="font-serif text-2xl text-[var(--text-primary)] mb-2">Writing Studio</h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Draft in Literata with customizable type, line spacing, reliable autosave, and a calm focus mode free of distractions.
              </p>
            </div>
            <div id="backups">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-2 tabular-nums">03</p>
              <h3 className="font-serif text-2xl text-[var(--text-primary)] mb-2">Drive Backups &amp; Export</h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Auto-backup every book to your own Google Drive folder, restore anytime, or compile polished PDF and Markdown book bibles.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="px-6 md:px-10 py-6 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-2 font-serif text-sm text-[var(--text-primary)]">
          <BrandMark size="sm" />
          Writer's Mind Palace
        </span>
        <span>Quiet book architecture &amp; writing studio</span>
      </footer>
    </div>
  );
}
