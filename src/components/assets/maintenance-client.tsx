"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Wrench,
  Search,
  Plus,
  Filter,
  Download,
  AlertTriangle,
  CheckCircle2,
  Clock,
  User,
  Laptop,
  X,
  FileText,
  DollarSign,
  ShieldCheck,
  Edit,
} from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
import {
  createMaintenanceAction,
  updateMaintenanceStatusAction,
} from "@/actions/stock-management";
import { AssetStatus } from "@prisma/client";

interface MaintenanceRecord {
  id: string;
  maintenanceCode: string;
  problemDescription: string;
  reportedDate: Date | string;
  technicianName: string | null;
  serviceVendor: string | null;
  startDate: Date | string | null;
  completionDate: Date | string | null;
  cost: number | null;
  warrantyClaimStatus: string | null;
  partsReplaced: string | null;
  workPerformed: string | null;
  status: string;
  nextServiceDate: Date | string | null;
  notes: string | null;
  asset: {
    id: string;
    assetCode: string;
    name: string;
    category: string;
    serialNumber: string | null;
    status: AssetStatus;
  };
  reportedBy: {
    id: string;
    name: string;
    employeeId: string;
  };
}

interface AssetOption {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  status: AssetStatus;
  serialNumber: string | null;
}

interface Props {
  initialMaintenances: MaintenanceRecord[];
  assets: AssetOption[];
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
  hideNavTabs?: boolean;
}

