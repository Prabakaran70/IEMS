"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

function safeRevalidate(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // In scripts/cli, static store is absent; safe no-op
  }
}
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  AssetCategory,
  AssetStatus,
  AssetLocationType,
  RoleLevel,
} from "@prisma/client";
import {
  canAccessAssetModule,
  canManageITAssets,
  canManageStockInwarding,
} from "@/lib/rbac";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

async function getAuthorizedSession() {
  if (process.env.TEST_USER_ID) {
    const user = await prisma.user.findUnique({
      where: { id: process.env.TEST_USER_ID },
      include: { designation: true, appRole: true },
    });
    if (user) {
      return {
        session: {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            employeeId: user.employeeId,
            roleLevel:
              user.designation.roleLevel === RoleLevel.SUPER_ADMIN ||
                user.roleLevel === RoleLevel.SUPER_ADMIN
                ? RoleLevel.SUPER_ADMIN
                : (user.roleLevel ?? user.designation.roleLevel),
            designationTitle: user.designation.title,
            appRoleName: user.appRole?.name || null,
            branchId: user.branchId,
            clusterId: null,
            productId: null,
          },
        },
        error: null,
      };
    }
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { session: null, error: "Unauthorized: Active session required" };
  }
  if (!canAccessAssetModule(session.user)) {
    return {
      session: null,
      error: "Unauthorized: Access to IT Asset & Stock Management is restricted for your role",
    };
  }
  return { session, error: null };
}

// Helper: Log audit action
async function logAudit(
  performedById: string,
  entityType: string,
  entityId: string,
  action: string,
  details?: string,
  beforeValue?: unknown,
  afterValue?: unknown
) {
  try {
    await prisma.assetAuditLog.create({
      data: {
        entityType,
        entityId,
        action,
        performedById,
        details: details || null,
        beforeValue: beforeValue ? JSON.stringify(beforeValue) : null,
        afterValue: afterValue ? JSON.stringify(afterValue) : null,
      },
    });
  } catch (err) {
    console.error("Audit log error:", err);
  }
}

// -------------------------------------------------------------
// 1. DASHBOARD METRICS & VISUALIZATIONS
// -------------------------------------------------------------
export async function getITAssetStockDashboardMetricsAction(): Promise<
  ActionResponse<{
    summary: {
      totalAssets: number;
      assignedAssets: number;
      availableAssets: number;
      maintenanceAssets: number;
      totalStockItems: number;
      totalStockUnits: number;
      lowStockItemsCount: number;
      damagedOrRetiredAssets: number;
      pendingReceipts: number;
      overdueMaintenance: number;
      outstandingReturns: number;
    };
    categoryDistribution: { category: string; count: number }[];
    departmentDistribution: { department: string; count: number }[];
    statusDistribution: { status: string; count: number }[];
    lowStockList: {
      id: string;
      name: string;
      sku: string;
      category: string;
      currentStock: number;
      minimumStock: number;
      reorderLevel: number;
      uom: string;
    }[];
    recentAssignments: {
      id: string;
      assetName: string;
      assetCode: string;
      employeeName: string;
      allocatedAt: Date;
      condition: string | null;
    }[];
    recentReceipts: {
      id: string;
      receiptNumber: string;
      vendor: string;
      totalAmount: number;
      receiptDate: Date;
      itemCount: number;
      status: string;
    }[];
    maintenanceActivities: {
      id: string;
      maintenanceCode: string;
      assetName: string;
      assetCode: string;
      problemDescription: string;
      status: string;
      reportedDate: Date;
    }[];
    recentStockMovements: {
      id: string;
      type: string;
      itemName: string;
      sku: string;
      quantity: number;
      balanceAfter: number;
      performedByName: string;
      createdAt: Date;
      reason: string | null;
    }[];
    activeAlerts: {
      id: string;
      type: string;
      severity: string;
      title: string;
      message: string;
      createdAt: Date;
      stockItemId: string | null;
      assetId: string | null;
    }[];
    activeAlertsCount: number;
  }>
> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    const now = new Date();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // 1. Asset Counts & Status Breakdown
    const [
      totalAssets,
      assignedAssets,
      availableAssets,
      maintenanceAssets,
      damagedAssets,
      retiredAssets,
      stockItems,
      alertsCount,
      pendingReceipts,
      overdueMaintenance,
      outstandingReturns,
      activeAlertsRaw,
    ] = await Promise.all([
      prisma.asset.count(),
      prisma.asset.count({ where: { status: AssetStatus.ASSIGNED } }),
      prisma.asset.count({ where: { status: AssetStatus.AVAILABLE } }),
      prisma.asset.count({ where: { status: AssetStatus.UNDER_MAINTENANCE } }),
      prisma.asset.count({ where: { status: AssetStatus.DAMAGED } }),
      prisma.asset.count({ where: { status: AssetStatus.RETIRED } }),
      prisma.stockItem.findMany({
        select: {
          id: true,
          name: true,
          sku: true,
          category: true,
          currentStock: true,
          minimumStock: true,
          reorderLevel: true,
          uom: true,
        },
      }),
      prisma.stockAlert.count({ where: { isResolved: false } }),
      prisma.stockReceipt.count({ where: { status: "DRAFT" } }),
      prisma.assetMaintenance.count({
        where: {
          status: { in: ["REPORTED", "PENDING", "IN_PROGRESS", "WAITING_PARTS"] },
          reportedDate: { lte: sevenDaysAgo },
        },
      }),
      prisma.assetAllocation.count({
        where: {
          returnedAt: null,
          expectedReturnDate: { lte: now },
        },
      }),
      prisma.stockAlert.findMany({
        where: { isResolved: false },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    const totalStockUnits = stockItems.reduce(
      (sum, item) => sum + item.currentStock,
      0
    );
    const lowStockList = stockItems.filter(
      (item) => item.currentStock <= item.minimumStock
    );

    // 2. Category Distribution
    const categoryGroups = await prisma.asset.groupBy({
      by: ["category"],
      _count: { id: true },
    });
    const categoryDistribution = categoryGroups.map((g) => ({
      category: g.category,
      count: g._count.id,
    }));

    // 3. Department Distribution
    const assetsWithDepts = await prisma.asset.findMany({
      where: { departmentId: { not: null } },
      select: {
        department: { select: { name: true } },
      },
    });
    const deptCountMap = new Map<string, number>();
    for (const a of assetsWithDepts) {
      const dName = a.department?.name || "General";
      deptCountMap.set(dName, (deptCountMap.get(dName) || 0) + 1);
    }
    const departmentDistribution = Array.from(deptCountMap.entries()).map(
      ([department, count]) => ({ department, count })
    );

    // 4. Status Distribution
    const statusGroups = await prisma.asset.groupBy({
      by: ["status"],
      _count: { id: true },
    });
    const statusDistribution = statusGroups.map((g) => ({
      status: g.status,
      count: g._count.id,
    }));

    // 5. Recent Assignments
    const recentAllocations = await prisma.assetAllocation.findMany({
      take: 5,
      orderBy: { allocatedAt: "desc" },
      include: {
        asset: { select: { name: true, assetCode: true } },
        user: { select: { name: true } },
      },
    });
    const recentAssignments = recentAllocations.map((a) => ({
      id: a.id,
      assetName: a.asset.name,
      assetCode: a.asset.assetCode,
      employeeName: a.user.name,
      allocatedAt: a.allocatedAt,
      condition: a.conditionOnIssue,
    }));

    // 6. Recent Stock Receipts
    const receiptsRaw = await prisma.stockReceipt.findMany({
      take: 5,
      orderBy: { receiptDate: "desc" },
      include: {
        _count: { select: { lines: true } },
      },
    });
    const recentReceipts = receiptsRaw.map((r) => ({
      id: r.id,
      receiptNumber: r.receiptNumber,
      vendor: r.vendor,
      totalAmount: r.totalAmount,
      receiptDate: r.receiptDate,
      itemCount: r._count.lines,
      status: r.status,
    }));

    // 7. Maintenance Activities
    const maintenancesRaw = await prisma.assetMaintenance.findMany({
      take: 5,
      orderBy: { reportedDate: "desc" },
      include: {
        asset: { select: { name: true, assetCode: true } },
      },
    });
    const maintenanceActivities = maintenancesRaw.map((m) => ({
      id: m.id,
      maintenanceCode: m.maintenanceCode,
      assetName: m.asset.name,
      assetCode: m.asset.assetCode,
      problemDescription: m.problemDescription,
      status: m.status,
      reportedDate: m.reportedDate,
    }));

    // 8. Recent Stock Movements
    const movementsRaw = await prisma.stockMovement.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        stockItem: { select: { name: true, sku: true } },
        performedBy: { select: { name: true } },
      },
    });
    const recentStockMovements = movementsRaw.map((m) => ({
      id: m.id,
      type: m.type,
      itemName: m.stockItem.name,
      sku: m.stockItem.sku,
      quantity: m.quantity,
      balanceAfter: m.balanceAfter,
      performedByName: m.performedBy.name,
      createdAt: m.createdAt,
      reason: m.reason,
    }));

    return {
      success: true,
      data: {
        summary: {
          totalAssets,
          assignedAssets,
          availableAssets,
          maintenanceAssets,
          totalStockItems: stockItems.length,
          totalStockUnits,
          lowStockItemsCount: lowStockList.length,
          damagedOrRetiredAssets: damagedAssets + retiredAssets,
          pendingReceipts,
          overdueMaintenance,
          outstandingReturns,
        },
        categoryDistribution,
        departmentDistribution,
        statusDistribution,
        lowStockList,
        recentAssignments,
        recentReceipts,
        maintenanceActivities,
        recentStockMovements,
        activeAlerts: activeAlertsRaw,
        activeAlertsCount: alertsCount,
      },
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to load dashboard metrics";
    return { success: false, error: errorMsg };
  }
}

