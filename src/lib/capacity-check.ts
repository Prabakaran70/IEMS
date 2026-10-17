import { prisma } from "@/lib/prisma";

export interface ProductCapacityRiskResult {
  hasRisk: boolean;
  total: number;
  onLeave: number;
  productName?: string;
  warningMessage?: string;
}

/**
 * Checks whether approving a leave request creates an operational understaffing risk
 * for a specific financial product/line of business at a branch.
 */
export async function checkProductCapacityRisk(
  branchId: string,
  productId: string,
  startDate: Date,
  endDate: Date,
  excludeLeaveId?: string
): Promise<ProductCapacityRiskResult> {
  // 1. Total active staff in this branch dedicated to this product
  const totalProductStaff = await prisma.user.count({
    where: {
      branchId,
      productId,
      status: "ACTIVE",
    },
  });

  if (totalProductStaff <= 1) {
    return { hasRisk: false, total: totalProductStaff, onLeave: 0 };
  }

  // 2. Count staff on approved leave for overlapping dates
  const staffOnLeave = await prisma.leaveRequest.count({
    where: {
      status: "APPROVED",
      ...(excludeLeaveId ? { id: { not: excludeLeaveId } } : {}),
      user: {
        branchId,
        productId,
      },
      OR: [
        { startDate: { lte: endDate }, endDate: { gte: startDate } },
      ],
    },
  });

  // Get product name for clear warning banner
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { name: true },
  });
  const productName = product?.name || "Product";

  // Risk triggered if 50% or more of the product's team is absent (or will become absent upon this approval)
  const isCurrentlyAtRisk = staffOnLeave > 0 && (staffOnLeave / totalProductStaff) >= 0.5;
  const willBeAtRiskUponApproval = ((staffOnLeave + 1) / totalProductStaff) >= 0.5;
  const hasRisk = isCurrentlyAtRisk || willBeAtRiskUponApproval;

  const warningCount = staffOnLeave > 0 ? staffOnLeave : 1;
  const warningMessage = `[CAPACITY WARNING] ${warningCount} of ${totalProductStaff} ${productName} officers are absent or scheduled on leave for these dates. Approving may disrupt branch operations.`;

  return {
    hasRisk,
    total: totalProductStaff,
    onLeave: staffOnLeave,
    productName,
    warningMessage,
  };
}
