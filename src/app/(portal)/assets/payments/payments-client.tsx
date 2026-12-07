"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  FileText,
  Building,
  Layers,
  Laptop,
  Printer,
  Smartphone,
  Headphones,
  Package,
  Sparkles,
  ArrowRight,
  IndianRupee,
} from "lucide-react";
import {
  AssetCategory,
  AssetLocationType,
  AssetPaymentStatus,
  AssetTicketStage,
} from "@/types/assets";
import { recordAssetPaymentAction } from "@/actions/assets";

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
  itSpecs: string | null;
  estimatedCost: number | null;
  vendorName: string | null;
  paymentStatus: AssetPaymentStatus;
  paymentRef: string | null;
  poNumber: string | null;
  amountPaid: number | null;
  paidAt?: Date | string | null;
  requester: {
    name: string;
    employeeId: string;
    designation: { title: string };
  };
  branch: { name: string; code: string } | null;
  l1Approver: { name: string; employeeId: string } | null;
  l2Approver: { name: string; employeeId: string } | null;
  financeApprover: { name: string; employeeId: string } | null;
  assets: {
    id: string;
    assetCode: string;
    purchaseCost: number | null;
    deliveryStatus: string;
    stockStatus: string;
  }[];
}

interface Props {
  user: {
    id: string;
    name?: string | null;
    employeeId: string;
  };
  initialTickets: TicketItem[];
}

