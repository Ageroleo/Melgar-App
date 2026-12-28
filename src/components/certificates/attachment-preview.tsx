'use client';

import { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Lock,
} from 'lucide-react';
import { getCertificateAttachmentSignedUrlAction } from '@/app/actions/certificates';

interface AttachmentPreviewProps {
  requestId: string;
  hasAttachment: boolean;
}

export function AttachmentPreview({
  requestId,
  hasAttachment,
}: AttachmentPreviewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    signedUrl: string;
    fileName: string;
    isPdf: boolean;
  } | null>(null);

  if (!hasAttachment) {
    return (
      <p className="text-xs italic text-slate-500">
        No supporting ID or receipt attached to this request.
      </p>
    );
  }

  async function handleLoadPreview() {
    setLoading(true);
    setError(null);
    const result = await getCertificateAttachmentSignedUrlAction(requestId);
    setLoading(false);

    if (result.error || !result.signedUrl) {
      setError(result.error || 'Could not load signed attachment.');
      return;
    }

    setPreview({
      signedUrl: result.signedUrl,
      fileName: result.fileName || 'Supporting Document',
      isPdf: Boolean(result.isPdf),
    });
  }

  return (
    <div className="space-y-3">
      {!preview && (
        <button
          type="button"
          onClick={handleLoadPreview}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Generating secure preview...
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              View Supporting ID / Proof (Signed URL)
            </>
          )}
        </button>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {preview && (
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#0F172A]">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
              <span className="truncate">{preview.fileName}</span>
            </span>
            <a
              href={preview.signedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#2563EB] hover:underline"
            >
              Open Full
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {preview.isPdf ? (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#3B82F6]" />
                PDF Document (5-min temporary link)
              </span>
              <a
                href={preview.signedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-[#DBEAFE] px-2.5 py-1 font-semibold text-[#1D4ED8] hover:bg-[#BFDBFE]"
              >
                Open PDF
              </a>
            </div>
          ) : (
            <div className="min-h-40 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview.signedUrl}
                alt={`Supporting document ${preview.fileName}`}
                loading="lazy"
                decoding="async"
                className="max-h-64 w-full object-contain"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
