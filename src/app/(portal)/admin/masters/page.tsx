import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
import { MastersClient } from "./masters-client";

export const metadata = {
  title: "Organization Masters | RupeeApex HRMS",
};

export default async function MastersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const userIsHR = isHRTeam(session.user);
  const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;

  const canManageMasters = isSuperAdmin || (session.user.appRole
    ? Boolean(session.user.appRole.canManageDepartments || session.user.appRole.canManageRoles)
    : userIsHR);

  // Authorization check: Super Admin or user with canManageMasters
  if (!canManageMasters) {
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
    <>
      <MastersClient
        initialDesignations={designations}
        initialProducts={products}
        isSuperAdmin={isSuperAdmin}
        canManageMasters={canManageMasters}
      />
    </>
  );
}
