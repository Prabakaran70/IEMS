export default function PortalLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 animate-pulse">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-neutral-200" />
          <div className="h-4 w-72 rounded-md bg-neutral-100" />
        </div>
        <div className="h-10 w-36 rounded-xl bg-neutral-200" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-neutral-200 bg-white p-5"
          >
            <div className="h-3.5 w-24 rounded bg-neutral-100" />
            <div className="mt-3 h-7 w-16 rounded bg-neutral-200" />
            <div className="mt-3 h-2 w-full rounded bg-neutral-100" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
        <div className="h-5 w-40 rounded bg-neutral-200" />
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-11 w-full rounded-lg bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}