// -------------------------------------------------------------
// 2. ASSET REGISTER (INDIVIDUALLY TRACKED ASSETS)
// -------------------------------------------------------------
const createAssetSchema = z.object({
  name: z.string().min(2, "Asset name is required").max(100),
  category: z.nativeEnum(AssetCategory),
  brand: z.string().optional(),
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  barcode: z.string().optional(),
  purchaseCost: z.coerce.number().min(0).optional(),
  vendor: z.string().optional(),
  invoiceNumber: z.string().optional(),
  purchaseDate: z.string().optional(),
  warrantyStart: z.string().optional(),
  warrantyExpiry: z.string().optional(),
  locationType: z.nativeEnum(AssetLocationType).default(AssetLocationType.HEAD_OFFICE),
  locationName: z.string().optional(),
  branchId: z.string().optional(),
  departmentId: z.string().optional(),
  condition: z.string().default("GOOD"),
  status: z.nativeEnum(AssetStatus).default(AssetStatus.AVAILABLE),
  specifications: z.string().optional(),
  notes: z.string().optional(),
});

export async function createAssetAction(
  formData: unknown
): Promise<ActionResponse<{ id: string; assetCode: string }>> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  if (!canManageITAssets(session.user)) {
    return {
      success: false,
      error: "Unauthorized: Registering assets requires 'Register & Manage Assets' permission",
    };
  }

  const parsed = createAssetSchema.safeParse(formData);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach((e) => {
      fieldErrors[e.path[0]] = e.message;
    });
    return { success: false, error: "Validation failed", fieldErrors };
  }

  const data = parsed.data;

  // Check unique serial number if provided
  if (data.serialNumber && data.serialNumber.trim() !== "") {
    const existing = await prisma.asset.findFirst({
      where: { serialNumber: data.serialNumber.trim() },
    });
    if (existing) {
      return {
        success: false,
        error: `An asset with Serial Number "${data.serialNumber}" already exists (${existing.assetCode}).`,
      };
    }
  }

  try {
    // Generate unique Asset Code (APX-LOC-CAT-001)
    const catPrefix = data.category.slice(0, 3).toUpperCase();
    const locPrefix = data.locationType.slice(0, 2).toUpperCase();
    const count = await prisma.asset.count();
    const assetCode = `APX-${locPrefix}-${catPrefix}-${String(count + 1).padStart(4, "0")}`;

    const newAsset = await prisma.asset.create({
      data: {
        assetCode,
        name: data.name,
        category: data.category,
        brand: data.brand || null,
        model: data.model || null,
        serialNumber: data.serialNumber?.trim() || null,
        barcode: data.barcode || null,
        purchaseCost: data.purchaseCost || 0,
        vendor: data.vendor || null,
        invoiceNumber: data.invoiceNumber || null,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : new Date(),
        warrantyStart: data.warrantyStart ? new Date(data.warrantyStart) : null,
        warrantyExpiry: data.warrantyExpiry ? new Date(data.warrantyExpiry) : null,
        locationType: data.locationType,
        locationName: data.locationName || null,
        branchId: data.branchId || null,
        departmentId: data.departmentId || null,
        condition: data.condition,
        status: data.status,
        specifications: data.specifications || null,
        notes: data.notes || null,
        createdById: session.user.id,
      },
    });

    await logAudit(
      session.user.id,
      "ASSET",
      newAsset.id,
      "CREATE",
      `Created asset ${newAsset.assetCode} (${newAsset.name})`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/register");
    safeRevalidate("/assets/inventory");

    return { success: true, data: { id: newAsset.id, assetCode: newAsset.assetCode } };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to create asset";
    return { success: false, error: errorMsg };
  }
}

export async function updateAssetAction(
  id: string,
  formData: unknown
): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  const parsed = createAssetSchema.partial().safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Validation failed" };
  }

  const data = parsed.data;

  try {
    const existing = await prisma.asset.findUnique({ where: { id } });
    if (!existing) return { success: false, error: "Asset not found" };

    if (data.serialNumber && data.serialNumber.trim() !== existing.serialNumber) {
      const duplicate = await prisma.asset.findFirst({
        where: { serialNumber: data.serialNumber.trim(), id: { not: id } },
      });
      if (duplicate) {
        return {
          success: false,
          error: `An asset with Serial Number "${data.serialNumber}" already exists (${duplicate.assetCode}).`,
        };
      }
    }

    const updated = await prisma.asset.update({
      where: { id },
      data: {
        name: data.name !== undefined ? data.name : existing.name,
        category: data.category !== undefined ? data.category : existing.category,
        brand: data.brand !== undefined ? data.brand : existing.brand,
        model: data.model !== undefined ? data.model : existing.model,
        serialNumber: data.serialNumber !== undefined ? data.serialNumber : existing.serialNumber,
        barcode: data.barcode !== undefined ? data.barcode : existing.barcode,
        purchaseCost: data.purchaseCost !== undefined ? data.purchaseCost : existing.purchaseCost,
        vendor: data.vendor !== undefined ? data.vendor : existing.vendor,
        invoiceNumber: data.invoiceNumber !== undefined ? data.invoiceNumber : existing.invoiceNumber,
        warrantyStart: data.warrantyStart ? new Date(data.warrantyStart) : existing.warrantyStart,
        warrantyExpiry: data.warrantyExpiry ? new Date(data.warrantyExpiry) : existing.warrantyExpiry,
        locationType: data.locationType !== undefined ? data.locationType : existing.locationType,
        locationName: data.locationName !== undefined ? data.locationName : existing.locationName,
        branchId: data.branchId !== undefined ? data.branchId : existing.branchId,
        departmentId: data.departmentId !== undefined ? data.departmentId : existing.departmentId,
        condition: data.condition !== undefined ? data.condition : existing.condition,
        status: data.status !== undefined ? data.status : existing.status,
        specifications: data.specifications !== undefined ? data.specifications : existing.specifications,
        notes: data.notes !== undefined ? data.notes : existing.notes,
      },
    });

    await logAudit(
      session.user.id,
      "ASSET",
      id,
      "UPDATE",
      `Updated asset ${updated.assetCode}`,
      existing,
      updated
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/register");
    safeRevalidate("/assets/inventory");

    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to update asset";
    return { success: false, error: errorMsg };
  }
}

