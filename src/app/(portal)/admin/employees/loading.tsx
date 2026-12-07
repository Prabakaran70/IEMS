export default function EmployeesLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded-lg bg-neutral-200" />
          <div className="h-4 w-72 rounded-md bg-neutral-100" />
        </div>
        <div className="h-10 w-40 rounded-xl bg-neutral-200" />
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="h-10 flex-1 min-w-[200px] rounded-lg bg-neutral-100" />
        <div className="h-10 w-36 rounded-lg bg-neutral-100" />
        <div className="h-10 w-36 rounded-lg bg-neutral-100" />
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3">
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} className="h-12 w-full rounded-lg bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}
