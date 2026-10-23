"use client";

import React, { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  OfficeRequestCategory,
  OfficeRequestPriority,
  OfficeRequestStatus,
  RoleLevel,
} from "@prisma/client";
import {
  Package,
  Plus,
  Search,
  Filter,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Check,
  AlertTriangle,
  FileText,
  Building2,
  Calendar,
  Layers,
  ArrowRight,
  ChevronRight,
  MessageSquare,
  FileCheck,
  Ban,
  Bell,
  Paperclip,
  Trash2,
  Loader2,
  Eye,
  Info,
  DollarSign,
  Receipt,
  UploadCloud,
  ExternalLink,
  ShieldCheck,
  Store,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { SlideOver } from "@/components/ui/slide-over";
import { toast } from "@/components/ui/toast";
import {
  submitOfficeRequestAction,
  submitProposalAction,
  acceptProposalBudgetAction,
  uploadPurchaseReceiptAction,
  verifyAndAcceptStockAction,
  rejectOfficeRequestAction,
  cancelOfficeRequestAction,
  addOfficeRequestNoteAction,
  markOfficeNotificationReadAction,
  markAllOfficeNotificationsReadAction,
  clearAllOfficeNotificationsAction,
  deleteOfficeNotificationAction,
} from "@/actions/office-requests";
import { checkIsITRequirement } from "@/lib/office-requests-utils";

// Category display mapping
export const CATEGORY_LABELS: Record<OfficeRequestCategory, string> = {
  [OfficeRequestCategory.STATIONERY]: "Stationery",
  [OfficeRequestCategory.OFFICE_SUPPLIES]: "Office Supplies",
  [OfficeRequestCategory.PRINTING_PAPER]: "Printing & Paper Supplies",
  [OfficeRequestCategory.OFFICE_EQUIPMENT_NON_IT]: "Office Equipment (Non-IT)",
  [OfficeRequestCategory.FURNITURE_FIXTURES]: "Furniture & Fixtures",
  [OfficeRequestCategory.CLEANING_HOUSEKEEPING]: "Cleaning & Housekeeping",
  [OfficeRequestCategory.PANTRY_SUPPLIES]: "Pantry Supplies",
  [OfficeRequestCategory.OTHER_NON_IT]: "Other Non-IT Requisitions",
};

export const UNIT_OPTIONS = [
  "Pieces",
  "Packs",
  "Boxes",
  "Sets",
  "Reams",
  "Bottles",
  "Other",
] as const;

export const PRIORITY_CONFIG: Record<
  OfficeRequestPriority,
  { label: string; badge: string }
> = {
  [OfficeRequestPriority.LOW]: {
    label: "Low",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
  },
  [OfficeRequestPriority.NORMAL]: {
    label: "Normal",
    badge: "bg-neutral-100 text-neutral-800 border-neutral-200",
  },
  [OfficeRequestPriority.HIGH]: {
    label: "High",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
  },
  [OfficeRequestPriority.URGENT]: {
    label: "Urgent",
    badge: "bg-rose-50 text-rose-800 border-rose-200 font-bold",
  },
};

export const STATUS_CONFIG: Record<
  OfficeRequestStatus,
  { label: string; stage: string; badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  [OfficeRequestStatus.PENDING_ADMIN_PROPOSAL]: {
    label: "Awaiting Proposal",
    stage: "Stage 1 / 5",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    icon: Clock,
  },
  [OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL]: {
    label: "Proposal in Accounts Review",
    stage: "Stage 2 / 5",
    badge: "bg-blue-50 text-blue-800 border-blue-200",
    icon: FileCheck,
  },
  [OfficeRequestStatus.PURCHASE_AUTHORIZED]: {
    label: "Purchase Authorized",
    stage: "Stage 3 / 5",
    badge: "bg-indigo-50 text-indigo-800 border-indigo-200",
    icon: Store,
  },
  [OfficeRequestStatus.RECEIPT_SUBMITTED]: {
    label: "Receipt Awaiting Verification",
    stage: "Stage 4 / 5",
    badge: "bg-purple-50 text-purple-800 border-purple-200",
    icon: Receipt,
  },
  [OfficeRequestStatus.STOCK_RECEIVED]: {
    label: "Stock Received (Closed)",
    stage: "Stage 5 / 5",
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: CheckCircle2,
  },
  [OfficeRequestStatus.REJECTED]: {
    label: "Rejected",
    stage: "Disapproved",
    badge: "bg-rose-50 text-rose-800 border-rose-200",
    icon: XCircle,
  },
  [OfficeRequestStatus.CANCELLED]: {
    label: "Cancelled",
    stage: "Withdrawn",
    badge: "bg-neutral-100 text-neutral-600 border-neutral-200",
    icon: Ban,
  },
};

interface HistoryItem {
  id: string;
  action: string;
  fromStatus: OfficeRequestStatus | null;
  toStatus: OfficeRequestStatus | null;
  notes: string | null;
  createdAt: Date | string;
  performedBy: {
    id: string;
    name: string;
    employeeId: string;
  };
}

export interface OfficeRequestItem {
  id: string;
  requestNumber: string;
  title: string;
  category: OfficeRequestCategory;
  itemDetails: string;
  quantity: number;
  unit: string;
  priority: OfficeRequestPriority;
  requiredByDate: Date | string | null;
  additionalNotes: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  status: OfficeRequestStatus;

  // Stage 2: Proposal
  vendorName: string | null;
  estimatedCost: number | null;
  proposalNotes: string | null;
  proposalDocUrl: string | null;
  proposalDocName: string | null;
  proposedById: string | null;
  proposedBy?: { id: string; name: string; employeeId: string } | null;
  proposedAt: Date | string | null;

  // Stage 3: Budget Approval
  budgetApprovedById: string | null;
  budgetApprovedBy?: { id: string; name: string; employeeId: string } | null;
  budgetApprovedAt: Date | string | null;
  budgetNotes: string | null;

  // Stage 4: Receipt Upload
  invoiceNumber: string | null;
  actualAmount: number | null;
  receiptUrl: string | null;
  receiptName: string | null;
  receiptUploadedById: string | null;
  receiptUploadedBy?: { id: string; name: string; employeeId: string } | null;
  receiptUploadedAt: Date | string | null;

  // Stage 5: Final Stock Verification
  stockAcceptedById: string | null;
  stockAcceptedBy?: { id: string; name: string; employeeId: string } | null;
  stockAcceptedAt: Date | string | null;
  stockRemarks: string | null;

  // Rejection
  rejectedById: string | null;
  rejectedBy?: { id: string; name: string; employeeId: string } | null;
  rejectedAt: Date | string | null;
  rejectionReason: string | null;

  createdAt: Date | string;
  updatedAt: Date | string;
  requesterId?: string;
  requester: {
    id: string;
    name: string;
    employeeId: string;
    email: string;
  };
  departmentId: string;
  department: {
    id: string;
    name: string;
    code: string;
  };
  branch?: {
    id: string;
    name: string;
    code: string;
  } | null;
  history: HistoryItem[];
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: Date | string;
  request?: {
    id: string;
    requestNumber: string;
    title: string;
    status: OfficeRequestStatus;
  } | null;
}

interface CurrentUser {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  roleLevel: RoleLevel;
  designationTitle: string;
  departmentId: string | null;
  departmentName: string | null;
  branchId: string | null;
  branchName: string | null;
}

interface OfficeRequestsClientProps {
  currentUser: CurrentUser;
  canRaise: boolean;
  isAdminManager: boolean;
  isAccountsAdmin: boolean;
  isManager: boolean;
  departments: { id: string; name: string; code: string }[];
  branches: { id: string; name: string; code: string }[];
  myRequests: OfficeRequestItem[];
  allRequests: OfficeRequestItem[];
  notifications: NotificationItem[];
}

export function OfficeRequestsClient({
  currentUser,
  canRaise,
  isAdminManager,
  isAccountsAdmin,
  isManager,
  departments,
  branches,
  myRequests,
  allRequests,
  notifications: initialNotifications,
}: OfficeRequestsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Primary list selection
  const requests = isManager ? allRequests : myRequests;

  // Dynamic Workflow Tabs
  const [activeTab, setActiveTab] = useState<
    "all" | "my_department" | "admin_proposals" | "accounts_budget" | "admin_purchases" | "accounts_stock" | "completed"
  >(() => {
    if (currentUser.roleLevel === RoleLevel.SUPER_ADMIN) return "all";
    if (isAdminManager) return "admin_proposals";
    if (isAccountsAdmin) return "accounts_budget";
    return currentUser.departmentId ? "my_department" : "all";
  });

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");

  // Notifications drawer
  const [notifications, setNotifications] = useState(initialNotifications);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Selected item for drawer
  const [selectedRequest, setSelectedRequest] = useState<OfficeRequestItem | null>(null);

  // Modals state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<OfficeRequestItem | null>(null);

  // Form States: New Requisition
  const [newForm, setNewForm] = useState<{
    title: string;
    category: OfficeRequestCategory;
    itemDetails: string;
    quantity: number;
    unit: string;
    departmentId: string;
    branchId: string;
    priority: OfficeRequestPriority;
    requiredByDate: string;
    additionalNotes: string;
    attachmentBase64: string;
    attachmentName: string;
  }>({
    title: "",
    category: OfficeRequestCategory.STATIONERY,
    itemDetails: "",
    quantity: 1,
    unit: "Pieces",
    departmentId: currentUser.departmentId || departments[0]?.id || "",
    branchId: currentUser.branchId || "",
    priority: OfficeRequestPriority.NORMAL,
    requiredByDate: "",
    additionalNotes: "",
    attachmentBase64: "",
    attachmentName: "",
  });
  const [newErrors, setNewErrors] = useState<Record<string, string>>({});
  const [itWarning, setItWarning] = useState<string | null>(null);

  // Form States: Stage 2 Proposal (Admin Manager)
  const [proposalForm, setProposalForm] = useState({
    vendorName: "",
    estimatedCost: "",
    proposalNotes: "",
    proposalDocBase64: "",
    proposalDocName: "",
  });
  const [proposalErrors, setProposalErrors] = useState<Record<string, string>>({});

  // Form States: Stage 3 Budget (Accounts Admin)
  const [budgetNotes, setBudgetNotes] = useState("");

  // Form States: Stage 4 Receipt Upload (Admin Manager)
  const [receiptForm, setReceiptForm] = useState({
    invoiceNumber: "",
    actualAmount: "",
    receiptBase64: "",
    receiptName: "",
  });
  const [receiptErrors, setReceiptErrors] = useState<Record<string, string>>({});

  // Form States: Stage 5 Stock Acceptance (Accounts Admin)
  const [stockRemarks, setStockRemarks] = useState("");

  // Rejection Form
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  // Audit note form
  const [newAuditNote, setNewAuditNote] = useState("");

  // Stage Counters
  const counters = useMemo(() => {
    return {
      all: requests.length,
      my_department: requests.filter((r) => (r.requester?.id === currentUser.id || r.requesterId === currentUser.id || r.departmentId === currentUser.departmentId)).length,
      admin_proposals: requests.filter((r) => r.status === OfficeRequestStatus.PENDING_ADMIN_PROPOSAL).length,
      accounts_budget: requests.filter((r) => r.status === OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL).length,
      admin_purchases: requests.filter((r) => r.status === OfficeRequestStatus.PURCHASE_AUTHORIZED).length,
      accounts_stock: requests.filter((r) => r.status === OfficeRequestStatus.RECEIPT_SUBMITTED).length,
      completed: requests.filter((r) => r.status === OfficeRequestStatus.STOCK_RECEIVED).length,
    };
  }, [requests, currentUser]);

  // Filtered requests based on active tab and filters
  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      // Tab filtering
      if (activeTab === "my_department") {
        const isMyReq = req.requester?.id === currentUser.id || req.requesterId === currentUser.id || req.departmentId === currentUser.departmentId;
        if (!isMyReq) return false;
      } else if (activeTab === "admin_proposals") {
        if (req.status !== OfficeRequestStatus.PENDING_ADMIN_PROPOSAL) return false;
      } else if (activeTab === "accounts_budget") {
        if (req.status !== OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL) return false;
      } else if (activeTab === "admin_purchases") {
        if (req.status !== OfficeRequestStatus.PURCHASE_AUTHORIZED) return false;
      } else if (activeTab === "accounts_stock") {
        if (req.status !== OfficeRequestStatus.RECEIPT_SUBMITTED) return false;
      } else if (activeTab === "completed") {
        if (req.status !== OfficeRequestStatus.STOCK_RECEIVED) return false;
      }

      // Search
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesQuery =
          req.requestNumber.toLowerCase().includes(query) ||
          req.title.toLowerCase().includes(query) ||
          req.requester.name.toLowerCase().includes(query) ||
          req.department.name.toLowerCase().includes(query) ||
          (req.vendorName && req.vendorName.toLowerCase().includes(query));
        if (!matchesQuery) return false;
      }

      // Category
      if (categoryFilter !== "ALL" && req.category !== categoryFilter) {
        return false;
      }

      // Department
      if (departmentFilter !== "ALL" && req.departmentId !== departmentFilter) {
        return false;
      }

      return true;
    });
  }, [requests, activeTab, searchQuery, categoryFilter, departmentFilter, currentUser]);

  // Handle IT Warning check
  const handleTitleOrDetailsChange = (title: string, details: string) => {
    const itKeyword = checkIsITRequirement(title) || checkIsITRequirement(details);
    setItWarning(itKeyword);
  };

  // File to base64 helper
  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onSuccess: (base64: string, name: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size cannot exceed 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      onSuccess(reader.result as string, file.name);
    };
    reader.readAsDataURL(file);
  };

  // Open Stage 2: Proposal Modal
  const openProposalModal = (req: OfficeRequestItem) => {
    setActionTarget(req);
    setProposalForm({
      vendorName: req.vendorName || "",
      estimatedCost: req.estimatedCost ? String(req.estimatedCost) : "",
      proposalNotes: req.proposalNotes || "",
      proposalDocBase64: "",
      proposalDocName: "",
    });
    setProposalErrors({});
    setIsProposalModalOpen(true);
  };

  // Open Stage 3: Budget Modal
  const openBudgetModal = (req: OfficeRequestItem) => {
    setActionTarget(req);
    setBudgetNotes(req.budgetNotes || "");
    setIsBudgetModalOpen(true);
  };

  // Open Stage 4: Receipt Modal
  const openReceiptModal = (req: OfficeRequestItem) => {
    setActionTarget(req);
    setReceiptForm({
      invoiceNumber: req.invoiceNumber || "",
      actualAmount: req.actualAmount ? String(req.actualAmount) : req.estimatedCost ? String(req.estimatedCost) : "",
      receiptBase64: "",
      receiptName: "",
    });
    setReceiptErrors({});
    setIsReceiptModalOpen(true);
  };

  // Open Stage 5: Stock Modal
  const openStockModal = (req: OfficeRequestItem) => {
    setActionTarget(req);
    setStockRemarks(req.stockRemarks || "");
    setIsStockModalOpen(true);
  };

  // Open Reject Modal
  const openRejectModal = (req: OfficeRequestItem) => {
    setActionTarget(req);
    setRejectionReason("");
    setRejectError("");
    setIsRejectModalOpen(true);
  };

  // 1. Submit Requisition
  const handleNewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNewErrors({});

    startTransition(async () => {
      const res = await submitOfficeRequestAction({
        ...newForm,
        quantity: Number(newForm.quantity),
      });

      if (res.success) {
        setIsNewModalOpen(false);
        toast.success("Office requisition submitted successfully. Forwarded to Admin Manager.");
        router.refresh();
      } else {
        if (res.fieldErrors) setNewErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // 2. Submit Proposal
  const handleProposalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;

    startTransition(async () => {
      const res = await submitProposalAction({
        requestId: actionTarget.id,
        vendorName: proposalForm.vendorName,
        estimatedCost: Number(proposalForm.estimatedCost),
        proposalNotes: proposalForm.proposalNotes,
        proposalDocBase64: proposalForm.proposalDocBase64 || null,
        proposalDocName: proposalForm.proposalDocName || null,
      });

      if (res.success) {
        setIsProposalModalOpen(false);
        toast.success("Proposal forwarded to Accounts Admin for budget verification.");
        router.refresh();
      } else {
        if (res.fieldErrors) setProposalErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // 3. Accept Budget
  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;

    startTransition(async () => {
      const res = await acceptProposalBudgetAction({
        requestId: actionTarget.id,
        budgetNotes,
      });

      if (res.success) {
        setIsBudgetModalOpen(false);
        toast.success("Budget sanctioned. Admin Manager is authorized to proceed with procurement.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to approve budget");
      }
    });
  };

  // 4. Upload Receipt
  const handleReceiptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;

    if (!receiptForm.receiptBase64) {
      setReceiptErrors({ receipt: "Official invoice / receipt document is required" });
      return;
    }

    startTransition(async () => {
      const res = await uploadPurchaseReceiptAction({
        requestId: actionTarget.id,
        invoiceNumber: receiptForm.invoiceNumber,
        actualAmount: Number(receiptForm.actualAmount),
        receiptBase64: receiptForm.receiptBase64,
        receiptName: receiptForm.receiptName,
      });

      if (res.success) {
        setIsReceiptModalOpen(false);
        toast.success("Purchase receipt uploaded. Forwarded to Accounts for stock verification.");
        router.refresh();
      } else {
        if (res.fieldErrors) setReceiptErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // 5. Verify Stock
  const handleStockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;

    startTransition(async () => {
      const res = await verifyAndAcceptStockAction({
        requestId: actionTarget.id,
        stockRemarks,
      });

      if (res.success) {
        setIsStockModalOpen(false);
        toast.success("Stock confirmed and requisition successfully closed.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to verify stock");
      }
    });
  };

  // Reject Request
  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;

    if (!rejectionReason.trim()) {
      setRejectError("Rejection reason is mandatory");
      return;
    }

    startTransition(async () => {
      const res = await rejectOfficeRequestAction({
        requestId: actionTarget.id,
        rejectionReason,
      });

      if (res.success) {
        setIsRejectModalOpen(false);
        toast.success("Requisition has been rejected.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to reject requisition");
      }
    });
  };

  // Cancel Request (Requester)
  const handleCancelRequest = (req: OfficeRequestItem) => {
    if (!confirm(`Cancel request ${req.requestNumber} ("${req.title}")?`)) return;

    startTransition(async () => {
      const res = await cancelOfficeRequestAction({ requestId: req.id });
      if (res.success) {
        toast.success("Requisition cancelled.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to cancel request");
      }
    });
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      "Ticket #",
      "Title",
      "Category",
      "Department",
      "Requester",
      "Status",
      "Vendor",
      "Est. Cost (₹)",
      "Actual Amount (₹)",
      "Created Date",
    ];

    const rows = filteredRequests.map((r) => [
      r.requestNumber,
      `"${r.title.replace(/"/g, '""')}"`,
      r.category,
      `"${r.department.name}"`,
      `"${r.requester.name}"`,
      r.status,
      `"${r.vendorName || "N/A"}"`,
      r.estimatedCost || "",
      r.actualAmount || "",
      new Date(r.createdAt).toISOString().split("T")[0],
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const encoded = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encoded);
    link.setAttribute("download", `Office_Requests_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* 1. CLEAN HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4EAE5]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-[#17231C]">
              Office Requisitions & Procurement
            </h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]">
              Corporate HQ
            </span>
          </div>
          <p className="text-xs text-[#66736A] mt-1">
            Department requisitions, vendor proposals, budget verifications, and delivery receipts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Notifications Button */}
          <button
            type="button"
            onClick={() => setIsNotificationsOpen(true)}
            className="relative p-2 rounded-lg border border-[#E4EAE5] bg-white hover:bg-[#F7F9F8] text-[#66736A] hover:text-[#17231C] transition-colors cursor-pointer"
            title="Procurement Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#D92D20] text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#E4EAE5] bg-white hover:bg-[#F7F9F8] text-[#17231C] transition-colors cursor-pointer shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-[#66736A]" />
            Export CSV
          </button>

          {/* Executive Read-Only Badge for Super Admin / New Requisition Button */}
          {currentUser.roleLevel === RoleLevel.SUPER_ADMIN ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5] shadow-2xs">
              <Eye className="w-3.5 h-3.5" />
              Executive Read-Only View
            </span>
          ) : canRaise ? (
            <button
              type="button"
              onClick={() => {
                setNewForm({
                  title: "",
                  category: OfficeRequestCategory.STATIONERY,
                  itemDetails: "",
                  quantity: 1,
                  unit: "Pieces",
                  departmentId: currentUser.departmentId || departments[0]?.id || "",
                  branchId: currentUser.branchId || "",
                  priority: OfficeRequestPriority.NORMAL,
                  requiredByDate: "",
                  additionalNotes: "",
                  attachmentBase64: "",
                  attachmentName: "",
                });
                setNewErrors({});
                setItWarning(null);
                setIsNewModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-[#087443] hover:bg-[#065b35] text-white shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Requisition
            </button>
          ) : null}
        </div>
      </div>

      {/* 2. REFINED KPI METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab("admin_proposals")}
          className={`p-3.5 bg-white rounded-xl border text-left transition-all hover:shadow-xs cursor-pointer ${
            activeTab === "admin_proposals" ? "border-amber-400 ring-2 ring-amber-100 bg-amber-50/20" : "border-[#E4EAE5]"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-amber-700 uppercase">
            <span>Stage 1</span>
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          </div>
          <div className="text-2xl font-bold text-[#17231C] mt-1.5">
            {counters.admin_proposals}
          </div>
          <div className="text-xs font-semibold text-[#17231C] mt-0.5 truncate">
            Awaiting Proposal
          </div>
          <div className="text-[10px] text-[#66736A] mt-0.5">
            Admin Manager
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("accounts_budget")}
          className={`p-3.5 bg-white rounded-xl border text-left transition-all hover:shadow-xs cursor-pointer ${
            activeTab === "accounts_budget" ? "border-blue-400 ring-2 ring-blue-100 bg-blue-50/20" : "border-[#E4EAE5]"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-blue-700 uppercase">
            <span>Stage 2</span>
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          </div>
          <div className="text-2xl font-bold text-[#17231C] mt-1.5">
            {counters.accounts_budget}
          </div>
          <div className="text-xs font-semibold text-[#17231C] mt-0.5 truncate">
            Budget Approval
          </div>
          <div className="text-[10px] text-[#66736A] mt-0.5">
            Accounts Admin
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("admin_purchases")}
          className={`p-3.5 bg-white rounded-xl border text-left transition-all hover:shadow-xs cursor-pointer ${
            activeTab === "admin_purchases" ? "border-indigo-400 ring-2 ring-indigo-100 bg-indigo-50/20" : "border-[#E4EAE5]"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-indigo-700 uppercase">
            <span>Stage 3</span>
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-[#17231C] mt-1.5">
            {counters.admin_purchases}
          </div>
          <div className="text-xs font-semibold text-[#17231C] mt-0.5 truncate">
            Authorized Purchase
          </div>
          <div className="text-[10px] text-[#66736A] mt-0.5">
            Admin Manager
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("accounts_stock")}
          className={`p-3.5 bg-white rounded-xl border text-left transition-all hover:shadow-xs cursor-pointer ${
            activeTab === "accounts_stock" ? "border-purple-400 ring-2 ring-purple-100 bg-purple-50/20" : "border-[#E4EAE5]"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-purple-700 uppercase">
            <span>Stage 4</span>
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
          </div>
          <div className="text-2xl font-bold text-[#17231C] mt-1.5">
            {counters.accounts_stock}
          </div>
          <div className="text-xs font-semibold text-[#17231C] mt-0.5 truncate">
            Stock Audit
          </div>
          <div className="text-[10px] text-[#66736A] mt-0.5">
            Accounts & Requester
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("completed")}
          className={`p-3.5 bg-white rounded-xl border text-left transition-all hover:shadow-xs cursor-pointer ${
            activeTab === "completed" ? "border-emerald-400 ring-2 ring-emerald-100 bg-emerald-50/20" : "border-[#E4EAE5]"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
            <span>Closed</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-[#087443] mt-1.5">
            {counters.completed}
          </div>
          <div className="text-xs font-semibold text-[#17231C] mt-0.5 truncate">
            Fully Received
          </div>
          <div className="text-[10px] text-[#66736A] mt-0.5">
            Completed Cycle
          </div>
        </button>
      </div>

      {/* 3. ACTIONABLE DESK BANNERS (Shown ONLY when there is actual pending work) */}
      {isAdminManager && (counters.admin_proposals > 0 || counters.admin_purchases > 0) && (
        <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-full bg-amber-100 flex items-center justify-center shrink-0 text-amber-800">
              <Building2 className="w-3.5 h-3.5" />
            </div>
            <span>
              <strong>Admin Action Required</strong>: You have{" "}
              <strong>{counters.admin_proposals}</strong> request(s) awaiting vendor proposal and{" "}
              <strong>{counters.admin_purchases}</strong> purchase(s) awaiting bill upload.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab(counters.admin_proposals > 0 ? "admin_proposals" : "admin_purchases")}
            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-700 transition-colors shrink-0 cursor-pointer"
          >
            Review Now
          </button>
        </div>
      )}

      {isAccountsAdmin && (counters.accounts_budget > 0 || counters.accounts_stock > 0) && (
        <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0 text-blue-800">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
            <span>
              <strong>Accounts Action Required</strong>: You have{" "}
              <strong>{counters.accounts_budget}</strong> proposal(s) awaiting budget verification and{" "}
              <strong>{counters.accounts_stock}</strong> receipt(s) awaiting stock audit.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab(counters.accounts_budget > 0 ? "accounts_budget" : "accounts_stock")}
            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors shrink-0 cursor-pointer"
          >
            Review Now
          </button>
        </div>
      )}

      {/* 4. WORKFLOW TABS (Strict chronological order: 1 -> 2 -> 3 -> 4 -> Completed) */}
      <div className="border-b border-[#E4EAE5] flex items-center gap-1 overflow-x-auto text-xs font-semibold pb-px scrollbar-none">
        {(isManager || currentUser.roleLevel === RoleLevel.SUPER_ADMIN) && (
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`px-3 py-2.5 border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "all"
                ? "border-[#087443] text-[#087443] font-bold"
                : "border-transparent text-[#66736A] hover:text-[#17231C]"
            }`}
          >
            <span>All Requests</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === "all" ? "bg-[#EDF7F0] text-[#087443]" : "bg-neutral-100 text-[#66736A]"
            }`}>
              {counters.all}
            </span>
          </button>
        )}

        {currentUser.departmentId && (
          <button
            type="button"
            onClick={() => setActiveTab("my_department")}
            className={`px-3 py-2.5 border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "my_department"
                ? "border-[#087443] text-[#087443] font-bold"
                : "border-transparent text-[#66736A] hover:text-[#17231C]"
            }`}
          >
            <span>My Department</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === "my_department" ? "bg-[#EDF7F0] text-[#087443]" : "bg-neutral-100 text-[#66736A]"
            }`}>
              {counters.my_department}
            </span>
          </button>
        )}

        {/* Stage 1: Admin Proposals */}
        {(isAdminManager || currentUser.roleLevel === RoleLevel.SUPER_ADMIN) && (
          <button
            type="button"
            onClick={() => setActiveTab("admin_proposals")}
            className={`px-3 py-2.5 border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "admin_proposals"
                ? "border-amber-600 text-amber-900 font-bold"
                : "border-transparent text-[#66736A] hover:text-[#17231C]"
            }`}
          >
            <span>1. Awaiting Proposal</span>
            {counters.admin_proposals > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                {counters.admin_proposals}
              </span>
            )}
          </button>
        )}

        {/* Stage 2: Accounts Budget */}
        {(isAccountsAdmin || currentUser.roleLevel === RoleLevel.SUPER_ADMIN) && (
          <button
            type="button"
            onClick={() => setActiveTab("accounts_budget")}
            className={`px-3 py-2.5 border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "accounts_budget"
                ? "border-blue-600 text-blue-900 font-bold"
                : "border-transparent text-[#66736A] hover:text-[#17231C]"
            }`}
          >
            <span>2. Budget Approvals</span>
            {counters.accounts_budget > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                {counters.accounts_budget}
              </span>
            )}
          </button>
        )}

        {/* Stage 3: Admin Purchases & Bill Upload */}
        {(isAdminManager || currentUser.roleLevel === RoleLevel.SUPER_ADMIN) && (
          <button
            type="button"
            onClick={() => setActiveTab("admin_purchases")}
            className={`px-3 py-2.5 border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "admin_purchases"
                ? "border-indigo-600 text-indigo-900 font-bold"
                : "border-transparent text-[#66736A] hover:text-[#17231C]"
            }`}
          >
            <span>3. Purchase & Bill</span>
            {counters.admin_purchases > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                {counters.admin_purchases}
              </span>
            )}
          </button>
        )}

        {/* Stage 4: Accounts Stock Verification */}
        {(isAccountsAdmin || currentUser.roleLevel === RoleLevel.SUPER_ADMIN) && (
          <button
            type="button"
            onClick={() => setActiveTab("accounts_stock")}
            className={`px-3 py-2.5 border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "accounts_stock"
                ? "border-purple-600 text-purple-900 font-bold"
                : "border-transparent text-[#66736A] hover:text-[#17231C]"
            }`}
          >
            <span>4. Stock Verification</span>
            {counters.accounts_stock > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold">
                {counters.accounts_stock}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab("completed")}
          className={`px-3 py-2.5 border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
            activeTab === "completed"
              ? "border-[#087443] text-[#087443] font-bold"
              : "border-transparent text-[#66736A] hover:text-[#17231C]"
          }`}
        >
          <span>Completed</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
            activeTab === "completed" ? "bg-[#EDF7F0] text-[#087443]" : "bg-neutral-100 text-[#66736A]"
          }`}>
            {counters.completed}
          </span>
        </button>
      </div>

      {/* 5. SEARCH & FILTERS BAR */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-[#E4EAE5] shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-[#66736A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ticket #, title, vendor, department..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[#E4EAE5] bg-[#F7F9F8]/40 focus:bg-white focus:outline-none focus:border-[#087443] focus:ring-1 focus:ring-[#087443]/20 transition-all text-[#17231C]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-[#E4EAE5] bg-white text-[#17231C] font-medium focus:outline-none focus:border-[#087443]"
          >
            <option value="ALL">All Categories</option>
            {Object.entries(CATEGORY_LABELS).map(([cat, label]) => (
              <option key={cat} value={cat}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-[#E4EAE5] bg-white text-[#17231C] font-medium focus:outline-none focus:border-[#087443]"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 6. REQUESTS TABLE */}
      <div className="bg-white border border-[#E4EAE5] rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4EAE5] bg-[#F7F9F8] text-[10px] font-bold uppercase tracking-wider text-[#66736A] h-10">
                <th className="px-4 py-2.5 font-bold">Ticket & Requisition</th>
                <th className="px-4 py-2.5 font-bold">Department</th>
                <th className="px-4 py-2.5 font-bold">Category & Qty</th>
                <th className="px-4 py-2.5 font-bold">Status & Stage</th>
                <th className="px-4 py-2.5 font-bold">Financials</th>
                <th className="px-4 py-2.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EAE5]">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-16 text-center text-[#66736A]">
                    <div className="w-12 h-12 rounded-full bg-[#F7F9F8] border border-[#E4EAE5] flex items-center justify-center mx-auto mb-2.5 text-[#66736A]">
                      <Package className="w-5 h-5 text-[#66736A]" />
                    </div>
                    <p className="font-bold text-sm text-[#17231C]">No requisitions in this stage</p>
                    <p className="text-xs text-[#66736A] mt-0.5">
                      {searchQuery
                        ? "Try refining your search keyword or filters."
                        : "There are currently no items requiring attention in this tab."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => {
                  const statusConf = STATUS_CONFIG[req.status];
                  const StatusIcon = statusConf.icon;

                  return (
                    <tr key={req.id} className="hover:bg-neutral-50/80 transition-colors">
                      {/* Ticket & Title */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-neutral-900 text-xs">
                            {req.requestNumber}
                          </span>
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border ${PRIORITY_CONFIG[req.priority].badge}`}>
                            {PRIORITY_CONFIG[req.priority].label}
                          </span>
                        </div>
                        <div className="font-semibold text-neutral-900 mt-0.5 line-clamp-1">
                          {req.title}
                        </div>
                        <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                          Raised by {req.requester.name} on {new Date(req.createdAt).toLocaleDateString()}
                        </div>
                      </td>

                      {/* Department */}
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 font-medium text-neutral-800">
                          <Building2 className="w-3.5 h-3.5 text-neutral-500" />
                          {req.department.name}
                        </span>
                        {req.branch && (
                          <div className="text-[10px] text-neutral-500 mt-0.5">
                            Branch: {req.branch.name}
                          </div>
                        )}
                      </td>

                      {/* Category & Quantity */}
                      <td className="px-4 py-3">
                        <div className="text-neutral-800 font-medium">
                          {CATEGORY_LABELS[req.category]}
                        </div>
                        <div className="text-neutral-500 font-mono text-[11px] mt-0.5">
                          {req.quantity} {req.unit}
                        </div>
                      </td>

                      {/* Status & Stage */}
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${statusConf.badge}`}>
                          <StatusIcon className="w-3 h-3" />
                          {statusConf.label}
                        </span>
                        <div className="text-[10px] text-neutral-500 font-mono mt-1">
                          {statusConf.stage}
                        </div>
                      </td>

                      {/* Financials / Vendor */}
                      <td className="px-4 py-3">
                        {req.estimatedCost ? (
                          <div>
                            <div className="font-mono font-bold text-neutral-900">
                              ₹{req.estimatedCost.toLocaleString("en-IN")}
                            </div>
                            <div className="text-[10px] text-neutral-500 truncate max-w-[140px]">
                              Vendor: {req.vendorName || "Quoted"}
                            </div>
                            {req.actualAmount && (
                              <div className="text-[10px] text-emerald-700 font-mono font-semibold">
                                Actual: ₹{req.actualAmount.toLocaleString("en-IN")}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-400 font-mono">
                            Awaiting Quote
                          </span>
                        )}
                      </td>

                      {/* Role Actions */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* STAGE 2 ACTION: Admin Manager Prepares Proposal */}
                          {isAdminManager && req.status === OfficeRequestStatus.PENDING_ADMIN_PROPOSAL && (
                            <button
                              type="button"
                              onClick={() => openProposalModal(req)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded bg-neutral-900 text-white hover:bg-neutral-800 shadow-2xs transition-colors"
                            >
                              Prepare Proposal
                            </button>
                          )}

                          {/* STAGE 3 ACTION: Accounts Admin Accepts Budget */}
                          {isAccountsAdmin && req.status === OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL && (
                            <button
                              type="button"
                              onClick={() => openBudgetModal(req)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded bg-blue-600 text-white hover:bg-blue-700 shadow-2xs transition-colors"
                            >
                              Sanction Budget
                            </button>
                          )}

                          {/* STAGE 4 ACTION: Admin Manager Uploads Bill */}
                          {isAdminManager && req.status === OfficeRequestStatus.PURCHASE_AUTHORIZED && (
                            <button
                              type="button"
                              onClick={() => openReceiptModal(req)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded bg-indigo-600 text-white hover:bg-indigo-700 shadow-2xs transition-colors flex items-center gap-1"
                            >
                              <UploadCloud className="w-3 h-3" />
                              Upload Bill
                            </button>
                          )}

                          {/* STAGE 5 ACTION: Accounts Admin Verifies Stock */}
                          {isAccountsAdmin && req.status === OfficeRequestStatus.RECEIPT_SUBMITTED && (
                            <button
                              type="button"
                              onClick={() => openStockModal(req)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs transition-colors flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Verify Stock
                            </button>
                          )}

                          {/* Rejection Button (Admin Manager or Accounts Admin) */}
                          {(isAdminManager || isAccountsAdmin) &&
                            (req.status === OfficeRequestStatus.PENDING_ADMIN_PROPOSAL ||
                              req.status === OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL ||
                              req.status === OfficeRequestStatus.RECEIPT_SUBMITTED) && (
                              <button
                                type="button"
                                onClick={() => openRejectModal(req)}
                                className="px-2 py-1 text-[11px] font-medium rounded border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Reject Request"
                              >
                                Reject
                              </button>
                            )}

                          {/* Cancel Button (Requester) */}
                          {(req.requester?.id === currentUser.id || req.requesterId === currentUser.id) &&
                            req.status === OfficeRequestStatus.PENDING_ADMIN_PROPOSAL && (
                              <button
                                type="button"
                                onClick={() => handleCancelRequest(req)}
                                className="px-2 py-1 text-[11px] font-medium rounded border border-neutral-200 text-neutral-600 hover:bg-neutral-100 transition-colors"
                              >
                                Cancel
                              </button>
                            )}

                          {/* View Details Drawer */}
                          <button
                            type="button"
                            onClick={() => setSelectedRequest(req)}
                            className="p-1.5 rounded border border-neutral-200 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                            title="View Full Dossier"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL 1: NEW REQUISITION (DEPARTMENT MANAGER)            */}
      {/* ======================================================== */}
      <SlideOver
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Raise Department Office Requisition"
        description="Initiate procurement for stationery, facilities, or departmental non-IT consumables."
      >
        <form onSubmit={handleNewSubmit} className="space-y-4">
          {/* IT Asset Detection Warning */}
          {itWarning && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-md flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800 leading-relaxed">
                <strong>IT Hardware Detected ({itWarning})</strong>: Laptops, monitors, and peripherals must be requested through{" "}
                <span className="font-semibold underline">IT Asset Management &rarr; Asset Tickets</span>.
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Requisition Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={newForm.title}
              onChange={(e) => {
                setNewForm({ ...newForm, title: e.target.value });
                handleTitleOrDetailsChange(e.target.value, newForm.itemDetails);
              }}
              placeholder="e.g. 10 Boxes of A4 Printing Paper for HR Department"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400"
              required
            />
            {newErrors.title && <p className="text-[11px] text-red-600 mt-1">{newErrors.title}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Category <span className="text-red-500">*</span>
              </label>
              <select
                value={newForm.category}
                onChange={(e) =>
                  setNewForm({ ...newForm, category: e.target.value as OfficeRequestCategory })
                }
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400"
              >
                {Object.entries(CATEGORY_LABELS).map(([cat, label]) => (
                  <option key={cat} value={cat}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Corporate Department <span className="text-red-500">*</span>
              </label>
              {currentUser.roleLevel !== RoleLevel.SUPER_ADMIN && currentUser.departmentId ? (
                <div className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-neutral-50 text-neutral-800 font-medium flex items-center justify-between">
                  <span>{currentUser.departmentName || "Your Department"}</span>
                  <span className="text-[10px] text-neutral-500 font-mono bg-neutral-200 px-1.5 py-0.5 rounded">
                    Your Department
                  </span>
                </div>
              ) : (
                <select
                  value={newForm.departmentId}
                  onChange={(e) => setNewForm({ ...newForm, departmentId: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  required
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} - {d.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Quantity <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                value={newForm.quantity}
                onChange={(e) => setNewForm({ ...newForm, quantity: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400 font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Unit of Measure <span className="text-red-500">*</span>
              </label>
              <select
                value={newForm.unit}
                onChange={(e) => setNewForm({ ...newForm, unit: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Item Details & Specifications <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={newForm.itemDetails}
              onChange={(e) => {
                setNewForm({ ...newForm, itemDetails: e.target.value });
                handleTitleOrDetailsChange(newForm.title, e.target.value);
              }}
              placeholder="Describe brands, model, dimensions, paper GSM, color, or exact usage requirement..."
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400"
              required
            />
            {newErrors.itemDetails && <p className="text-[11px] text-red-600 mt-1">{newErrors.itemDetails}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Priority
              </label>
              <select
                value={newForm.priority}
                onChange={(e) =>
                  setNewForm({ ...newForm, priority: e.target.value as OfficeRequestPriority })
                }
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400"
              >
                {Object.keys(PRIORITY_CONFIG).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_CONFIG[p as OfficeRequestPriority].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Required By Date (Optional)
              </label>
              <input
                type="date"
                value={newForm.requiredByDate}
                onChange={(e) => setNewForm({ ...newForm, requiredByDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Sample Photo / Specification Document (Optional)
            </label>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) =>
                handleFileUpload(e, (base64, name) => {
                  setNewForm({ ...newForm, attachmentBase64: base64, attachmentName: name });
                })
              }
              className="w-full text-xs text-neutral-500 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border file:border-neutral-200 file:text-xs file:font-medium file:bg-neutral-50 hover:file:bg-neutral-100"
            />
            {newForm.attachmentName && (
              <p className="text-[11px] text-emerald-700 mt-1">Attached: {newForm.attachmentName}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setIsNewModalOpen(false)}
              className="px-3 py-2 text-xs font-medium rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50 flex items-center gap-1.5"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Submit to Admin Manager
            </button>
          </div>
        </form>
      </SlideOver>

      {/* ======================================================== */}
      {/* MODAL 2: STAGE 2 - ADMIN MANAGER PROPOSAL                */}
      {/* ======================================================== */}
      <Modal
        isOpen={isProposalModalOpen}
        onClose={() => setIsProposalModalOpen(false)}
        title="Stage 2: Prepare Procurement Proposal"
        description="Verify requirement, source vendor quote, and submit proposal to Accounts Admin for budget sanction."
      >
        {actionTarget && (
          <form onSubmit={handleProposalSubmit} className="space-y-4">
            <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 text-xs">
              <div className="font-bold text-neutral-900">
                {actionTarget.requestNumber}: {actionTarget.title}
              </div>
              <div className="text-neutral-500 mt-1">
                Requested: {actionTarget.quantity} {actionTarget.unit} for {actionTarget.department.name}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Vendor / Supplier Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={proposalForm.vendorName}
                onChange={(e) => setProposalForm({ ...proposalForm, vendorName: e.target.value })}
                placeholder="e.g. Reliable Office Supplies Pvt Ltd"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400"
                required
              />
              {proposalErrors.vendorName && (
                <p className="text-[11px] text-red-600 mt-1">{proposalErrors.vendorName}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Estimated Total Cost (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={proposalForm.estimatedCost}
                onChange={(e) => setProposalForm({ ...proposalForm, estimatedCost: e.target.value })}
                placeholder="e.g. 4500.00"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400"
                required
              />
              {proposalErrors.estimatedCost && (
                <p className="text-[11px] text-red-600 mt-1">{proposalErrors.estimatedCost}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Vendor Quotation Document (PDF or Image)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) =>
                  handleFileUpload(e, (base64, name) => {
                    setProposalForm({
                      ...proposalForm,
                      proposalDocBase64: base64,
                      proposalDocName: name,
                    });
                  })
                }
                className="w-full text-xs text-neutral-500 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border file:border-neutral-200 file:text-xs file:font-medium file:bg-neutral-50"
              />
              {proposalForm.proposalDocName && (
                <p className="text-[11px] text-emerald-700 mt-1">Attached: {proposalForm.proposalDocName}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Proposal Remarks / Justification
              </label>
              <textarea
                rows={2}
                value={proposalForm.proposalNotes}
                onChange={(e) => setProposalForm({ ...proposalForm, proposalNotes: e.target.value })}
                placeholder="Notes on vendor discount, warranty, delivery timeline..."
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsProposalModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-1.5 text-xs font-semibold rounded-md bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50 flex items-center gap-1.5"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Forward Proposal to Accounts
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 3: STAGE 3 - ACCOUNTS ADMIN BUDGET APPROVAL        */}
      {/* ======================================================== */}
      <Modal
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        title="Stage 3: Accounts Financial Sanction"
        description="Verify vendor proposal and authorize the procurement budget."
      >
        {actionTarget && (
          <form onSubmit={handleBudgetSubmit} className="space-y-4">
            <div className="p-3.5 bg-neutral-50 rounded-lg border border-neutral-200 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-neutral-900">{actionTarget.requestNumber}</span>
                <span className="font-mono font-bold text-base text-neutral-900">
                  ₹{(actionTarget.estimatedCost || 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="text-neutral-700">
                <strong>Item:</strong> {actionTarget.title} ({actionTarget.quantity} {actionTarget.unit})
              </div>
              <div className="text-neutral-700">
                <strong>Vendor:</strong> {actionTarget.vendorName}
              </div>
              {actionTarget.proposalNotes && (
                <div className="text-neutral-600 bg-white p-2 rounded border border-neutral-200 text-[11px]">
                  <strong>Admin Notes:</strong> {actionTarget.proposalNotes}
                </div>
              )}
              {actionTarget.proposalDocUrl && (
                <div>
                  <a
                    href={actionTarget.proposalDocUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    View Vendor Quotation Document
                  </a>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Accounts Approval Remarks (Optional)
              </label>
              <textarea
                rows={2}
                value={budgetNotes}
                onChange={(e) => setBudgetNotes(e.target.value)}
                placeholder="e.g. Budget sanctioned under Q3 General Administration expense..."
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsBudgetModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-1.5 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Authorize Purchase Budget
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 4: STAGE 4 - ADMIN MANAGER UPLOADS BILL / RECEIPT  */}
      {/* ======================================================== */}
      <Modal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        title="Stage 4: Upload Purchase Receipt & Vendor Bill"
        description="Submit official tax invoice and actual purchase amount for Accounts audit."
      >
        {actionTarget && (
          <form onSubmit={handleReceiptSubmit} className="space-y-4">
            <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 text-xs">
              <div className="font-bold text-neutral-900">{actionTarget.requestNumber}: {actionTarget.title}</div>
              <div className="text-neutral-600 mt-1">
                Vendor: <strong>{actionTarget.vendorName}</strong> | Sanctioned Budget:{" "}
                <strong className="font-mono">₹{(actionTarget.estimatedCost || 0).toLocaleString("en-IN")}</strong>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Invoice / Bill Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={receiptForm.invoiceNumber}
                onChange={(e) => setReceiptForm({ ...receiptForm, invoiceNumber: e.target.value })}
                placeholder="e.g. INV-2026-9842"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400 font-mono"
                required
              />
              {receiptErrors.invoiceNumber && (
                <p className="text-[11px] text-red-600 mt-1">{receiptErrors.invoiceNumber}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Actual Billed Amount (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={receiptForm.actualAmount}
                onChange={(e) => setReceiptForm({ ...receiptForm, actualAmount: e.target.value })}
                placeholder="e.g. 4450.00"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400"
                required
              />
              {receiptErrors.actualAmount && (
                <p className="text-[11px] text-red-600 mt-1">{receiptErrors.actualAmount}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Upload Vendor Bill / Tax Invoice Receipt (PDF or Image) <span className="text-red-500">*</span>
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) =>
                  handleFileUpload(e, (base64, name) => {
                    setReceiptForm({ ...receiptForm, receiptBase64: base64, receiptName: name });
                  })
                }
                className="w-full text-xs text-neutral-500 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border file:border-neutral-200 file:text-xs file:font-medium file:bg-neutral-50"
                required
              />
              {receiptForm.receiptName && (
                <p className="text-[11px] text-emerald-700 mt-1">Selected: {receiptForm.receiptName}</p>
              )}
              {receiptErrors.receipt && (
                <p className="text-[11px] text-red-600 mt-1">{receiptErrors.receipt}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-1.5 text-xs font-semibold rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-1.5"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit Receipt to Accounts
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 5: STAGE 5 - ACCOUNTS ADMIN VERIFIES & ACCEPTS STOCK*/}
      {/* ======================================================== */}
      <Modal
        isOpen={isStockModalOpen}
        onClose={() => setIsStockModalOpen(false)}
        title="Stage 5: Final Invoice & Stock Delivery Verification"
        description="Verify uploaded vendor invoice against sanctioned budget, confirm stock delivery, and close ticket."
      >
        {actionTarget && (
          <form onSubmit={handleStockSubmit} className="space-y-4">
            <div className="p-3.5 bg-neutral-50 rounded-lg border border-neutral-200 text-xs space-y-2">
              <div className="font-bold text-neutral-900">{actionTarget.requestNumber}: {actionTarget.title}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                <div>
                  <span className="text-neutral-500 text-[10px] block">Approved Budget</span>
                  <span className="font-bold text-neutral-900">₹{(actionTarget.estimatedCost || 0).toLocaleString("en-IN")}</span>
                </div>
                <div>
                  <span className="text-neutral-500 text-[10px] block">Actual Billed Amount</span>
                  <span className="font-bold text-emerald-700">₹{(actionTarget.actualAmount || 0).toLocaleString("en-IN")}</span>
                </div>
              </div>
              <div className="text-neutral-700 pt-1">
                <strong>Vendor:</strong> {actionTarget.vendorName} | <strong>Invoice #:</strong> {actionTarget.invoiceNumber}
              </div>
              {actionTarget.receiptUrl && (
                <div className="pt-1">
                  <a
                    href={actionTarget.receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Inspect Uploaded Vendor Bill / Invoice
                  </a>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Stock Verification Remarks (Optional)
              </label>
              <textarea
                rows={2}
                value={stockRemarks}
                onChange={(e) => setStockRemarks(e.target.value)}
                placeholder="e.g. Items physically inspected and handed over to HR Department staff..."
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsStockModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm Stock Received & Close Ticket
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ======================================================== */}
      {/* MODAL: REJECT REQUISITION                                */}
      {/* ======================================================== */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title="Disapprove Requisition"
        description="Provide a clear business reason for rejecting this procurement request."
      >
        {actionTarget && (
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Rejection Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => {
                  setRejectionReason(e.target.value);
                  setRejectError("");
                }}
                placeholder="State reason: over-budget, item currently in central stock, requires alternative vendor..."
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400"
                required
              />
              {rejectError && <p className="text-[11px] text-red-600 mt-1">{rejectError}</p>}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsRejectModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-1.5 text-xs font-semibold rounded-md bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ======================================================== */}
      {/* DRAWER: FULL REQUISITION & AUDIT DOSSIER                */}
      {/* ======================================================== */}
      <SlideOver
        isOpen={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        title={selectedRequest ? `Requisition Dossier: ${selectedRequest.requestNumber}` : "Dossier"}
        description="Complete multi-stage procurement lifecycle records, documents, and audit logs."
      >
        {selectedRequest && (
          <div className="space-y-5">
            {/* STAGE STEPPER */}
            <div className="p-3.5 bg-neutral-50 rounded-lg border border-neutral-200 space-y-2">
              <div className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider">
                Procurement Pipeline
              </div>
              <div className="grid grid-cols-5 gap-1 text-center text-[10px]">
                <div className={`p-1.5 rounded font-semibold ${selectedRequest.status !== OfficeRequestStatus.REJECTED && selectedRequest.status !== OfficeRequestStatus.CANCELLED ? "bg-emerald-100 text-emerald-800" : "bg-neutral-100 text-neutral-600"}`}>
                  1. Raised
                </div>
                <div className={`p-1.5 rounded font-semibold ${selectedRequest.proposedAt ? "bg-emerald-100 text-emerald-800" : selectedRequest.status === OfficeRequestStatus.PENDING_ADMIN_PROPOSAL ? "bg-amber-100 text-amber-800" : "bg-neutral-100 text-neutral-400"}`}>
                  2. Proposal
                </div>
                <div className={`p-1.5 rounded font-semibold ${selectedRequest.budgetApprovedAt ? "bg-emerald-100 text-emerald-800" : selectedRequest.status === OfficeRequestStatus.PENDING_ACCOUNTS_APPROVAL ? "bg-blue-100 text-blue-800" : "bg-neutral-100 text-neutral-400"}`}>
                  3. Budget
                </div>
                <div className={`p-1.5 rounded font-semibold ${selectedRequest.receiptUploadedAt ? "bg-emerald-100 text-emerald-800" : selectedRequest.status === OfficeRequestStatus.PURCHASE_AUTHORIZED ? "bg-indigo-100 text-indigo-800" : "bg-neutral-100 text-neutral-400"}`}>
                  4. Billed
                </div>
                <div className={`p-1.5 rounded font-semibold ${selectedRequest.status === OfficeRequestStatus.STOCK_RECEIVED ? "bg-emerald-600 text-white font-bold" : selectedRequest.status === OfficeRequestStatus.RECEIPT_SUBMITTED ? "bg-purple-100 text-purple-800" : "bg-neutral-100 text-neutral-400"}`}>
                  5. Received
                </div>
              </div>
            </div>

            {/* Core Details */}
            <div className="space-y-3">
              <div>
                <span className="text-[11px] text-neutral-500 font-mono block">Item Title</span>
                <span className="text-sm font-bold text-neutral-900">{selectedRequest.title}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block">Category</span>
                  <span className="font-semibold text-neutral-800">{CATEGORY_LABELS[selectedRequest.category]}</span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block">Quantity</span>
                  <span className="font-semibold text-neutral-800">{selectedRequest.quantity} {selectedRequest.unit}</span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block">Department</span>
                  <span className="font-semibold text-neutral-800">{selectedRequest.department.name}</span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block">Requester</span>
                  <span className="font-semibold text-neutral-800">{selectedRequest.requester.name}</span>
                </div>
              </div>

              <div>
                <span className="text-[11px] text-neutral-500 font-mono block">Specifications</span>
                <p className="text-xs text-neutral-700 bg-neutral-50 p-2.5 rounded border border-neutral-200 mt-1 whitespace-pre-wrap">
                  {selectedRequest.itemDetails}
                </p>
              </div>

              {selectedRequest.attachmentUrl && (
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block mb-1">Requester Sample File</span>
                  <a
                    href={selectedRequest.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-neutral-200 bg-neutral-50 text-xs text-neutral-700 hover:bg-neutral-100"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-neutral-500" />
                    {selectedRequest.attachmentName || "View Attachment"}
                  </a>
                </div>
              )}
            </div>

            {/* Procurement & Accounts Financials */}
            <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 space-y-2.5 text-xs">
              <span className="text-xs font-bold text-neutral-900 block">Financial & Vendor Records</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block">Vendor</span>
                  <span className="font-medium text-neutral-800">{selectedRequest.vendorName || "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block">Sanctioned Budget</span>
                  <span className="font-mono font-bold text-neutral-900">
                    {selectedRequest.estimatedCost ? `₹${selectedRequest.estimatedCost.toLocaleString("en-IN")}` : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block">Invoice #</span>
                  <span className="font-mono font-medium text-neutral-800">{selectedRequest.invoiceNumber || "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block">Actual Paid Amount</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {selectedRequest.actualAmount ? `₹${selectedRequest.actualAmount.toLocaleString("en-IN")}` : "—"}
                  </span>
                </div>
              </div>

              {selectedRequest.proposalDocUrl && (
                <div className="pt-1">
                  <a
                    href={selectedRequest.proposalDocUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View Admin Manager Quotation Document
                  </a>
                </div>
              )}

              {selectedRequest.receiptUrl && (
                <div className="pt-1">
                  <a
                    href={selectedRequest.receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-indigo-600 hover:underline font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View Official Vendor Invoice Receipt
                  </a>
                </div>
              )}
            </div>

            {/* Rejection notice if any */}
            {selectedRequest.rejectionReason && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800">
                <strong>Rejection Reason:</strong> {selectedRequest.rejectionReason}
              </div>
            )}

            {/* Audit History Timeline */}
            <div className="space-y-2 pt-2 border-t border-neutral-200">
              <span className="text-xs font-bold text-neutral-900 block">Audit Log Timeline</span>
              <div className="space-y-2">
                {selectedRequest.history.map((h) => (
                  <div key={h.id} className="text-xs border-l-2 border-neutral-300 pl-3 py-0.5 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-800">{h.action.replace(/_/g, " ")}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        {new Date(h.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-neutral-600 text-[11px]">{h.notes}</div>
                    <div className="text-[10px] text-neutral-400">By: {h.performedBy.name}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </SlideOver>

      {/* ======================================================== */}
      {/* NOTIFICATIONS DRAWER                                     */}
      {/* ======================================================== */}
      <SlideOver
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        title="Procurement Notifications"
        description="Real-time alerts for proposals, budget approvals, and receipt verification."
      >
        <div className="space-y-3">
          {notifications.length > 0 && (
            <div className="flex items-center justify-between pb-3 mb-1 border-b border-neutral-200">
              <span className="text-xs font-semibold text-neutral-600">
                {unreadCount > 0 ? (
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" />
                    {unreadCount} unread alert{unreadCount > 1 ? "s" : ""}
                  </span>
                ) : (
                  <span className="text-neutral-500 font-normal">All caught up</span>
                )}
              </span>

              <div className="flex items-center gap-3">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
                      await markAllOfficeNotificationsReadAction();
                    }}
                    className="text-xs font-semibold text-[#087443] hover:text-[#065b35] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    setNotifications([]);
                    await clearAllOfficeNotificationsAction();
                  }}
                  className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear all
                </button>
              </div>
            </div>
          )}

          {notifications.length === 0 ? (
            <div className="text-center text-xs text-neutral-500 py-12">
              <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-2 text-neutral-400">
                <Bell className="w-5 h-5" />
              </div>
              <p className="font-semibold text-neutral-700">No notifications</p>
              <p className="text-[11px] text-neutral-400 mt-0.5">All procurement alerts have been cleared.</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.isRead) {
                    markOfficeNotificationReadAction(n.id);
                    setNotifications((prev) =>
                      prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
                    );
                  }
                }}
                className={`p-3 rounded-lg border text-xs cursor-pointer transition-all hover:shadow-xs relative group ${
                  n.isRead
                    ? "bg-white border-neutral-200 text-neutral-600 hover:border-neutral-300"
                    : "bg-[#F7FBF9] border-[#A6F4C5] text-neutral-900 font-medium hover:border-[#087443]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                    <span className="font-bold text-xs text-neutral-900 leading-snug">{n.title}</span>
                  </div>

                  {/* Dismiss individual notification button */}
                  <button
                    type="button"
                    title="Dismiss"
                    onClick={(e) => {
                      e.stopPropagation();
                      setNotifications((prev) => prev.filter((item) => item.id !== n.id));
                      deleteOfficeNotificationAction(n.id);
                    }}
                    className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-neutral-100 transition-colors opacity-70 group-hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-neutral-600 mt-1 text-[11px] leading-relaxed">{n.message}</p>
                <span className="text-[10px] text-neutral-400 font-mono mt-1.5 block">
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </SlideOver>
    </div>
  );
}
