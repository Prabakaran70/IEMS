"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Sparkles,
} from "lucide-react";
import { AssetPaymentStatus } from "@/types/assets";
import { recordAssetPaymentAction } from "@/actions/assets";

interface TicketItem {
  id: string;
  ticketNumber: string;
  category: string;
  itemDetails: string;
  quantity: number;
  locationType: string;
  estimatedCost: number | null;
  itSpecs: string | null;
  vendorName: string | null;
  paymentStatus: AssetPaymentStatus;
  paymentRemarks: string | null;
  paymentRef: string | null;
  poNumber: string | null;
  amountPaid: number | null;
  paidAt: Date | string | null;
  branch: { name: string; code: string } | null;
  requester: { name: string; employeeId: string };
  assets: { id: string; assetCode: string; stockStatus: string }[];
}

interface Props {
  user: {
    id: string;
    name?: string | null;
    employeeId: string;
    roleLevel: string;
  };
  initialTickets: TicketItem[];
}

export function AssetPaymentsClient({ initialTickets }: Props) {
  const router = useRouter();
  const [tickets] = useState<TicketItem[]>(initialTickets);
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Form
  const [paymentStatus, setPaymentStatus] = useState<AssetPaymentStatus>(
    AssetPaymentStatus.PAID
  );
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [poNumber, setPoNumber] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openPaymentModal = (ticket: TicketItem) => {
    setSelectedTicket(ticket);
    setPaymentStatus(ticket.paymentStatus || AssetPaymentStatus.PAID);
    setAmountPaid(ticket.amountPaid || ticket.estimatedCost || 0);
    setPoNumber(ticket.poNumber || "");
    setPaymentRef(ticket.paymentRef || "");
    setRemarks(ticket.paymentRemarks || "");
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
    (t) =>
      t.paymentStatus === AssetPaymentStatus.PENDING ||
      t.paymentStatus === AssetPaymentStatus.APPROVED
  ).length;

  const getStatusBadge = (status: AssetPaymentStatus) => {
    switch (status) {
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" /> Paid & Coded
          </span>
        );
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200">
            <Clock className="w-3.5 h-3.5" /> Approved
          </span>
        );
      case "HOLD":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" /> On Hold
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" /> Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
            <Clock className="w-3.5 h-3.5" /> Pending Finance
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
            Asset Payment Clearance & Code Generation
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Clear purchase orders &bull; UTR reference recording &bull; Automated enterprise inventory code generation
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold">
            Total Capital Disbursed
          </span>
          <div className="text-2xl font-bold font-mono text-[#087443]">
            ₹{totalDisbursed.toLocaleString("en-IN")}
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">Completed purchases</p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-amber-700 font-bold">
            Pending Clearance
          </span>
          <div className="text-2xl font-bold font-mono text-amber-600">
            {pendingClearance}
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">Approved by Corporate IT</p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1 shadow-2xs">
          <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold">
            Active Payment Records
          </span>
          <div className="text-2xl font-bold font-mono text-neutral-900">
            {tickets.length}
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">All commercial orders</p>
        </div>
      </div>

      {/* Tickets List */}
      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden shadow-2xs">
        <div className="p-3 border-b border-neutral-200 bg-neutral-50/50 flex items-center justify-between">
          <h2 className="text-xs font-bold text-neutral-900 uppercase font-mono tracking-tight">
            Payment Requests & PO Ledger
          </h2>
          <span className="text-[11px] text-neutral-500 font-mono">
            Approved by Corporate IT (Level 2)
          </span>
        </div>

        {tickets.length === 0 ? (
          <div className="text-center py-16">
            <CreditCard className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-neutral-900 font-sans">
              No Tickets Ready for Payment
            </h3>
            <p className="text-xs text-neutral-500 font-mono mt-1 max-w-sm mx-auto">
              Tickets will appear here once approved by the Corporate IT Department.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {tickets.map((ticket) => (
              <div key={ticket.id} className="p-4 hover:bg-neutral-50/80 transition-colors space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-neutral-900">
                        {ticket.ticketNumber}
                      </span>
                      <span className="text-neutral-300">&bull;</span>
                      <span className="text-xs text-neutral-600 font-medium">
                        {ticket.branch ? `${ticket.branch.code} - ${ticket.branch.name}` : ticket.locationType}
                      </span>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-neutral-100 text-neutral-700 border border-neutral-200">
                        Qty: {ticket.quantity}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-neutral-900 mt-0.5">
                      {ticket.itemDetails}
                    </h3>
                    {ticket.itSpecs && (
                      <p className="text-[11px] text-neutral-500 font-mono mt-0.5">
                        IT Specs: {ticket.itSpecs}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-[10px] font-mono uppercase text-neutral-400 font-bold">Amount</p>
                      <p className="text-sm font-bold font-mono text-neutral-900">
                        ₹
                        {(ticket.amountPaid || ticket.estimatedCost || 0).toLocaleString(
                          "en-IN"
                        )}
                      </p>
                    </div>

                    {getStatusBadge(ticket.paymentStatus)}

                    <button
                      onClick={() => openPaymentModal(ticket)}
                      className="px-3 py-1.5 rounded-lg bg-[#087443] hover:bg-[#075B36] text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      {ticket.paymentStatus === "PAID" ? "Update Details" : "Clear Payment"}
                    </button>
                  </div>
                </div>

                {/* Spreadsheet Row Fields */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1 text-neutral-600 bg-[#F7F9F8] p-2.5 rounded-md border border-neutral-200">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold block">
                      Vendor
                    </span>
                    <span className="text-neutral-900 font-medium truncate block">
                      {ticket.vendorName || "Approved Vendor"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold block">
                      PO / Invoice #
                    </span>
                    <span className="text-neutral-900 font-mono block">
                      {ticket.poNumber || "Pending Issuance"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold block">
                      Payment Ref / UTR #
                    </span>
                    <span className="text-neutral-900 font-mono block">
                      {ticket.paymentRef || "Pending Transfer"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono uppercase text-neutral-400 font-bold block">
                      Asset Code(s)
                    </span>
                    {ticket.assets.length > 0 ? (
                      <span className="text-[#087443] font-mono font-bold block">
                        {ticket.assets.map((a) => a.assetCode).join(", ")}
                      </span>
                    ) : (
                      <span className="text-amber-600 italic font-mono text-[11px] block">
                        Auto-generated upon payment
                      </span>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#087443]" />
                <h3 className="text-base font-bold text-neutral-900 font-sans">
                  Finance Payment Clearance Desk
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#F7F9F8] border border-neutral-200 p-3 rounded-md text-xs text-neutral-700">
              <p className="font-semibold text-neutral-900">
                Ticket: {selectedTicket.ticketNumber} ({selectedTicket.itemDetails})
              </p>
              <p className="mt-0.5 text-neutral-500 font-mono">
                Destination: {selectedTicket.branch?.name || selectedTicket.locationType} &bull; Qty: {selectedTicket.quantity}
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-mono">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handlePaymentSubmit} className="space-y-3.5 text-xs">
              {/* Payment Status Dropdown */}
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">
                  Payment Status (Spreadsheet Action) <span className="text-red-500">*</span>
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as AssetPaymentStatus)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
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
                <label className="block text-neutral-700 font-semibold mb-1">
                  Total Disbursed Amount (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>

              {/* PO Number & Payment Ref */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">
                    PO / Invoice Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PO-2026-8841"
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">
                    Payment Ref / UTR #
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. HDFC20261016-09283"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  />
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">
                  Finance Notes / Remarks
                </label>
                <textarea
                  rows={2}
                  placeholder="Payment clearance remarks..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>

              {paymentStatus === AssetPaymentStatus.PAID && (
                <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0 text-[#087443]" />
                  <span>
                    Saving as <strong>PAID</strong> will instantly create {selectedTicket.quantity} enterprise asset code(s) (e.g. <code>APX-{selectedTicket.branch?.code || "HO"}-LAP-001</code>) and place them into the physical inventory.
                  </span>
                </div>
              )}

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-lg bg-[#087443] hover:bg-[#075B36] text-white font-semibold text-xs shadow-xs transition-colors disabled:opacity-50"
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
