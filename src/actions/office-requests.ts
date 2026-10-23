"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import fs from "fs";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  OfficeRequestCategory,
  OfficeRequestPriority,
  OfficeRequestStatus,
  RoleLevel,
} from "@prisma/client";
import {
  canRaiseOfficeRequest,
  isAdminManager,
  isAccountsAdmin,
  canManageOfficeRequests,
} from "@/lib/rbac";
import { ActionResponse } from "@/lib/action-utils";
import { checkIsITRequirement } from "@/lib/office-requests-utils";

// --- FILE ATTACHMENT HELPER ---
async function saveAttachment(
  base64Data: string,
  originalName: string,
  subfolder: string = "general"
): Promise<{ url: string; name: string } | null> {
  try {
    const uploadsDir = path.join(
      process.cwd(),
      "public",
      "uploads",
      "office-requests",
      subfolder
    );
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const matches = base64Data.match(/^data:([A-Za-z-+/0-9]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return null;
    }

    const buffer = Buffer.from(matches[2], "base64");
    if (buffer.length > 5 * 1024 * 1024) {
      throw new Error("Attachment size cannot exceed 5MB");
    }

    const ext = path.extname(originalName) || ".bin";
    const safeName = path
      .basename(originalName, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "_");
    const filename = `${Date.now()}_${safeName}${ext}`;
    const filePath = path.join(uploadsDir, filename);

    fs.writeFileSync(filePath, buffer);
    return {
      url: `/uploads/office-requests/${subfolder}/${filename}`,
      name: originalName,
    };
  } catch (err) {
    console.error("Failed to save attachment:", err);
    return null;
  }
}

// --- AUTH HELPERS ---
async function getAuthUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Authentication required");
  }
  return session.user;
}

// --- INPUT SCHEMAS ---
const submitRequestSchema = z.object({
  title: z
    .string()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title cannot exceed 120 characters")
    .transform((val) => val.trim()),
  category: z.nativeEnum(OfficeRequestCategory, {
    message: "Please select a valid request category",
  }),
  itemDetails: z
    .string()
    .min(5, "Item details must be at least 5 characters")
    .max(2000, "Item details cannot exceed 2000 characters")
    .transform((val) => val.trim()),
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .positive("Quantity must be greater than zero"),
  unit: z.string().min(1, "Unit is required").default("Pieces"),
  departmentId: z.string().min(1, "Department is required"),
  branchId: z.string().optional().nullable(),
  priority: z
    .nativeEnum(OfficeRequestPriority)
    .default(OfficeRequestPriority.NORMAL),
  requiredByDate: z.string().optional().nullable(),
  additionalNotes: z.string().optional().nullable(),
  attachmentBase64: z.string().optional().nullable(),
  attachmentName: z.string().optional().nullable(),
});

const submitProposalSchema = z.object({
  requestId: z.string().min(1, "Request ID is required"),
  vendorName: z
    .string()
    .min(2, "Vendor name must be at least 2 characters")
    .max(150, "Vendor name cannot exceed 150 characters")
    .transform((val) => val.trim()),
  estimatedCost: z
    .number()
    .positive("Estimated cost must be greater than zero"),
  proposalNotes: z.string().optional().nullable(),
  proposalDocBase64: z.string().optional().nullable(),
  proposalDocName: z.string().optional().nullable(),
});

const acceptBudgetSchema = z.object({
  requestId: z.string().min(1, "Request ID is required"),
  budgetNotes: z.string().optional().nullable(),
});

const uploadReceiptSchema = z.object({
  requestId: z.string().min(1, "Request ID is required"),
  invoiceNumber: z
    .string()
    .min(2, "Invoice / Bill number is required")
    .max(100, "Invoice number cannot exceed 100 characters")
    .transform((val) => val.trim()),
  actualAmount: z
    .number()
    .positive("Actual purchase amount must be greater than zero"),
  receiptBase64: z.string().min(1, "Official receipt / bill document is required"),
  receiptName: z.string().min(1, "Receipt file name is required"),
});

const verifyStockSchema = z.object({
  requestId: z.string().min(1, "Request ID is required"),
  stockRemarks: z.string().optional().nullable(),
});

const rejectRequestSchema = z.object({
  requestId: z.string().min(1, "Request ID is required"),
  rejectionReason: z
    .string()
    .min(3, "Please provide a valid rejection reason (minimum 3 characters)")
    .transform((val) => val.trim()),
});