export function AssetPaymentsClient({ user, initialTickets }: Props) {
  const router = useRouter();
  const [tickets, setTickets] = useState<TicketItem[]>(initialTickets);
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Form State matching manager spreadsheet
  const [paymentStatus, setPaymentStatus] = useState<AssetPaymentStatus>(
    AssetPaymentStatus.PAID
  );
  const [paymentRef, setPaymentRef] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openPaymentModal = (ticket: TicketItem) => {
    setSelectedTicket(ticket);
    setPaymentStatus(ticket.paymentStatus || AssetPaymentStatus.PAID);
    setPaymentRef(ticket.paymentRef || "");
    setPoNumber(ticket.poNumber || `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    setAmountPaid(ticket.amountPaid || ticket.estimatedCost || 0);
    setRemarks("");
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const res = await recordAssetPaymentAction({
      ticketId: selectedTicket.id,
      paymentStatus,
      paymentRef,
      poNumber,
      amountPaid,
      paymentRemarks: remarks,
    });

    setIsSubmitting(false);

    if (res.success) {
      setModalOpen(false);
      setSelectedTicket(null);
      router.refresh();
    } else {
      setErrorMsg(res.error || "Payment recording failed");
    }
  };

  const totalDisbursed = tickets
    .filter((t) => t.paymentStatus === AssetPaymentStatus.PAID)
    .reduce((acc, t) => acc + (t.amountPaid || 0), 0);

  const pendingClearance = tickets.filter(
    (t) => t.paymentStatus === AssetPaymentStatus.PENDING || t.paymentStatus === AssetPaymentStatus.APPROVED
  ).length;

  const getStatusBadge = (status: AssetPaymentStatus) => {
    switch (status) {
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> Paid & Coded
          </span>
        );
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <Clock className="w-3.5 h-3.5" /> Approved
          </span>
        );
      case "HOLD":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <AlertTriangle className="w-3.5 h-3.5" /> On Hold
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
            <XCircle className="w-3.5 h-3.5" /> Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
            <Clock className="w-3.5 h-3.5" /> Pending Finance
          </span>
        );
    }
  };

  return (
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Top Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/20 p-4 sm:p-6 rounded-2xl shadow-xl">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  Finance & Commercials
                </span>
                <span className="text-xs text-slate-400">PO & Payment Clearance Desk</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                <CreditCard className="w-7 h-7 text-cyan-400" />
                Asset Payment Clearance & Code Generation
              </h1>
              <p className="text-sm text-slate-400">
                Manager Specification Rule: <strong className="text-cyan-300">&quot;Once Payment done – asset will be listed in the Asset code&quot;</strong>. Clear purchase orders, UTR reference numbers, and auto-generate unique enterprise inventory codes.
              </p>
            </div>
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
              <p className="text-xs text-slate-400 font-medium">Total Capital Disbursed</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                ₹{totalDisbursed.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="bg-slate-900/60 border border-cyan-500/20 p-4 rounded-xl">
              <p className="text-xs text-cyan-400 font-medium">Pending Clearance</p>
              <p className="text-2xl font-bold text-cyan-300 mt-1">{pendingClearance}</p>
            </div>
            <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
              <p className="text-xs text-slate-400 font-medium">Active Payment Records</p>
              <p className="text-2xl font-bold text-white mt-1">{tickets.length}</p>
            </div>
          </div>

          {/* Tickets Table / List */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h2 className="text-sm font-semibold text-white">Payment Requests & PO Ledger</h2>
              <span className="text-xs text-slate-400">
                Approved by Corporate IT (Level 2)
              </span>
            </div>

            {tickets.length === 0 ? (
              <div className="text-center py-16">
                <CreditCard className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-white">No Tickets Ready for Payment</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Tickets will appear here once approved by the Corporate IT Department.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {tickets.map((ticket) => (
                  <div key={ticket.id} className="p-5 hover:bg-slate-800/30 transition-colors space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-400">
                            {ticket.ticketNumber}
                          </span>
                          <span className="text-xs text-slate-400">•</span>
                          <span className="text-xs text-slate-300 font-medium">
                            {ticket.branch ? `${ticket.branch.code} - ${ticket.branch.name}` : ticket.locationType}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            Qty: {ticket.quantity}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-white mt-0.5">
                          {ticket.itemDetails}
                        </h3>
                        {ticket.itSpecs && (
                          <p className="text-xs text-indigo-300 mt-0.5">
                            IT Specs: {ticket.itSpecs}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="sm:text-right">
                          <p className="text-xs text-slate-400">Amount</p>
                          <p className="text-sm font-bold text-white">
                            ₹
                            {(ticket.amountPaid || ticket.estimatedCost || 0).toLocaleString(
                              "en-IN"
                            )}
                          </p>
                        </div>

                        {getStatusBadge(ticket.paymentStatus)}

                        <button
                          onClick={() => openPaymentModal(ticket)}
                          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium shadow-md shadow-cyan-600/25 transition-all"
                        >
                          {ticket.paymentStatus === "PAID" ? "Update Details" : "Clear Payment"}
                        </button>
                      </div>
                    </div>

                    {/* Spreadsheet Row Fields */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1 text-slate-400 bg-slate-950/40 p-3 rounded-xl border border-slate-800/60">
                      <div>
                        <span className="text-slate-500 block">Vendor</span>
                        <span className="text-slate-300 font-medium">
                          {ticket.vendorName || "Approved Vendor"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">PO / Invoice #</span>
                        <span className="text-slate-300 font-mono">
                          {ticket.poNumber || "Pending Issuance"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Payment Ref / UTR</span>
                        <span className="text-slate-300 font-mono">
                          {ticket.paymentRef || "Pending Transfer"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Asset Code(s)</span>
                        {ticket.assets.length > 0 ? (
                          <span className="text-emerald-400 font-mono font-bold">
                            {ticket.assets.map((a) => a.assetCode).join(", ")}
                          </span>
                        ) : (
                          <span className="text-amber-400 italic">Generated upon payment</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment Clearance Modal */}
          {selectedTicket && modalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-slate-900 border border-cyan-500/30 rounded-2xl max-w-lg w-full p-4 sm:p-6 max-h-[92dvh] overflow-y-auto shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-cyan-400" />
                    <h3 className="text-base font-bold text-white">
                      Finance Payment Clearance Desk
                    </h3>
                  </div>
                  <button
                    onClick={() => setModalOpen(false)}
                    className="text-slate-400 hover:text-white text-sm"
                  >
                    ✕
                  </button>
                </div>

                <div className="bg-indigo-950/40 border border-indigo-500/20 p-3 rounded-xl text-xs text-indigo-300">
                  <p className="font-semibold text-white">
                    Ticket: {selectedTicket.ticketNumber} ({selectedTicket.itemDetails})
                  </p>
                  <p className="mt-0.5">
                    Destination: {selectedTicket.branch?.name || selectedTicket.locationType} • Qty: {selectedTicket.quantity}
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handlePaymentSubmit} className="space-y-4 text-xs">
                  {/* Payment Status Dropdown (Spreadsheet: Approval, Reject, Hold, Paid) */}
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      Payment Status (Spreadsheet Action) <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value as AssetPaymentStatus)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                    >
                      <option value={AssetPaymentStatus.PAID}>
                        Paid (Auto-Generates Asset Codes immediately)
                      </option>
                      <option value={AssetPaymentStatus.APPROVED}>
                        Approval (Cleared by Finance, Payment in process)
                      </option>
                      <option value={AssetPaymentStatus.HOLD}>
                        Hold (Pending documentation or audit query)
                      </option>
                      <option value={AssetPaymentStatus.REJECTED}>
                        Reject (Commercials not viable)
                      </option>
                    </select>
                  </div>

                  {/* Amount Paid */}
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      Total Disbursed Amount (₹) <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  {/* PO Number & Payment Ref */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 font-medium mb-1">
                        PO / Invoice Number
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. PO-2026-8841"
                        value={poNumber}
                        onChange={(e) => setPoNumber(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-medium mb-1">
                        Payment Ref / UTR #
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. HDFC20261016-09283"
                        value={paymentRef}
                        onChange={(e) => setPaymentRef(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>

                  {/* Remarks */}
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      Finance Notes / Remarks
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Payment clearance remarks..."
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  {paymentStatus === AssetPaymentStatus.PAID && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
                      <Sparkles className="w-4 h-4 shrink-0 text-emerald-300" />
                      <span>
                        Saving as <strong>PAID</strong> will instantly create {selectedTicket.quantity} enterprise asset code(s) (e.g. <code>APX-{selectedTicket.branch?.code || "HO"}-LAP-001</code>) and place them into the physical inventory.
                      </span>
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium shadow-md shadow-cyan-600/30 transition-all disabled:opacity-50"
                    >
                      {isSubmitting ? "Recording..." : "Save Payment & Generate Asset"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
        );
}
