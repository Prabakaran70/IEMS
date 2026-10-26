"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  AssetCategory,
  AssetTicketStage,
  AssetPaymentStatus,
  AssetLocationType,
  AssetDeliveryStatus,
  AssetStockStatus,
  AssetSource,
  RoleLevel,
} from "@prisma/client";
import { canAllocateITAssets, canManageStockInwarding } from "@/lib/rbac";

export interface AssetActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

// Helper to generate Unique Asset Code (e.g. APX-TNJ-LAP-001)
async function generateAssetCode(
  category: AssetCategory,
  locationType: AssetLocationType,
  branchCode?: string | null
): Promise<string> {
  const catPrefixMap: Record<AssetCategory, string> = {
    LAPTOP: "LAP",
    DESKTOP: "DSK",
    MONITOR: "MON",
    PRINTER: "PRN",
    SERVER: "SRV",
    NETWORK: "NET",
    PROJECTOR: "PRJ",
    UPS: "UPS",
    MOBILE: "MOB",
    ACCESSORY: "ACC",
    OTHER: "AST",
  };

  const locPrefixMap: Record<AssetLocationType, string> = {
    HEAD_OFFICE: "HO",
    BRANCH: branchCode ? branchCode.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4) : "BR",
    BACK_OFFICE: "BO",
    ADMINISTRATIVE: "ADM",
    CHENNAI_OFFICE: "CHN",
    OTHER: "OTH",
  };

  const catCode = catPrefixMap[category] || "AST";
  const locCode = locPrefixMap[locationType] || "GEN";
  const prefix = `APX-${locCode}-${catCode}-`;

  // Find highest sequence number for this prefix
  const latestAsset = await prisma.asset.findFirst({
    where: {
      assetCode: {
        startsWith: prefix,
      },
    },
    orderBy: {
      assetCode: "desc",
    },
    select: { assetCode: true },
  });

  let nextSeq = 1;
  if (latestAsset?.assetCode) {
    const parts = latestAsset.assetCode.split("-");
    const lastNum = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }

  const paddedSeq = String(nextSeq).padStart(3, "0");
  return `${prefix}${paddedSeq}`;
}

// -------------------------------------------------------------
// 1. RAISE TICKET (MAKER)
// -------------------------------------------------------------
const raiseTicketSchema = z.object({
  category: z.nativeEnum(AssetCategory),
  itemDetails: z.string().min(2, "Item details are required").max(200),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
  locationType: z.nativeEnum(AssetLocationType),
  branchId: z.string().optional().nullable(),
  urgency: z.string().default("MEDIUM"),
  reason: z.string().min(5, "Business justification is required").max(500),
});

export async function raiseAssetTicketAction(
  formData: unknown
): Promise<AssetActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const parsed = raiseTicketSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((e) => {
        if (e.path[0]) fieldErrors[e.path[0].toString()] = e.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const data = parsed.data;

    // Resolve branch ID: if user is branch staff/manager and requested for BRANCH, link their branch
    let resolvedBranchId = data.branchId;
    if (data.locationType === AssetLocationType.BRANCH && !resolvedBranchId) {
      resolvedBranchId = session.user.branchId;
    }

    // Generate unique Ticket Number (e.g. TKT-20261016-0001)
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const countToday = await prisma.assetTicket.count({
      where: {
        ticketNumber: {
          startsWith: `TKT-${todayStr}`,
        },
      },
    });
    const ticketNumber = `TKT-${todayStr}-${String(countToday + 1).padStart(4, "0")}`;

    const newTicket = await prisma.assetTicket.create({
      data: {
        ticketNumber,
        requesterId: session.user.id,
        category: data.category,
        itemDetails: data.itemDetails,
        quantity: data.quantity,
        locationType: data.locationType,
        branchId: resolvedBranchId || null,
        urgency: data.urgency,
        reason: data.reason,
        stage: AssetTicketStage.PENDING_L1,
        paymentStatus: AssetPaymentStatus.PENDING,
      },
      include: {
        requester: { select: { name: true, employeeId: true } },
        branch: { select: { name: true, code: true } },
      },
    });

    revalidatePath("/assets/tickets");
    revalidatePath("/assets/approvals");
    revalidatePath("/branch/approvals");

    return {
      success: true,
      data: newTicket,
    };
  } catch (err: unknown) {
    console.error("raiseAssetTicketAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to raise IT asset ticket",
    };
  }
}