export async function retireAssetAction(
  id: string,
  reason: string,
  notes?: string
): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset) return { success: false, error: "Asset not found" };

    if (asset.status === AssetStatus.ASSIGNED) {
      return {
        success: false,
        error: "Cannot retire an asset that is currently assigned. Please return the asset first.",
      };
    }

    const updated = await prisma.asset.update({
      where: { id },
      data: {
        status: AssetStatus.RETIRED,
        notes: notes ? `${asset.notes || ""}\n[RETIRED: ${reason}] ${notes}` : `${asset.notes || ""}\n[RETIRED: ${reason}]`,
      },
    });

    await logAudit(
      session.user.id,
      "ASSET",
      id,
      "RETIRED",
      `Retired asset ${updated.assetCode}. Reason: ${reason}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/register");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to retire asset";
    return { success: false, error: errorMsg };
  }
}

export async function getAssetDetailsAction(id: string): Promise<ActionResponse<unknown>> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true, employeeId: true, email: true } },
        createdBy: { select: { id: true, name: true } },
        allocations: {
          include: {
            user: { select: { id: true, name: true, employeeId: true } },
            allocatedBy: { select: { id: true, name: true } },
            returnReceivedBy: { select: { id: true, name: true } },
          },
          orderBy: { allocatedAt: "desc" },
        },
        maintenances: {
          include: {
            reportedBy: { select: { id: true, name: true } },
          },
          orderBy: { reportedDate: "desc" },
        },
        movements: {
          include: {
            movedBy: { select: { id: true, name: true } },
            receivedBy: { select: { id: true, name: true } },
          },
          orderBy: { dispatchDate: "desc" },
        },
      },
    });

    if (!asset) return { success: false, error: "Asset not found" };
    return { success: true, data: asset };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to get asset details";
    return { success: false, error: errorMsg };
  }
}

// -------------------------------------------------------------
// 3. STOCK INVENTORY (QUANTITY-BASED BULK/CONSUMABLES)
// -------------------------------------------------------------
const createStockItemSchema = z.object({
  name: z.string().min(2, "Item name is required").max(100),
  sku: z.string().min(2, "SKU is required").max(50),
  category: z.string().min(2, "Category is required"),
  description: z.string().optional(),
  uom: z.string().default("PCS"),
  currentStock: z.coerce.number().int().min(0).default(0),
  minimumStock: z.coerce.number().int().min(0).default(5),
  reorderLevel: z.coerce.number().int().min(0).default(10),
  maxStock: z.coerce.number().int().min(0).optional(),
  storageLocation: z.string().optional(),
  vendor: z.string().optional(),
  purchaseCost: z.coerce.number().min(0).optional(),
  status: z.string().default("ACTIVE"),
  branchId: z.string().optional(),
});

export async function createStockItemAction(
  formData: unknown
): Promise<ActionResponse<{ id: string }>> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  if (!canManageStockInwarding(session.user)) {
    return {
      success: false,
      error: "Unauthorized: Managing stock items requires 'Stock Inventory & Inwarding' permission",
    };
  }

  const parsed = createStockItemSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Validation failed" };
  }

  const data = parsed.data;

  try {
    const existing = await prisma.stockItem.findUnique({
      where: { sku: data.sku.trim() },
    });
    if (existing) {
      return { success: false, error: `SKU "${data.sku}" already exists.` };
    }

    const item = await prisma.stockItem.create({
      data: {
        name: data.name,
        sku: data.sku.trim().toUpperCase(),
        category: data.category.toUpperCase(),
        description: data.description || null,
        uom: data.uom,
        currentStock: data.currentStock,
        reservedQuantity: 0,
        availableQuantity: data.currentStock,
        minimumStock: data.minimumStock,
        reorderLevel: data.reorderLevel,
        maxStock: data.maxStock || 100,
        storageLocation: data.storageLocation || null,
        vendor: data.vendor || null,
        purchaseCost: data.purchaseCost || 0,
        status: data.status,
        branchId: data.branchId || null,
      },
    });

    if (data.currentStock > 0) {
      await prisma.stockMovement.create({
        data: {
          stockItemId: item.id,
          type: "RECEIPT",
          quantity: data.currentStock,
          balanceAfter: data.currentStock,
          performedById: session.user.id,
          reason: "Initial Stock Setup",
        },
      });
    }

    await logAudit(
      session.user.id,
      "STOCK_ITEM",
      item.id,
      "CREATE",
      `Created stock item ${item.name} (${item.sku}) with ${item.currentStock} ${item.uom}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/stock");
    return { success: true, data: { id: item.id } };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to create stock item";
    return { success: false, error: errorMsg };
  }
}

export async function adjustStockItemAction(
  id: string,
  delta: number,
  reason: string,
  notes?: string
): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  if (delta === 0) return { success: false, error: "Adjustment cannot be zero" };
  if (!reason || reason.trim() === "") {
    return { success: false, error: "Adjustment reason is mandatory" };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findUnique({ where: { id } });
      if (!item) throw new Error("Stock item not found");

      const newCurrent = item.currentStock + delta;
      if (newCurrent < 0) {
        throw new Error(
          `Cannot reduce stock by ${Math.abs(delta)}. Current balance is ${item.currentStock}.`
        );
      }

      const newAvailable = Math.max(0, newCurrent - item.reservedQuantity);

      const updated = await tx.stockItem.update({
        where: { id },
        data: {
          currentStock: newCurrent,
          availableQuantity: newAvailable,
        },
      });

      await tx.stockMovement.create({
        data: {
          stockItemId: id,
          type: "ADJUSTMENT",
          quantity: delta,
          balanceAfter: newCurrent,
          performedById: session.user.id,
          referenceType: "ADJUSTMENT",
          reason,
          notes: notes || null,
        },
      });

      // Low stock alert check
      if (newAvailable <= updated.minimumStock) {
        await tx.stockAlert.create({
          data: {
            type: "LOW_STOCK",
            severity: newAvailable === 0 ? "CRITICAL" : "WARNING",
            title: `Low Stock: ${updated.name}`,
            message: `Current available stock for ${updated.name} (${updated.sku}) is ${newAvailable} ${updated.uom}, which is at or below the minimum threshold of ${updated.minimumStock}.`,
            stockItemId: updated.id,
          },
        });
      }

      return updated;
    });

    await logAudit(
      session.user.id,
      "STOCK_ITEM",
      id,
      "ADJUSTED",
      `Adjusted stock by ${delta > 0 ? `+${delta}` : delta}. Reason: ${reason}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/stock");
    safeRevalidate("/assets/movements");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to adjust stock";
    return { success: false, error: errorMsg };
  }
}

export async function recordDamagedStockAction(
  id: string,
  quantity: number,
  reason: string,
  notes?: string
): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  if (quantity <= 0) return { success: false, error: "Quantity must be greater than zero" };

  try {
    await prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findUnique({ where: { id } });
      if (!item) throw new Error("Stock item not found");

      if (item.availableQuantity < quantity) {
        throw new Error(
          `Insufficient available stock (${item.availableQuantity} ${item.uom}) to mark ${quantity} as damaged.`
        );
      }

      const newCurrent = item.currentStock - quantity;
      const newAvailable = Math.max(0, newCurrent - item.reservedQuantity);

      await tx.stockItem.update({
        where: { id },
        data: {
          currentStock: newCurrent,
          availableQuantity: newAvailable,
        },
      });

      await tx.stockMovement.create({
        data: {
          stockItemId: id,
          type: "DAMAGE",
          quantity: -quantity,
          balanceAfter: newCurrent,
          performedById: session.user.id,
          reason,
          notes: notes || "Equipment Damaged / Written Off",
        },
      });
    });

    await logAudit(
      session.user.id,
      "STOCK_ITEM",
      id,
      "DAMAGED",
      `Marked ${quantity} units as damaged. Reason: ${reason}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/stock");
    safeRevalidate("/assets/movements");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to record damaged stock";
    return { success: false, error: errorMsg };
  }
}

