import { ArrowRight } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { SmartImage } from './SmartImage';

interface LandingViewProps {
  onSignIn: () => void;
  onContinueOffline: () => void;
  signingIn: boolean;
  authError: string;
}

const HERO_IMAGE = '/src/assets/images/hero_writer_desk_1797950793958.jpg';

export function LandingView({ onSignIn, onContinueOffline, signingIn, authError }: LandingViewProps) {
  return (
    <div className="min-h-screen bg-[#FAFAF9] text-[#181715] flex flex-col">
      {/* Top Bar Contract: 3 zones, gap-8 */}
      <header className="h-16 px-6 md:px-10 border-b border-[#E6E4DF] bg-[#FAFAF9]/95 sticky top-0 z-30 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 font-serif text-xl font-medium tracking-tight text-[#181715] whitespace-nowrap shrink-0"
        >
          <BrandMark size="md" />
          Writer's Mind Palace
        </a>
        <nav className="hidden md:flex items-center gap-8 text-sm text-[#64625D]">
          <a href="#structure" className="hover:text-[#181715] transition-colors whitespace-nowrap shrink-0">
            Structure
          </a>
          <a href="#references" className="hover:text-[#181715] transition-colors whitespace-nowrap shrink-0">
            References
          </a>
          <a href="#export" className="hover:text-[#181715] transition-colors whitespace-nowrap shrink-0">
            Export
          </a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {signingIn ? 'Signing in...' : 'Sign in with Google'}
        </button>
      </header>

      <main id="top" className="flex-1">
        {/* Split Hero */}
        <section className="max-w-7xl mx-auto px-6 md:px-10 pt-14 pb-20 md:pt-20 md:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs text-[#64625D] mb-4">Book Planning · Story Architecture</p>
              <h1 className="font-serif text-[clamp(2.4rem,4.4vw,4rem)] leading-[1.08] tracking-tight text-[#181715] max-w-xl">
                A quiet room for every book you plan to write.
              </h1>
              <p className="text-base text-[#64625D] leading-relaxed mt-6 max-w-lg">
                Gather world building, character profiles, plot outlines, and scenes under one roof—complete with visual references and clean Markdown or PDF exports whenever you are ready to share or print.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {signingIn ? 'Opening Google...' : 'Open your library'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onContinueOffline}
                  className="px-5 py-3 text-sm font-medium text-[#181715] bg-white border border-[#E6E4DF] hover:border-[#181715] transition-colors cursor-pointer"
                >
                  Work offline
                </button>
              </div>
              <p className="text-xs text-[#8C8982] mt-3">
                Sign in to sync across devices, or work offline with local browser storage.
              </p>

              {authError && (
                <p className="mt-4 text-xs text-red-700 max-w-md">{authError}</p>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className="w-full h-full min-h-[340px] lg:min-h-[440px] bg-[#EFECE6] overflow-hidden border border-[#E6E4DF]">
                <SmartImage
                  src={HERO_IMAGE}
                  alt="Open linen notebook, fountain pen, and index cards on pale stone desk"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 3-Column Structural Overview */}
          <div id="structure" className="grid grid-cols-1 md:grid-cols-3 gap-10 mt-20 pt-12 border-t border-[#E6E4DF]">
            <div>
              <p className="font-mono text-xs text-[#8C8982] mb-2 tabular-nums">01</p>
              <h3 className="font-serif text-xl text-[#181715] mb-2">World &amp; Characters</h3>
              <p className="text-sm text-[#64625D] leading-relaxed">
                Keep locations, lore, factions, and cast profiles neatly separated yet always reachable. Attach portraits and moodboard photography to every entry.
              </p>
            </div>
            <div id="references">
              <p className="font-mono text-xs text-[#8C8982] mb-2 tabular-nums">02</p>
              <h3 className="font-serif text-xl text-[#181715] mb-2">Plot, Scenes &amp; References</h3>
              <p className="text-sm text-[#64625D] leading-relaxed">
                Shape acts and beats, draft scenes with live word counts, link POV characters, and archive research citations, links, and quotes alongside your notes.
              </p>
            </div>
            <div id="export">
              <p className="font-mono text-xs text-[#8C8982] mb-2 tabular-nums">03</p>
              <h3 className="font-serif text-xl text-[#181715] mb-2">Clean PDF &amp; Markdown Export</h3>
              <p className="text-sm text-[#64625D] leading-relaxed">
                Compile your entire book bible in one click—formatted for print as an editorial PDF with embedded images, or clean Markdown ready for any writing tool.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="px-6 md:px-10 py-6 border-t border-[#E6E4DF] text-xs text-[#8C8982] flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-2 font-serif text-[#181715]">
          <BrandMark size="sm" />
          Writer's Mind Palace
        </span>
        <span>Minimalist book architecture &amp; notes</span>
      </footer>
    </div>
  );
}