// -------------------------------------------------------------
// 2. GET TICKETS
// -------------------------------------------------------------
export async function getAssetTicketsAction(filters?: {
  stage?: AssetTicketStage;
  category?: AssetCategory;
  branchId?: string;
}) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;
    const isClusterManager = session.user.roleLevel === RoleLevel.CLUSTER_MANAGER;
    const isBranchManager = session.user.roleLevel === RoleLevel.BRANCH_MANAGER;

    const whereClause: Record<string, unknown> = {};

    if (filters?.stage) whereClause.stage = filters.stage;
    if (filters?.category) whereClause.category = filters.category;
    if (filters?.branchId) whereClause.branchId = filters.branchId;

    // Data Scoping
    if (!isSuperAdmin) {
      if (isBranchManager && session.user.branchId) {
        whereClause.OR = [
          { branchId: session.user.branchId },
          { requesterId: session.user.id },
        ];
      } else if (isClusterManager && session.user.clusterId) {
        whereClause.OR = [
          { branch: { clusterId: session.user.clusterId } },
          { requesterId: session.user.id },
        ];
      } else {
        // Staff can view their own requests
        whereClause.requesterId = session.user.id;
      }
    }

    const tickets = await prisma.assetTicket.findMany({
      where: whereClause,
      include: {
        requester: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            designation: { select: { title: true } },
          },
        },
        branch: { select: { id: true, name: true, code: true } },
        l1Approver: { select: { name: true, employeeId: true } },
        l2Approver: { select: { name: true, employeeId: true } },
        financeApprover: { select: { name: true, employeeId: true } },
        assets: { select: { id: true, assetCode: true, stockStatus: true, deliveryStatus: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, data: tickets };
  } catch (err: unknown) {
    console.error("getAssetTicketsAction error:", err);
    return { success: false, error: "Failed to fetch asset tickets" };
  }
}

// -------------------------------------------------------------
// 3. LEVEL 1 APPROVAL (BRANCH MANAGER)
// -------------------------------------------------------------
const l1ApprovalSchema = z.object({
  ticketId: z.string().uuid(),
  decision: z.enum(["APPROVE", "REJECT"]),
  remarks: z.string().optional(),
});

export async function approveL1AssetTicketAction(
  formData: unknown
): Promise<AssetActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const parsed = l1ApprovalSchema.safeParse(formData);
    if (!parsed.success) {
      return { success: false, error: "Invalid approval payload" };
    }

    const { ticketId, decision, remarks } = parsed.data;

    const ticket = await prisma.assetTicket.findUnique({
      where: { id: ticketId },
      include: { branch: true },
    });

    if (!ticket) {
      return { success: false, error: "Asset ticket not found" };
    }

    if (ticket.stage !== AssetTicketStage.PENDING_L1) {
      return { success: false, error: `Ticket is not in Level 1 review (Current: ${ticket.stage})` };
    }

    const isAuthorized =
      session.user.roleLevel === RoleLevel.SUPER_ADMIN ||
      (session.user.roleLevel === RoleLevel.BRANCH_MANAGER &&
        session.user.branchId === ticket.branchId) ||
      session.user.roleLevel === RoleLevel.CLUSTER_MANAGER;

    if (!isAuthorized) {
      return { success: false, error: "Unauthorized to perform Level 1 approval for this branch" };
    }

    const nextStage =
      decision === "APPROVE"
        ? AssetTicketStage.PENDING_L2 // Moves to Option 2: Corporate IT Review
        : AssetTicketStage.REJECTED;

    const updated = await prisma.assetTicket.update({
      where: { id: ticketId },
      data: {
        stage: nextStage,
        l1ApproverId: session.user.id,
        l1Status: decision,
        l1Remarks: remarks || (decision === "APPROVE" ? "Recommended by Branch Manager" : "Rejected at Branch Level"),
        l1ActionAt: new Date(),
      },
    });

    revalidatePath("/assets/tickets");
    revalidatePath("/assets/approvals");
    revalidatePath("/branch/approvals");

    return { success: true, data: updated };
  } catch (err: unknown) {
    console.error("approveL1AssetTicketAction error:", err);
    return { success: false, error: "Failed to process Level 1 approval" };
  }
}