// -------------------------------------------------------------
// 4. STOCK RECEIPTS (PROCUREMENT INWARD)
// -------------------------------------------------------------
const stockReceiptSchema = z.object({
  vendor: z.string().min(2, "Vendor name is required"),
  purchaseOrderRef: z.string().optional(),
  invoiceNumber: z.string().optional(),
  storageLocation: z.string().optional(),
  receivedCondition: z.string().default("GOOD"),
  notes: z.string().optional(),
  lines: z
    .array(
      z.object({
        stockItemId: z.string().min(1, "Item selection is required"),
        quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
        unitCost: z.coerce.number().min(0).default(0),
        receivedCondition: z.string().default("GOOD"),
        storageLocation: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .min(1, "At least one item must be added to the receipt"),
});

export async function createStockReceiptAction(
  formData: unknown
): Promise<ActionResponse<{ receiptId: string; receiptNumber: string }>> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  const parsed = stockReceiptSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Validation failed" };
  }

  const data = parsed.data;

  try {
    const totalCount = await prisma.stockReceipt.count();
    const receiptNumber = `REC-${new Date().getFullYear()}-${String(totalCount + 1).padStart(4, "0")}`;

    const totalAmount = data.lines.reduce(
      (sum, l) => sum + l.quantity * l.unitCost,
      0
    );

    const receipt = await prisma.stockReceipt.create({
      data: {
        receiptNumber,
        vendor: data.vendor,
        purchaseOrderRef: data.purchaseOrderRef || null,
        invoiceNumber: data.invoiceNumber || null,
        totalAmount,
        storageLocation: data.storageLocation || null,
        receivedById: session.user.id,
        receivedCondition: data.receivedCondition,
        notes: data.notes || null,
        status: "DRAFT",
        lines: {
          create: data.lines.map((l) => ({
            stockItemId: l.stockItemId,
            quantity: l.quantity,
            unitCost: l.unitCost,
            totalCost: l.quantity * l.unitCost,
            receivedCondition: l.receivedCondition,
            storageLocation: l.storageLocation || null,
            notes: l.notes || null,
          })),
        },
      },
    });

    await logAudit(
      session.user.id,
      "RECEIPT",
      receipt.id,
      "CREATE",
      `Created draft stock receipt ${receipt.receiptNumber} with ${data.lines.length} items from ${data.vendor}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/receipts");
    return { success: true, data: { receiptId: receipt.id, receiptNumber: receipt.receiptNumber } };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to create stock receipt";
    return { success: false, error: errorMsg };
  }
}

export async function confirmStockReceiptAction(
  receiptId: string
): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    await prisma.$transaction(async (tx) => {
      const receipt = await tx.stockReceipt.findUnique({
        where: { id: receiptId },
        include: { lines: true },
      });

      if (!receipt) throw new Error("Receipt not found");
      if (receipt.status === "CONFIRMED") {
        throw new Error("Receipt has already been confirmed");
      }
      if (receipt.status === "CANCELLED") {
        throw new Error("Cannot confirm a cancelled receipt");
      }

      // Atomically update inventory quantities and record movements
      for (const line of receipt.lines) {
        const item = await tx.stockItem.findUnique({
          where: { id: line.stockItemId },
        });
        if (!item) throw new Error(`Stock item ${line.stockItemId} not found`);

        const isDamagedOrRejected =
          line.receivedCondition === "DAMAGED" ||
          line.receivedCondition === "REJECTED";
        const newCurrent = item.currentStock + line.quantity;
        const newAvailable =
          item.availableQuantity + (isDamagedOrRejected ? 0 : line.quantity);

        await tx.stockItem.update({
          where: { id: line.stockItemId },
          data: {
            currentStock: newCurrent,
            availableQuantity: newAvailable,
            purchaseCost: line.unitCost > 0 ? line.unitCost : item.purchaseCost,
          },
        });

        await tx.stockMovement.create({
          data: {
            stockItemId: line.stockItemId,
            type: isDamagedOrRejected ? "DAMAGE" : "RECEIPT",
            quantity: line.quantity,
            balanceAfter: newCurrent,
            fromLocation: receipt.vendor,
            toLocation: line.storageLocation || receipt.storageLocation || "IT Warehouse",
            performedById: session.user.id,
            referenceType: "RECEIPT",
            referenceId: receipt.receiptNumber,
            reason: `Purchase Receipt ${receipt.receiptNumber}${isDamagedOrRejected ? ` (${line.receivedCondition})` : ""}`,
          },
        });

        // Resolve any active low stock alerts if item is now healthy
        if (newAvailable > item.minimumStock) {
          await tx.stockAlert.updateMany({
            where: {
              stockItemId: line.stockItemId,
              type: "LOW_STOCK",
              isResolved: false,
            },
            data: {
              isResolved: true,
              resolvedAt: new Date(),
            },
          });
        }
      }

      await tx.stockReceipt.update({
        where: { id: receiptId },
        data: { status: "CONFIRMED" },
      });
    });

    await logAudit(
      session.user.id,
      "RECEIPT",
      receiptId,
      "RECEIPT_CONFIRMED",
      `Confirmed receipt ${receiptId} and updated stock balances.`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/inventory");
    safeRevalidate("/assets/stock");
    safeRevalidate("/assets/receipts");
    safeRevalidate("/assets/movements");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to confirm stock receipt";
    return { success: false, error: errorMsg };
  }
}

// -------------------------------------------------------------
// 5. ASSET ASSIGNMENT & EMPLOYEE RETURNS
// -------------------------------------------------------------
const assignAssetSchema = z.object({
  assetId: z.string().min(1, "Asset selection is required"),
  userId: z.string().min(1, "Employee selection is required"),
  expectedReturnDate: z.string().optional(),
  conditionOnIssue: z.string().default("GOOD"),
  accessories: z.string().optional(),
  handoverNotes: z.string().optional(),
});

export async function assignAssetAction(
  formData: unknown
): Promise<ActionResponse<{ allocationId: string }>> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  const parsed = assignAssetSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Validation failed" };
  }

  const data = parsed.data;

  try {
    const allocation = await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.findUnique({
        where: { id: data.assetId },
      });
      if (!asset) throw new Error("Asset not found");

      if (asset.status !== AssetStatus.AVAILABLE) {
        throw new Error(
          `Asset ${asset.assetCode} cannot be assigned because its current status is "${asset.status}". Only AVAILABLE assets can be assigned.`
        );
      }

      const targetUser = await tx.user.findUnique({
        where: { id: data.userId },
        select: { id: true, name: true, employeeId: true },
      });
      if (!targetUser) throw new Error("Employee not found");

      // Update asset status and custodian
      await tx.asset.update({
        where: { id: data.assetId },
        data: {
          status: AssetStatus.ASSIGNED,
          assignedToId: targetUser.id,
          assignedAt: new Date(),
        },
      });

      // Create allocation record
      const alloc = await tx.assetAllocation.create({
        data: {
          assetId: data.assetId,
          userId: targetUser.id,
          allocatedById: session.user.id,
          allocatedAt: new Date(),
          expectedReturnDate: data.expectedReturnDate
            ? new Date(data.expectedReturnDate)
            : null,
          conditionOnIssue: data.conditionOnIssue,
          accessories: data.accessories || null,
          handoverNotes: data.handoverNotes || null,
        },
      });

      return alloc;
    });

    await logAudit(
      session.user.id,
      "ASSIGNMENT",
      allocation.id,
      "ISSUED",
      `Assigned asset ${data.assetId} to employee ${data.userId}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/register");
    safeRevalidate("/assets/assignments");
    return { success: true, data: { allocationId: allocation.id } };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to assign asset";
    return { success: false, error: errorMsg };
  }
}

const returnAssetSchema = z.object({
  allocationId: z.string().min(1, "Allocation is required"),
  returnDate: z.string().optional(),
  conditionOnReturn: z.string().default("GOOD"),
  inspectionNotes: z.string().optional(),
  damageNotes: z.string().optional(),
  isRepairRequired: z.boolean().default(false),
  finalStatus: z.nativeEnum(AssetStatus).default(AssetStatus.AVAILABLE),
});

export async function returnAssetRecordAction(
  formData: unknown
): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  const parsed = returnAssetSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Validation failed" };
  }

  const data = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      const allocation = await tx.assetAllocation.findUnique({
        where: { id: data.allocationId },
        include: { asset: true, user: true },
      });
      if (!allocation) throw new Error("Allocation record not found");
      if (allocation.returnedAt) throw new Error("This asset was already returned");

      const returnTime = data.returnDate ? new Date(data.returnDate) : new Date();

      // Determine final asset status
      let nextStatus = data.finalStatus;
      if (data.isRepairRequired && nextStatus === AssetStatus.AVAILABLE) {
        nextStatus = AssetStatus.UNDER_MAINTENANCE;
      }

      // Update allocation record
      await tx.assetAllocation.update({
        where: { id: data.allocationId },
        data: {
          returnedAt: returnTime,
          conditionOnReturn: data.conditionOnReturn,
          inspectionNotes: data.inspectionNotes || null,
          damageNotes: data.damageNotes || null,
          isRepairRequired: data.isRepairRequired,
          returnReceivedById: session.user.id,
        },
      });

      // Update asset record
      await tx.asset.update({
        where: { id: allocation.assetId },
        data: {
          status: nextStatus,
          condition: data.conditionOnReturn,
          assignedToId: null,
          assignedAt: null,
        },
      });

      // If repair required, auto-create a maintenance ticket
      if (data.isRepairRequired) {
        const count = await tx.assetMaintenance.count();
        const maintenanceCode = `MNT-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`;
        await tx.assetMaintenance.create({
          data: {
            maintenanceCode,
            assetId: allocation.assetId,
            problemDescription: `Reported upon employee return: ${data.damageNotes || data.inspectionNotes || "Damage inspection required"}`,
            reportedById: session.user.id,
            status: "REPORTED",
          },
        });
      }
    });

    await logAudit(
      session.user.id,
      "ASSIGNMENT",
      data.allocationId,
      "RETURNED",
      `Processed asset return for allocation ${data.allocationId}. Condition: ${data.conditionOnReturn}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/register");
    safeRevalidate("/assets/assignments");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to return asset";
    return { success: false, error: errorMsg };
  }
}

// Consumable Stock Issue to Employee
const issueStockSchema = z.object({
  stockItemId: z.string().min(1, "Item selection is required"),
  userId: z.string().min(1, "Employee selection is required"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  purpose: z.string().optional(),
  expectedReturnDate: z.string().optional(),
  notes: z.string().optional(),
});

export async function issueStockConsumableAction(
  formData: unknown
): Promise<ActionResponse<{ assignmentId: string }>> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  const parsed = issueStockSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Validation failed" };
  }

  const data = parsed.data;

  try {
    const assignment = await prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findUnique({
        where: { id: data.stockItemId },
      });
      if (!item) throw new Error("Stock item not found");

      if (item.availableQuantity < data.quantity) {
        throw new Error(
          `Insufficient stock available. Requested ${data.quantity} ${item.uom}, but only ${item.availableQuantity} ${item.uom} are available.`
        );
      }

      const newCurrent = item.currentStock - data.quantity;
      const newAvailable = item.availableQuantity - data.quantity;

      const updated = await tx.stockItem.update({
        where: { id: data.stockItemId },
        data: {
          currentStock: newCurrent,
          availableQuantity: newAvailable,
        },
      });

      const assign = await tx.stockAssignment.create({
        data: {
          stockItemId: data.stockItemId,
          userId: data.userId,
          issuedById: session.user.id,
          quantity: data.quantity,
          purpose: data.purpose || "Employee Work Requisition",
          expectedReturnDate: data.expectedReturnDate
            ? new Date(data.expectedReturnDate)
            : null,
          notes: data.notes || null,
          status: "ISSUED",
        },
      });

      await tx.stockMovement.create({
        data: {
          stockItemId: data.stockItemId,
          type: "ISSUE",
          quantity: -data.quantity,
          balanceAfter: newCurrent,
          performedById: session.user.id,
          referenceType: "ASSIGNMENT",
          referenceId: assign.id,
          reason: `Issued to Employee: ${data.purpose || "Requisition"}`,
        },
      });

      // Low stock check
      if (newAvailable <= updated.minimumStock) {
        await tx.stockAlert.create({
          data: {
            type: "LOW_STOCK",
            severity: newAvailable === 0 ? "CRITICAL" : "WARNING",
            title: `Low Stock: ${updated.name}`,
            message: `Current stock for ${updated.name} dropped to ${newAvailable} ${updated.uom} (Min threshold: ${updated.minimumStock}).`,
            stockItemId: updated.id,
          },
        });
      }

      return assign;
    });

    await logAudit(
      session.user.id,
      "STOCK_ITEM",
      data.stockItemId,
      "ISSUED",
      `Issued ${data.quantity} units to employee ${data.userId}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/stock");
    safeRevalidate("/assets/assignments");
    safeRevalidate("/assets/movements");
    return { success: true, data: { assignmentId: assignment.id } };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to issue consumable";
    return { success: false, error: errorMsg };
  }
}