// ==========================================
// 1. STAGE 1: SUBMIT REQUISITION
// Only Department Managers / Heads can raise
// ==========================================
export async function submitOfficeRequestAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();

    // Enforce: Requisitions can only be raised by Department Managers
    if (!canRaiseOfficeRequest(user)) {
      return {
        success: false,
        error:
          "Unauthorized: Office requests can only be initiated by Department Managers or Corporate Administration.",
      };
    }

    const parsed = submitRequestSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const data = parsed.data;

    // Check for IT keyword in title and details
    const itKeyword =
      checkIsITRequirement(data.title) ||
      checkIsITRequirement(data.itemDetails);
    if (itKeyword) {
      return {
        success: false,
        error: `The requested item (${itKeyword}) is an IT asset. Please submit IT hardware requests through IT Asset Management → Asset Tickets.`,
        fieldErrors: {
          title: `IT asset detected: "${itKeyword}". Use IT Asset Management instead.`,
        },
      };
    }

    // Verify Department exists
    const dept = await prisma.department.findUnique({
      where: { id: data.departmentId },
    });
    if (!dept) {
      return {
        success: false,
        error: "Selected department does not exist",
        fieldErrors: { departmentId: "Invalid department" },
      };
    }

    // Resolve Branch if applicable
    const userRecord = await prisma.user.findUnique({
      where: { id: user.id },
      select: { branchId: true, departmentId: true },
    });
    const resolvedBranchId = data.branchId || userRecord?.branchId || null;

    // Handle optional file attachment
    let attachmentUrl: string | null = null;
    let attachmentName: string | null = null;
    if (data.attachmentBase64 && data.attachmentName) {
      const saved = await saveAttachment(
        data.attachmentBase64,
        data.attachmentName,
        "requisitions"
      );
      if (saved) {
        attachmentUrl = saved.url;
        attachmentName = saved.name;
      }
    }

    // Generate unique Request Number: OFR-YYYY-XXXX
    const year = new Date().getFullYear();
    const count = await prisma.officeRequest.count();
    const requestNumber = `OFR-${year}-${String(count + 1).padStart(4, "0")}`;

    // Create Request with initial status: PENDING_ADMIN_PROPOSAL
    const newRequest = await prisma.$transaction(async (tx) => {
      const req = await tx.officeRequest.create({
        data: {
          requestNumber,
          title: data.title,
          category: data.category,
          itemDetails: data.itemDetails,
          quantity: data.quantity,
          unit: data.unit,
          requesterId: user.id,
          departmentId: data.departmentId,
          branchId: resolvedBranchId,
          priority: data.priority,
          requiredByDate: data.requiredByDate
            ? new Date(data.requiredByDate)
            : null,
          additionalNotes: data.additionalNotes || null,
          attachmentUrl,
          attachmentName,
          status: OfficeRequestStatus.PENDING_ADMIN_PROPOSAL,
        },
      });

      // Audit history
      await tx.officeRequestHistory.create({
        data: {
          requestId: req.id,
          action: "REQUISITION_RAISED",
          toStatus: OfficeRequestStatus.PENDING_ADMIN_PROPOSAL,
          performedById: user.id,
          notes: `Requisition raised by Department Manager for ${dept.name}`,
        },
      });

      // Notify Admin Managers & Super Admins
      const adminUsers = await tx.user.findMany({
        where: {
          OR: [
            { designation: { title: { contains: "Admin", mode: "insensitive" } } },
            { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
          ],
        },
        select: { id: true },
      });

      for (const admin of adminUsers) {
        if (admin.id !== user.id) {
          await tx.officeRequestNotification.create({
            data: {
              requestId: req.id,
              userId: admin.id,
              title: "New Office Request Awaiting Proposal",
              message: `Request ${req.requestNumber} ("${req.title}") submitted by ${dept.name}. Please prepare proposal.`,
              type: "INFO",
            },
          });
        }
      }

      return req;
    });

    revalidatePath("/office-requests");
    return { success: true, data: newRequest };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to submit request";
    return { success: false, error: message };
  }
}