// -------------------------------------------------------------
// 4. LEVEL 2 APPROVAL (CORPORATE IT DEPARTMENT HEAD)
// -------------------------------------------------------------
const l2ApprovalSchema = z.object({
  ticketId: z.string().uuid(),
  decision: z.enum(["APPROVE", "REJECT", "FULFILL_FROM_STOCK"]),
  remarks: z.string().optional(),
  itSpecs: z.string().optional(),
  estimatedCost: z.coerce.number().optional(),
  vendorName: z.string().optional(),
  existingAssetId: z.string().optional(), // For stock fulfillment
});

export async function approveL2AssetTicketAction(
  formData: unknown
): Promise<AssetActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    // Level 2 IT Review requires Super Admin or IT Personnel
    const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;
    const isClusterManager = session.user.roleLevel === RoleLevel.CLUSTER_MANAGER;

    if (!isSuperAdmin && !isClusterManager) {
      return {
        success: false,
        error: "Unauthorized: Level 2 Technical Approval requires Corporate IT or Admin privileges",
      };
    }

    const parsed = l2ApprovalSchema.safeParse(formData);
    if (!parsed.success) {
      return { success: false, error: "Invalid Level 2 approval data" };
    }

    const { ticketId, decision, remarks, itSpecs, estimatedCost, vendorName, existingAssetId } =
      parsed.data;

    const ticket = await prisma.assetTicket.findUnique({
      where: { id: ticketId },
      include: { branch: true },
    });

    if (!ticket) {
      return { success: false, error: "Ticket not found" };
    }

    if (ticket.stage !== AssetTicketStage.PENDING_L2) {
      return { success: false, error: `Ticket is not in Level 2 IT review (Current: ${ticket.stage})` };
    }

    // Scenario A: Fulfill directly from existing corporate spare pool
    if (decision === "FULFILL_FROM_STOCK" && existingAssetId) {
      const asset = await prisma.asset.findUnique({ where: { id: existingAssetId } });
      if (!asset) {
        return { success: false, error: "Selected existing asset not found" };
      }

      await prisma.$transaction([
        prisma.assetTicket.update({
          where: { id: ticketId },
          data: {
            stage: AssetTicketStage.DELIVERED,
            l2ApproverId: session.user.id,
            l2Status: "FULFILLED_FROM_STOCK",
            l2Remarks: remarks || `Allocated from spare corporate inventory (Asset: ${asset.assetCode})`,
            l2ActionAt: new Date(),
          },
        }),
        prisma.asset.update({
          where: { id: existingAssetId },
          data: {
            ticketId: ticket.id,
            branchId: ticket.branchId,
            deliveryStatus:
              ticket.locationType === AssetLocationType.BRANCH
                ? AssetDeliveryStatus.MOVED
                : AssetDeliveryStatus.RECEIVED,
            stockStatus: AssetStockStatus.ALLOCATED,
          },
        }),
        prisma.assetMovement.create({
          data: {
            assetId: existingAssetId,
            fromLocation: "Corporate Central Pool / HO",
            toLocation: ticket.branch?.name || ticket.locationType,
            status:
              ticket.locationType === AssetLocationType.BRANCH
                ? AssetDeliveryStatus.MOVED
                : AssetDeliveryStatus.RECEIVED,
            movedById: session.user.id,
            remarks: `Dispatched per ticket ${ticket.ticketNumber}`,
          },
        }),
      ]);

      revalidatePath("/assets/tickets");
      revalidatePath("/assets/inventory");
      return { success: true };
    }

    // Scenario B: Approved for fresh procurement -> moves to Payment Clearance Desk
    const nextStage =
      decision === "APPROVE"
        ? AssetTicketStage.READY_FOR_PAYMENT
        : AssetTicketStage.REJECTED;

    const updated = await prisma.assetTicket.update({
      where: { id: ticketId },
      data: {
        stage: nextStage,
        l2ApproverId: session.user.id,
        l2Status: decision,
        l2Remarks: remarks || "Technical specs approved by IT Department",
        l2ActionAt: new Date(),
        itSpecs: itSpecs || ticket.itemDetails,
        estimatedCost: estimatedCost || null,
        vendorName: vendorName || null,
      },
    });

    revalidatePath("/assets/tickets");
    revalidatePath("/assets/approvals");
    revalidatePath("/assets/payments");

    return { success: true, data: updated };
  } catch (err: unknown) {
    console.error("approveL2AssetTicketAction error:", err);
    return { success: false, error: "Failed to process Level 2 IT approval" };
  }
}

