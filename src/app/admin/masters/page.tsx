import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { MastersClient } from "./masters-client";

export const metadata = {
  title: "Organization Masters | Apex HRMS",
};

export default async function MastersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  // Only SUPER_ADMIN has access to organization masters management
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
    redirect("/dashboard");
  }

  const [designations, products] = await Promise.all([
    prisma.designation.findMany({
      include: {
        _count: {
          select: { users: true },
        },
      },
      orderBy: { title: "asc" },
    }),
    prisma.product.findMany({
      include: {
        _count: {
          select: { users: true },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AppShell user={session.user}>
      <MastersClient
        initialDesignations={designations}
        initialProducts={products}
        isSuperAdmin={session.user.roleLevel === RoleLevel.SUPER_ADMIN}
      />
    </AppShell>
  );
}
