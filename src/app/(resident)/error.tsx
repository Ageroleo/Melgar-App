'use client';

import { useEffect } from 'react';
import { RouteErrorCard } from '@/components/ui/route-error-card';

export default function ResidentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Resident portal error:', error);
  }, [error]);

  return (
    <RouteErrorCard
      title="Resident portal section failed to load"
      homeHref="/"
      homeLabel="Resident Home"
      digest={error.digest}
      onRetry={reset}
    />
  );
}