// -------------------------------------------------------------
// 5. PAYMENT CLEARANCE & AUTOMATIC ASSET CODE GENERATION (FINANCE)
// -------------------------------------------------------------
const recordPaymentSchema = z.object({
  ticketId: z.string().uuid(),
  paymentStatus: z.nativeEnum(AssetPaymentStatus),
  paymentRemarks: z.string().optional(),
  paymentRef: z.string().optional(),
  poNumber: z.string().optional(),
  amountPaid: z.coerce.number().optional(),
});

export async function recordAssetPaymentAction(
  formData: unknown
): Promise<AssetActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
      return {
        success: false,
        error: "Unauthorized: Finance / Payment disbursement requires Super Admin or Finance permissions",
      };
    }

    const parsed = recordPaymentSchema.safeParse(formData);
    if (!parsed.success) {
      return { success: false, error: "Invalid payment record data" };
    }

    const { ticketId, paymentStatus, paymentRemarks, paymentRef, poNumber, amountPaid } =
      parsed.data;

    const ticket = await prisma.assetTicket.findUnique({
      where: { id: ticketId },
      include: { branch: true },
    });

    if (!ticket) {
      return { success: false, error: "Ticket not found" };
    }

    // If Payment Status is PAID, we fulfill the core rule from the Manager's sheet:
    // "Once Payment done – asset will be listed in the Asset code"
    if (paymentStatus === AssetPaymentStatus.PAID) {
      const unitCost =
        amountPaid && ticket.quantity > 0
          ? amountPaid / ticket.quantity
          : ticket.estimatedCost || 0;

      // Create Asset records in a transaction
      await prisma.$transaction(async (tx) => {
        // 1. Update ticket to PAID
        await tx.assetTicket.update({
          where: { id: ticketId },
          data: {
            stage: AssetTicketStage.PAID,
            paymentStatus: AssetPaymentStatus.PAID,
            paymentRemarks: paymentRemarks || "Disbursement cleared by Finance",
            paymentRef: paymentRef || null,
            poNumber: poNumber || null,
            amountPaid: amountPaid || null,
            paidAt: new Date(),
            financeApproverId: session.user.id,
          },
        });

        // 2. Generate Asset Codes and records for the quantity requested
        for (let i = 0; i < ticket.quantity; i++) {
          const generatedCode = await generateAssetCode(
            ticket.category,
            ticket.locationType,
            ticket.branch?.code
          );

          const isBranchDest = ticket.locationType === AssetLocationType.BRANCH;

          const createdAsset = await tx.asset.create({
            data: {
              assetCode: generatedCode,
              name: ticket.itemDetails,
              category: ticket.category,
              source: AssetSource.NEW_PURCHASE,
              ticketId: ticket.id,
              locationType: ticket.locationType,
              branchId: ticket.branchId,
              stockStatus: AssetStockStatus.IN_STOCK,
              // Delivery Area: if branch-bound, it is MOVED (in transit); if HO, it is RECEIVED
              deliveryStatus: isBranchDest
                ? AssetDeliveryStatus.MOVED
                : AssetDeliveryStatus.RECEIVED,
              purchaseCost: unitCost,
              vendor: ticket.vendorName || "Approved Corporate Vendor",
              invoiceNumber: poNumber || null,
              purchaseDate: new Date(),
              specifications: ticket.itSpecs || null,
            },
          });

          // Create Movement trail
          await tx.assetMovement.create({
            data: {
              assetId: createdAsset.id,
              fromLocation: "Finance Clearance / Vendor Dispatch",
              toLocation: ticket.branch?.name || ticket.locationType,
              status: isBranchDest
                ? AssetDeliveryStatus.MOVED
                : AssetDeliveryStatus.RECEIVED,
              movedById: session.user.id,
              receivedDate: isBranchDest ? null : new Date(),
              remarks: `Payment Ref: ${paymentRef || "N/A"} - Auto-generated from Ticket ${ticket.ticketNumber}`,
            },
          });
        }
      });
    } else {
      // Just update status (HOLD, REJECTED, APPROVED)
      await prisma.assetTicket.update({
        where: { id: ticketId },
        data: {
          paymentStatus,
          paymentRemarks: paymentRemarks || null,
          paymentRef: paymentRef || null,
          poNumber: poNumber || null,
          amountPaid: amountPaid || null,
          financeApproverId: session.user.id,
          stage:
            paymentStatus === AssetPaymentStatus.REJECTED
              ? AssetTicketStage.REJECTED
              : ticket.stage,
        },
      });
    }

    revalidatePath("/assets/tickets");
    revalidatePath("/assets/payments");
    revalidatePath("/assets/inventory");
    revalidatePath("/assets/reports");

    return { success: true };
  } catch (err: unknown) {
    console.error("recordAssetPaymentAction error:", err);
    return { success: false, error: "Failed to record payment" };
  }
}