// ==========================================
// 2. STAGE 2: ADMIN MANAGER SUBMITS PROPOSAL
// Moves: PENDING_ADMIN_PROPOSAL -> PENDING_ACCOUNTS_APPROVAL
// ==========================================
export async function submitProposalAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();

    if (!isAdminManager(user)) {
      return {
        success: false,
        error:
          "Unauthorized: Only the Admin Manager or Super Admin can prepare and submit proposals.",
      };
    }

    const parsed = submitProposalSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const {
      requestId,
      vendorName,
      estimatedCost,
      proposalNotes,
      proposalDocBase64,
      proposalDocName,
    } = parsed.data;

    const request = await prisma.officeRequest.findUnique({
      where: { id: requestId },
      include: { requester: true, department: true },
    });

    if (!request) {
      return { success: false, error: "Request not found" };
    }

    if (request.status !== OfficeRequestStatus.PENDING_ADMIN_PROPOSAL) {
      return {
        success: false,
        error: `Cannot submit proposal for request with status "${request.status}"`,
      };
    }

    // Save proposal doc if provided
    let proposalDocUrl: string | null = null;
    let savedDocName: string | null = null;
    if (proposalDocBase64 && proposalDocName) {
      const saved = await saveAttachment(
        proposalDocBase64,
        proposalDocName,
        "proposals"
      );
      if (saved) {
        proposalDocUrl = saved.url;
        savedDocName = saved.name;
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const req = await tx.officeRequest.update({
        where: { id: requestId },
        data: {
          status: OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL,
          vendorName,
          estimatedCost,
          proposalNotes: proposalNotes || null,
          proposalDocUrl,
          proposalDocName: savedDocName,
          proposedById: user.id,
          proposedAt: new Date(),
        },
      });

      // Audit History
      await tx.officeRequestHistory.create({
        data: {
          requestId: req.id,
          action: "PROPOSAL_SUBMITTED",
          fromStatus: OfficeRequestStatus.PENDING_ADMIN_PROPOSAL,
          toStatus: OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL,
          performedById: user.id,
          notes: `Admin Manager submitted proposal: Vendor "${vendorName}", Est. Cost ₹${estimatedCost.toLocaleString("en-IN")}.`,
        },
      });

      // Notify Accounts Admin & Super Admin
      const accountsUsers = await tx.user.findMany({
        where: {
          OR: [
            { designation: { title: { contains: "Account", mode: "insensitive" } } },
            { designation: { title: { contains: "Finance", mode: "insensitive" } } },
            { department: { name: { contains: "Finance", mode: "insensitive" } } },
            { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
          ],
        },
        select: { id: true },
      });

      for (const acc of accountsUsers) {
        if (acc.id !== user.id) {
          await tx.officeRequestNotification.create({
            data: {
              requestId: req.id,
              userId: acc.id,
              title: "Procurement Proposal Awaiting Budget Approval",
              message: `Proposal submitted for ${req.requestNumber} (${req.title}) with Est. Cost ₹${estimatedCost.toLocaleString("en-IN")}. Please review and approve budget.`,
              type: "INFO",
            },
          });
        }
      }

      // Notify requester that proposal has been sent to Accounts
      await tx.officeRequestNotification.create({
        data: {
          requestId: req.id,
          userId: req.requesterId,
          title: "Proposal Prepared for Your Request",
          message: `Admin Manager prepared a quotation (Vendor: ${vendorName}, Est. ₹${estimatedCost.toLocaleString("en-IN")}) and forwarded it to Accounts.`,
          type: "INFO",
        },
      });

      return req;
    });

    revalidatePath("/office-requests");
    return { success: true, data: updated };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to submit proposal";
    return { success: false, error: message };
  }
}

