import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
import { AppShell } from "@/components/layout/app-shell";
import { MastersClient } from "./masters-client";

export const metadata = {
  title: "Organization Masters | RupeeApex HRMS",
};

export default async function MastersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const userRecord = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      department: { select: { name: true, code: true } },
      designation: { select: { title: true } },
      appRole: true,
    },
  });

  const sessionUserInfo = {
    ...session.user,
    departmentName: userRecord?.department?.name || null,
    designationTitle: userRecord?.designation?.title || session.user.designationTitle || "Staff",
    appRoleName: userRecord?.appRole?.name || null,
    appRole: userRecord?.appRole || session.user.appRole || null,
  };

  const userIsHR = isHRTeam(sessionUserInfo);
  const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;

  const canManageMasters =
    isSuperAdmin ||
    (userRecord?.appRole
      ? Boolean(userRecord.appRole.canManageDepartments || userRecord.appRole.canManageRoles)
      : userIsHR);

  // Authorization check: Super Admin (view-only), or user with canManageMasters
  if (!isSuperAdmin && !canManageMasters) {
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
    <AppShell user={{ ...session.user, ...sessionUserInfo, designationTitle: sessionUserInfo.designationTitle }}>
      <MastersClient
        initialDesignations={designations}
        initialProducts={products}
        isSuperAdmin={isSuperAdmin}
        canManageMasters={canManageMasters}
      />
    </AppShell>
  );
}