// -------------------------------------------------------------
// 6. DELIVERY AREA: CONFIRM STOCK RECEIVED AT DESTINATION
// -------------------------------------------------------------
export async function confirmAssetDeliveryAction(assetId: string, remarks?: string) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      include: { branch: true },
    });

    if (!asset) {
      return { success: false, error: "Asset not found" };
    }

    await prisma.$transaction([
      prisma.asset.update({
        where: { id: assetId },
        data: {
          deliveryStatus: AssetDeliveryStatus.RECEIVED,
          stockStatus: AssetStockStatus.IN_STOCK,
        },
      }),
      prisma.assetMovement.create({
        data: {
          assetId,
          fromLocation: "In Transit / Moved",
          toLocation: asset.branch?.name || asset.locationType,
          status: AssetDeliveryStatus.RECEIVED,
          receivedById: session.user.id,
          receivedDate: new Date(),
          remarks: remarks || `Physical receipt confirmed by ${session.user.name}`,
        },
      }),
    ]);

    revalidatePath("/assets/inventory");
    revalidatePath("/assets/reports");

    return { success: true };
  } catch (err: unknown) {
    console.error("confirmAssetDeliveryAction error:", err);
    return { success: false, error: "Failed to confirm asset receipt" };
  }
}

// -------------------------------------------------------------
// 7. FINAL STOCK: ADD EXISTING STOCK (MANUAL INWARDING)
// -------------------------------------------------------------
const addExistingStockSchema = z.object({
  name: z.string().min(2, "Asset name is required"),
  category: z.nativeEnum(AssetCategory),
  serialNumber: z.string().optional(),
  locationType: z.nativeEnum(AssetLocationType),
  branchId: z.string().optional().nullable(),
  purchaseCost: z.coerce.number().optional().default(0),
  vendor: z.string().optional(),
  invoiceNumber: z.string().optional(),
  purchaseDate: z.string().optional(),
  warrantyExpiry: z.string().optional(),
  specifications: z.string().optional(),
});

