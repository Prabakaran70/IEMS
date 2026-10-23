"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  PackageCheck,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Building,
  Calendar,
  FileSpreadsheet,
  X,
  Eye,
  AlertCircle,
  FileText,
} from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
import {
  createStockReceiptAction,
  confirmStockReceiptAction,
} from "@/actions/stock-management";

interface ReceiptLine {
  id: string;
  stockItemId: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  receivedCondition: string | null;
  storageLocation: string | null;
  stockItem: {
    id: string;
    name: string;
    sku: string;
    uom: string;
  };
}

interface StockReceiptRecord {
  id: string;
  receiptNumber: string;
  receiptDate: Date | string;
  vendor: string;
  purchaseOrderRef: string | null;
  invoiceNumber: string | null;
  totalAmount: number;
  storageLocation: string | null;
  receivedCondition: string | null;
  status: string;
  notes: string | null;
  receivedBy: {
    id: string;
    name: string;
    employeeId: string;
  };
  lines: ReceiptLine[];
}

interface StockItemOption {
  id: string;
  name: string;
  sku: string;
  uom: string;
  purchaseCost: number | null;
  storageLocation: string | null;
}

interface Props {
  initialReceipts: StockReceiptRecord[];
  stockItems: StockItemOption[];
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
  hideNavTabs?: boolean;
}

