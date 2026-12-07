"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Laptop,
  Printer,
  Smartphone,
  Headphones,
  Package,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Building,
  CreditCard,
  Truck,
  Sparkles,
  ChevronRight,
  Filter,
} from "lucide-react";
import {
  AssetCategory,
  AssetLocationType,
  AssetTicketStage,
  AssetPaymentStatus,
} from "@/types/assets";
import { raiseAssetTicketAction } from "@/actions/assets";

interface TicketItem {
  id: string;
  ticketNumber: string;
  category: AssetCategory;
  itemDetails: string;
  quantity: number;
  locationType: AssetLocationType;
  urgency: string;
  reason: string;
  stage: AssetTicketStage;
  paymentStatus: AssetPaymentStatus;
  paymentRef: string | null;
  poNumber: string | null;
  amountPaid: number | null;
  itSpecs: string | null;
  vendorName: string | null;
  createdAt: Date | string;
  requester: {
    name: string;
    employeeId: string;
    designation: { title: string };
  };
  branch: { name: string; code: string } | null;
  l1Approver: { name: string; employeeId: string } | null;
  l2Approver: { name: string; employeeId: string } | null;
  financeApprover: { name: string; employeeId: string } | null;
  assets: { id: string; assetCode: string; stockStatus: string; deliveryStatus: string }[];
}

interface Props {
  user: {
    id: string;
    name?: string | null;
    employeeId: string;
    branchId: string | null;
  };
  initialTickets: TicketItem[];
  branches: { id: string; name: string; code: string }[];
}

