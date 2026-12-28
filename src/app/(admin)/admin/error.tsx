'use client';

import { useEffect } from 'react';
import { RouteErrorCard } from '@/components/ui/route-error-card';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Barangay Hall admin error:', error);
  }, [error]);

  return (
    <RouteErrorCard
      title="Barangay Hall dashboard failed to load"
      homeHref="/admin"
      homeLabel="Admin Overview"
      digest={error.digest}
      onRetry={reset}
    />
  );
}

