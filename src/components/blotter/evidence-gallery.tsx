'use client';

import { useState } from 'react';
import {
  AlertCircle,
  Eye,
  ExternalLink,
  ImageIcon,
  Loader2,
  Lock,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  getBlotterEvidenceSignedUrlsAction,
  type SignedEvidenceItem,
} from '@/app/actions/blotter';
import { ModalDialog } from '@/components/ui/modal-dialog';

interface EvidenceGalleryProps {
  blotterId: string;
  evidenceCount: number;
}

export function EvidenceGallery({
  blotterId,
  evidenceCount,
}: EvidenceGalleryProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<SignedEvidenceItem[] | null>(null);
  const [lightboxItem, setLightboxItem] = useState<SignedEvidenceItem | null>(
    null
  );

  if (evidenceCount === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 text-xs text-slate-500">
        <ImageIcon className="h-4 w-4 text-slate-500" />
        <span>No photographic evidence was attached to this blotter report.</span>
      </div>
    );
  }

  async function handleLoadGallery() {
    setLoading(true);
    setError(null);
    const result = await getBlotterEvidenceSignedUrlsAction(blotterId);
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setItems(result.items ?? []);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <Lock className="h-3.5 w-3.5 text-[#3B82F6]" />
          {evidenceCount} private evidence photo{evidenceCount > 1 ? 's' : ''}{' '}
          (5-minute signed URLs)
        </span>

        <button
          type="button"
          onClick={handleLoadGallery}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Authorizing...
            </>
          ) : items ? (
            <>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Signed Links
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              Decrypt &amp; View Evidence ({evidenceCount})
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {items && items.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {items.map((item, idx) => (
            <button
              key={item.path}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-2xs transition-all hover:border-[#3B82F6] hover:shadow-sm"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.signedUrl}
                  alt={`Evidence photo ${idx + 1}: ${item.fileName}`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <span className="truncate font-semibold text-[#0F172A]">
                  Photo {idx + 1}: {item.fileName}
                </span>
                <Eye className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      <ModalDialog
        open={Boolean(lightboxItem)}
        onClose={() => setLightboxItem(null)}
        ariaLabel="Evidence photo preview"
        panelClassName="max-w-3xl overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        {lightboxItem && (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <h2 className="truncate text-sm font-bold text-[#0F172A]">
                {lightboxItem.fileName}
              </h2>
              <div className="flex items-center gap-2">
                <a
                  href={lightboxItem.signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-slate-50"
                >
                  Open Original
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  aria-label="Close photo preview"
                  className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center bg-slate-950 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxItem.signedUrl}
                alt={lightboxItem.fileName}
                className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
