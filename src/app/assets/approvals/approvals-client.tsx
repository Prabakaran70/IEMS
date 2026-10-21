"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  Sparkles,
  CheckCircle2,
  XCircle,
  Building,
  Laptop,
  Printer,
  Smartphone,
  Headphones,
  Package,
  CreditCard,
  AlertCircle,
  Check,
} from "lucide-react";
import { AssetCategory, AssetLocationType } from "@/types/assets";
import {
  approveL1AssetTicketAction,
  approveL2AssetTicketAction,
} from "@/actions/assets";

interface TicketItem {
  id: string;
  ticketNumber: string;
  category: AssetCategory;
  itemDetails: string;
  quantity: number;
  locationType: AssetLocationType;
  urgency: string;
  reason: string;
  createdAt: Date | string;
  requester: {
    name: string;
    employeeId: string;
    designation: { title: string };
  };
  branch: { name: string; code: string } | null;
  l1Approver?: { name: string; employeeId: string } | null;
}

interface SpareAsset {
  id: string;
  assetCode: string;
  name: string;
  category: AssetCategory;
  locationType: AssetLocationType;
}

interface Props {
  user: {
    id: string;
    name?: string | null;
    employeeId: string;
    roleLevel: string;
    branchId: string | null;
  };
  initialL1Tickets: TicketItem[];
  initialL2Tickets: TicketItem[];
  spareAssets: SpareAsset[];
}

