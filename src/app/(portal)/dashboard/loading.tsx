export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-lg bg-neutral-200" />
          <div className="h-4 w-80 rounded-md bg-neutral-100" />
        </div>
        <div className="h-9 w-40 rounded-lg bg-neutral-200" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded-2xl border border-neutral-200 bg-white p-5"
          >
            <div className="h-3.5 w-28 rounded bg-neutral-100" />
            <div className="mt-4 h-8 w-20 rounded bg-neutral-200" />
            <div className="mt-3 h-3 w-32 rounded bg-neutral-100" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 h-72 rounded-2xl border border-neutral-200 bg-white p-5" />
        <div className="h-72 rounded-2xl border border-neutral-200 bg-white p-5" />
      </div>

      <div className="h-64 rounded-2xl border border-neutral-200 bg-white p-5" />
    </div>
  );
}
