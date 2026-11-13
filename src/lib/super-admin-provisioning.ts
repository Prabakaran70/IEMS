import { Prisma, RoleLevel } from "@prisma/client";

export async function acquireSuperAdminProvisioningLock(
  tx: Prisma.TransactionClient
) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(725164, 2801)::text`;
}

export async function getNextEmployeeId(
  client: Pick<Prisma.TransactionClient, "user">
) {
  const users = await client.user.findMany({ select: { employeeId: true } });
  const maxNumber = users.reduce((max, user) => {
    const match = /^EMP-(\d+)$/i.exec(user.employeeId);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  return `EMP-${String(maxNumber + 1).padStart(3, "0")}`;
}

export async function ensureSuperAdminAuthority(tx: Prisma.TransactionClient) {
  let designation = await tx.designation.findUnique({
    where: { title: "Super Admin" },
  });

  if (!designation) {
    designation = await tx.designation.create({
      data: { title: "Super Admin", roleLevel: RoleLevel.SUPER_ADMIN },
    });
  } else if (designation.roleLevel !== RoleLevel.SUPER_ADMIN) {
    throw new Error(
      'The "Super Admin" designation exists with an invalid authority level.'
    );
  }

  const permissions = {
    isSystem: true,
    canViewEmployees: true,
    canCreateEmployees: true,
    canEditEmployees: true,
    canDeleteEmployees: true,
    canViewBranches: true,
    canCreateBranches: true,
    canEditBranches: true,
    canDeleteBranches: true,
    canViewAttendance: true,
    canExportAttendance: true,
    scopeAttendanceAll: true,
    canViewLeaves: true,
    canApproveLeaves: true,
    scopeLeavesAll: true,
    canViewOnDuty: true,
    canApproveOnDuty: true,
    scopeOnDutyAll: true,
    canViewReports: true,
    canExportReports: true,
    canManageRoles: true,
    canManageDepartments: true,
    canViewAssets: true,
    canRequestAssets: true,
    canApproveL1Assets: true,
    canApproveL2Assets: true,
    canManageAssetPayments: true,
    canManageInventory: true,
  };

  const appRole = await tx.appRole.upsert({
    where: { name: "Super Admin" },
    create: {
      name: "Super Admin",
      description:
        "Full administrative authority across the organization.",
      ...permissions,
    },
    update: permissions,
  });

  return { designation, appRole };
}
