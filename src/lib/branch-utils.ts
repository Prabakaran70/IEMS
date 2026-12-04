import { Prisma, RoleLevel, UserStatus } from "@prisma/client";
import { getEffectiveRoleLevel } from "@/lib/role-level";

export interface BranchManagerOption {
  id: string;
  name: string;
  employeeId: string;
  email: string;
}

const BRANCH_CODE_PATTERN = /^BR-(\d+)$/i;

/**
 * Computes the next sequential Branch Code in BR-001 format from existing
 * database records, ensuring no collision with any existing branch code.
 */
export function computeNextBranchCodeFromExisting(existingCodes: string[]): string {
  const existingUpper = new Set(
    existingCodes.map((code) => code.trim().toUpperCase())
  );

  let maxNum = 0;
  for (const code of existingUpper) {
    const match = BRANCH_CODE_PATTERN.exec(code);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }

  let nextNum = maxNum + 1;
  let candidate = `BR-${String(nextNum).padStart(3, "0")}`;
  while (existingUpper.has(candidate)) {
    nextNum += 1;
    candidate = `BR-${String(nextNum).padStart(3, "0")}`;
  }

  return candidate;
}

/**
 * Generates the next unique Branch Code by querying existing Branch records.
 */
export async function generateNextBranchCode(
  db: Prisma.TransactionClient | { branch: { findMany: (args: { select: { code: true } }) => Promise<{ code: string }[]> } }
): Promise<string> {
  const branches = await db.branch.findMany({
    select: { code: true },
  });
  return computeNextBranchCodeFromExisting(branches.map((b) => b.code));
}

/**
 * Checks whether an employee record is active and eligible to be assigned as a Branch Manager.
 */
export function isEligibleBranchManager(employee?: {
  status?: UserStatus | string | null;
  roleLevel?: RoleLevel | string | null;
  designation?: { roleLevel?: RoleLevel | string | null } | null;
} | null): boolean {
  if (!employee) return false;
  if (employee.status !== UserStatus.ACTIVE) return false;
  return getEffectiveRoleLevel(employee) === RoleLevel.BRANCH_MANAGER;
}

/**
 * Builds a Prisma UserWhereInput that matches only active employees whose effective
 * role level is BRANCH_MANAGER and who are not managing another branch.
 */
export function buildEligibleBranchManagerWhere(
  searchQuery?: string | null,
  editingBranchId?: string | null
): Prisma.UserWhereInput {
  const trimmed = (searchQuery ?? "").trim();

  const andConditions: Prisma.UserWhereInput[] = [
    { status: UserStatus.ACTIVE },
    {
      OR: [
        {
          roleLevel: RoleLevel.BRANCH_MANAGER,
          designation: { roleLevel: { not: RoleLevel.SUPER_ADMIN } },
        },
        {
          roleLevel: null,
          designation: { roleLevel: RoleLevel.BRANCH_MANAGER },
        },
      ],
    },
    {
      OR: [
        { managedBranch: null },
        ...(editingBranchId
          ? [{ managedBranch: { is: { id: editingBranchId } } }]
          : []),
      ],
    },
  ];

  if (trimmed.length > 0) {
    andConditions.push({
      OR: [
        { name: { contains: trimmed, mode: "insensitive" } },
        { employeeId: { contains: trimmed, mode: "insensitive" } },
        { email: { contains: trimmed, mode: "insensitive" } },
      ],
    });
  }

  return { AND: andConditions };
}