export async function returnStockConsumableAction(
  assignmentId: string,
  returnedQuantity: number,
  notes?: string
): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  if (returnedQuantity <= 0) {
    return { success: false, error: "Returned quantity must be greater than zero" };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const assignment = await tx.stockAssignment.findUnique({
        where: { id: assignmentId },
        include: { stockItem: true },
      });
      if (!assignment) throw new Error("Stock assignment not found");

      const remainingIssued =
        assignment.quantity - assignment.returnedQuantity;
      if (returnedQuantity > remainingIssued) {
        throw new Error(
          `Cannot return ${returnedQuantity} units. Only ${remainingIssued} unreturned units remain for this assignment.`
        );
      }

      const totalReturned = assignment.returnedQuantity + returnedQuantity;
      const isFullyReturned = totalReturned >= assignment.quantity;

      await tx.stockAssignment.update({
        where: { id: assignmentId },
        data: {
          returnedQuantity: totalReturned,
          status: isFullyReturned ? "RETURNED" : "PARTIALLY_RETURNED",
          returnedAt: new Date(),
          notes: notes
            ? `${assignment.notes || ""}\nReturned ${returnedQuantity} on ${new Date().toLocaleDateString()}: ${notes}`
            : assignment.notes,
        },
      });

      const newCurrent = assignment.stockItem.currentStock + returnedQuantity;
      const newAvailable = assignment.stockItem.availableQuantity + returnedQuantity;

      await tx.stockItem.update({
        where: { id: assignment.stockItemId },
        data: {
          currentStock: newCurrent,
          availableQuantity: newAvailable,
        },
      });

      await tx.stockMovement.create({
        data: {
          stockItemId: assignment.stockItemId,
          type: "RETURN",
          quantity: returnedQuantity,
          balanceAfter: newCurrent,
          performedById: session.user.id,
          referenceType: "RETURN",
          referenceId: assignmentId,
          reason: `Returned by Employee: ${notes || "Surplus returned in good condition"}`,
        },
      });
    });

    await logAudit(
      session.user.id,
      "ASSIGNMENT",
      assignmentId,
      "RETURNED",
      `Recorded return of ${returnedQuantity} consumable units`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/stock");
    safeRevalidate("/assets/assignments");
    safeRevalidate("/assets/movements");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to return consumable";
    return { success: false, error: errorMsg };
  }
}

// -------------------------------------------------------------
// 6. MAINTENANCE & REPAIRS
// -------------------------------------------------------------
const maintenanceSchema = z.object({
  assetId: z.string().min(1, "Asset selection is required"),
  problemDescription: z.string().min(5, "Problem description is required"),
  technicianName: z.string().optional(),
  serviceVendor: z.string().optional(),
  cost: z.coerce.number().min(0).default(0),
  warrantyClaimStatus: z.string().default("NOT_APPLICABLE"),
  status: z.string().default("REPORTED"),
  notes: z.string().optional(),
});