export async function addExistingStockAction(
  formData: unknown
): Promise<AssetActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;
    const isClusterManager = session.user.roleLevel === RoleLevel.CLUSTER_MANAGER;
    if (!isSuperAdmin && !isClusterManager && !canManageStockInwarding(session.user)) {
      return { success: false, error: "Unauthorized to inward existing assets" };
    }

    const parsed = addExistingStockSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((e) => {
        if (e.path[0]) fieldErrors[e.path[0].toString()] = e.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const data = parsed.data;

    let branchCode: string | null = null;
    if (data.branchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: data.branchId },
        select: { code: true },
      });
      branchCode = branch?.code || null;
    }

    const assetCode = await generateAssetCode(
      data.category,
      data.locationType,
      branchCode
    );

    const asset = await prisma.asset.create({
      data: {
        assetCode,
        name: data.name,
        category: data.category,
        serialNumber: data.serialNumber || null,
        source: AssetSource.EXISTING_STOCK_ADD,
        locationType: data.locationType,
        branchId: data.branchId || null,
        stockStatus: AssetStockStatus.IN_STOCK,
        deliveryStatus: AssetDeliveryStatus.RECEIVED,
        purchaseCost: data.purchaseCost || 0,
        vendor: data.vendor || null,
        invoiceNumber: data.invoiceNumber || null,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : new Date(),
        warrantyExpiry: data.warrantyExpiry ? new Date(data.warrantyExpiry) : null,
        specifications: data.specifications || null,
      },
    });

    // Record initial movement
    await prisma.assetMovement.create({
      data: {
        assetId: asset.id,
        fromLocation: "Opening Stock / Legacy Import",
        toLocation: data.branchId ? `Branch [${branchCode}]` : data.locationType,
        status: AssetDeliveryStatus.RECEIVED,
        movedById: session.user.id,
        receivedById: session.user.id,
        receivedDate: new Date(),
        remarks: "Initial stock entry / legacy inwarding",
      },
    });

    revalidatePath("/assets/inventory");
    revalidatePath("/assets/reports");

    return { success: true, data: asset };
  } catch (err: unknown) {
    console.error("addExistingStockAction error:", err);
    return { success: false, error: "Failed to inward existing asset" };
  }
}

// -------------------------------------------------------------
// 8. ASSET ALLOCATION / CUSTODIAN HANDOVER
// -------------------------------------------------------------
const allocateAssetSchema = z.object({
  assetId: z.string().uuid(),
  userId: z.string().uuid(),
  conditionOnIssue: z.string().optional(),
  notes: z.string().optional(),
});

export async function allocateAssetAction(formData: unknown) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    if (!canAllocateITAssets(session.user)) {
      return { success: false, error: "Unauthorized: You do not have permission to allocate assets" };
    }

    const parsed = allocateAssetSchema.safeParse(formData);
    if (!parsed.success) {
      return { success: false, error: "Invalid allocation parameters" };
    }

    const { assetId, userId, conditionOnIssue, notes } = parsed.data;

    await prisma.$transaction([
      prisma.asset.update({
        where: { id: assetId },
        data: {
          assignedToId: userId,
          assignedAt: new Date(),
          stockStatus: AssetStockStatus.ALLOCATED,
        },
      }),
      prisma.assetAllocation.create({
        data: {
          assetId,
          userId,
          allocatedById: session.user.id,
          conditionOnIssue: conditionOnIssue || "Good working condition",
          notes: notes || null,
        },
      }),
    ]);

    revalidatePath("/assets/inventory");
    return { success: true };
  } catch (err: unknown) {
    console.error("allocateAssetAction error:", err);
    return { success: false, error: "Failed to allocate asset" };
  }
}

