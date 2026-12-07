export default function LeavesLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 animate-pulse">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-32 rounded-lg bg-neutral-200" />
          <div className="h-4 w-64 rounded-md bg-neutral-100" />
        </div>
        <div className="h-11 w-40 rounded-xl bg-neutral-200" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded-2xl border border-neutral-200 bg-white p-5"
          >
            <div className="h-4 w-24 rounded bg-neutral-100" />
            <div className="mt-3 h-8 w-16 rounded bg-neutral-200" />
            <div className="mt-4 h-1.5 w-full rounded-full bg-neutral-100" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
        <div className="h-5 w-36 rounded bg-neutral-200" />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-12 w-full rounded-lg bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}
