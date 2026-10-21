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

    if (res.success && res.data) {
      setTickets((prev) => [res.data as any, ...prev]);
      setIsModalOpen(false);
      setItemDetails("");
      setReason("");
      setQuantity(1);
      router.refresh();
    } else {
      setErrorMsg(res.error || "Failed to submit asset request");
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
        return <Laptop className="w-4 h-4 text-blue-600" />;
      case "PRINTER":
        return <Printer className="w-4 h-4 text-purple-600" />;
      case "MOBILE":
        return <Smartphone className="w-4 h-4 text-emerald-600" />;
      case "ACCESSORY":
        return <Headphones className="w-4 h-4 text-amber-600" />;
      default:
        return <Package className="w-4 h-4 text-neutral-600" />;
    }
  };

  const getStageBadge = (stage: AssetTicketStage) => {
    switch (stage) {
      case "PENDING_L1":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5" /> L1 Review (Branch Manager)
          </span>
        );
      case "PENDING_L2":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Sparkles className="w-3.5 h-3.5" /> L2 Review (Corporate IT)
          </span>
        );
      case "READY_FOR_PAYMENT":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <CreditCard className="w-3.5 h-3.5" /> Ready for Payment (Finance)
          </span>
        );
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" /> Paid & Code Generated
          </span>
        );
      case "DELIVERED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Truck className="w-3.5 h-3.5" /> Delivered to Location
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" /> Request Rejected
          </span>
        );
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            IT Asset Procurement Tickets
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Maker & approval workflow &bull; Technical validation &bull; Automated asset code generation
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#F5D000]"
        >
          <Plus className="w-3.5 h-3.5" />
          Raise IT Ticket
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold">
            Total Tickets
          </span>
          <div className="text-2xl font-bold font-mono text-neutral-900">
            {tickets.length}
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">All lifecycle requests</p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-amber-700 font-bold">
            Pending Approvals
          </span>
          <div className="text-2xl font-bold font-mono text-amber-600">
            {
              tickets.filter(
                (t) =>
                  t.stage === AssetTicketStage.PENDING_L1 ||
                  t.stage === AssetTicketStage.PENDING_L2
              ).length
            }
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">L1 / L2 review in-progress</p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-indigo-700 font-bold">
            Payment Desk
          </span>
          <div className="text-2xl font-bold font-mono text-indigo-600">
            {tickets.filter((t) => t.stage === AssetTicketStage.READY_FOR_PAYMENT).length}
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">Approved for purchase</p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-emerald-700 font-bold">
            Disbursed / Delivered
          </span>
          <div className="text-2xl font-bold font-mono text-emerald-600">
            {
              tickets.filter(
                (t) =>
                  t.stage === AssetTicketStage.PAID ||
                  t.stage === AssetTicketStage.DELIVERED
              ).length
            }
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">Coded & stationed</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-neutral-200">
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
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              filterStage === tab.id
                ? "bg-[#087443] text-white shadow-xs"
                : "bg-white text-neutral-700 hover:bg-neutral-50 border border-neutral-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tickets List */}
      {filteredTickets.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-md border border-neutral-200 shadow-2xs">
          <Package className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-neutral-900 font-sans">No Tickets Found</h3>
          <p className="text-xs text-neutral-500 font-mono mt-1 max-w-sm mx-auto">
            No IT asset tickets match this filter. Click &quot;Raise IT Ticket&quot; to submit a new equipment request.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredTickets.map((ticket) => (
            <div
              key={ticket.id}
              className="bg-white border border-neutral-200 hover:border-neutral-300 p-4 rounded-md shadow-2xs transition-colors space-y-3"
            >
              {/* Header row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-md bg-neutral-100 border border-neutral-200 shrink-0">
                    {getCategoryIcon(ticket.category)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-neutral-900">
                        {ticket.ticketNumber}
                      </span>
                      <span className="text-neutral-300">&bull;</span>
                      <span className="text-[11px] font-mono text-neutral-500">
                        {new Date(ticket.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-neutral-100 text-neutral-700 border border-neutral-200">
                        Qty: {ticket.quantity}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-neutral-900 mt-0.5">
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
                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold block">
                    Requester (Maker)
                  </span>
                  <p className="text-neutral-900 font-medium">
                    {ticket.requester.name}{" "}
                    <span className="font-mono text-neutral-500">({ticket.requester.employeeId})</span>
                  </p>
                  <p className="text-neutral-500 text-[11px]">{ticket.requester.designation.title}</p>
                </div>

                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold block">
                    Destination Office
                  </span>
                  <div className="flex items-center gap-1 text-neutral-900 font-medium">
                    <Building className="w-3.5 h-3.5 text-neutral-500" />
                    <span>
                      {ticket.locationType === "BRANCH" && ticket.branch
                        ? `${ticket.branch.code} - ${ticket.branch.name}`
                        : ticket.locationType.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="text-neutral-500 text-[11px] font-mono">Urgency: {ticket.urgency}</p>
                </div>

                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold block">
                    Business Purpose
                  </span>
                  <p className="text-neutral-700 line-clamp-2 text-xs">{ticket.reason}</p>
                </div>
              </div>

              {/* Progress Milestones Tracker */}
              <div className="bg-[#F7F9F8] p-3 rounded-md border border-neutral-200 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-neutral-700 uppercase font-mono tracking-tight">
                    Procurement Milestones
                  </span>
                  {ticket.assets.length > 0 && (
                    <span className="text-[#087443] font-mono font-bold text-xs">
                      Asset Code: {ticket.assets.map((a) => a.assetCode).join(", ")}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1 text-xs">
                  {/* Step 1: L1 */}
                  <div
                    className={`p-2 rounded-md border ${
                      ticket.l1Approver
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-white border-neutral-200 text-neutral-500"
                    }`}
                  >
                    <p className="font-semibold text-xs">1. Branch Manager L1</p>
                    <p className="text-[11px] truncate mt-0.5">
                      {ticket.l1Approver ? `✓ ${ticket.l1Approver.name}` : "Pending Review"}
                    </p>
                  </div>

                  {/* Step 2: L2 */}
                  <div
                    className={`p-2 rounded-md border ${
                      ticket.l2Approver
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : ticket.stage === "PENDING_L2"
                        ? "bg-blue-50 border-blue-200 text-blue-800"
                        : "bg-white border-neutral-200 text-neutral-500"
                    }`}
                  >
                    <p className="font-semibold text-xs">2. Corporate IT L2</p>
                    <p className="text-[11px] truncate mt-0.5">
                      {ticket.l2Approver ? `✓ Tech Specs Verified` : "Tech Review"}
                    </p>
                  </div>

                  {/* Step 3: Payment */}
                  <div
                    className={`p-2 rounded-md border ${
                      ticket.paymentStatus === "PAID"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : ticket.stage === "READY_FOR_PAYMENT"
                        ? "bg-indigo-50 border-indigo-200 text-indigo-800"
                        : "bg-white border-neutral-200 text-neutral-500"
                    }`}
                  >
                    <p className="font-semibold text-xs">3. Finance Desk</p>
                    <p className="text-[11px] truncate mt-0.5">
                      {ticket.paymentStatus === "PAID"
                        ? `Paid (₹${ticket.amountPaid?.toLocaleString("en-IN") || "0"})`
                        : "Finance Clearance"}
                    </p>
                  </div>

                  {/* Step 4: Physical Delivery */}
                  <div
                    className={`p-2 rounded-md border ${
                      ticket.stage === "DELIVERED" ||
                      ticket.assets.some((a) => a.deliveryStatus === "RECEIVED")
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : ticket.assets.some((a) => a.deliveryStatus === "MOVED")
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : "bg-white border-neutral-200 text-neutral-500"
                    }`}
                  >
                    <p className="font-semibold text-xs">4. Delivery Area</p>
                    <p className="text-[11px] truncate mt-0.5">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div className="flex items-center gap-2">
                <Laptop className="w-5 h-5 text-[#087443]" />
                <h3 className="text-base font-bold text-neutral-900 font-sans">
                  Raise IT Asset Ticket
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-mono">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleRaiseTicket} className="space-y-3.5 text-xs">
              {/* Category */}
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">
                  Asset Category <span className="text-red-500">*</span>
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
                    const isSelected = category === cat.id;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => setCategory(cat.id)}
                        className={`flex flex-col items-center justify-center p-2 rounded-md border text-center transition-all ${
                          isSelected
                            ? "bg-[#087443] text-white border-[#087443] shadow-xs"
                            : "bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                        }`}
                      >
                        <Icon className="w-4 h-4 mb-1" />
                        <span className="text-[10px] font-semibold">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Item Details */}
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">
                  Item Details / Specifications <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Core i5 16GB RAM Laptop, Thermal Printer, Barcode Scanner"
                  value={itemDetails}
                  onChange={(e) => setItemDetails(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>

              {/* Quantity & Urgency */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Quantity</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Urgency</label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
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
                <label className="block text-neutral-700 font-semibold mb-1">
                  Deployment Office / Destination <span className="text-red-500">*</span>
                </label>
                <select
                  value={locationType}
                  onChange={(e) => setLocationType(e.target.value as AssetLocationType)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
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
                  <label className="block text-neutral-700 font-semibold mb-1">Select Branch</label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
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
                <label className="block text-neutral-700 font-semibold mb-1">
                  Business Justification / Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Explain why this equipment is needed for operations or branch expansion..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-lg bg-[#087443] hover:bg-[#075B36] text-white text-xs font-semibold shadow-xs disabled:opacity-50"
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