// ==========================================
// 3. STAGE 3: ACCOUNTS ADMIN ACCEPTS BUDGET
// Moves: PENDING_ACCOUNTS_APPROVAL -> PURCHASE_AUTHORIZED
// ==========================================
export async function acceptProposalBudgetAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();

    if (!isAccountsAdmin(user)) {
      return {
        success: false,
        error:
          "Unauthorized: Only the Accounts Admin or Super Admin can approve proposal budgets.",
      };
    }

    const parsed = acceptBudgetSchema.safeParse(formData);
    if (!parsed.success) {
      return { success: false, error: "Validation failed" };
    }

    const { requestId, budgetNotes } = parsed.data;

    const request = await prisma.officeRequest.findUnique({
      where: { id: requestId },
      include: { requester: true, proposedBy: true },
    });

    if (!request) {
      return { success: false, error: "Request not found" };
    }

    if (request.status !== OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL) {
      return {
        success: false,
        error: `Cannot accept budget for request with status "${request.status}"`,
      };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const req = await tx.officeRequest.update({
        where: { id: requestId },
        data: {
          status: OfficeRequestStatus.PURCHASE_AUTHORIZED,
          budgetApprovedById: user.id,
          budgetApprovedAt: new Date(),
          budgetNotes: budgetNotes || null,
        },
      });

      // Audit History
      await tx.officeRequestHistory.create({
        data: {
          requestId: req.id,
          action: "BUDGET_APPROVED",
          fromStatus: OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL,
          toStatus: OfficeRequestStatus.PURCHASE_AUTHORIZED,
          performedById: user.id,
          notes: `Accounts Admin sanctioned budget of ₹${(req.estimatedCost || 0).toLocaleString("en-IN")}. Purchase authorized.`,
        },
      });

      // Notify Admin Manager that purchase is authorized
      if (req.proposedById) {
        await tx.officeRequestNotification.create({
          data: {
            requestId: req.id,
            userId: req.proposedById,
            title: "Purchase Authorized by Accounts",
            message: `Budget sanctioned for ${req.requestNumber} ("${req.title}"). You may now proceed with procurement and upload the vendor bill.`,
            type: "SUCCESS",
          },
        });
      }

      // Notify Requester
      await tx.officeRequestNotification.create({
        data: {
          requestId: req.id,
          userId: req.requesterId,
          title: "Budget Approved for Your Request",
          message: `Accounts approved the budget for ${req.requestNumber}. Admin Manager is proceeding with procurement.`,
          type: "SUCCESS",
        },
      });

      return req;
    });

    revalidatePath("/office-requests");
    return { success: true, data: updated };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to accept budget";
    return { success: false, error: message };
  }
}

// ==========================================
// 4. STAGE 4: ADMIN MANAGER UPLOADS PURCHASE RECEIPT
// Moves: PURCHASE_AUTHORIZED -> RECEIPT_SUBMITTED
// ==========================================
export async function uploadPurchaseReceiptAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();

    if (!isAdminManager(user)) {
      return {
        success: false,
        error:
          "Unauthorized: Only the Admin Manager or Super Admin can upload purchase receipts.",
      };
    }

    const parsed = uploadReceiptSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { requestId, invoiceNumber, actualAmount, receiptBase64, receiptName } =
      parsed.data;

    const request = await prisma.officeRequest.findUnique({
      where: { id: requestId },
      include: { requester: true, budgetApprovedBy: true },
    });

    if (!request) {
      return { success: false, error: "Request not found" };
    }

    if (request.status !== OfficeRequestStatus.PURCHASE_AUTHORIZED) {
      return {
        success: false,
        error: `Cannot upload receipt for request with status "${request.status}"`,
      };
    }

    // Save receipt file
    const savedReceipt = await saveAttachment(
      receiptBase64,
      receiptName,
      "receipts"
    );
    if (!savedReceipt) {
      return {
        success: false,
        error: "Failed to save receipt file. Please ensure it is a valid PDF or image under 5MB.",
      };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const req = await tx.officeRequest.update({
        where: { id: requestId },
        data: {
          status: OfficeRequestStatus.RECEIPT_SUBMITTED,
          invoiceNumber,
          actualAmount,
          receiptUrl: savedReceipt.url,
          receiptName: savedReceipt.name,
          receiptUploadedById: user.id,
          receiptUploadedAt: new Date(),
        },
      });

      // Audit History
      await tx.officeRequestHistory.create({
        data: {
          requestId: req.id,
          action: "RECEIPT_SUBMITTED",
          fromStatus: OfficeRequestStatus.PURCHASE_AUTHORIZED,
          toStatus: OfficeRequestStatus.RECEIPT_SUBMITTED,
          performedById: user.id,
          notes: `Admin Manager uploaded receipt: Invoice #${invoiceNumber}, Billed Amount ₹${actualAmount.toLocaleString("en-IN")}.`,
        },
      });

      // Notify Accounts Admin to verify invoice & accept stock
      const accountsUsers = await tx.user.findMany({
        where: {
          OR: [
            { designation: { title: { contains: "Account", mode: "insensitive" } } },
            { designation: { title: { contains: "Finance", mode: "insensitive" } } },
            { department: { name: { contains: "Finance", mode: "insensitive" } } },
            { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
          ],
        },
        select: { id: true },
      });

      for (const acc of accountsUsers) {
        if (acc.id !== user.id) {
          await tx.officeRequestNotification.create({
            data: {
              requestId: req.id,
              userId: acc.id,
              title: "Vendor Invoice Uploaded — Awaiting Stock Verification",
              message: `Invoice #${invoiceNumber} (₹${actualAmount.toLocaleString("en-IN")}) uploaded for ${req.requestNumber}. Please verify and confirm stock received.`,
              type: "INFO",
            },
          });
        }
      }

      return req;
    });

    revalidatePath("/office-requests");
    return { success: true, data: updated };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to upload purchase receipt";
    return { success: false, error: message };
  }
}