export function StockReceiptsClient({
  initialReceipts,
  stockItems,
  user,
  hideNavTabs = false,
}: Props) {
  const router = useRouter();
  const [receipts, setReceipts] = useState<StockReceiptRecord[]>(initialReceipts);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Create Receipt Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [vendor, setVendor] = useState("");
  const [purchaseOrderRef, setPurchaseOrderRef] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [storageLocation, setStorageLocation] = useState("");
  const [receivedCondition, setReceivedCondition] = useState("EXCELLENT");
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  // Line items state
  const [lines, setLines] = useState<
    {
      stockItemId: string;
      quantity: number;
      unitCost: number;
      receivedCondition: string;
      storageLocation: string;
    }[]
  >([
    {
      stockItemId: stockItems[0]?.id || "",
      quantity: 10,
      unitCost: stockItems[0]?.purchaseCost || 0,
      receivedCondition: "EXCELLENT",
      storageLocation: stockItems[0]?.storageLocation || "",
    },
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // View Receipt Drawer
  const [selectedReceipt, setSelectedReceipt] = useState<StockReceiptRecord | null>(null);

  // Confirming state
  const [isConfirming, setIsConfirming] = useState(false);

  // Calculate live total amount
  const computedTotal = useMemo(() => {
    return lines.reduce((acc, l) => acc + (l.quantity * (l.unitCost || 0)), 0);
  }, [lines]);

  const filteredReceipts = useMemo(() => {
    return receipts.filter((r) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        r.receiptNumber.toLowerCase().includes(q) ||
        r.vendor.toLowerCase().includes(q) ||
        (r.invoiceNumber && r.invoiceNumber.toLowerCase().includes(q)) ||
        (r.purchaseOrderRef && r.purchaseOrderRef.toLowerCase().includes(q));

      const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [receipts, searchQuery, statusFilter]);

  const handleAddLine = () => {
    const firstItem = stockItems[0];
    setLines([
      ...lines,
      {
        stockItemId: firstItem?.id || "",
        quantity: 5,
        unitCost: firstItem?.purchaseCost || 0,
        receivedCondition: "EXCELLENT",
        storageLocation: firstItem?.storageLocation || "",
      },
    ]);
  };

  const handleRemoveLine = (idx: number) => {
    if (lines.length === 1) return;
    setLines(lines.filter((_, i) => i !== idx));
  };

  const handleLineChange = (idx: number, field: string, val: any) => {
    const updated = [...lines];
    if (field === "stockItemId") {
      const item = stockItems.find((s) => s.id === val);
      updated[idx] = {
        ...updated[idx],
        stockItemId: val,
        unitCost: item?.purchaseCost || 0,
        storageLocation: item?.storageLocation || updated[idx].storageLocation,
      };
    } else {
      updated[idx] = { ...updated[idx], [field]: val };
    }
    setLines(updated);
  };

  const handleCreateReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    const res = await createStockReceiptAction({
      vendor,
      purchaseOrderRef: purchaseOrderRef || undefined,
      invoiceNumber: invoiceNumber || undefined,
      storageLocation: storageLocation || undefined,
      receivedCondition,
      receiptDate: receiptDate || undefined,
      notes: notes || undefined,
      lines: lines.map((l) => ({
        stockItemId: l.stockItemId,
        quantity: Number(l.quantity),
        unitCost: Number(l.unitCost) || 0,
        receivedCondition: l.receivedCondition,
        storageLocation: l.storageLocation || undefined,
      })),
    });

    setIsSubmitting(false);

    if (res.success) {
      setIsCreateOpen(false);
      setVendor("");
      setPurchaseOrderRef("");
      setInvoiceNumber("");
      setLines([
        {
          stockItemId: stockItems[0]?.id || "",
          quantity: 10,
          unitCost: stockItems[0]?.purchaseCost || 0,
          receivedCondition: "EXCELLENT",
          storageLocation: stockItems[0]?.storageLocation || "",
        },
      ]);
      router.refresh();
    } else {
      setFormError(res.error || "Failed to create receipt");
    }
  };

  const handleConfirmReceipt = async (receiptId: string) => {
    if (!confirm("Are you sure you want to confirm this receipt? Inventory balances will be atomically increased and stock movements logged.")) {
      return;
    }
    setIsConfirming(true);
    const res = await confirmStockReceiptAction(receiptId);
    setIsConfirming(false);
    if (res.success) {
      if (selectedReceipt) setSelectedReceipt(null);
      router.refresh();
    } else {
      alert(res.error || "Failed to confirm receipt");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F9F8]">
      {!hideNavTabs && <AssetNavTabs />}

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E4EAE5] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]">
                Procurement & Inward Stock
              </span>
              <span className="text-xs text-[#66736A]">{receipts.length} receipts on record</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#17231C] mt-1.5">
              Stock Receipts & Inward Vouchers
            </h1>
            <p className="text-xs text-[#66736A] mt-0.5">
              Multi-item procurement receipts for incoming bulk consumables and accessories with atomic stock balance updates.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreateOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#087443] text-xs font-semibold text-white hover:bg-[#075B36] transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Stock Receipt</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-[#E4EAE5] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A0AFA4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by receipt number, vendor, PO reference, or invoice..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white placeholder-[#A0AFA4]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="DRAFT">DRAFT</option>
          </select>
        </div>

        {/* Receipts Table */}
        <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xs overflow-hidden">
          {filteredReceipts.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#66736A]">
              <PackageCheck className="w-10 h-10 text-[#A0AFA4] mx-auto mb-2 opacity-60" />
              <p className="font-bold text-[#17231C] text-sm">No stock receipts recorded</p>
              <p className="mt-1">Create a new procurement stock receipt to receive incoming equipment.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F9F8] border-b border-[#E4EAE5] text-[#66736A] font-bold">
                    <th className="p-3 pl-4">Receipt # & Date</th>
                    <th className="p-3">Vendor / Supplier</th>
                    <th className="p-3">PO & Invoice</th>
                    <th className="p-3 text-center">Items Count</th>
                    <th className="p-3 text-right">Total Amount</th>
                    <th className="p-3">Received By</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE5]">
                  {filteredReceipts.map((receipt) => (
                    <tr key={receipt.id} className="hover:bg-[#F7F9F8]/60 transition-colors">
                      <td className="p-3 pl-4">
                        <div className="font-bold text-[#17231C]">
                          {receipt.receiptNumber}
                        </div>
                        <div className="text-[10px] text-[#66736A] mt-0.5">
                          {new Date(receipt.receiptDate).toLocaleDateString()}
                        </div>
                      </td>

                      <td className="p-3 font-semibold text-[#17231C]">
                        {receipt.vendor}
                      </td>

                      <td className="p-3 text-[#66736A]">
                        <div>PO: {receipt.purchaseOrderRef || "-"}</div>
                        <div className="text-[10px] text-[#A0AFA4]">INV: {receipt.invoiceNumber || "-"}</div>
                      </td>

                      <td className="p-3 text-center font-bold text-[#17231C]">
                        {receipt.lines.length} lines
                      </td>

                      <td className="p-3 text-right font-bold text-[#087443]">
                        ₹{Number(receipt.totalAmount || 0).toLocaleString()}
                      </td>

                      <td className="p-3 text-[#66736A]">
                        <div className="font-medium text-[#17231C]">{receipt.receivedBy?.name}</div>
                        <div className="text-[10px]">{receipt.receivedBy?.employeeId}</div>
                      </td>

                      <td className="p-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            receipt.status === "CONFIRMED"
                              ? "bg-[#EDF7F0] text-[#087443] border-[#A6F4C5]"
                              : "bg-[#FFF4ED] text-[#B54708] border-[#FECDCA]"
                          }`}
                        >
                          {receipt.status}
                        </span>
                      </td>

                      <td className="p-3 pr-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedReceipt(receipt)}
                            className="px-2 py-1 rounded bg-[#F7F9F8] border border-[#E4EAE5] text-[#17231C] text-[11px] font-semibold hover:bg-[#EDF7F0] hover:text-[#087443] hover:border-[#A6F4C5] transition-colors"
                          >
                            View
                          </button>

                          {receipt.status === "DRAFT" && (
                            <button
                              onClick={() => handleConfirmReceipt(receipt.id)}
                              disabled={isConfirming}
                              className="px-2.5 py-1 rounded bg-[#087443] text-white text-[11px] font-bold hover:bg-[#075B36] transition-colors"
                            >
                              Confirm
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create Receipt Modal with Multi-line Item Support */}
        {isCreateOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
              <div className="px-6 py-4 border-b border-[#E4EAE5] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#17231C]">Create Inward Stock Receipt</h3>
                  <p className="text-xs text-[#66736A]">Add vendor delivery details and line items.</p>
                </div>
                <button onClick={() => setIsCreateOpen(false)} className="p-1 rounded-md text-[#66736A] hover:bg-[#F7F9F8]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateReceipt} className="p-6 overflow-y-auto space-y-4 text-xs">
                {formError && (
                  <div className="p-3 rounded-lg bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA] font-medium">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Vendor / Supplier *</label>
                    <input
                      type="text"
                      required
                      value={vendor}
                      onChange={(e) => setVendor(e.target.value)}
                      placeholder="e.g. Apex TechDirect Pvt Ltd"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">PO Reference #</label>
                    <input
                      type="text"
                      value={purchaseOrderRef}
                      onChange={(e) => setPurchaseOrderRef(e.target.value)}
                      placeholder="e.g. PO-2026-0412"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Invoice #</label>
                    <input
                      type="text"
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      placeholder="e.g. INV-8821"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Receipt Date</label>
                    <input
                      type="date"
                      value={receiptDate}
                      onChange={(e) => setReceiptDate(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Receiving Store Location</label>
                    <input
                      type="text"
                      value={storageLocation}
                      onChange={(e) => setStorageLocation(e.target.value)}
                      placeholder="e.g. Central IT Store Room"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Batch Condition</label>
                    <select
                      value={receivedCondition}
                      onChange={(e) => setReceivedCondition(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none bg-white font-medium"
                    >
                      <option value="EXCELLENT">EXCELLENT (Sealed)</option>
                      <option value="GOOD">GOOD (Intact packaging)</option>
                      <option value="FAIR">FAIR (Inspection needed)</option>
                    </select>
                  </div>
                </div>

                {/* Multi-Line Items Builder */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-[#17231C]">Receipt Line Items</span>
                    <button
                      type="button"
                      onClick={handleAddLine}
                      className="px-2.5 py-1 rounded bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5] font-bold text-[11px] hover:bg-[#A6F4C5]/40 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Line Item</span>
                    </button>
                  </div>

                  <div className="border border-[#E4EAE5] rounded-xl overflow-hidden divide-y divide-[#E4EAE5]">
                    <div className="grid grid-cols-12 gap-2 p-2.5 bg-[#F7F9F8] text-[11px] font-bold text-[#66736A]">
                      <div className="col-span-5">Stock Item</div>
                      <div className="col-span-2 text-center">Quantity</div>
                      <div className="col-span-2 text-right">Unit Cost (₹)</div>
                      <div className="col-span-2 text-right">Total (₹)</div>
                      <div className="col-span-1 text-center">Action</div>
                    </div>

                    {lines.map((line, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 p-2.5 items-center bg-white">
                        <div className="col-span-5">
                          <select
                            value={line.stockItemId}
                            onChange={(e) => handleLineChange(idx, "stockItemId", e.target.value)}
                            className="w-full p-1.5 rounded border border-[#E4EAE5] text-[#17231C] outline-none text-xs font-medium"
                          >
                            {stockItems.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.sku})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="col-span-2">
                          <input
                            type="number"
                            min="1"
                            value={line.quantity}
                            onChange={(e) => handleLineChange(idx, "quantity", parseInt(e.target.value) || 1)}
                            className="w-full p-1.5 rounded border border-[#E4EAE5] text-center font-bold text-[#17231C] outline-none"
                          />
                        </div>

                        <div className="col-span-2">
                          <input
                            type="number"
                            min="0"
                            value={line.unitCost}
                            onChange={(e) => handleLineChange(idx, "unitCost", parseFloat(e.target.value) || 0)}
                            className="w-full p-1.5 rounded border border-[#E4EAE5] text-right font-medium text-[#17231C] outline-none"
                          />
                        </div>

                        <div className="col-span-2 text-right font-bold text-[#087443]">
                          ₹{(line.quantity * (line.unitCost || 0)).toLocaleString()}
                        </div>

                        <div className="col-span-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(idx)}
                            disabled={lines.length === 1}
                            className="p-1 text-[#66736A] hover:text-[#D92D20] disabled:opacity-30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2 text-right">
                    <span className="text-xs text-[#66736A] mr-2">Calculated Total:</span>
                    <span className="text-base font-bold text-[#087443]">
                      ₹{computedTotal.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#17231C] block mb-1">Notes / Terms</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter transport details, carrier info, or receipt notes..."
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                  />
                </div>

                <div className="pt-4 border-t border-[#E4EAE5] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-4 py-2 rounded-lg border border-[#E4EAE5] text-[#66736A] font-semibold hover:bg-[#F7F9F8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 rounded-lg bg-[#087443] text-white font-bold hover:bg-[#075B36] transition-colors"
                  >
                    {isSubmitting ? "Saving..." : "Create Inward Receipt"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Receipt Details Modal */}
        {selectedReceipt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
              <div className="px-6 py-4 border-b border-[#E4EAE5] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#17231C]">
                    Receipt Voucher: {selectedReceipt.receiptNumber}
                  </h3>
                  <p className="text-xs text-[#66736A]">
                    {new Date(selectedReceipt.receiptDate).toLocaleDateString()} • {selectedReceipt.vendor}
                  </p>
                </div>
                <button onClick={() => setSelectedReceipt(null)} className="p-1 rounded-md text-[#66736A] hover:bg-[#F7F9F8]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 text-xs">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-[#F7F9F8] p-3.5 rounded-xl border border-[#E4EAE5]">
                  <div>
                    <span className="text-[10px] font-bold text-[#66736A] uppercase block">PO Reference</span>
                    <span className="font-semibold text-[#17231C]">{selectedReceipt.purchaseOrderRef || "-"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#66736A] uppercase block">Invoice Number</span>
                    <span className="font-semibold text-[#17231C]">{selectedReceipt.invoiceNumber || "-"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#66736A] uppercase block">Storage Location</span>
                    <span className="font-semibold text-[#17231C]">{selectedReceipt.storageLocation || "-"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#66736A] uppercase block">Received Status</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border inline-block ${
                        selectedReceipt.status === "CONFIRMED"
                          ? "bg-[#EDF7F0] text-[#087443] border-[#A6F4C5]"
                          : "bg-[#FFF4ED] text-[#B54708] border-[#FECDCA]"
                      }`}
                    >
                      {selectedReceipt.status}
                    </span>
                  </div>
                </div>

                <h4 className="font-bold text-[#17231C]">Receipt Line Items ({selectedReceipt.lines.length})</h4>
                <div className="border border-[#E4EAE5] rounded-xl overflow-hidden divide-y divide-[#E4EAE5]">
                  <div className="grid grid-cols-12 gap-2 p-2.5 bg-[#F7F9F8] text-[11px] font-bold text-[#66736A]">
                    <div className="col-span-6">Item & SKU</div>
                    <div className="col-span-2 text-center">Quantity</div>
                    <div className="col-span-2 text-right">Unit Cost</div>
                    <div className="col-span-2 text-right">Subtotal</div>
                  </div>

                  {selectedReceipt.lines.map((l) => (
                    <div key={l.id} className="grid grid-cols-12 gap-2 p-2.5 items-center">
                      <div className="col-span-6">
                        <div className="font-bold text-[#17231C]">{l.stockItem?.name}</div>
                        <div className="text-[10px] font-mono text-[#66736A]">{l.stockItem?.sku}</div>
                      </div>
                      <div className="col-span-2 text-center font-bold text-[#17231C]">
                        {l.quantity} {l.stockItem?.uom}
                      </div>
                      <div className="col-span-2 text-right text-[#66736A]">
                        ₹{Number(l.unitCost || 0).toLocaleString()}
                      </div>
                      <div className="col-span-2 text-right font-bold text-[#087443]">
                        ₹{Number(l.totalCost || 0).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-[#66736A]">
                    Received by: {selectedReceipt.receivedBy?.name} ({selectedReceipt.receivedBy?.employeeId})
                  </span>
                  <span className="text-base font-bold text-[#087443]">
                    Total: ₹{Number(selectedReceipt.totalAmount || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="p-4 bg-[#F7F9F8] border-t border-[#E4EAE5] flex items-center justify-between">
                <div>
                  {selectedReceipt.status === "DRAFT" && (
                    <button
                      onClick={() => handleConfirmReceipt(selectedReceipt.id)}
                      disabled={isConfirming}
                      className="px-4 py-2 rounded-lg bg-[#087443] text-white font-bold hover:bg-[#075B36] transition-colors"
                    >
                      {isConfirming ? "Confirming..." : "Confirm & Update Inventory"}
                    </button>
                  )}
                </div>
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="px-4 py-2 rounded-lg border border-[#E4EAE5] bg-white font-semibold text-[#17231C] hover:bg-[#F7F9F8]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
