export default function AttendanceLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-lg bg-neutral-200" />
        <div className="h-4 w-64 rounded-md bg-neutral-100" />
      </div>

      <div className="h-52 rounded-2xl border border-neutral-200 bg-white p-6" />

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
        <div className="h-5 w-40 rounded bg-neutral-200" />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-11 w-full rounded-lg bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}
