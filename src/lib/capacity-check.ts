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

export interface BatchCapacityCheckInput {
  id: string;
  branchId: string | null;
  productId: string | null;
  startDate: Date;
  endDate: Date;
}

/**
 * Batched version of checkProductCapacityRisk to eliminate N+1 queries on approval queues.
 */
export async function checkProductCapacityRisksBatch(
  requests: BatchCapacityCheckInput[]
): Promise<Map<string, ProductCapacityRiskResult>> {
  const results = new Map<string, ProductCapacityRiskResult>();
  const eligible = requests.filter(
    (r): r is BatchCapacityCheckInput & { branchId: string; productId: string } =>
      Boolean(r.branchId && r.productId)
  );

  if (eligible.length === 0) {
    return results;
  }

  const pairMap = new Map<string, { branchId: string; productId: string }>();
  const productIds = new Set<string>();
  let minStart = eligible[0].startDate;
  let maxEnd = eligible[0].endDate;

  for (const r of eligible) {
    const key = `${r.branchId}::${r.productId}`;
    if (!pairMap.has(key)) {
      pairMap.set(key, { branchId: r.branchId, productId: r.productId });
    }
    productIds.add(r.productId);
    if (r.startDate < minStart) minStart = r.startDate;
    if (r.endDate > maxEnd) maxEnd = r.endDate;
  }

  const pairs = Array.from(pairMap.values());

  const [staffGroups, approvedLeaves, products] = await Promise.all([
    prisma.user.groupBy({
      by: ["branchId", "productId"],
      where: {
        status: "ACTIVE",
        OR: pairs.map((p) => ({ branchId: p.branchId, productId: p.productId })),
      },
      _count: { _all: true },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        startDate: { lte: maxEnd },
        endDate: { gte: minStart },
        user: {
          OR: pairs.map((p) => ({ branchId: p.branchId, productId: p.productId })),
        },
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        user: {
          select: {
            branchId: true,
            productId: true,
          },
        },
      },
    }),
    prisma.product.findMany({
      where: { id: { in: Array.from(productIds) } },
      select: { id: true, name: true },
    }),
  ]);

  const staffCountMap = new Map<string, number>();
  for (const g of staffGroups) {
    if (g.branchId && g.productId) {
      staffCountMap.set(`${g.branchId}::${g.productId}`, g._count._all);
    }
  }

  const productNameMap = new Map<string, string>(
    products.map((p) => [p.id, p.name])
  );

  for (const r of eligible) {
    const key = `${r.branchId}::${r.productId}`;
    const totalProductStaff = staffCountMap.get(key) ?? 0;

    if (totalProductStaff <= 1) {
      results.set(r.id, { hasRisk: false, total: totalProductStaff, onLeave: 0 });
      continue;
    }

    let staffOnLeave = 0;
    for (const l of approvedLeaves) {
      if (
        l.id !== r.id &&
        l.user.branchId === r.branchId &&
        l.user.productId === r.productId &&
        l.startDate <= r.endDate &&
        l.endDate >= r.startDate
      ) {
        staffOnLeave++;
      }
    }

    const productName = productNameMap.get(r.productId) || "Product";
    const isCurrentlyAtRisk = staffOnLeave > 0 && staffOnLeave / totalProductStaff >= 0.5;
    const willBeAtRiskUponApproval = (staffOnLeave + 1) / totalProductStaff >= 0.5;
    const hasRisk = isCurrentlyAtRisk || willBeAtRiskUponApproval;

    const warningCount = staffOnLeave > 0 ? staffOnLeave : 1;
    const warningMessage = `[CAPACITY WARNING] ${warningCount} of ${totalProductStaff} ${productName} officers are absent or scheduled on leave for these dates. Approving may disrupt branch operations.`;

    results.set(r.id, {
      hasRisk,
      total: totalProductStaff,
      onLeave: staffOnLeave,
      productName,
      warningMessage,
    });
  }

  return results;
}