export function AssetMaintenanceClient({
  initialMaintenances,
  assets,
  user,
  hideNavTabs = false,
}: Props) {
  const router = useRouter();
  const [maintenances, setMaintenances] = useState<MaintenanceRecord[]>(initialMaintenances);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Create Ticket Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createAssetId, setCreateAssetId] = useState(assets[0]?.id || "");
  const [problemDescription, setProblemDescription] = useState("");
  const [technicianName, setTechnicianName] = useState("");
  const [serviceVendor, setServiceVendor] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Update Status Modal
  const [updatingTicket, setUpdatingTicket] = useState<MaintenanceRecord | null>(null);
  const [newStatus, setNewStatus] = useState("IN_PROGRESS");
  const [workPerformed, setWorkPerformed] = useState("");
  const [partsReplaced, setPartsReplaced] = useState("");
  const [repairCost, setRepairCost] = useState("");
  const [targetAssetStatus, setTargetAssetStatus] = useState<AssetStatus>(AssetStatus.AVAILABLE);
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const filteredTickets = useMemo(() => {
    return maintenances.filter((m) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        m.maintenanceCode.toLowerCase().includes(q) ||
        m.asset.name.toLowerCase().includes(q) ||
        m.asset.assetCode.toLowerCase().includes(q) ||
        m.problemDescription.toLowerCase().includes(q) ||
        (m.technicianName && m.technicianName.toLowerCase().includes(q)) ||
        (m.serviceVendor && m.serviceVendor.toLowerCase().includes(q));

      const matchesStatus = statusFilter === "ALL" || m.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [maintenances, searchQuery, statusFilter]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setIsSubmittingCreate(true);

    const res = await createMaintenanceAction({
      assetId: createAssetId,
      problemDescription,
      technicianName: technicianName || undefined,
      serviceVendor: serviceVendor || undefined,
      notes: notes || undefined,
    });

    setIsSubmittingCreate(false);

    if (res.success) {
      setIsCreateOpen(false);
      setProblemDescription("");
      setTechnicianName("");
      setServiceVendor("");
      setNotes("");
      router.refresh();
    } else {
      setCreateError(res.error || "Failed to create maintenance ticket");
    }
  };

  const handleUpdateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updatingTicket) return;
    setUpdateError(null);
    setIsSubmittingUpdate(true);

    const res = await updateMaintenanceStatusAction(updatingTicket.id, {
      status: newStatus,
      workPerformed: workPerformed || undefined,
      partsReplaced: partsReplaced || undefined,
      cost: repairCost ? parseFloat(repairCost) : undefined,
      finalAssetStatus: newStatus === "COMPLETED" ? targetAssetStatus : undefined,
    });

    setIsSubmittingUpdate(false);

    if (res.success) {
      setUpdatingTicket(null);
      router.refresh();
    } else {
      setUpdateError(res.error || "Failed to update ticket");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]";
      case "IN_PROGRESS":
        return "bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]";
      case "WAITING_PARTS":
      case "WAITING_VENDOR":
        return "bg-[#FFFBEB] text-[#B45309] border-[#FECACA]";
      case "CANCELLED":
        return "bg-[#F7F8FA] text-[#6B7280] border-[#E5E7EB]";
      default:
        return "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]";
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F8FA]">
      {!hideNavTabs && <AssetNavTabs />}

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]">
                Hardware Service & Repairs
              </span>
              <span className="text-xs text-[#6B7280]">{maintenances.length} tickets on record</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#111827] mt-1.5">
              Maintenance & Repairs Management
            </h1>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Track reported defects, technician assignments, warranty claims, service costs, and authorized completion workflows.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreateOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#006837] text-xs font-semibold text-white hover:bg-[#004D29] transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Report Equipment Defect</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-[#E5E7EB] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ticket #, asset code, problem description, or technician..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#006837] bg-white placeholder-[#9CA3AF]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#006837] bg-white font-medium"
          >
            <option value="ALL">All Maintenance Statuses</option>
            <option value="REPORTED">REPORTED</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="WAITING_PARTS">WAITING_PARTS</option>
            <option value="WAITING_VENDOR">WAITING_VENDOR</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </div>

        {/* Maintenance Tickets Table */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden">
          {filteredTickets.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#6B7280]">
              <Wrench className="w-10 h-10 text-[#9CA3AF] mx-auto mb-2 opacity-60" />
              <p className="font-bold text-[#111827] text-sm">No maintenance tickets found</p>
              <p className="mt-1">All hardware equipment is operating in good working condition.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB] text-[#6B7280] font-bold">
                    <th className="p-3 pl-4">Ticket # & Date</th>
                    <th className="p-3">Asset Code & Name</th>
                    <th className="p-3">Defect / Problem</th>
                    <th className="p-3">Assigned Technician / Vendor</th>
                    <th className="p-3 text-right">Service Cost</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredTickets.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F7F8FA]/60 transition-colors">
                      <td className="p-3 pl-4">
                        <div className="font-bold text-[#111827] font-mono">{m.maintenanceCode}</div>
                        <div className="text-[10px] text-[#6B7280]">
                          {new Date(m.reportedDate).toLocaleDateString()}
                        </div>
                      </td>

                      <td className="p-3">
                        <div className="font-bold text-[#111827]">{m.asset.name}</div>
                        <div className="text-[10px] font-mono text-[#006837]">{m.asset.assetCode}</div>
                      </td>

                      <td className="p-3 text-[#111827] max-w-xs">
                        <div className="truncate font-medium">{m.problemDescription}</div>
                        {m.workPerformed && (
                          <div className="text-[10px] text-[#6B7280] truncate">
                            Work: {m.workPerformed}
                          </div>
                        )}
                      </td>

                      <td className="p-3 text-[#6B7280]">
                        <div className="text-[#111827] font-medium">
                          {m.technicianName || m.serviceVendor || "-"}
                        </div>
                        {m.serviceVendor && m.technicianName && (
                          <div className="text-[10px]">{m.serviceVendor}</div>
                        )}
                      </td>

                      <td className="p-3 text-right font-bold text-[#006837]">
                        {m.cost != null && m.cost > 0 ? `₹${m.cost.toLocaleString()}` : "-"}
                      </td>

                      <td className="p-3 text-center">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(m.status)}`}>
                          {m.status}
                        </span>
                      </td>

                      <td className="p-3 pr-4 text-right">
                        {m.status !== "COMPLETED" && (
                          <button
                            onClick={() => {
                              setUpdatingTicket(m);
                              setNewStatus(m.status === "REPORTED" ? "IN_PROGRESS" : m.status);
                              setWorkPerformed(m.workPerformed || "");
                              setPartsReplaced(m.partsReplaced || "");
                              setRepairCost(m.cost ? String(m.cost) : "");
                              setUpdateError(null);
                            }}
                            className="px-2.5 py-1 rounded bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] font-bold text-[11px] hover:bg-[#A9D8BC]/40 transition-colors"
                          >
                            Update Progress
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal: Report Defect */}
        {isCreateOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xl w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#111827]">Open Maintenance Ticket</h3>
                  <p className="text-xs text-[#6B7280]">Report defective hardware and route to maintenance.</p>
                </div>
                <button onClick={() => setIsCreateOpen(false)} className="p-1 rounded-md text-[#6B7280] hover:bg-[#F7F8FA]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {createError && (
                <div className="p-2.5 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-xs font-medium">
                  {createError}
                </div>
              )}

              <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#111827] block mb-1">Select Asset *</label>
                  <select
                    value={createAssetId}
                    onChange={(e) => setCreateAssetId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.assetCode}) - {a.status}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Problem Description *</label>
                  <textarea
                    rows={3}
                    required
                    value={problemDescription}
                    onChange={(e) => setProblemDescription(e.target.value)}
                    placeholder="Describe issue (e.g. Battery not holding charge, screen flickering, power supply failure)..."
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#111827] block mb-1">Assigned Technician</label>
                    <input
                      type="text"
                      value={technicianName}
                      onChange={(e) => setTechnicianName(e.target.value)}
                      placeholder="e.g. Ramesh Kumar (IT)"
                      className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#111827] block mb-1">External Service Vendor</label>
                    <input
                      type="text"
                      value={serviceVendor}
                      onChange={(e) => setServiceVendor(e.target.value)}
                      placeholder="e.g. Dell Authorised Service"
                      className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] font-semibold text-[#6B7280] hover:bg-[#F7F8FA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingCreate || !problemDescription}
                    className="px-4 py-1.5 rounded-lg bg-[#006837] font-bold text-white hover:bg-[#004D29] transition-colors disabled:opacity-50"
                  >
                    {isSubmittingCreate ? "Creating..." : "Log Maintenance Ticket"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Update Progress / Complete Maintenance */}
        {updatingTicket && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xl w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#111827]">
                    Update Service Ticket: {updatingTicket.maintenanceCode}
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    {updatingTicket.asset.name} ({updatingTicket.asset.assetCode})
                  </p>
                </div>
                <button onClick={() => setUpdatingTicket(null)} className="p-1 rounded-md text-[#6B7280] hover:bg-[#F7F8FA]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {updateError && (
                <div className="p-2.5 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-xs font-medium">
                  {updateError}
                </div>
              )}

              <form onSubmit={handleUpdateTicket} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#111827] block mb-1">Maintenance Status *</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                  >
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="WAITING_PARTS">WAITING_PARTS</option>
                    <option value="WAITING_VENDOR">WAITING_VENDOR</option>
                    <option value="COMPLETED">COMPLETED (Service Finished)</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Work Performed</label>
                  <textarea
                    rows={2}
                    value={workPerformed}
                    onChange={(e) => setWorkPerformed(e.target.value)}
                    placeholder="Details of repair, tests performed, cleaning, etc."
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Parts Replaced</label>
                  <input
                    type="text"
                    value={partsReplaced}
                    onChange={(e) => setPartsReplaced(e.target.value)}
                    placeholder="e.g. 512GB NVMe SSD, New Battery, SFP Transceiver"
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Service / Repair Cost (₹)</label>
                  <input
                    type="number"
                    value={repairCost}
                    onChange={(e) => setRepairCost(e.target.value)}
                    placeholder="e.g. 3500"
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                {newStatus === "COMPLETED" && (
                  <div className="p-3 rounded-xl border border-[#A9D8BC] bg-[#E8F4ED] space-y-1.5">
                    <label className="font-bold text-[#006837] block">
                      Target Asset Post-Service Status *
                    </label>
                    <p className="text-[11px] text-[#6B7280]">
                      Select the destination state of the physical device upon ticket completion.
                    </p>
                    <select
                      value={targetAssetStatus}
                      onChange={(e) => setTargetAssetStatus(e.target.value as AssetStatus)}
                      className="w-full p-2 rounded-lg border border-[#A9D8BC] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                    >
                      <option value={AssetStatus.AVAILABLE}>AVAILABLE (Return to ready hardware pool)</option>
                      <option value={AssetStatus.ASSIGNED}>ASSIGNED (Return directly to assigned user)</option>
                      <option value={AssetStatus.RETIRED}>RETIRED (Hardware condemned / unrepairable)</option>
                    </select>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setUpdatingTicket(null)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] font-semibold text-[#6B7280] hover:bg-[#F7F8FA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingUpdate}
                    className="px-4 py-1.5 rounded-lg bg-[#006837] font-bold text-white hover:bg-[#004D29] transition-colors"
                  >
                    {isSubmittingUpdate ? "Saving..." : "Save Status"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
