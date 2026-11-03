import { prisma } from "@/lib/prisma";
import { RoleLevel, UserStatus } from "@prisma/client";

export interface CompanyConfig {
  id?: string;
  name: string;
  code: string;
  isInitialized: boolean;
  initializedAt?: Date | null;
  primarySuperAdminId?: string | null;
}

export interface SuperAdminStatusSummary {
  isInitialized: boolean;
  activeCount: number;
  maxAllowed: number;
  remainingSlots: number;
  canCreateSecondary: boolean;
  primarySuperAdmin: {
    id: string;
    employeeId: string;
    name: string;
    email: string;
    phone: string | null;
    createdAt: Date;
    status: UserStatus;
  } | null;
  secondarySuperAdmin: {
    id: string;
    employeeId: string;
    name: string;
    email: string;
    phone: string | null;
    createdAt: Date;
    status: UserStatus;
  } | null;
}

export async function checkApplicationInitialized(): Promise<boolean> {
  try {
    const [company, superAdmin] = await Promise.all([
      prisma.company
        ? prisma.company.findUnique({
            where: { code: "RUPEEAPEX" },
            select: { isInitialized: true },
          })
        : null,
      prisma.user
        ? prisma.user.findFirst({
            where: { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
            select: { id: true },
          })
        : null,
    ]);

    return Boolean(company?.isInitialized || superAdmin);
  } catch (error) {
    console.error("[Initialization Check Error]", error);
    return true;
  }
}

export async function getCompanyConfig(): Promise<CompanyConfig> {
  if (!prisma.company) {
    return { name: "RupeeApex", code: "RUPEEAPEX", isInitialized: false };
  }

  const company = await prisma.company.findUnique({
    where: { code: "RUPEEAPEX" },
  });

  if (!company) {
    return { name: "RupeeApex", code: "RUPEEAPEX", isInitialized: false };
  }

  return {
    id: company.id,
    name: company.name,
    code: company.code,
    isInitialized: company.isInitialized,
    initializedAt: company.initializedAt,
    primarySuperAdminId: company.primarySuperAdminId,
  };
}

export async function getSuperAdminStatusSummary(): Promise<SuperAdminStatusSummary> {
  const [isInitialized, company, superAdmins] = await Promise.all([
    checkApplicationInitialized(),
    prisma.company
      ? prisma.company.findUnique({
          where: { code: "RUPEEAPEX" },
          select: { primarySuperAdminId: true },
        })
      : null,
    prisma.user
      ? prisma.user.findMany({
          where: { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
          select: {
            id: true,
            employeeId: true,
            name: true,
            email: true,
            phone: true,
            isPrimarySuperAdmin: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        })
      : [],
  ]);

  const activeCount = superAdmins.filter(
    (account) => account.status !== UserStatus.INACTIVE
  ).length;
  const primary =
    superAdmins.find(
      (account) =>
        account.id === company?.primarySuperAdminId &&
        account.isPrimarySuperAdmin
    ) ??
    superAdmins.find((account) => account.isPrimarySuperAdmin) ??
    null;
  const secondary =
    superAdmins.find(
      (account) =>
        !account.isPrimarySuperAdmin &&
        account.status !== UserStatus.INACTIVE
    ) ??
    superAdmins.find((account) => !account.isPrimarySuperAdmin) ??
    null;
  const maxAllowed = 2;
  const remainingSlots = Math.max(0, maxAllowed - activeCount);

  const toSummary = (account: (typeof superAdmins)[number] | null) =>
    account
      ? {
          id: account.id,
          employeeId: account.employeeId,
          name: account.name,
          email: account.email,
          phone: account.phone,
          createdAt: account.createdAt,
          status: account.status,
        }
      : null;

  return {
    isInitialized,
    activeCount,
    maxAllowed,
    remainingSlots,
    canCreateSecondary: Boolean(
      isInitialized &&
        primary &&
        primary.status !== UserStatus.INACTIVE &&
        remainingSlots > 0
    ),
    primarySuperAdmin: toSummary(primary),
    secondarySuperAdmin: toSummary(secondary),
  };
}

export async function logSecurityAudit(params: {
  action: string;
  performedById?: string | null;
  performedByEmail?: string | null;
  targetEmail?: string | null;
  ipAddress?: string | null;
  status?: "SUCCESS" | "FAILED";
  details?: Record<string, unknown> | string | null;
}) {
  const detailsString =
    typeof params.details === "object" && params.details !== null
      ? JSON.stringify(params.details)
      : params.details || null;

  await prisma.securityAuditLog.create({
    data: {
      action: params.action,
      performedById: params.performedById || null,
      performedByEmail: params.performedByEmail || null,
      targetEmail: params.targetEmail || null,
      ipAddress: params.ipAddress || null,
      status: params.status || "SUCCESS",
      details: detailsString,
    },
  });
}
