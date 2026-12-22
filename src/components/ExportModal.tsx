import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileText, Printer, X } from 'lucide-react';
import { buildMarkdown, downloadMarkdown, exportToPdf } from '../lib/exporters';
import { type BookBundle, type ExportOptions } from '../types/models';

interface ExportModalProps {
  bundle: BookBundle;
  onClose: () => void;
}

export function ExportModal({ bundle, onClose }: ExportModalProps) {
  const [options, setOptions] = useState<ExportOptions>({
    includeOverview: true,
    includeWorld: true,
    includeCharacters: true,
    includePlot: true,
    includeScenes: true,
    includeReferences: true,
    includeImages: true,
  });
  const [viewMode, setViewMode] = useState<'summary' | 'markdown'>('summary');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const markdown = useMemo(() => buildMarkdown(bundle, options), [bundle, options]);
  const totalWords = bundle.scenes.reduce((sum, s) => sum + (s.wordCount || 0), 0);

  const toggle = (key: keyof ExportOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMessage('Clipboard unavailable in this browser.');
    }
  };

  const handleDownloadMd = () => {
    downloadMarkdown(bundle, options);
    setStatusMessage('Markdown file downloaded.');
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    setStatusMessage('');
    try {
      await exportToPdf(bundle, options);
      setStatusMessage('PDF downloaded.');
    } catch {
      setStatusMessage('Could not generate PDF. Try disabling images or use Print View.');
    } finally {
      setExportingPdf(false);
    }
  };

  const rows: { key: keyof ExportOptions; label: string; count: string }[] = [
    { key: 'includeOverview', label: 'Book overview & logline', count: '1 sheet' },
    { key: 'includeWorld', label: 'World building', count: `${bundle.world.length} entries` },
    { key: 'includeCharacters', label: 'Character profiles', count: `${bundle.characters.length} profiles` },
    { key: 'includePlot', label: 'Plot outline', count: `${bundle.plot.length} beats` },
    { key: 'includeScenes', label: 'Scenes & draft prose', count: `${bundle.scenes.length} scenes · ${totalWords.toLocaleString()} words` },
    { key: 'includeReferences', label: 'References & research', count: `${bundle.references.length} items` },
    { key: 'includeImages', label: 'Include pictures & cover art', count: 'Where supported' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#181715]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[#E6E4DF] w-full max-w-3xl max-h-[90vh] flex flex-col"
      >
        <div className="px-6 py-5 border-b border-[#E6E4DF] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl text-[#181715]">Export Book Notes</h2>
            <p className="text-xs text-[#64625D] mt-0.5">{bundle.book.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-1.5 text-[#64625D] hover:text-[#181715] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="px-6 pt-4 flex items-center gap-1 border-b border-[#E6E4DF]">
          <button
            type="button"
            onClick={() => setViewMode('summary')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              viewMode === 'summary'
                ? 'border-[#181715] text-[#181715]'
                : 'border-transparent text-[#64625D] hover:text-[#181715]'
            }`}
          >
            Contents
          </button>
          <button
            type="button"
            onClick={() => setViewMode('markdown')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              viewMode === 'markdown'
                ? 'border-[#181715] text-[#181715]'
                : 'border-transparent text-[#64625D] hover:text-[#181715]'
            }`}
          >
            Markdown Preview
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {viewMode === 'summary' ? (
            <div className="divide-y divide-[#E6E4DF] border-t border-b border-[#E6E4DF]">
              {rows.map((row) => (
                <label
                  key={row.key}
                  className="py-3.5 flex items-center justify-between gap-4 cursor-pointer hover:bg-[#FAFAF9] px-2 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={options[row.key]}
                      onChange={() => toggle(row.key)}
                      className="w-4 h-4 accent-[#181715]"
                    />
                    <span className="text-sm text-[#181715]">{row.label}</span>
                  </div>
                  <span className="text-xs font-mono text-[#8C8982] tabular-nums">{row.count}</span>
                </label>
              ))}
            </div>
          ) : (
            <pre className="bg-[#FAFAF9] border border-[#E6E4DF] p-5 text-xs font-mono leading-relaxed text-[#181715] whitespace-pre-wrap break-words max-h-[420px] overflow-y-auto">
              {markdown}
            </pre>
          )}

          {statusMessage && (
            <p className="text-xs text-[#1E3A8A] mt-4">{statusMessage}</p>
          )}
        </div>

        <div className="px-6 py-4 bg-[#FAFAF9] border-t border-[#E6E4DF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#181715] bg-white border border-[#E6E4DF] hover:border-[#181715] transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Markdown'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#64625D] hover:text-[#181715] transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print view
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#181715] bg-white border border-[#181715] hover:bg-[#F3F2EF] transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Download .md
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {exportingPdf ? 'Building PDF...' : 'Download .pdf'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
