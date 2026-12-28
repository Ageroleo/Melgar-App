'use client';

import { useEffect } from 'react';
import { RouteErrorCard } from '@/components/ui/route-error-card';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Portal error boundary:', error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl items-center justify-center px-4 py-12">
      <RouteErrorCard digest={error.digest} onRetry={reset} />
    </main>
  );
}