export async function createMaintenanceAction(
  formData: unknown
): Promise<ActionResponse<{ maintenanceId: string }>> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  const parsed = maintenanceSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Validation failed" };
  }

  const data = parsed.data;

  try {
    const total = await prisma.assetMaintenance.count();
    const maintenanceCode = `MNT-${new Date().getFullYear()}-${String(total + 1).padStart(4, "0")}`;

    const rec = await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.findUnique({ where: { id: data.assetId } });
      if (!asset) throw new Error("Asset not found");

      // Set asset status to UNDER_MAINTENANCE
      await tx.asset.update({
        where: { id: data.assetId },
        data: { status: AssetStatus.UNDER_MAINTENANCE },
      });

      const maintenance = await tx.assetMaintenance.create({
        data: {
          maintenanceCode,
          assetId: data.assetId,
          problemDescription: data.problemDescription,
          technicianName: data.technicianName || null,
          serviceVendor: data.serviceVendor || null,
          cost: data.cost,
          warrantyClaimStatus: data.warrantyClaimStatus,
          status: data.status,
          notes: data.notes || null,
          reportedById: session.user.id,
        },
      });

      return maintenance;
    });

    await logAudit(
      session.user.id,
      "MAINTENANCE",
      rec.id,
      "CREATE",
      `Reported maintenance ticket ${rec.maintenanceCode} for asset ${data.assetId}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/register");
    safeRevalidate("/assets/maintenance");
    return { success: true, data: { maintenanceId: rec.id } };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to create maintenance record";
    return { success: false, error: errorMsg };
  }
}

export async function updateMaintenanceStatusAction(
  id: string,
  data: {
    status: string;
    partsReplaced?: string;
    workPerformed?: string;
    cost?: number;
    completionDate?: string;
    finalAssetStatus?: AssetStatus;
    notes?: string;
  }
): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    await prisma.$transaction(async (tx) => {
      const record = await tx.assetMaintenance.findUnique({
        where: { id },
        include: { asset: true },
      });
      if (!record) throw new Error("Maintenance record not found");

      const isCompleting = data.status === "COMPLETED";

      await tx.assetMaintenance.update({
        where: { id },
        data: {
          status: data.status,
          partsReplaced: data.partsReplaced !== undefined ? data.partsReplaced : record.partsReplaced,
          workPerformed: data.workPerformed !== undefined ? data.workPerformed : record.workPerformed,
          cost: data.cost !== undefined ? data.cost : record.cost,
          completionDate: isCompleting ? (data.completionDate ? new Date(data.completionDate) : new Date()) : record.completionDate,
          notes: data.notes !== undefined ? data.notes : record.notes,
        },
      });

      // If completing, update asset status explicitly
      if (isCompleting) {
        const targetStatus = data.finalAssetStatus || AssetStatus.AVAILABLE;
        await tx.asset.update({
          where: { id: record.assetId },
          data: {
            status: targetStatus,
            condition: targetStatus === AssetStatus.AVAILABLE ? "GOOD" : record.asset.condition,
          },
        });
      }
    });

    await logAudit(
      session.user.id,
      "MAINTENANCE",
      id,
      "MAINTENANCE_STATUS",
      `Updated maintenance status to ${data.status}`
    );

    safeRevalidate("/assets");
    safeRevalidate("/assets/register");
    safeRevalidate("/assets/maintenance");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to update maintenance";
    return { success: false, error: errorMsg };
  }
}

// -------------------------------------------------------------
// 7. ALERTS & NOTIFICATIONS
// -------------------------------------------------------------
export async function scanAndGenerateAlertsAction(): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    // 1. Low stock alerts
    const allStockItems = await prisma.stockItem.findMany();
    const lowStockItems = allStockItems.filter(
      (item) => item.availableQuantity <= item.minimumStock
    );

    for (const item of lowStockItems) {
      const existingAlert = await prisma.stockAlert.findFirst({
        where: {
          stockItemId: item.id,
          type: "LOW_STOCK",
          isResolved: false,
        },
      });
      if (!existingAlert) {
        await prisma.stockAlert.create({
          data: {
            type: "LOW_STOCK",
            severity: item.availableQuantity === 0 ? "CRITICAL" : "WARNING",
            title: `Low Stock: ${item.name}`,
            message: `Available stock for ${item.name} (${item.sku}) is ${item.availableQuantity} ${item.uom}. Reorder threshold is ${item.minimumStock}.`,
            stockItemId: item.id,
          },
        });
      }
    }

    // Auto-resolve low stock alerts for items that have been replenished
    const healthyStockItemIds = allStockItems
      .filter((item) => item.availableQuantity > item.minimumStock)
      .map((item) => item.id);
    if (healthyStockItemIds.length > 0) {
      await prisma.stockAlert.updateMany({
        where: {
          stockItemId: { in: healthyStockItemIds },
          type: "LOW_STOCK",
          isResolved: false,
        },
        data: {
          isResolved: true,
          resolvedAt: new Date(),
        },
      });
    }

    // 2. Warranty expiring in 30 days & Expired
    const now = new Date();
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const expiringAssets = await prisma.asset.findMany({
      where: {
        warrantyExpiry: {
          gte: now,
          lte: in30Days,
        },
      },
    });

    for (const a of expiringAssets) {
      const existing = await prisma.stockAlert.findFirst({
        where: {
          assetId: a.id,
          type: "WARRANTY_EXPIRING",
          isResolved: false,
        },
      });
      if (!existing && a.warrantyExpiry) {
        await prisma.stockAlert.create({
          data: {
            type: "WARRANTY_EXPIRING",
            severity: "INFO",
            title: `Warranty Expiring Soon: ${a.name}`,
            message: `Warranty for ${a.name} (${a.assetCode}) expires on ${a.warrantyExpiry.toLocaleDateString()}.`,
            assetId: a.id,
          },
        });
      }
    }

    // 3. Overdue Maintenance Alerts
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const overdueMaintenances = await prisma.assetMaintenance.findMany({
      where: {
        status: { in: ["REPORTED", "PENDING", "IN_PROGRESS", "WAITING_PARTS"] },
        reportedDate: { lte: sevenDaysAgo },
      },
      include: { asset: true },
    });

    for (const m of overdueMaintenances) {
      const existing = await prisma.stockAlert.findFirst({
        where: {
          assetId: m.assetId,
          type: "MAINTENANCE_OVERDUE",
          isResolved: false,
        },
      });
      if (!existing) {
        await prisma.stockAlert.create({
          data: {
            type: "MAINTENANCE_OVERDUE",
            severity: "WARNING",
            title: `Maintenance Overdue: ${m.asset.name}`,
            message: `Ticket ${m.maintenanceCode} (${m.problemDescription}) has been unresolved since ${new Date(m.reportedDate).toLocaleDateString()}.`,
            assetId: m.assetId,
          },
        });
      }
    }

    safeRevalidate("/assets");
    safeRevalidate("/assets/inventory");
    safeRevalidate("/assets/register");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to scan alerts";
    return { success: false, error: errorMsg };
  }
}

export async function resolveAlertAction(alertId: string): Promise<ActionResponse> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    await prisma.stockAlert.update({
      where: { id: alertId },
      data: { isResolved: true, resolvedAt: new Date() },
    });

    safeRevalidate("/assets");
    safeRevalidate("/assets/alerts");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to resolve alert";
    return { success: false, error: errorMsg };
  }
}

// -------------------------------------------------------------
// 9. REPORTS & AUDIT LOGS (All 16 Reports)
// -------------------------------------------------------------
export interface ReportFilterParams {
  startDate?: string;
  endDate?: string;
  category?: string;
  status?: string;
  departmentId?: string;
}

export async function generateITAssetReportAction(
  reportType: string,
  filters: ReportFilterParams = {}
): Promise<ActionResponse<{ headers: string[]; rows: (string | number)[][] }>> {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    const start = filters.startDate ? new Date(filters.startDate) : undefined;
    const end = filters.endDate ? new Date(filters.endDate + "T23:59:59") : undefined;

    switch (reportType) {
      // 1. Complete Asset Register
      case "COMPLETE_ASSET_REGISTER": {
        const assets = await prisma.asset.findMany({
          where: {
            ...(filters.category && filters.category !== "ALL" ? { category: filters.category as AssetCategory } : {}),
            ...(filters.status && filters.status !== "ALL" ? { status: filters.status as AssetStatus } : {}),
            ...(filters.departmentId && filters.departmentId !== "ALL" ? { departmentId: filters.departmentId } : {}),
          },
          include: {
            assignedTo: { select: { name: true, employeeId: true } },
            department: { select: { name: true } },
            branch: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        });

        const headers = [
          "Asset ID",
          "Asset Name",
          "Category",
          "Brand & Model",
          "Serial Number",
          "Status",
          "Condition",
          "Purchase Cost",
          "Assigned To",
          "Department",
          "Location",
          "Warranty Expiry",
        ];

        const rows = assets.map((a) => [
          a.assetCode,
          a.name,
          a.category,
          `${a.brand || "-"} ${a.model || ""}`.trim(),
          a.serialNumber || "-",
          a.status,
          a.condition || "-",
          a.purchaseCost != null ? `₹${a.purchaseCost.toLocaleString()}` : "-",
          a.assignedTo ? `${a.assignedTo.name} (${a.assignedTo.employeeId})` : "Unassigned",
          a.department?.name || "-",
          a.locationName || a.branch?.name || "-",
          a.warrantyExpiry ? a.warrantyExpiry.toISOString().split("T")[0] : "-",
        ]);

        return { success: true, data: { headers, rows } };
      }

      // 2. Available Assets
      case "AVAILABLE_ASSETS": {
        const assets = await prisma.asset.findMany({
          where: {
            status: AssetStatus.AVAILABLE,
            ...(filters.category && filters.category !== "ALL" ? { category: filters.category as AssetCategory } : {}),
          },
          include: { branch: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        });

        const headers = ["Asset Code", "Name", "Category", "Brand", "Model", "Serial Number", "Condition", "Location", "Purchase Date"];
        const rows = assets.map((a) => [
          a.assetCode,
          a.name,
          a.category,
          a.brand || "-",
          a.model || "-",
          a.serialNumber || "-",
          a.condition || "-",
          a.locationName || a.branch?.name || "-",
          a.purchaseDate ? a.purchaseDate.toISOString().split("T")[0] : "-",
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 3. Employee-Wise Asset Assignments
      case "EMPLOYEE_ASSIGNMENTS": {
        const allocations = await prisma.assetAllocation.findMany({
          where: {
            returnedAt: null,
            ...(start || end
              ? {
                allocatedAt: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
              : {}),
          },
          include: {
            asset: true,
            user: { select: { name: true, employeeId: true, department: { select: { name: true } } } },
            allocatedBy: { select: { name: true } },
          },
          orderBy: { allocatedAt: "desc" },
        });

        const headers = ["Employee ID", "Employee Name", "Department", "Asset Code", "Asset Name", "Category", "Assigned Date", "Expected Return", "Condition"];
        const rows = allocations.map((al) => [
          al.user.employeeId,
          al.user.name,
          al.user.department?.name || "-",
          al.asset.assetCode,
          al.asset.name,
          al.asset.category,
          al.allocatedAt.toISOString().split("T")[0],
          al.expectedReturnDate ? al.expectedReturnDate.toISOString().split("T")[0] : "-",
          al.conditionOnIssue || "-",
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 4. Department-Wise Asset Distribution
      case "DEPARTMENT_DISTRIBUTION": {
        const departments = await prisma.department.findMany({
          include: {
            assets: {
              select: { id: true, category: true, status: true, purchaseCost: true },
            },
          },
        });

        const headers = ["Department Code", "Department Name", "Total Assets", "Assigned", "Available", "In Maintenance", "Total Value (₹)"];
        const rows = departments.map((d) => {
          const total = d.assets.length;
          const assigned = d.assets.filter((a) => a.status === AssetStatus.ASSIGNED).length;
          const available = d.assets.filter((a) => a.status === AssetStatus.AVAILABLE).length;
          const maintenance = d.assets.filter((a) => a.status === AssetStatus.UNDER_MAINTENANCE).length;
          const totalVal = d.assets.reduce((sum, a) => sum + (Number(a.purchaseCost) || 0), 0);
          return [d.code, d.name, total, assigned, available, maintenance, `₹${totalVal.toLocaleString()}`];
        });
        return { success: true, data: { headers, rows } };
      }

      // 5. Stock Inventory Summary
      case "STOCK_INVENTORY_SUMMARY": {
        const items = await prisma.stockItem.findMany({
          orderBy: { name: "asc" },
        });

        const headers = [
          "Item Code (SKU)",
          "Item Name",
          "Category",
          "Location",
          "Current Stock",
          "Reserved",
          "Available Stock",
          "Min Stock Level",
          "Reorder Level",
          "Unit Cost",
          "Total Valuation",
          "Status",
        ];

        const rows = items.map((i) => [
          i.sku,
          i.name,
          i.category,
          i.storageLocation || "-",
          i.currentStock,
          i.reservedQuantity,
          i.availableQuantity,
          i.minimumStock,
          i.reorderLevel,
          i.purchaseCost != null ? `₹${Number(i.purchaseCost).toLocaleString()}` : "-",
          i.purchaseCost != null ? `₹${(Number(i.purchaseCost) * i.currentStock).toLocaleString()}` : "-",
          i.availableQuantity <= i.minimumStock ? "LOW STOCK" : "NORMAL",
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 6. Stock Receipts
      case "STOCK_RECEIPTS": {
        const receipts = await prisma.stockReceipt.findMany({
          where: {
            ...(start || end
              ? {
                receiptDate: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
              : {}),
          },
          include: {
            receivedBy: { select: { name: true } },
            lines: { include: { stockItem: { select: { name: true, sku: true } } } },
          },
          orderBy: { receiptDate: "desc" },
        });

        const headers = ["Receipt #", "Receipt Date", "Vendor", "Invoice #", "PO Ref", "Received By", "Status", "Items Count", "Total Amount"];
        const rows = receipts.map((r) => [
          r.receiptNumber,
          r.receiptDate.toISOString().split("T")[0],
          r.vendor,
          r.invoiceNumber || "-",
          r.purchaseOrderRef || "-",
          r.receivedBy.name,
          r.status,
          r.lines.length,
          `₹${Number(r.totalAmount || 0).toLocaleString()}`,
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 7. Stock Issues
      case "STOCK_ISSUES": {
        const issues = await prisma.stockMovement.findMany({
          where: {
            type: "ISSUE_TO_EMPLOYEE",
            ...(start || end
              ? {
                createdAt: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
              : {}),
          },
          include: {
            stockItem: { select: { name: true, sku: true } },
            performedBy: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        });

        const headers = ["Date", "Item Name", "SKU", "Quantity Issued", "Issued By", "Reason / Notes", "Remaining Stock"];
        const rows = issues.map((m) => [
          m.createdAt.toISOString().split("T")[0],
          m.stockItem.name,
          m.stockItem.sku,
          Math.abs(m.quantity),
          m.performedBy.name,
          m.reason || "-",
          m.balanceAfter,
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 8. Stock Returns
      case "STOCK_RETURNS": {
        const returns = await prisma.stockMovement.findMany({
          where: {
            type: "RETURN_FROM_EMPLOYEE",
            ...(start || end
              ? {
                createdAt: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
              : {}),
          },
          include: {
            stockItem: { select: { name: true, sku: true } },
            performedBy: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        });

        const headers = ["Date", "Item Name", "SKU", "Quantity Returned", "Received By", "Condition / Notes", "Balance After"];
        const rows = returns.map((m) => [
          m.createdAt.toISOString().split("T")[0],
          m.stockItem.name,
          m.stockItem.sku,
          m.quantity,
          m.performedBy.name,
          m.reason || "-",
          m.balanceAfter,
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 9. Stock Adjustments
      case "STOCK_ADJUSTMENTS": {
        const adjustments = await prisma.stockMovement.findMany({
          where: {
            type: { in: ["MANUAL_ADJUSTMENT", "DAMAGED_WRITE_OFF"] },
            ...(start || end
              ? {
                createdAt: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
              : {}),
          },
          include: {
            stockItem: { select: { name: true, sku: true } },
            performedBy: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        });

        const headers = ["Date", "Type", "Item Name", "SKU", "Delta Qty", "Balance After", "Reason", "Authorized By"];
        const rows = adjustments.map((m) => [
          m.createdAt.toISOString().split("T")[0],
          m.type,
          m.stockItem.name,
          m.stockItem.sku,
          m.quantity > 0 ? `+${m.quantity}` : `${m.quantity}`,
          m.balanceAfter,
          m.reason || "-",
          m.performedBy.name,
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 10. Low-Stock Report
      case "LOW_STOCK_REPORT": {
        const allItems = await prisma.stockItem.findMany({
          orderBy: { currentStock: "asc" },
        });
        const lowItems = allItems.filter((i) => i.availableQuantity <= i.minimumStock);

        const headers = ["Item Name", "SKU", "Category", "On-Hand Stock", "Available Stock", "Min Stock", "Reorder Level", "Storage Location"];
        const rows = lowItems.map((i) => [
          i.name,
          i.sku,
          i.category,
          i.currentStock,
          i.availableQuantity,
          i.minimumStock,
          i.reorderLevel,
          i.storageLocation || "-",
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 11. Damaged and Lost Assets
      case "DAMAGED_LOST_ASSETS": {
        const assets = await prisma.asset.findMany({
          where: {
            status: { in: [AssetStatus.DAMAGED, AssetStatus.LOST] },
          },
          include: {
            department: { select: { name: true } },
            branch: { select: { name: true } },
          },
          orderBy: { updatedAt: "desc" },
        });

        const headers = ["Asset Code", "Name", "Category", "Status", "Serial Number", "Purchase Cost", "Department", "Location", "Notes"];
        const rows = assets.map((a) => [
          a.assetCode,
          a.name,
          a.category,
          a.status,
          a.serialNumber || "-",
          a.purchaseCost != null ? `₹${Number(a.purchaseCost).toLocaleString()}` : "-",
          a.department?.name || "-",
          a.locationName || a.branch?.name || "-",
          a.notes || "-",
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 12. Retired Assets
      case "RETIRED_ASSETS": {
        const assets = await prisma.asset.findMany({
          where: { status: AssetStatus.RETIRED },
          orderBy: { updatedAt: "desc" },
        });

        const headers = ["Asset Code", "Name", "Category", "Brand", "Model", "Serial #", "Retirement Date", "Retirement Reason", "Purchase Cost"];
        const rows = assets.map((a) => [
          a.assetCode,
          a.name,
          a.category,
          a.brand || "-",
          a.model || "-",
          a.serialNumber || "-",
          a.updatedAt.toISOString().split("T")[0],
          a.notes || "End of lifecycle",
          a.purchaseCost != null ? `₹${Number(a.purchaseCost).toLocaleString()}` : "-",
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 13. Maintenance and Repair History
      case "MAINTENANCE_HISTORY": {
        const records = await prisma.assetMaintenance.findMany({
          where: {
            ...(start || end
              ? {
                reportedDate: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
              : {}),
          },
          include: {
            asset: { select: { assetCode: true, name: true, category: true } },
            reportedBy: { select: { name: true } },
          },
          orderBy: { reportedDate: "desc" },
        });

        const headers = [
          "Ticket #",
          "Asset Code",
          "Asset Name",
          "Problem Description",
          "Status",
          "Technician / Vendor",
          "Cost (₹)",
          "Reported By",
          "Reported Date",
          "Completion Date",
        ];

        const rows = records.map((r) => [
          r.maintenanceCode,
          r.asset.assetCode,
          r.asset.name,
          r.problemDescription,
          r.status,
          r.technicianName || r.serviceVendor || "-",
          r.cost != null ? `₹${Number(r.cost).toLocaleString()}` : "-",
          r.reportedBy.name,
          r.reportedDate.toISOString().split("T")[0],
          r.completionDate ? r.completionDate.toISOString().split("T")[0] : "-",
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 14. Warranty Expiry Report
      case "WARRANTY_EXPIRY": {
        const in60Days = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
        const assets = await prisma.asset.findMany({
          where: {
            warrantyExpiry: { not: null, lte: in60Days },
          },
          orderBy: { warrantyExpiry: "asc" },
        });

        const headers = ["Asset Code", "Name", "Category", "Serial #", "Vendor", "Warranty Start", "Warranty Expiry", "Status"];
        const rows = assets.map((a) => {
          const isExpired = a.warrantyExpiry && a.warrantyExpiry < new Date();
          return [
            a.assetCode,
            a.name,
            a.category,
            a.serialNumber || "-",
            a.vendor || "-",
            a.warrantyStart ? a.warrantyStart.toISOString().split("T")[0] : "-",
            a.warrantyExpiry ? a.warrantyExpiry.toISOString().split("T")[0] : "-",
            isExpired ? "EXPIRED" : "EXPIRING SOON",
          ];
        });
        return { success: true, data: { headers, rows } };
      }

      // 15. Asset Assignment and Return History
      case "ASSIGNMENT_RETURN_HISTORY": {
        const history = await prisma.assetAllocation.findMany({
          include: {
            asset: { select: { assetCode: true, name: true, category: true } },
            user: { select: { name: true, employeeId: true } },
            allocatedBy: { select: { name: true } },
            returnReceivedBy: { select: { name: true } },
          },
          orderBy: { allocatedAt: "desc" },
        });

        const headers = [
          "Asset Code",
          "Asset Name",
          "Employee",
          "Allocated Date",
          "Allocated By",
          "Initial Condition",
          "Status",
          "Returned Date",
          "Received By",
          "Return Condition",
          "Repair Required",
        ];

        const rows = history.map((h) => [
          h.asset.assetCode,
          h.asset.name,
          `${h.user.name} (${h.user.employeeId})`,
          h.allocatedAt.toISOString().split("T")[0],
          h.allocatedBy.name,
          h.conditionOnIssue || "-",
          h.returnedAt ? "RETURNED" : "ACTIVE",
          h.returnedAt ? h.returnedAt.toISOString().split("T")[0] : "-",
          h.returnReceivedBy?.name || "-",
          h.conditionOnReturn || "-",
          h.isRepairRequired ? "YES" : "NO",
        ]);
        return { success: true, data: { headers, rows } };
      }

      // 16. Inventory Movement History
      case "INVENTORY_MOVEMENT_HISTORY":
      default: {
        const movements = await prisma.stockMovement.findMany({
          where: {
            ...(start || end
              ? {
                createdAt: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
              : {}),
          },
          include: {
            stockItem: { select: { name: true, sku: true } },
            performedBy: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 500,
        });

        const headers = ["Timestamp", "Movement Type", "Item Name", "SKU", "Quantity", "Balance After", "Reference", "Reason", "Performed By"];
        const rows = movements.map((m) => [
          m.createdAt.toISOString().replace("T", " ").substring(0, 19),
          m.type,
          m.stockItem.name,
          m.stockItem.sku,
          m.quantity > 0 ? `+${m.quantity}` : `${m.quantity}`,
          m.balanceAfter,
          m.referenceId || "-",
          m.reason || "-",
          m.performedBy.name,
        ]);
        return { success: true, data: { headers, rows } };
      }
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to generate report";
    return { success: false, error: errorMsg };
  }
}

export async function getAuditLogsAction(filters?: { entityType?: string; limit?: number }) {
  const { session, error } = await getAuthorizedSession();
  if (!session) return { success: false, error };

  try {
    const logs = await prisma.assetAuditLog.findMany({
      where: {
        ...(filters?.entityType && filters.entityType !== "ALL" ? { entityType: filters.entityType } : {}),
      },
      include: {
        performedBy: { select: { id: true, name: true, employeeId: true } },
      },
      orderBy: { createdAt: "desc" },
      take: filters?.limit || 100,
    });

    return { success: true, data: logs };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to fetch audit logs";
    return { success: false, error: errorMsg };
  }
}