// ==========================================
// 5. STAGE 5: ACCOUNTS ADMIN VERIFIES INVOICE & ACCEPTS STOCK
// Moves: RECEIPT_SUBMITTED -> STOCK_RECEIVED (COMPLETED)
// ==========================================
export async function verifyAndAcceptStockAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();

    if (!isAccountsAdmin(user)) {
      return {
        success: false,
        error:
          "Unauthorized: Only the Accounts Admin or Super Admin can verify invoice receipts and confirm stock delivery.",
      };
    }

    const parsed = verifyStockSchema.safeParse(formData);
    if (!parsed.success) {
      return { success: false, error: "Validation failed" };
    }

    const { requestId, stockRemarks } = parsed.data;

    const request = await prisma.officeRequest.findUnique({
      where: { id: requestId },
      include: { requester: true, proposedBy: true },
    });

    if (!request) {
      return { success: false, error: "Request not found" };
    }

    if (request.status !== OfficeRequestStatus.RECEIPT_SUBMITTED) {
      return {
        success: false,
        error: `Cannot verify stock for request with status "${request.status}"`,
      };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const req = await tx.officeRequest.update({
        where: { id: requestId },
        data: {
          status: OfficeRequestStatus.STOCK_RECEIVED,
          stockAcceptedById: user.id,
          stockAcceptedAt: new Date(),
          stockRemarks: stockRemarks || null,
        },
      });

      // Audit History
      await tx.officeRequestHistory.create({
        data: {
          requestId: req.id,
          action: "STOCK_RECEIVED",
          fromStatus: OfficeRequestStatus.RECEIPT_SUBMITTED,
          toStatus: OfficeRequestStatus.STOCK_RECEIVED,
          performedById: user.id,
          notes: `Accounts Admin verified vendor receipt and confirmed stock received. ${stockRemarks ? `Remarks: ${stockRemarks}` : ""}`,
        },
      });

      // Notify Requester (Department Manager)
      await tx.officeRequestNotification.create({
        data: {
          requestId: req.id,
          userId: req.requesterId,
          title: "Office Requisition Completed & Stock Received",
          message: `Your requisition ${req.requestNumber} ("${req.title}") is fully completed and verified by Accounts. Items are ready for use.`,
          type: "SUCCESS",
        },
      });

      // Notify Admin Manager
      if (req.proposedById) {
        await tx.officeRequestNotification.create({
          data: {
            requestId: req.id,
            userId: req.proposedById,
            title: "Requisition Closed & Stock Received",
            message: `Stock confirmed and ticket ${req.requestNumber} successfully closed by Accounts.`,
            type: "SUCCESS",
          },
        });
      }

      return req;
    });

    revalidatePath("/office-requests");
    return { success: true, data: updated };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to verify stock";
    return { success: false, error: message };
  }
}

