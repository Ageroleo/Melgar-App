'use client';

import { useEffect, useState } from 'react';
import { Eye, Image as ImageIcon, Loader2 } from 'lucide-react';
import {
  getComplaintPhotoUrlsAction,
  type SignedComplaintPhotoItem,
} from '@/app/actions/complaints';

interface ComplaintPhotosGalleryProps {
  complaintId: string;
  photoCount: number;
  isLive: boolean;
}

export function ComplaintPhotosGallery({
  complaintId,
  photoCount,
  isLive,
}: ComplaintPhotosGalleryProps) {
  const [items, setItems] = useState<SignedComplaintPhotoItem[]>([]);
  const [loading, setLoading] = useState(isLive && photoCount > 0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLive || photoCount === 0) return;
    let active = true;
    setLoading(true);
    getComplaintPhotoUrlsAction(complaintId).then((res) => {
      if (!active) return;
      if (res.error) {
        setError(res.error);
      } else {
        setItems(res.items ?? []);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [complaintId, photoCount, isLive]);

  if (photoCount === 0) {
    return null;
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6]" />
        Loading attached photos securely...
      </div>
    );
  }

  if (error) {
    return (
      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
        {error}
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-500">
        <ImageIcon className="h-4 w-4 text-slate-500" />
        {photoCount} photo attachment{photoCount === 1 ? '' : 's'} stored
        (signed preview available in live mode).
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <a
          key={item.path}
          href={item.signedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white transition-all hover:border-[#93C5FD] hover:shadow-sm"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.signedUrl}
            alt={item.fileName}
            loading="lazy"
            decoding="async"
            className="h-32 w-full object-cover"
          />
          <span className="flex items-center justify-between gap-1 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600">
            <span className="truncate">{item.fileName}</span>
            <Eye className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
          </span>
        </a>
      ))}
    </div>
  );
}
