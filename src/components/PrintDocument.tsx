import { BrandMark } from './BrandMark';
import { SmartImage } from './SmartImage';
import { type BookBundle } from '../types/models';

export function PrintDocument({ bundle }: { bundle: BookBundle }) {
  const { book, world, characters, plot, scenes, references } = bundle;
  const totalWords = scenes.reduce((sum, s) => sum + (s.wordCount || 0), 0);
  const acts = ['Act I', 'Act II', 'Act III', 'Epilogue', 'Subplot'];

  return (
    <div className="hidden print-only p-10 text-[#111] bg-white font-sans">
      <div className="mb-12 border-b border-[#ccc] pb-8">
        <p className="inline-flex items-center gap-2 text-xs text-[#666] mb-3">
          <BrandMark size="sm" />
          Writer's Mind Palace · Book Notes
        </p>
        <h1 className="font-serif text-4xl font-bold mb-2">{book.title}</h1>
        {book.subtitle && <p className="font-serif italic text-lg text-[#555] mb-3">{book.subtitle}</p>}
        <p className="text-xs text-[#666] mb-6">
          {[book.genre, book.status, `${totalWords.toLocaleString()} words drafted`].filter(Boolean).join(' · ')}
        </p>
        {book.coverUrl && (
          <div className="w-48 aspect-[3/4] mb-6 border border-[#ddd] overflow-hidden">
            <SmartImage src={book.coverUrl} alt={book.title} className="w-full h-full object-cover" />
          </div>
        )}
        {book.logline && <p className="font-serif text-base leading-relaxed max-w-2xl mb-3">{book.logline}</p>}
        {book.themes && <p className="text-xs text-[#555]">Themes: {book.themes}</p>}
      </div>

      {world.length > 0 && (
        <section className="print-break-before mb-10">
          <h2 className="font-serif text-2xl font-bold border-b border-[#ccc] pb-2 mb-6">World Building</h2>
          {world.map((w) => (
            <div key={w.id} className="mb-8 print-avoid-break">
              <h3 className="font-serif text-xl font-semibold">{w.title}</h3>
              <p className="text-xs text-[#666] mb-2">{w.category}</p>
              {w.imageUrls[0] && (
                <div className="max-w-lg max-h-56 overflow-hidden mb-3">
                  <SmartImage src={w.imageUrls[0]} alt={w.title} className="w-full h-auto object-cover" />
                </div>
              )}
              {w.summary && <p className="text-sm italic text-[#444] mb-2">{w.summary}</p>}
              {w.details && <pre className="text-xs font-mono whitespace-pre-wrap mb-2">{w.details}</pre>}
              {w.notes && <p className="font-serif text-sm leading-relaxed whitespace-pre-wrap">{w.notes}</p>}
            </div>
          ))}
        </section>
      )}

      {characters.length > 0 && (
        <section className="print-break-before mb-10">
          <h2 className="font-serif text-2xl font-bold border-b border-[#ccc] pb-2 mb-6">Character Profiles</h2>
          {characters.map((c) => (
            <div key={c.id} className="mb-8 print-avoid-break">
              <div className="flex gap-5 items-start">
                {c.portraitUrl && (
                  <div className="w-24 h-24 shrink-0 overflow-hidden border border-[#ddd]">
                    <SmartImage src={c.portraitUrl} alt={c.name} className="w-full h-full object-cover" />
                  </div>
                )}
                <div>
                  <h3 className="font-serif text-xl font-semibold">{c.name}</h3>
                  <p className="text-xs text-[#666] mb-2">{[c.role, c.ageOrigin, c.archetype].filter(Boolean).join(' · ')}</p>
                  {c.goal && <p className="text-sm mb-1"><strong>Goal:</strong> {c.goal}</p>}
                  {c.flaw && <p className="text-sm mb-1"><strong>Core flaw:</strong> {c.flaw}</p>}
                </div>
              </div>
              {c.appearance && <p className="text-sm mt-2"><strong>Appearance:</strong> {c.appearance}</p>}
              {c.backstory && <p className="font-serif text-sm leading-relaxed mt-2 whitespace-pre-wrap">{c.backstory}</p>}
              {c.relationships && <p className="text-sm mt-2 whitespace-pre-wrap"><strong>Relationships:</strong> {c.relationships}</p>}
            </div>
          ))}
        </section>
      )}

      {plot.length > 0 && (
        <section className="print-break-before mb-10">
          <h2 className="font-serif text-2xl font-bold border-b border-[#ccc] pb-2 mb-6">Plot Outline</h2>
          {acts.map((act) => {
            const beats = plot.filter((b) => b.act === act);
            if (!beats.length) return null;
            return (
              <div key={act} className="mb-6">
                <h3 className="font-serif text-lg font-bold mb-3">{act}</h3>
                {beats.map((b, i) => (
                  <div key={b.id} className="mb-4 print-avoid-break">
                    <p className="text-sm font-semibold">
                      {i + 1}. {b.title} <span className="font-normal text-xs text-[#666]">· {b.beatType} · {b.status}</span>
                    </p>
                    {b.summary && <p className="text-sm mt-1">{b.summary}</p>}
                    {b.notes && <p className="font-serif text-sm text-[#444] mt-1 whitespace-pre-wrap">{b.notes}</p>}
                  </div>
                ))}
              </div>
            );
          })}
        </section>
      )}

      {scenes.length > 0 && (
        <section className="print-break-before mb-10">
          <h2 className="font-serif text-2xl font-bold border-b border-[#ccc] pb-2 mb-6">Scenes</h2>
          {scenes.map((s, i) => (
            <div key={s.id} className="mb-10">
              <h3 className="font-serif text-xl font-semibold">
                {String(i + 1).padStart(2, '0')}. {s.title}
              </h3>
              <p className="text-xs text-[#666] mb-3">
                {[s.chapter, s.status, `${s.wordCount.toLocaleString()} words`, s.povName ? `POV: ${s.povName}` : '', s.setting]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {s.synopsis && <p className="text-sm italic text-[#444] mb-3">{s.synopsis}</p>}
              {s.content && <p className="font-serif text-sm leading-relaxed whitespace-pre-wrap">{s.content}</p>}
            </div>
          ))}
        </section>
      )}

      {references.length > 0 && (
        <section className="print-break-before">
          <h2 className="font-serif text-2xl font-bold border-b border-[#ccc] pb-2 mb-6">References</h2>
          {references.map((r) => (
            <div key={r.id} className="mb-4 print-avoid-break">
              <p className="text-sm font-semibold">
                {r.title} <span className="font-normal text-xs text-[#666]">· {r.refType} · {r.targetSection}</span>
              </p>
              {r.url && <p className="text-xs text-[#1E3A8A]">{r.url}</p>}
              {r.notes && <p className="text-sm text-[#444] mt-1 whitespace-pre-wrap">{r.notes}</p>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