export function AssetApprovalsClient({
  user,
  initialL1Tickets,
  initialL2Tickets,
  spareAssets,
}: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"L1" | "L2">("L1");
  const [l1Tickets, setL1Tickets] = useState<TicketItem[]>(initialL1Tickets);
  const [l2Tickets, setL2Tickets] = useState<TicketItem[]>(initialL2Tickets);

  // L1 Action State
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);
  const [actionType, setActionType] = useState<"APPROVE" | "REJECT">("APPROVE");
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // L2 Action State
  const [l2ModalOpen, setL2ModalOpen] = useState(false);
  const [l2Decision, setL2Decision] = useState<"APPROVE" | "FULFILL_FROM_STOCK" | "REJECT">("APPROVE");
  const [itSpecs, setItSpecs] = useState("");
  const [estimatedCost, setEstimatedCost] = useState<number>(0);
  const [vendorName, setVendorName] = useState("");
  const [selectedSpareId, setSelectedSpareId] = useState("");

  const handleL1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const res = await approveL1AssetTicketAction({
      ticketId: selectedTicket.id,
      decision: actionType,
      remarks,
    });

    setIsSubmitting(false);

    if (res.success) {
      setL1Tickets((prev) => prev.filter((t) => t.id !== selectedTicket.id));
      setSelectedTicket(null);
      setRemarks("");
      router.refresh();
    } else {
      setErrorMsg(res.error || "Action failed");
    }
  };

  const handleL2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const res = await approveL2AssetTicketAction({
      ticketId: selectedTicket.id,
      decision: l2Decision,
      remarks,
      itSpecs,
      estimatedCost,
      vendorName,
      existingAssetId: l2Decision === "FULFILL_FROM_STOCK" ? selectedSpareId : undefined,
    });

    setIsSubmitting(false);

    if (res.success) {
      setL2Tickets((prev) => prev.filter((t) => t.id !== selectedTicket.id));
      setL2ModalOpen(false);
      setSelectedTicket(null);
      setRemarks("");
      router.refresh();
    } else {
      setErrorMsg(res.error || "Level 2 IT approval failed");
    }
  };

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

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            IT Asset Approvals Hub
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Level 1 Branch Manager necessity review &bull; Level 2 Corporate IT technical validation & spares fulfillment
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 border-b border-neutral-200 pb-2">
        <button
          onClick={() => {
            setActiveTab("L1");
            setSelectedTicket(null);
          }}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-semibold text-xs transition-colors ${
            activeTab === "L1"
              ? "bg-[#087443] text-white shadow-xs"
              : "bg-white text-neutral-700 hover:bg-neutral-50 border border-neutral-200"
          }`}
        >
          <span>Level 1: Branch Review</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
            activeTab === "L1" ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-700"
          }`}>
            {l1Tickets.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab("L2");
            setSelectedTicket(null);
          }}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-semibold text-xs transition-colors ${
            activeTab === "L2"
              ? "bg-[#087443] text-white shadow-xs"
              : "bg-white text-neutral-700 hover:bg-neutral-50 border border-neutral-200"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Level 2: Corporate IT Review (Option 2)</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
            activeTab === "L2" ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-700"
          }`}>
            {l2Tickets.length}
          </span>
        </button>
      </div>

      {/* Tab 1 Content: Level 1 Branch Review */}
      {activeTab === "L1" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-neutral-500 font-mono px-1">
            <span>Branch Manager sign-off on branch personnel requests</span>
            <span>{l1Tickets.length} pending review</span>
          </div>

          {l1Tickets.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-md border border-neutral-200 shadow-2xs">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-neutral-900 font-sans">All Caught Up!</h3>
              <p className="text-xs text-neutral-500 font-mono mt-1 max-w-sm mx-auto">
                No tickets are waiting for Level 1 branch approval.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {l1Tickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="bg-white border border-neutral-200 hover:border-neutral-300 p-4 rounded-md shadow-2xs transition-colors space-y-3"
                >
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
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-neutral-100 text-neutral-700 border border-neutral-200">
                            Qty: {ticket.quantity}
                          </span>
                          <span className="text-neutral-300">&bull;</span>
                          <span className="text-[11px] font-mono text-neutral-500">
                            {new Date(ticket.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-neutral-900 mt-0.5">
                          {ticket.itemDetails}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setSelectedTicket(ticket);
                          setActionType("APPROVE");
                          setRemarks("");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087443] hover:bg-[#075B36] text-white text-xs font-semibold shadow-xs transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve & Forward to IT
                      </button>
                      <button
                        onClick={() => {
                          setSelectedTicket(ticket);
                          setActionType("REJECT");
                          setRemarks("");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold shadow-xs transition-colors"
                      >
                        ✕ Reject
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold block">
                        Maker / Requester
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
                        Justification
                      </span>
                      <p className="text-neutral-700 line-clamp-2 text-xs">{ticket.reason}</p>
                    </div>
                  </div>

                  {/* Quick Action Drawer */}
                  {selectedTicket?.id === ticket.id && (
                    <form
                      onSubmit={handleL1Submit}
                      className="mt-3 p-3.5 rounded-md bg-[#F7F9F8] border border-neutral-200 space-y-3 animate-in fade-in duration-150"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-neutral-900 font-sans">
                          {actionType === "APPROVE"
                            ? "✓ Approve Request (Forward to Corporate IT for Specification Check)"
                            : "✕ Reject Request"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(null)}
                          className="text-neutral-400 hover:text-neutral-700 font-bold text-xs"
                        >
                          Cancel
                        </button>
                      </div>

                      {errorMsg && (
                        <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs font-mono">
                          {errorMsg}
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                          Branch Manager Remarks & Justification Note
                        </label>
                        <textarea
                          rows={2}
                          required={actionType === "REJECT"}
                          placeholder={
                            actionType === "APPROVE"
                              ? "Optional approval note for corporate IT department..."
                              : "Reason for rejection (mandatory)..."
                          }
                          value={remarks}
                          onChange={(e) => setRemarks(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(null)}
                          className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-white text-xs font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className={`px-4 py-1.5 rounded-lg text-white font-semibold text-xs shadow-xs disabled:opacity-50 ${
                            actionType === "APPROVE"
                              ? "bg-[#087443] hover:bg-[#075B36]"
                              : "bg-rose-600 hover:bg-rose-700"
                          }`}
                        >
                          {isSubmitting
                            ? "Processing..."
                            : actionType === "APPROVE"
                            ? "Confirm Approval"
                            : "Confirm Rejection"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2 Content: Level 2 Corporate IT Review (Option 2) */}
      {activeTab === "L2" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-neutral-500 font-mono px-1">
            <span>Corporate IT Technical Gateway & Fulfill / Procure Decision</span>
            <span>{l2Tickets.length} pending specs verification</span>
          </div>

          {l2Tickets.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-md border border-neutral-200 shadow-2xs">
              <Sparkles className="w-10 h-10 text-[#087443] mx-auto mb-2" />
              <h3 className="text-sm font-bold text-neutral-900 font-sans">No Pending IT Reviews</h3>
              <p className="text-xs text-neutral-500 font-mono mt-1 max-w-sm mx-auto">
                All Level 1 approved requests have been evaluated by the technical team.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {l2Tickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="bg-white border border-neutral-200 hover:border-neutral-300 p-4 rounded-md shadow-2xs transition-colors space-y-3"
                >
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
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-neutral-100 text-neutral-700 border border-neutral-200">
                            Qty: {ticket.quantity}
                          </span>
                          <span className="text-neutral-300">&bull;</span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            ✓ L1 Approved by {ticket.l1Approver?.name || "Manager"}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-neutral-900 mt-0.5">
                          {ticket.itemDetails}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setSelectedTicket(ticket);
                          setL2Decision("APPROVE");
                          setItSpecs(`Standard Enterprise ${ticket.itemDetails}`);
                          setEstimatedCost(0);
                          setVendorName("");
                          setRemarks("");
                          setL2ModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087443] hover:bg-[#075B36] text-white text-xs font-semibold shadow-xs transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Technical Review & Specs
                      </button>
                    </div>
                  </div>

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
                        Justification
                      </span>
                      <p className="text-neutral-700 line-clamp-2 text-xs">{ticket.reason}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* L2 Action Modal */}
      {l2ModalOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#087443]" />
                <h3 className="text-base font-bold text-neutral-900 font-sans">
                  Corporate IT Technical Review
                </h3>
              </div>
              <button
                onClick={() => setL2ModalOpen(false)}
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

            <form onSubmit={handleL2Submit} className="space-y-3.5 text-xs">
              {/* Decision Choice */}
              <div>
                <label className="block text-neutral-700 font-semibold mb-1.5">Action Strategy</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setL2Decision("APPROVE")}
                    className={`p-3 rounded-md border text-left transition-all ${
                      l2Decision === "APPROVE"
                        ? "bg-emerald-50 border-[#087443] shadow-2xs"
                        : "bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    <p className={`font-semibold flex items-center gap-1.5 ${
                      l2Decision === "APPROVE" ? "text-[#087443]" : "text-neutral-900"
                    }`}>
                      <CreditCard className="w-4 h-4 text-[#087443]" />
                      Fresh Purchase Clearance
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-1">
                      Approve specs & forward to Finance Payment Desk
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setL2Decision("FULFILL_FROM_STOCK")}
                    className={`p-3 rounded-md border text-left transition-all ${
                      l2Decision === "FULFILL_FROM_STOCK"
                        ? "bg-emerald-50 border-[#087443] shadow-2xs"
                        : "bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    <p className={`font-semibold flex items-center gap-1.5 ${
                      l2Decision === "FULFILL_FROM_STOCK" ? "text-[#087443]" : "text-neutral-900"
                    }`}>
                      <Package className="w-4 h-4 text-[#087443]" />
                      Fulfill from Spare Pool
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-1">
                      Save budget by dispatching an existing central device
                    </p>
                  </button>
                </div>
              </div>

              {/* Fresh Purchase Fields */}
              {l2Decision === "APPROVE" && (
                <div className="space-y-3 bg-[#F7F9F8] p-3.5 rounded-md border border-neutral-200">
                  <div>
                    <label className="block text-neutral-700 font-semibold mb-1">
                      Approved IT Technical Specifications <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={itSpecs}
                      onChange={(e) => setItSpecs(e.target.value)}
                      placeholder="e.g. Dell Latitude 5420, i5 11th Gen, 16GB RAM, 512GB SSD, 3 Yr Warranty"
                      className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-neutral-700 font-semibold mb-1">
                        Estimated Total Cost (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={estimatedCost}
                        onChange={(e) => setEstimatedCost(parseFloat(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-neutral-700 font-semibold mb-1">
                        Recommended Vendor
                      </label>
                      <input
                        type="text"
                        value={vendorName}
                        onChange={(e) => setVendorName(e.target.value)}
                        placeholder="e.g. Apex Hardware Supplies Ltd"
                        className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Fulfill from Stock Field */}
              {l2Decision === "FULFILL_FROM_STOCK" && (
                <div className="space-y-2 bg-[#F7F9F8] p-3.5 rounded-md border border-neutral-200">
                  <label className="block text-neutral-700 font-semibold mb-1">
                    Select Available Asset from Corporate Pool
                  </label>
                  {spareAssets.length === 0 ? (
                    <p className="text-amber-700 text-xs font-mono">
                      No unassigned spare assets found in stock. Please select &quot;Fresh Purchase Clearance&quot; instead.
                    </p>
                  ) : (
                    <select
                      required
                      value={selectedSpareId}
                      onChange={(e) => setSelectedSpareId(e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400 font-mono"
                    >
                      <option value="">-- Choose Spare Asset --</option>
                      {spareAssets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.assetCode} - {asset.name} ({asset.category})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Technical Remarks */}
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">
                  IT Department Technical Remarks
                </label>
                <textarea
                  rows={2}
                  placeholder="Comments on compatibility, warranty, or compliance..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setL2ModalOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || (l2Decision === "FULFILL_FROM_STOCK" && !selectedSpareId)}
                  className="px-4 py-1.5 rounded-lg bg-[#087443] hover:bg-[#075B36] text-white font-semibold text-xs shadow-xs transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? "Validating..." : "Submit Technical Decision"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
