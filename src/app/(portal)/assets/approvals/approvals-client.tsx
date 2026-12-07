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
  Layers,
  ArrowRight,
  CreditCard,
  Truck,
  AlertCircle,
  Search,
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
        return <Laptop className="w-4 h-4 text-blue-500" />;
      case "PRINTER":
        return <Printer className="w-4 h-4 text-purple-500" />;
      case "MOBILE":
        return <Smartphone className="w-4 h-4 text-emerald-500" />;
      case "ACCESSORY":
        return <Headphones className="w-4 h-4 text-amber-500" />;
      default:
        return <Package className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
    <div className="space-y-6 w-full">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/20 p-6 rounded-2xl shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Multi-Tier Review
            </span>
            <span className="text-xs text-slate-400">Branch & Corporate IT Gateways</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <CheckSquare className="w-7 h-7 text-indigo-400" />
            IT Asset Approvals Hub
          </h1>
          <p className="text-sm text-slate-400">
            Level 1 ensures branch necessity; Level 2 verifies technical specs and determines whether to fulfill from corporate spares or clear for fresh procurement.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 sm:gap-3 border-b border-slate-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab("L1")}
          className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-medium text-xs transition-all whitespace-nowrap shrink-0 ${
            activeTab === "L1"
              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
              : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
          }`}
        >
          <span>Level 1: Branch Review</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20">
            {l1Tickets.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("L2")}
          className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-medium text-xs transition-all whitespace-nowrap shrink-0 ${
            activeTab === "L2"
              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
              : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
          <span>Level 2: Corporate IT Review (Option 2)</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20">
            {l2Tickets.length}
          </span>
        </button>
      </div>

      {/* Tab 1 Content: Level 1 Branch Review */}
      {activeTab === "L1" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>Branch Manager sign-off on branch personnel requests</span>
            <span>{l1Tickets.length} pending review</span>
          </div>

          {l1Tickets.length === 0 ? (
            <div className="text-center py-16 bg-slate-900/40 rounded-2xl border border-slate-800/80">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">All Caught Up!</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                No tickets are waiting for Level 1 branch approval.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {l1Tickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="bg-slate-900/70 border border-slate-800 p-5 rounded-2xl space-y-4"
                >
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
                            <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
                              Qty: {ticket.quantity}
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-white mt-0.5">
                            {ticket.itemDetails}
                          </h3>
                        </div>
                      </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => {
                              setSelectedTicket(ticket);
                              setActionType("APPROVE");
                              setRemarks("");
                            }}
                            className="px-4 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 text-xs font-medium transition-all"
                          >
                            ✓ Approve to L2 IT
                          </button>
                          <button
                            onClick={() => {
                              setSelectedTicket(ticket);
                              setActionType("REJECT");
                              setRemarks("");
                            }}
                            className="px-4 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 text-xs font-medium transition-all"
                          >
                            ✕ Reject
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500">Maker / Requester</span>
                          <p className="text-slate-300 font-medium">
                            {ticket.requester.name} ({ticket.requester.employeeId})
                          </p>
                          <p className="text-slate-500">{ticket.requester.designation.title}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Office Location</span>
                          <p className="text-slate-300 font-medium">
                            {ticket.branch ? `${ticket.branch.code} - ${ticket.branch.name}` : ticket.locationType}
                          </p>
                          <p className="text-slate-500">Urgency: {ticket.urgency}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Reason</span>
                          <p className="text-slate-300 line-clamp-2">{ticket.reason}</p>
                        </div>
                      </div>
                    </div>
              ))}
                  </div>
          )}
                </div>
              )}

              {/* Tab 2 Content: Level 2 Corporate IT Review */}
              {activeTab === "L2" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                    <span>Option 2: Corporate IT department checks central spare stock & tech specs</span>
                    <span>{l2Tickets.length} pending IT validation</span>
                  </div>

                  {l2Tickets.length === 0 ? (
                    <div className="text-center py-16 bg-slate-900/40 rounded-2xl border border-slate-800/80">
                      <Sparkles className="w-12 h-12 text-indigo-400 mx-auto mb-3" />
                      <h3 className="text-base font-semibold text-white">No Tickets Pending IT Review</h3>
                      <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                        All branch-recommended requests have been technically processed.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4">
                      {l2Tickets.map((ticket) => (
                        <div
                          key={ticket.id}
                          className="bg-slate-900/70 border border-indigo-500/20 p-5 rounded-2xl space-y-4 shadow-sm"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/60 pb-3">
                            <div className="flex items-center gap-3">
                              <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                                {getCategoryIcon(ticket.category)}
                              </div>
                              <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-bold text-indigo-400">
                                      {ticket.ticketNumber}
                                    </span>
                                    <span className="text-xs text-slate-400">•</span>
                                    <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-medium">
                                      L1 Approved by {ticket.l1Approver?.name || "Branch Manager"}
                                    </span>
                                  </div>
                                  <h3 className="text-base font-semibold text-white mt-0.5">
                                    {ticket.itemDetails} (Qty: {ticket.quantity})
                                  </h3>
                                </div>
                              </div>

                              <button
                                onClick={() => {
                                  setSelectedTicket(ticket);
                                  setL2Decision("APPROVE");
                                  setItSpecs(ticket.itemDetails);
                                  setEstimatedCost(45000 * ticket.quantity);
                                  setVendorName("Apex Authorized Hardware Vendor");
                                  setL2ModalOpen(true);
                                }}
                                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white text-xs font-medium shadow-md shadow-indigo-500/25 transition-all flex items-center gap-1.5"
                              >
                                <Sparkles className="w-4 h-4" />
                                Take IT Technical Action
                              </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                              <div>
                                <span className="text-slate-500">Destination</span>
                                <p className="text-slate-300 font-medium">
                                  {ticket.branch ? `${ticket.branch.code} - ${ticket.branch.name}` : ticket.locationType}
                                </p>
                              </div>
                              <div>
                                <span className="text-slate-500">Requester</span>
                                <p className="text-slate-300 font-medium">{ticket.requester.name}</p>
                              </div>
                              <div>
                                <span className="text-slate-500">Purpose</span>
                                <p className="text-slate-300 line-clamp-2">{ticket.reason}</p>
                              </div>
                            </div>
                          </div>
              ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* L1 Confirmation Modal */}
                  {selectedTicket && !l2ModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
                        <h3 className="text-base font-bold text-white">
                          {actionType === "APPROVE" ? "Approve IT Ticket (Level 1)" : "Reject IT Ticket (Level 1)"}
                        </h3>
                        <p className="text-xs text-slate-400">
                          {actionType === "APPROVE"
                            ? "This will forward the ticket to the Corporate IT Department (Option 2) for technical specification review and stock check."
                            : "This will reject the procurement request at the branch level."}
                        </p>

                        <form onSubmit={handleL1Submit} className="space-y-3 text-xs">
                          <div>
                            <label className="block text-slate-300 font-medium mb-1">
                              Branch Manager Remarks
                            </label>
                            <textarea
                              rows={3}
                              placeholder="Optional remarks or notes..."
                              value={remarks}
                              onChange={(e) => setRemarks(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                            />
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => setSelectedTicket(null)}
                              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isSubmitting}
                              className={`px-5 py-2 rounded-xl text-white font-medium shadow-md ${actionType === "APPROVE"
                                  ? "bg-emerald-600 hover:bg-emerald-500"
                                  : "bg-red-600 hover:bg-red-500"
                                }`}
                            >
                              {isSubmitting ? "Processing..." : actionType === "APPROVE" ? "Confirm Approval" : "Confirm Reject"}
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}

                  {/* L2 IT Review Modal (Option 2) */}
                  {selectedTicket && l2ModalOpen && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm">
                          <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl max-w-lg w-full p-4 sm:p-6 max-h-[92dvh] overflow-y-auto shadow-2xl space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                              <div className="flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-indigo-400" />
                                <h3 className="text-base font-bold text-white">Corporate IT Technical Review</h3>
                              </div>
                              <button
                                onClick={() => setL2ModalOpen(false)}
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

                            <form onSubmit={handleL2Submit} className="space-y-4 text-xs">
                              {/* Decision Choice */}
                              <div>
                                <label className="block text-slate-300 font-medium mb-1.5">Action Strategy</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setL2Decision("APPROVE")}
                                    className={`p-3 rounded-xl border text-left transition-all ${l2Decision === "APPROVE"
                                        ? "bg-indigo-600/20 border-indigo-500 text-white"
                                        : "bg-slate-800/40 border-slate-700/60 text-slate-400 hover:bg-slate-800"
                                      }`}
                                  >
                                    <p className="font-semibold flex items-center gap-1.5">
                                      <CreditCard className="w-4 h-4 text-cyan-400" />
                                      Fresh Purchase Clearance
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-1">
                                      Approve specs & forward to Finance Payment Desk
                                    </p>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setL2Decision("FULFILL_FROM_STOCK")}
                                    className={`p-3 rounded-xl border text-left transition-all ${l2Decision === "FULFILL_FROM_STOCK"
                                        ? "bg-emerald-600/20 border-emerald-500 text-white"
                                        : "bg-slate-800/40 border-slate-700/60 text-slate-400 hover:bg-slate-800"
                                      }`}
                                  >
                                    <p className="font-semibold flex items-center gap-1.5">
                                      <Package className="w-4 h-4 text-emerald-400" />
                                      Fulfill from Spare Pool
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-1">
                                      Save budget by dispatching an existing central device
                                    </p>
                                  </button>
                                </div>
                              </div>

                              {/* Fresh Purchase Fields */}
                              {l2Decision === "APPROVE" && (
                                <div className="space-y-3 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
                                  <div>
                                    <label className="block text-slate-300 font-medium mb-1">
                                      Approved IT Technical Specifications <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={itSpecs}
                                      onChange={(e) => setItSpecs(e.target.value)}
                                      placeholder="e.g. Dell Latitude 5420, i5 11th Gen, 16GB RAM, 512GB SSD, 3 Yr Warranty"
                                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                                    />
                                  </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      <div>
                                        <label className="block text-slate-300 font-medium mb-1">
                                          Estimated Total Cost (₹)
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          value={estimatedCost}
                                          onChange={(e) => setEstimatedCost(parseFloat(e.target.value) || 0)}
                                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-slate-300 font-medium mb-1">
                                          Recommended Vendor
                                        </label>
                                        <input
                                          type="text"
                                          value={vendorName}
                                          onChange={(e) => setVendorName(e.target.value)}
                                          placeholder="e.g. Apex Hardware Supplies Ltd"
                                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                                        />
                                      </div>
                                    </div>
                                  </div>
              )}

                                  {/* Fulfill from Stock Field */}
                                  {l2Decision === "FULFILL_FROM_STOCK" && (
                                    <div className="space-y-2 bg-slate-950/60 p-4 rounded-xl border border-emerald-500/20">
                                      <label className="block text-slate-300 font-medium mb-1">
                                        Select Available Asset from Corporate Pool
                                      </label>
                                      {spareAssets.length === 0 ? (
                                        <p className="text-amber-400 text-xs">
                                          No unassigned spare assets found in stock. Please select &quot;Fresh Purchase Clearance&quot; instead.
                                        </p>
                                      ) : (
                                        <select
                                          required
                                          value={selectedSpareId}
                                          onChange={(e) => setSelectedSpareId(e.target.value)}
                                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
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
                                    <label className="block text-slate-300 font-medium mb-1">
                                      IT Department Technical Remarks
                                    </label>
                                    <textarea
                                      rows={2}
                                      placeholder="Comments on compatibility, warranty, or compliance..."
                                      value={remarks}
                                      onChange={(e) => setRemarks(e.target.value)}
                                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                                    />
                                  </div>

                                  {/* Footer */}
                                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                                    <button
                                      type="button"
                                      onClick={() => setL2ModalOpen(false)}
                                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={isSubmitting || (l2Decision === "FULFILL_FROM_STOCK" && !selectedSpareId)}
                                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30 transition-all disabled:opacity-50"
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
