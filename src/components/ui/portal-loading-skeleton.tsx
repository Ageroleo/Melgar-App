interface PortalLoadingSkeletonProps {
  variant?: 'resident' | 'admin';
}

export function PortalLoadingSkeleton({
  variant = 'resident',
}: PortalLoadingSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading Barangay Digital Portal content"
      className="space-y-6"
    >
      <span className="sr-only">Loading page content, please wait…</span>

      {/* Top banner / header card skeleton */}
      <div className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-5 w-36 rounded-full bg-[#DBEAFE]" />
          <div className="h-7 w-2/3 max-w-md rounded-lg bg-slate-200" />
          <div className="h-4 w-full max-w-xl rounded-md bg-slate-100" />
        </div>
      </div>

      {/* Stat / Quick-action cards skeleton */}
      <div
        className={
          variant === 'admin'
            ? 'grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4'
            : 'grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4'
        }
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200/85 bg-white p-4 shadow-xs"
          >
            <div className="animate-pulse space-y-3">
              <div className="h-10 w-10 rounded-xl bg-[#EFF6FF]" />
              <div className="h-4 w-28 rounded-md bg-slate-200" />
              <div className="h-3.5 w-full rounded-md bg-slate-100" />
            </div>
          </div>
        ))}
      </div>

      {/* Feed / table panel skeleton */}
      <div className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6">
        <div className="animate-pulse space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="h-5 w-48 rounded-md bg-slate-200" />
            <div className="h-8 w-24 rounded-lg bg-slate-100" />
          </div>
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 space-y-2.5"
            >
              <div className="h-4 w-32 rounded-full bg-slate-200" />
              <div className="h-4 w-3/4 rounded-md bg-slate-200" />
              <div className="h-3.5 w-1/2 rounded-md bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

