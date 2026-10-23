import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import { AssetReportsClient } from "./reports-client";
import { getAssetReportsAction } from "@/actions/assets";

export const metadata = {
  title: "IT Asset Stock & Valuation Reports | RupeeApex HRMS",
};

export default async function AssetReportsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [branches, initialReportsRes] = await Promise.all([
    prisma.branch.findMany({
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    getAssetReportsAction(),
  ]);

  return (
    <AppShell user={session.user}>
      <AssetReportsClient
        user={session.user}
        branches={branches}
        initialData={initialReportsRes.data}
      />
    </AppShell>
  );
}
