import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileText, Printer } from 'lucide-react';
import { LoadingOverlay } from './LoadingMark';
import { buildMarkdown, downloadMarkdown, exportToPdf } from '../lib/exporters';
import { type BookBundle, type ExportOptions } from '../types/models';

interface ExportModalProps {
  bundle: BookBundle;
  onClose?: () => void;
  inline?: boolean;
}

export function ExportModal({ bundle, inline = true }: ExportModalProps) {
  const [options, setOptions] = useState<ExportOptions>({
    includeOverview: true,
    includeWorld: true,
    includeCharacters: true,
    includePlot: true,
    includeScenes: true,
    includeReferences: true,
    includeImages: true,
  });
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
      setStatusMessage('Could not generate PDF. Try disabling images or use Print view.');
    } finally {
      setExportingPdf(false);
    }
  };

  const rows: { key: keyof ExportOptions; label: string; count: string }[] = [
    { key: 'includeOverview', label: 'Overview', count: '1 sheet' },
    { key: 'includeWorld', label: 'World Building', count: `${bundle.world.length}` },
    { key: 'includeCharacters', label: 'Characters', count: `${bundle.characters.length}` },
    { key: 'includePlot', label: 'Plot Outline', count: `${bundle.plot.length}` },
    { key: 'includeScenes', label: 'Scenes', count: `${bundle.scenes.length} · ${totalWords.toLocaleString()}w` },
    { key: 'includeReferences', label: 'References', count: `${bundle.references.length}` },
    { key: 'includeImages', label: 'Include images', count: 'Where supported' },
  ];

  const content = (
    <div className="relative max-w-[1120px] mx-auto px-6 md:px-10 py-10">
      {exportingPdf && <LoadingOverlay label="Preparing PDF..." />}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-4xl text-[var(--text-primary)] tracking-tight">Export Center</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1.5">
            Generate a clean, structured book bible for <span className="text-[var(--text-primary)]">{bundle.book.title}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] text-xs font-medium text-[var(--text-secondary)] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] text-xs font-medium text-[var(--text-secondary)] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Markdown
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>
      </div>

      {statusMessage && (
        <p className="mt-4 text-xs text-[var(--accent-secondary)]">{statusMessage}</p>
      )}

      {/* Split View: Configuration Left, Live Document Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 items-start">
        <div className="lg:col-span-4 rounded-[12px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5">
          <h2 className="font-serif text-xl text-[var(--text-primary)] mb-4">Content Selection</h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            {rows.map((row) => (
              <label
                key={row.key}
                className="py-3 flex items-center justify-between gap-3 cursor-pointer"
              >
                <span className="inline-flex items-center gap-3 text-sm text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={options[row.key]}
                    onChange={() => toggle(row.key)}
                    className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                  {row.label}
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                  {row.count}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-[12px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Live Document Preview</span>
            <span className="font-mono tabular-nums">{markdown.length.toLocaleString()} chars</span>
          </div>
          <pre className="p-6 text-xs font-mono leading-[1.7] text-[var(--text-primary)] whitespace-pre-wrap break-words max-h-[64vh] overflow-y-auto bg-[var(--bg-primary)]/40">
            {markdown}
          </pre>
        </div>
      </div>
    </div>
  );

  return inline ? content : <div>{content}</div>;
}
