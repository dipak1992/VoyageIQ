function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-slate-50">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[1fr_340px]">
          <div>
            <SkeletonBlock className="h-7 w-44" />
            <SkeletonBlock className="mt-5 h-12 w-full max-w-2xl" />
            <SkeletonBlock className="mt-3 h-12 w-3/4 max-w-xl" />
            <div className="mt-6 flex gap-3">
              <SkeletonBlock className="h-12 w-40" />
              <SkeletonBlock className="h-12 w-36" />
            </div>
          </div>
          <SkeletonBlock className="h-56 w-full" />
        </div>
      </section>
      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 lg:grid-cols-2">
        <SkeletonBlock className="h-72" />
        <SkeletonBlock className="h-72" />
        <SkeletonBlock className="h-64" />
        <SkeletonBlock className="h-64" />
      </div>
    </div>
  );
}

export function TripsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SkeletonBlock className="h-9 w-56" />
          <SkeletonBlock className="mt-3 h-5 w-72" />
        </div>
        <SkeletonBlock className="h-11 w-36" />
      </div>
      <SkeletonBlock className="mt-6 h-14 w-full" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonBlock key={i} className="h-80" />
        ))}
      </div>
    </div>
  );
}

export function PlannerSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <SkeletonBlock className="h-9 w-52" />
      <SkeletonBlock className="mt-4 h-20 w-full max-w-3xl" />
      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_320px]">
        <SkeletonBlock className="h-[420px]" />
        <SkeletonBlock className="h-80" />
      </div>
    </div>
  );
}

export function AuthSkeleton() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <SkeletonBlock className="mx-auto h-12 w-12" />
        <SkeletonBlock className="mx-auto mt-5 h-8 w-56" />
        <SkeletonBlock className="mx-auto mt-3 h-5 w-72" />
        <div className="mt-8 space-y-4">
          <SkeletonBlock className="h-12 w-full" />
          <SkeletonBlock className="h-12 w-full" />
          <SkeletonBlock className="h-12 w-full" />
        </div>
      </div>
    </div>
  );
}