// ==========================================
// 6. REJECT REQUEST (Admin Manager or Accounts Admin)
// ==========================================
export async function rejectOfficeRequestAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();

    if (!isAdminManager(user) && !isAccountsAdmin(user)) {
      return {
        success: false,
        error:
          "Unauthorized: Only the Admin Manager, Accounts Admin, or Super Admin can reject requisitions.",
      };
    }

    const parsed = rejectRequestSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { requestId, rejectionReason } = parsed.data;

    const request = await prisma.officeRequest.findUnique({
      where: { id: requestId },
      include: { requester: true },
    });

    if (!request) {
      return { success: false, error: "Request not found" };
    }

    if (
      request.status === OfficeRequestStatus.STOCK_RECEIVED ||
      request.status === OfficeRequestStatus.CANCELLED ||
      request.status === OfficeRequestStatus.REJECTED
    ) {
      return {
        success: false,
        error: `Cannot reject request with terminal status "${request.status}"`,
      };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const req = await tx.officeRequest.update({
        where: { id: requestId },
        data: {
          status: OfficeRequestStatus.REJECTED,
          rejectedById: user.id,
          rejectedAt: new Date(),
          rejectionReason,
        },
      });

      // Audit History
      await tx.officeRequestHistory.create({
        data: {
          requestId: req.id,
          action: "REJECTED",
          fromStatus: request.status,
          toStatus: OfficeRequestStatus.REJECTED,
          performedById: user.id,
          notes: `Disapproved. Reason: ${rejectionReason}`,
        },
      });

      // Notify Requester
      await tx.officeRequestNotification.create({
        data: {
          requestId: req.id,
          userId: req.requesterId,
          title: "Office Request Rejected",
          message: `Your request ${req.requestNumber} was rejected. Reason: ${rejectionReason}`,
          type: "ERROR",
        },
      });

      return req;
    });

    revalidatePath("/office-requests");
    return { success: true, data: updated };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to reject request";
    return { success: false, error: message };
  }
}

// ==========================================
// 7. CANCEL REQUEST (Requester self-cancel while pending proposal)
// ==========================================
export async function cancelOfficeRequestAction({
  requestId,
  cancelReason,
}: {
  requestId: string;
  cancelReason?: string;
}): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();

    const request = await prisma.officeRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      return { success: false, error: "Request not found" };
    }

    const isOwner = request.requesterId === user.id;
    const isSuperAdmin = user.roleLevel === RoleLevel.SUPER_ADMIN;
    if (!isOwner && !isSuperAdmin) {
      return {
        success: false,
        error: "You can only cancel your own pending requests",
      };
    }

    if (request.status !== OfficeRequestStatus.PENDING_ADMIN_PROPOSAL) {
      return {
        success: false,
        error: `Only newly raised requests can be cancelled. Current status is "${request.status}".`,
      };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const req = await tx.officeRequest.update({
        where: { id: requestId },
        data: {
          status: OfficeRequestStatus.CANCELLED,
        },
      });

      await tx.officeRequestHistory.create({
        data: {
          requestId: req.id,
          action: "CANCELLED",
          fromStatus: OfficeRequestStatus.PENDING_ADMIN_PROPOSAL,
          toStatus: OfficeRequestStatus.CANCELLED,
          performedById: user.id,
          notes: cancelReason || "Cancelled by requester",
        },
      });

      return req;
    });

    revalidatePath("/office-requests");
    return { success: true, data: updated };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to cancel request";
    return { success: false, error: message };
  }
}

// ==========================================
// 8. ADD AUDIT NOTE
// ==========================================
export async function addOfficeRequestNoteAction({
  requestId,
  note,
}: {
  requestId: string;
  note: string;
}): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();

    if (!canManageOfficeRequests(user)) {
      return { success: false, error: "Unauthorized" };
    }

    if (!note || note.trim().length === 0) {
      return { success: false, error: "Note cannot be empty" };
    }

    const request = await prisma.officeRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      return { success: false, error: "Request not found" };
    }

    await prisma.officeRequestHistory.create({
      data: {
        requestId: request.id,
        action: "NOTE_ADDED",
        performedById: user.id,
        notes: note.trim(),
      },
    });

    revalidatePath("/office-requests");
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to add note";
    return { success: false, error: message };
  }
}

// ==========================================
// 9. NOTIFICATION ACTIONS
// ==========================================
export async function markOfficeNotificationReadAction(
  notificationId: string
): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();
    await prisma.officeRequestNotification.updateMany({
      where: { id: notificationId, userId: user.id },
      data: { isRead: true },
    });
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update notification";
    return { success: false, error: message };
  }
}

export async function markAllOfficeNotificationsReadAction(): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();
    await prisma.officeRequestNotification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to mark all notifications as read";
    return { success: false, error: message };
  }
}

export async function clearAllOfficeNotificationsAction(): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();
    await prisma.officeRequestNotification.deleteMany({
      where: { userId: user.id },
    });
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to clear notifications";
    return { success: false, error: message };
  }
}

export async function deleteOfficeNotificationAction(
  notificationId: string
): Promise<ActionResponse> {
  try {
    const user = await getAuthUser();
    await prisma.officeRequestNotification.deleteMany({
      where: { id: notificationId, userId: user.id },
    });
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to delete notification";
    return { success: false, error: message };
  }
}
