import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { RolesClient } from "./roles-client";

export const metadata = {
  title: "Roles & Permissions | Apex HRMS",
};

export default async function AdminRolesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  // Super Admin check
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
    redirect("/dashboard");
  }

  const roles = await prisma.appRole.findMany({
    include: {
      _count: {
        select: { users: true },
      },
    },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  });

  return (
    <AppShell user={session.user}>
      <RolesClient roles={roles} />
    </AppShell>
  );
}
