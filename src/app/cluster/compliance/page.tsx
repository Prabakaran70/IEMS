import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { Building2 } from "lucide-react";

export default async function ClusterCompliancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  return (
    <AppShell user={session.user}>
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="border-b border-neutral-200 pb-3">
          <h1 className="text-base font-bold text-neutral-900 font-sans">
            Branch Compliance & Auditing
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Geofence adherence, punch latencies, and regularizations
          </p>
        </div>
        <div className="p-6 rounded-md border border-neutral-200 bg-white">
          <div className="flex items-center gap-3 text-neutral-700">
            <Building2 className="w-5 h-5 text-neutral-500" />
            <div>
              <p className="text-xs font-semibold text-neutral-900">
                Compliance Dashboard Frame
              </p>
              <p className="text-xs text-neutral-500 font-mono mt-0.5">
                Multi-branch audit analytics scheduled for Phase 2
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