export function AssetTicketsClient({ user, initialTickets, branches }: Props) {
  const router = useRouter();
  const [tickets, setTickets] = useState<TicketItem[]>(initialTickets);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filterStage, setFilterStage] = useState<string>("ALL");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State
  const [category, setCategory] = useState<AssetCategory>(AssetCategory.LAPTOP);
  const [itemDetails, setItemDetails] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [locationType, setLocationType] = useState<AssetLocationType>(
    user.branchId ? AssetLocationType.BRANCH : AssetLocationType.HEAD_OFFICE
  );
  const [branchId, setBranchId] = useState(user.branchId || branches[0]?.id || "");
  const [urgency, setUrgency] = useState("MEDIUM");
  const [reason, setReason] = useState("");

  const handleRaiseTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    const res = await raiseAssetTicketAction({
      category,
      itemDetails,
      quantity,
      locationType,
      branchId: locationType === AssetLocationType.BRANCH ? branchId : null,
      urgency,
      reason,
    });

    setIsSubmitting(false);

    if (res.success) {
      setIsModalOpen(false);
      setItemDetails("");
      setReason("");
      router.refresh();
    } else {
      setErrorMsg(res.error || "Failed to submit ticket");
    }
  };

  const filteredTickets = tickets.filter((t) => {
    if (filterStage === "ALL") return true;
    if (filterStage === "PENDING") {
      return (
        t.stage === AssetTicketStage.PENDING_L1 ||
        t.stage === AssetTicketStage.PENDING_L2
      );
    }
    if (filterStage === "PAYMENT") return t.stage === AssetTicketStage.READY_FOR_PAYMENT;
    if (filterStage === "PAID") return t.stage === AssetTicketStage.PAID;
    if (filterStage === "DELIVERED") return t.stage === AssetTicketStage.DELIVERED;
    if (filterStage === "REJECTED") return t.stage === AssetTicketStage.REJECTED;
    return true;
  });

  const getCategoryIcon = (cat: AssetCategory) => {
    switch (cat) {
      case "LAPTOP":
        return <Laptop className="w-5 h-5 text-blue-500" />;
      case "PRINTER":
        return <Printer className="w-5 h-5 text-purple-500" />;
      case "MOBILE":
        return <Smartphone className="w-5 h-5 text-emerald-500" />;
      case "ACCESSORY":
        return <Headphones className="w-5 h-5 text-amber-500" />;
      default:
        return <Package className="w-5 h-5 text-slate-500" />;
    }
  };

  const getStageBadge = (stage: AssetTicketStage) => {
    switch (stage) {
      case "PENDING_L1":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">
            <Clock className="w-3.5 h-3.5" /> L1 Review (Branch Manager)
          </span>
        );
      case "PENDING_L2":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Sparkles className="w-3.5 h-3.5" /> L2 Review (Corporate IT)
          </span>
        );
      case "READY_FOR_PAYMENT":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <CreditCard className="w-3.5 h-3.5" /> Ready for Payment (Finance)
          </span>
        );
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> Paid & Code Generated
          </span>
        );
      case "DELIVERED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
            <Truck className="w-3.5 h-3.5" /> Delivered to Location
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
            <XCircle className="w-3.5 h-3.5" /> Request Rejected
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 w-full">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/20 p-6 rounded-2xl shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              IT Lifecycle
            </span>
            <span className="text-xs text-slate-400">Maker & Approval Workflow</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Laptop className="w-7 h-7 text-indigo-400" />
            IT Asset Procurement Tickets
          </h1>
          <p className="text-sm text-slate-400">
            Raise requests for laptops, printers, biometrics, and field devices with dynamic 2-tier approval and automated code generation.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-medium shadow-lg shadow-indigo-500/25 transition-all transform active:scale-95"
        >
          <Plus className="w-5 h-5" />
          Raise IT Ticket
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
          <p className="text-xs text-slate-400 font-medium">Total Tickets</p>
          <p className="text-2xl font-bold text-white mt-1">{tickets.length}</p>
        </div>
        <div className="bg-slate-900/60 border border-amber-500/20 p-4 rounded-xl">
          <p className="text-xs text-amber-400 font-medium">Pending Approvals</p>
          <p className="text-2xl font-bold text-amber-300 mt-1">
            {
              tickets.filter(
                (t) =>
                  t.stage === AssetTicketStage.PENDING_L1 ||
                  t.stage === AssetTicketStage.PENDING_L2
              ).length
            }
          </p>
        </div>
        <div className="bg-slate-900/60 border border-cyan-500/20 p-4 rounded-xl">
          <p className="text-xs text-cyan-400 font-medium">Payment Desk</p>
          <p className="text-2xl font-bold text-cyan-300 mt-1">
            {tickets.filter((t) => t.stage === AssetTicketStage.READY_FOR_PAYMENT).length}
          </p>
        </div>
        <div className="bg-slate-900/60 border border-emerald-500/20 p-4 rounded-xl">
          <p className="text-xs text-emerald-400 font-medium">Disbursed / Delivered</p>
          <p className="text-2xl font-bold text-emerald-300 mt-1">
            {
              tickets.filter(
                (t) =>
                  t.stage === AssetTicketStage.PAID ||
                  t.stage === AssetTicketStage.DELIVERED
              ).length
            }
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800">
        {[
          { id: "ALL", label: "All Tickets" },
          { id: "PENDING", label: "Under Approval (L1/L2)" },
          { id: "PAYMENT", label: "Payment Clearance" },
          { id: "PAID", label: "Paid & Asset Coded" },
          { id: "DELIVERED", label: "Delivered" },
          { id: "REJECTED", label: "Rejected" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterStage(tab.id)}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${filterStage === tab.id
                ? "bg-indigo-600 text-white shadow"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tickets List */}
      {filteredTickets.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/40 rounded-2xl border border-slate-800/80">
          <Package className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-white">No Tickets Found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            No IT asset tickets match this status filter. Click &quot;Raise IT Ticket&quot; to submit a new equipment request.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredTickets.map((ticket) => (
            <div
              key={ticket.id}
              className="bg-slate-900/70 border border-slate-800 hover:border-slate-700/80 p-5 rounded-2xl shadow-sm transition-all space-y-4"
            >
              {/* Header row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/60 pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700/60">
                    {getCategoryIcon(ticket.category)}
                  </div>
                  <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-400">
                          {ticket.ticketNumber}
                        </span>
                        <span className="text-xs text-slate-400">•</span>
                        <span className="text-xs text-slate-400">
                          {new Date(ticket.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
                          Qty: {ticket.quantity}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-white mt-0.5">
                        {ticket.itemDetails}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {getStageBadge(ticket.stage)}
                  </div>
                </div>

                {/* Details & Location Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1">
                    <span className="text-slate-500 font-medium">Requester (Maker)</span>
                    <p className="text-slate-300 font-medium">
                      {ticket.requester.name} ({ticket.requester.employeeId})
                    </p>
                    <p className="text-slate-500">{ticket.requester.designation.title}</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-500 font-medium">Destination Office</span>
                    <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                      <Building className="w-3.5 h-3.5 text-indigo-400" />
                      <span>
                        {ticket.locationType === "BRANCH" && ticket.branch
                          ? `${ticket.branch.code} - ${ticket.branch.name}`
                          : ticket.locationType.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="text-slate-500">Urgency: {ticket.urgency}</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-500 font-medium">Business Purpose</span>
                    <p className="text-slate-300 line-clamp-2">{ticket.reason}</p>
                  </div>
                </div>

                {/* Progress Milestones Tracker */}
                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/60 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-400">
                      <span className="font-semibold text-slate-300">Procurement & Delivery Milestones</span>
                      {ticket.assets.length > 0 && (
                        <span className="text-emerald-400 font-mono font-medium">
                          Asset Code: {ticket.assets.map((a) => a.assetCode).join(", ")}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1 text-xs">
                      {/* Step 1: L1 */}
                      <div
                        className={`p-2 rounded-lg border ${ticket.l1Approver
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                            : "bg-slate-900 border-slate-800 text-slate-500"
                          }`}
                      >
                        <p className="font-semibold">1. Branch Manager L1</p>
                        <p className="text-[11px] truncate">
                          {ticket.l1Approver ? `✓ ${ticket.l1Approver.name}` : "Pending Review"}
                        </p>
                      </div>

                      {/* Step 2: L2 */}
                      <div
                        className={`p-2 rounded-lg border ${ticket.l2Approver
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                            : ticket.stage === "PENDING_L2"
                              ? "bg-indigo-500/10 border-indigo-500/20 text-indigo-300"
                              : "bg-slate-900 border-slate-800 text-slate-500"
                          }`}
                      >
                        <p className="font-semibold">2. Corporate IT L2</p>
                        <p className="text-[11px] truncate">
                          {ticket.l2Approver ? `✓ Tech Specs Verified` : "Tech Review"}
                        </p>
                      </div>

                      {/* Step 3: Payment */}
                      <div
                        className={`p-2 rounded-lg border ${ticket.paymentStatus === "PAID"
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                            : ticket.stage === "READY_FOR_PAYMENT"
                              ? "bg-cyan-500/10 border-cyan-500/20 text-cyan-300"
                              : "bg-slate-900 border-slate-800 text-slate-500"
                          }`}
                      >
                        <p className="font-semibold">3. Finance Desk</p>
                        <p className="text-[11px] truncate">
                          {ticket.paymentStatus === "PAID"
                            ? `Paid (₹${ticket.amountPaid?.toLocaleString("en-IN") || "0"})`
                            : "Finance Clearance"}
                        </p>
                      </div>

                      {/* Step 4: Physical Delivery */}
                      <div
                        className={`p-2 rounded-lg border ${ticket.stage === "DELIVERED" ||
                            ticket.assets.some((a) => a.deliveryStatus === "RECEIVED")
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                            : ticket.assets.some((a) => a.deliveryStatus === "MOVED")
                              ? "bg-amber-500/10 border-amber-500/20 text-amber-300"
                              : "bg-slate-900 border-slate-800 text-slate-500"
                          }`}
                      >
                        <p className="font-semibold">4. Delivery Area</p>
                        <p className="text-[11px] truncate">
                          {ticket.stage === "DELIVERED"
                            ? "✓ Stock Received"
                            : ticket.assets.some((a) => a.deliveryStatus === "MOVED")
                              ? "In-Transit (Moved)"
                              : "Unmoved"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
          ))}
              </div>
      )}

              {/* Raise Ticket Modal */}
              {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm">
                      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-4 sm:p-6 max-h-[92dvh] overflow-y-auto shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                          <div className="flex items-center gap-2">
                            <Laptop className="w-5 h-5 text-indigo-400" />
                            <h3 className="text-lg font-bold text-white">Raise IT Asset Ticket</h3>
                          </div>
                          <button
                            onClick={() => setIsModalOpen(false)}
                            className="text-slate-400 hover:text-white text-sm"
                          >
                            ✕
                          </button>
                        </div>

                        {errorMsg && (
                          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                          </div>
                        )}

                        <form onSubmit={handleRaiseTicket} className="space-y-4 text-xs">
                          {/* Category */}
                          <div>
                            <label className="block text-slate-300 font-medium mb-1.5">
                              Asset Category <span className="text-red-400">*</span>
                            </label>
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                              {[
                                { id: AssetCategory.LAPTOP, label: "Laptop", icon: Laptop },
                                { id: AssetCategory.PRINTER, label: "Printer", icon: Printer },
                                { id: AssetCategory.MOBILE, label: "Mobile", icon: Smartphone },
                                { id: AssetCategory.ACCESSORY, label: "Accessory", icon: Headphones },
                                { id: AssetCategory.OTHER, label: "Other", icon: Package },
                              ].map((cat) => {
                                const Icon = cat.icon;
                                return (
                                  <button
                                    type="button"
                                    key={cat.id}
                                    onClick={() => setCategory(cat.id)}
                                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all ${category === cat.id
                                        ? "bg-indigo-600/20 border-indigo-500 text-white"
                                        : "bg-slate-800/50 border-slate-700/60 text-slate-400 hover:bg-slate-800"
                                      }`}
                                  >
                                    <Icon className="w-4 h-4 mb-1" />
                                    <span className="text-[11px] font-medium">{cat.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Item Details */}
                          <div>
                            <label className="block text-slate-300 font-medium mb-1">
                              Required Item Details / Specifications <span className="text-red-400">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. Core i5 16GB RAM Laptop, Thermal Receipt Printer, Barcode Scanner"
                              value={itemDetails}
                              onChange={(e) => setItemDetails(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                            />
                          </div>

                          {/* Quantity & Urgency */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-slate-300 font-medium mb-1">Quantity</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={50}
                                  value={quantity}
                                  onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
                                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                                />
                              </div>
                              <div>
                                <label className="block text-slate-300 font-medium mb-1">Urgency</label>
                                <select
                                  value={urgency}
                                  onChange={(e) => setUrgency(e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                                >
                                  <option value="LOW">Low</option>
                                  <option value="MEDIUM">Medium (Standard)</option>
                                  <option value="HIGH">High Priority</option>
                                  <option value="CRITICAL">Critical / Immediate</option>
                                </select>
                              </div>
                            </div>

                            {/* Location Type */}
                            <div>
                              <label className="block text-slate-300 font-medium mb-1">
                                Deployment Office / Destination <span className="text-red-400">*</span>
                              </label>
                              <select
                                value={locationType}
                                onChange={(e) => setLocationType(e.target.value as AssetLocationType)}
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                              >
                                <option value={AssetLocationType.BRANCH}>Branch Wise</option>
                                <option value={AssetLocationType.HEAD_OFFICE}>Head Office (HO)</option>
                                <option value={AssetLocationType.BACK_OFFICE}>Back Office</option>
                                <option value={AssetLocationType.ADMINISTRATIVE}>Administrative</option>
                                <option value={AssetLocationType.CHENNAI_OFFICE}>Chennai Office</option>
                                <option value={AssetLocationType.OTHER}>Other Office</option>
                              </select>
                            </div>

                            {/* Specific Branch Selector if location is BRANCH */}
                            {locationType === AssetLocationType.BRANCH && (
                              <div>
                                <label className="block text-slate-300 font-medium mb-1">Select Branch</label>
                                <select
                                  value={branchId}
                                  onChange={(e) => setBranchId(e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                                >
                                  {branches.map((b) => (
                                    <option key={b.id} value={b.id}>
                                      {b.code} - {b.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            {/* Reason */}
                            <div>
                              <label className="block text-slate-300 font-medium mb-1">
                                Business Justification / Reason <span className="text-red-400">*</span>
                              </label>
                              <textarea
                                required
                                rows={3}
                                placeholder="Explain why this equipment is needed for operations or branch expansion..."
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                              />
                            </div>

                            {/* Footer */}
                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                              <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={isSubmitting}
                                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30 transition-all disabled:opacity-50"
                              >
                                {isSubmitting ? "Submitting..." : "Submit Ticket"}
                              </button>
                            </div>
                        </form>
                      </div>
                    </div>
      )}
                  </div>
                  );
}