export async function returnAssetAction(assetId: string, conditionOnReturn?: string, notes?: string) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    if (!canAllocateITAssets(session.user)) {
      return { success: false, error: "Unauthorized: You do not have permission to return assets" };
    }

    const latestAllocation = await prisma.assetAllocation.findFirst({
      where: { assetId, returnedAt: null },
      orderBy: { allocatedAt: "desc" },
    });

    await prisma.$transaction([
      prisma.asset.update({
        where: { id: assetId },
        data: {
          assignedToId: null,
          assignedAt: null,
          stockStatus: AssetStockStatus.IN_STOCK,
        },
      }),
      ...(latestAllocation
        ? [
            prisma.assetAllocation.update({
              where: { id: latestAllocation.id },
              data: {
                returnedAt: new Date(),
                conditionOnReturn: conditionOnReturn || "Returned to inventory pool",
                notes: notes || null,
              },
            }),
          ]
        : []),
    ]);

    revalidatePath("/assets/inventory");
    return { success: true };
  } catch (err: unknown) {
    console.error("returnAssetAction error:", err);
    return { success: false, error: "Failed to return asset" };
  }
}

// -------------------------------------------------------------
// 9. UNIVERSAL ASSET CODE SEARCH
// -------------------------------------------------------------
export async function lookupAssetByCodeAction(queryCode: string) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const trimmed = queryCode.trim();
    if (!trimmed) {
      return { success: false, error: "Please enter an Asset Code" };
    }

    const asset = await prisma.asset.findFirst({
      where: {
        OR: [
          { assetCode: { equals: trimmed, mode: "insensitive" } },
          { serialNumber: { equals: trimmed, mode: "insensitive" } },
        ],
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        assignedTo: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            designation: { select: { title: true } },
          },
        },
        ticket: {
          select: {
            id: true,
            ticketNumber: true,
            reason: true,
            paymentRef: true,
            poNumber: true,
            amountPaid: true,
          },
        },
        movements: {
          orderBy: { createdAt: "desc" },
          include: {
            movedBy: { select: { name: true } },
            receivedBy: { select: { name: true } },
          },
        },
        allocations: {
          orderBy: { allocatedAt: "desc" },
          include: {
            user: { select: { name: true, employeeId: true } },
            allocatedBy: { select: { name: true } },
          },
        },
      },
    });

    if (!asset) {
      return { success: false, error: `No asset found with code or serial "${queryCode}"` };
    }

    return { success: true, data: asset };
  } catch (err: unknown) {
    console.error("lookupAssetByCodeAction error:", err);
    return { success: false, error: "Asset lookup failed" };
  }
}

