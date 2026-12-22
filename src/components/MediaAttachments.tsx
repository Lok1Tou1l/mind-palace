import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, ImagePlus, Link2, Plus, Trash2, Upload, X } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { saveLocalImage } from '../lib/localImages';
import {
  isValidImageOrLinkUrl,
  LIMITS,
  REFERENCE_TYPES,
  type ReferenceItem,
  type ReferenceSection,
  type ReferenceType,
} from '../types/models';

interface MediaAttachmentsProps {
  imageUrls: string[];
  onChangeImages: (next: string[]) => void;
  references: ReferenceItem[];
  targetSection: ReferenceSection;
  targetId: string;
  onAddReference: (input: {
    title: string;
    refType: ReferenceType;
    targetSection: ReferenceSection;
    targetId: string;
    url: string;
    notes: string;
  }) => Promise<void>;
  onDeleteReference: (refId: string) => Promise<void>;
}

export function MediaAttachments({
  imageUrls,
  onChangeImages,
  references,
  targetSection,
  targetId,
  onAddReference,
  onDeleteReference,
}: MediaAttachmentsProps) {
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [showRefForm, setShowRefForm] = useState(false);
  const [refTitle, setRefTitle] = useState('');
  const [refType, setRefType] = useState<ReferenceType>('Link');
  const [refUrl, setRefUrl] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const itemRefs = references.filter(
    (r) => r.targetSection === targetSection && r.targetId === targetId
  );

  useEffect(() => {
    if (!lightboxSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxSrc(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxSrc]);

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isValidImageOrLinkUrl(trimmed)) {
      setUrlError('Enter a valid https:// or http:// image URL.');
      return;
    }
    if (imageUrls.length >= LIMITS.maxImages) {
      setUrlError(`Maximum ${LIMITS.maxImages} images per entry.`);
      return;
    }
    setUrlError('');
    onChangeImages([...imageUrls, trimmed]);
    setUrlInput('');
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imageUrls.length >= LIMITS.maxImages) {
      setUrlError(`Maximum ${LIMITS.maxImages} images per entry.`);
      return;
    }
    setUploading(true);
    setUrlError('');
    try {
      const localRef = await saveLocalImage(file);
      onChangeImages([...imageUrls, localRef]);
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : 'Could not add image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refTitle.trim()) return;
    await onAddReference({
      title: refTitle.trim(),
      refType,
      targetSection,
      targetId,
      url: refUrl.trim(),
      notes: refNotes.trim(),
    });
    setRefTitle('');
    setRefUrl('');
    setRefNotes('');
    setShowRefForm(false);
  };

  return (
    <div className="space-y-8 pt-6 border-t border-[#E6E4DF]">
      {/* Visual Gallery */}
      <div>
        <div className="flex items-center justify-between gap-4 mb-3">
          <h4 className="text-xs font-semibold text-[#181715]">
            Pictures <span className="font-mono font-normal text-[#8C8982] ml-1 tabular-nums">{imageUrls.length}/{LIMITS.maxImages}</span>
          </h4>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || imageUrls.length >= LIMITS.maxImages}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#181715] hover:text-[#1E3A8A] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Adding...' : 'Upload image'}
            </button>
          </div>
        </div>

        {imageUrls.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
            {imageUrls.map((src, idx) => (
              <div key={`${src}-${idx}`} className="group relative aspect-[4/3] bg-[#F3F2EF] overflow-hidden border border-[#E6E4DF]">
                <SmartImage
                  src={src}
                  alt={`Attachment ${idx + 1}`}
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  onClick={() => setLightboxSrc(src)}
                />
                <button
                  type="button"
                  onClick={() => onChangeImages(imageUrls.filter((_, i) => i !== idx))}
                  aria-label="Remove image"
                  className="absolute top-2 right-2 p-1.5 bg-white/90 text-[#181715] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <ImagePlus className="w-3.5 h-3.5 text-[#8C8982] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddUrl();
                }
              }}
              placeholder="Paste an image URL (https://...)"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E6E4DF] focus:border-[#181715] transition-colors"
            />
          </div>
          <button
            type="button"
            onClick={handleAddUrl}
            disabled={!urlInput.trim() || imageUrls.length >= LIMITS.maxImages}
            className="px-3 py-2 text-xs font-medium bg-[#F3F2EF] text-[#181715] hover:bg-[#E6E4DF] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Add URL
          </button>
        </div>
        {urlError && <p className="text-xs text-red-700 mt-1.5">{urlError}</p>}
        <p className="text-[11px] text-[#8C8982] mt-1.5">
          Image URLs sync across devices; uploaded files are saved locally in this browser and included in PDF exports.
        </p>
      </div>

      {/* Linked References */}
      <div>
        <div className="flex items-center justify-between gap-4 mb-3">
          <h4 className="text-xs font-semibold text-[#181715]">
            References <span className="font-mono font-normal text-[#8C8982] ml-1 tabular-nums">{itemRefs.length}</span>
          </h4>
          <button
            type="button"
            onClick={() => setShowRefForm((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#181715] hover:text-[#1E3A8A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add reference
          </button>
        </div>

        {showRefForm && (
          <form onSubmit={handleSaveRef} className="bg-[#FAFAF9] border border-[#E6E4DF] p-4 space-y-3 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={refTitle}
                onChange={(e) => setRefTitle(e.target.value)}
                placeholder="Reference title"
                className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-[#E6E4DF] focus:border-[#181715]"
              />
              <select
                value={refType}
                onChange={(e) => setRefType(e.target.value as ReferenceType)}
                className="px-3 py-2 text-xs bg-white border border-[#E6E4DF] focus:border-[#181715]"
              >
                {REFERENCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="url"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder="Optional URL (https://...)"
              className="w-full px-3 py-2 text-xs bg-white border border-[#E6E4DF] focus:border-[#181715]"
            />
            <textarea
              value={refNotes}
              onChange={(e) => setRefNotes(e.target.value)}
              rows={2}
              placeholder="Quote, citation, or research note..."
              className="w-full px-3 py-2 text-xs bg-white border border-[#E6E4DF] focus:border-[#181715] resize-y"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRefForm(false)}
                className="px-3 py-1.5 text-xs text-[#64625D] hover:text-[#181715] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#181715] hover:bg-[#2F2D29] cursor-pointer"
              >
                Save reference
              </button>
            </div>
          </form>
        )}

        {itemRefs.length === 0 && !showRefForm ? (
          <p className="text-xs text-[#8C8982]">No references attached to this entry yet.</p>
        ) : (
          <ul className="divide-y divide-[#E6E4DF] border-t border-[#E6E4DF]">
            {itemRefs.map((ref) => (
              <li key={ref.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-[#181715] truncate">{ref.title}</span>
                    <span aria-hidden="true" className="text-[#8C8982]">·</span>
                    <span className="text-[#8C8982] shrink-0">{ref.refType}</span>
                  </div>
                  {ref.notes && (
                    <p className="text-xs text-[#64625D] mt-1 leading-relaxed whitespace-pre-wrap">
                      {ref.notes}
                    </p>
                  )}
                  {ref.url && (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-xs text-[#1E3A8A] hover:underline mt-1"
                    >
                      <Link2 className="w-3 h-3" />
                      <span className="truncate max-w-xs">{ref.url}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteReference(ref.id)}
                  aria-label="Delete reference"
                  className="p-1 text-[#8C8982] hover:text-red-700 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Lightbox */}
      {lightboxSrc && (
        <div
          onClick={() => setLightboxSrc(null)}
          className="fixed inset-0 z-50 bg-[#181715]/90 flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Close viewer"
            className="absolute top-6 right-6 p-2 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div onClick={(e) => e.stopPropagation()} className="max-w-5xl max-h-[88vh] w-full flex items-center justify-center">
            <SmartImage src={lightboxSrc} alt="Reference viewer" className="max-h-[85vh] max-w-full object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