// -------------------------------------------------------------
// 10. GET INVENTORY (FINAL STOCK BREAKDOWN & DELIVERY AREA)
// -------------------------------------------------------------
export async function getAssetInventoryAction(filters?: {
  locationType?: AssetLocationType;
  branchId?: string;
  category?: AssetCategory;
  deliveryStatus?: AssetDeliveryStatus;
  stockStatus?: AssetStockStatus;
  source?: AssetSource;
  search?: string;
}) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;
    const isClusterManager = session.user.roleLevel === RoleLevel.CLUSTER_MANAGER;
    const isBranchManager = session.user.roleLevel === RoleLevel.BRANCH_MANAGER;

    const where: Record<string, unknown> = {};

    if (filters?.locationType) where.locationType = filters.locationType;
    if (filters?.branchId) where.branchId = filters.branchId;
    if (filters?.category) where.category = filters.category;
    if (filters?.deliveryStatus) where.deliveryStatus = filters.deliveryStatus;
    if (filters?.stockStatus) where.stockStatus = filters.stockStatus;
    if (filters?.source) where.source = filters.source;

    if (filters?.search) {
      where.OR = [
        { assetCode: { contains: filters.search, mode: "insensitive" } },
        { name: { contains: filters.search, mode: "insensitive" } },
        { serialNumber: { contains: filters.search, mode: "insensitive" } },
        { vendor: { contains: filters.search, mode: "insensitive" } },
      ];
    }

    // Role-based visibility scoping
    if (!isSuperAdmin) {
      if (isBranchManager && session.user.branchId) {
        where.branchId = session.user.branchId;
      } else if (isClusterManager && session.user.clusterId) {
        where.branch = { clusterId: session.user.clusterId };
      }
    }

    const assets = await prisma.asset.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, code: true } },
        assignedTo: { select: { id: true, name: true, employeeId: true } },
        ticket: { select: { id: true, ticketNumber: true, paymentRef: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, data: assets };
  } catch (err: unknown) {
    console.error("getAssetInventoryAction error:", err);
    return { success: false, error: "Failed to fetch asset inventory" };
  }
}

// -------------------------------------------------------------
// 11. ASSET REPORTS & STOCK VALUATION
// -------------------------------------------------------------
export async function getAssetReportsAction(filters?: {
  dateFrom?: string;
  dateTo?: string;
  locationType?: AssetLocationType;
  branchId?: string;
  category?: AssetCategory;
}) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const where: Record<string, unknown> = {};

    if (filters?.locationType) where.locationType = filters.locationType;
    if (filters?.branchId) where.branchId = filters.branchId;
    if (filters?.category) where.category = filters.category;

    if (filters?.dateFrom || filters?.dateTo) {
      const dateFilter: Record<string, Date> = {};
      if (filters.dateFrom) dateFilter.gte = new Date(filters.dateFrom);
      if (filters.dateTo) {
        const to = new Date(filters.dateTo);
        to.setHours(23, 59, 59, 999);
        dateFilter.lte = to;
      }
      where.purchaseDate = dateFilter;
    }

    const assets = await prisma.asset.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, code: true } },
        assignedTo: { select: { id: true, name: true } },
      },
      orderBy: { purchaseDate: "desc" },
    });

    // Aggregate statistics
    let totalValuation = 0;
    const categoryCount: Record<string, { count: number; totalValue: number }> = {};
    const locationCount: Record<string, { count: number; totalValue: number }> = {};
    const deliveryStats = {
      received: 0,
      moved: 0,
      unmoved: 0,
    };

    assets.forEach((a) => {
      const cost = a.purchaseCost || 0;
      totalValuation += cost;

      // Category
      if (!categoryCount[a.category]) {
        categoryCount[a.category] = { count: 0, totalValue: 0 };
      }
      categoryCount[a.category].count += 1;
      categoryCount[a.category].totalValue += cost;

      // Location
      const locKey = a.branch?.name ? `Branch: ${a.branch.name}` : a.locationType;
      if (!locationCount[locKey]) {
        locationCount[locKey] = { count: 0, totalValue: 0 };
      }
      locationCount[locKey].count += 1;
      locationCount[locKey].totalValue += cost;

      // Delivery Status
      if (a.deliveryStatus === AssetDeliveryStatus.RECEIVED) deliveryStats.received += 1;
      else if (a.deliveryStatus === AssetDeliveryStatus.MOVED) deliveryStats.moved += 1;
      else deliveryStats.unmoved += 1;
    });

    return {
      success: true,
      data: {
        totalAssets: assets.length,
        totalValuation,
        categoryBreakdown: categoryCount,
        locationBreakdown: locationCount,
        deliveryStats,
        assets,
      },
    };
  } catch (err: unknown) {
    console.error("getAssetReportsAction error:", err);
    return { success: false, error: "Failed to generate asset reports" };
  }
}
