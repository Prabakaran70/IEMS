"use client";

import React, { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { OnDutyStatus, RoleLevel } from "@prisma/client";
import {
  Compass,
  Building2,
  Clock,
  ArrowRight,
  Plus,
  CheckCircle2,
  AlertCircle,
  Clock3,
  Loader2,
  MapPin,
  Camera,
  LogOut,
  RotateCcw,
  ShieldCheck,
  CheckSquare,
  AlertTriangle,
} from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { CameraModal } from "@/components/attendance/camera-modal";
import { MovementHistory, MovementLogItem } from "@/components/on-duty/movement-history";
import { requestOnDutyAction, markReturnedAction } from "@/actions/on-duty";
import { punchOutAction } from "@/actions/attendance";
import { ApproverDirectoryData, ApproverOption } from "@/lib/approver-directory";

interface ActiveOnDutyData {
  id: string;
  purpose: string;
  destination: string;
  expectedReturnTime: Date | string;
  status: OnDutyStatus;
  createdAt: Date | string;
}

interface OnDutyClientProps {
  user: {
    id: string;
    name: string;
    employeeId: string;
    roleLevel: RoleLevel;
    branchId: string | null;
  };
  branch: {
    id: string;
    name: string;
    code: string;
  } | null;
  hasPunchedInToday: boolean;
  hasPunchedOutToday: boolean;
  activeRequest: ActiveOnDutyData | null;
  historyLogs: MovementLogItem[];
  pendingApprovalsCount?: number;
  approverDirectory: ApproverDirectoryData;
}

const PURPOSES = [
  "Cash Collection",
  "Customer Verification",
  "Recovery Drive",
  "Bank / Clearing Visit",
  "Inter-Branch Work",
  "Other",
];

export function OnDutyClient({
  user,
  branch,
  hasPunchedInToday,
  hasPunchedOutToday,
  activeRequest: initialActiveRequest,
  historyLogs,
  pendingApprovalsCount = 0,
  approverDirectory,
}: OnDutyClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeRequest, setActiveRequest] = useState<ActiveOnDutyData | null>(
    initialActiveRequest
  );

  // Modal states
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);

  // Dynamic Approver Selection State
  const [selectedDeptId, setSelectedDeptId] = useState<string>(
    approverDirectory.userDefault.departmentId ||
      (approverDirectory.departments[0]?.id ?? "EXECUTIVE")
  );
  const [selectedApproverId, setSelectedApproverId] = useState<string>(
    approverDirectory.userDefault.approverId
  );

  // Cascading approvers list
  const currentDept = approverDirectory.departments.find(
    (d) => d.id === selectedDeptId
  );
  const availableApprovers: ApproverOption[] =
    selectedDeptId === "EXECUTIVE"
      ? approverDirectory.executiveApprovers
      : currentDept?.approvers && currentDept.approvers.length > 0
      ? currentDept.approvers
      : approverDirectory.executiveApprovers;

  const currentSelectedApprover =
    availableApprovers.find((a) => a.id === selectedApproverId) ||
    approverDirectory.executiveApprovers.find((a) => a.id === selectedApproverId) ||
    availableApprovers[0];

  // GPS for field punch-out
  const [deviceCoords, setDeviceCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  // Form State
  const [form, setForm] = useState({
    purpose: PURPOSES[0],
    customPurpose: "",
    destination: "",
    expectedReturnTime: "17:00",
    willPunchOutFromField: true,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Fetch device GPS for field punch-out
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setDeviceCoords({
            latitude: parseFloat(pos.coords.latitude.toFixed(6)),
            longitude: parseFloat(pos.coords.longitude.toFixed(6)),
          });
        },
        () => {
          // Fallback coords
          setDeviceCoords({ latitude: 12.9716, longitude: 77.5946 });
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  }, []);

  const formatTime = (val: Date | string) => {
    return new Date(val).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Submit Movement Request
  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const resolvedPurpose =
      form.purpose === "Other" && form.customPurpose.trim()
        ? form.customPurpose.trim()
        : form.purpose;

    startTransition(async () => {
      const res = await requestOnDutyAction({
        purpose: resolvedPurpose,
        destination: form.destination,
        expectedReturnTime: form.expectedReturnTime,
        willPunchOutFromField: form.willPunchOutFromField,
        departmentId: selectedDeptId === "EXECUTIVE" ? null : selectedDeptId,
        approverId: selectedApproverId,
      });

      if (res.success && res.data) {
        setIsRequestModalOpen(false);
        setActiveRequest(res.data as ActiveOnDutyData);
        toast.success(
          `Outdoor duty pass submitted successfully. Routed to ${
            currentSelectedApprover?.name || "approving authority"
          } for authorization.`
        );
        router.refresh();
      } else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // Mark Returned to Branch
  const handleMarkReturned = () => {
    if (!activeRequest) return;

    startTransition(async () => {
      const res = await markReturnedAction(activeRequest.id);
      if (res.success) {
        setActiveRequest(null);
        toast.success(
          "Status updated: You are verified as returned to branch office."
        );
        router.refresh();
      } else {
        toast.error(res.error || "Failed to mark return");
      }
    });
  };

  // Field Punch Out Handler
  const handleOpenFieldPunchOut = () => {
    if (!deviceCoords && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setDeviceCoords({
            latitude: parseFloat(pos.coords.latitude.toFixed(6)),
            longitude: parseFloat(pos.coords.longitude.toFixed(6)),
          });
          setIsCameraModalOpen(true);
        },
        () => {
          setIsCameraModalOpen(true);
        }
      );
    } else {
      setIsCameraModalOpen(true);
    }
  };

  // Submit Field Punch Out with Live Selfie
  const handleConfirmFieldPunchOut = (selfieBase64: string) => {
    if (!activeRequest) return;

    startTransition(async () => {
      const coords = deviceCoords || { latitude: 12.9716, longitude: 77.5946 };
      const res = await punchOutAction({
        latitude: coords.latitude,
        longitude: coords.longitude,
        selfieBase64,
        address: `Field Verification: ${activeRequest.destination}`,
      });

      if (res.success) {
        setIsCameraModalOpen(false);
        setActiveRequest(null);
        toast.success(
          `Field Punch Out confirmed at ${new Date().toLocaleTimeString()}! Geofence waived via approved On-Duty pass. Attendance logged as ON_DUTY.`
        );
        router.refresh();
      } else {
        setIsCameraModalOpen(false);
        toast.error(res.error || "Field punch-out failed.");
      }
    });
  };

  const isManagerOrAdmin =
    user.roleLevel === RoleLevel.BRANCH_MANAGER ||
    user.roleLevel === RoleLevel.CLUSTER_MANAGER ||
    user.roleLevel === RoleLevel.SUPER_ADMIN;

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#E5E7EB] gap-3">
        <div>
          <h1 className="text-base font-bold text-[#111827] font-sans tracking-tight">
            Outdoor Duty & Movement Register
          </h1>
          <p className="text-xs text-[#6B7280] font-mono mt-0.5">
            Field visits, client meetings, recovery duties, and outdoor check-out
          </p>
        </div>

        {(isManagerOrAdmin || pendingApprovalsCount > 0) && (
          <Link
            href="/on-duty/approvals"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F1F3F5] text-[#374151] text-xs font-semibold shadow-2xs transition-colors"
          >
            <CheckSquare className="w-3.5 h-3.5 text-[#006837]" />
            <span>Pending Approvals</span>
            {pendingApprovalsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#F59E0B] text-white font-mono text-[10px] font-bold">
                {pendingApprovalsCount}
              </span>
            )}
          </Link>
        )}
      </div>

      {/* 1. CURRENT MOVEMENT STATUS WIDGET */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between pb-3 border-b border-[#F1F3F5]">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#006837]" />
            <h3 className="text-xs font-bold text-[#111827] uppercase font-mono tracking-tight">
              Current Duty Status
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#6B7280]">
            Assigned Branch: <strong className="text-[#111827]">{branch?.name || "Corporate HQ"}</strong>
          </span>
        </div>

        {/* State 1: OUT ON DUTY (APPROVED) */}
        {activeRequest && activeRequest.status === OnDutyStatus.APPROVED && (
          <div className="p-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] animate-pulse" />
                <span className="font-mono text-xs font-bold text-[#1E40AF] uppercase tracking-tight">
                  OUT ON FIELD DUTY: {activeRequest.destination}
                </span>
              </div>
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border bg-white text-[#1D4ED8] border-[#BFDBFE] font-mono">
                APPROVED &bull; FIELD CHECK-OUT ENABLED
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono bg-white p-3.5 rounded-lg border border-[#BFDBFE]">
              <div>
                <span className="text-[#6B7280] text-[11px] block">Purpose:</span>
                <span className="font-semibold text-[#111827]">{activeRequest.purpose}</span>
              </div>
              <div>
                <span className="text-[#6B7280] text-[11px] block">Destination:</span>
                <span className="font-semibold text-[#111827]">{activeRequest.destination}</span>
              </div>
              <div>
                <span className="text-[#6B7280] text-[11px] block">Expected Return Time:</span>
                <span className="font-bold text-[#111827]">{formatTime(activeRequest.expectedReturnTime)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleMarkReturned}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F1F3F5] text-[#374151] text-xs font-semibold font-mono transition-colors disabled:opacity-50"
              >
                <Building2 className="w-3.5 h-3.5 text-[#006837]" />
                Mark Returned to Branch
              </button>

              <button
                type="button"
                onClick={handleOpenFieldPunchOut}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold font-mono shadow-2xs transition-colors disabled:opacity-50 focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
              >
                <Camera className="w-3.5 h-3.5 text-[#FFD200]" />
                Check Out from Field (Photo & Location)
              </button>
            </div>
          </div>
        )}

        {/* State 2: MOVEMENT REQUESTED (PENDING) */}
        {activeRequest && activeRequest.status === OnDutyStatus.PENDING && (
          <div className="p-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#F59E0B] animate-spin" />
                <span className="font-mono text-xs font-bold text-[#92400E] uppercase tracking-tight">
                  REQUEST SUBMITTED &bull; AWAITING MANAGER APPROVAL
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#FFF1B8] text-[#7A5C00] border border-[#FDE68A]">
                PENDING APPROVAL
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono bg-white p-3.5 rounded-lg border border-[#FDE68A]">
              <div>
                <span className="text-[#6B7280] text-[11px] block">Purpose:</span>
                <span className="font-semibold text-[#111827]">{activeRequest.purpose}</span>
              </div>
              <div>
                <span className="text-[#6B7280] text-[11px] block">Destination:</span>
                <span className="font-semibold text-[#111827]">{activeRequest.destination}</span>
              </div>
              <div>
                <span className="text-[#6B7280] text-[11px] block">Expected Return Time:</span>
                <span className="font-bold text-[#111827]">{formatTime(activeRequest.expectedReturnTime)}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#B45309] font-mono">
              Please wait for your Branch Manager to approve this request before leaving the office.
            </p>
          </div>
        )}

        {/* State 3: INSIDE BRANCH (NORMAL STATE) */}
        {(!activeRequest || activeRequest.status === OnDutyStatus.COMPLETED || activeRequest.status === OnDutyStatus.REJECTED) && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#006837]" />
                <span className="font-mono text-xs font-bold text-[#111827] uppercase">
                  At Office ({branch?.code || "HQ"})
                </span>
              </div>
              <p className="text-xs text-[#6B7280] font-mono">
                {hasPunchedInToday
                  ? hasPunchedOutToday
                    ? "Shift completed for today."
                    : "Checked in at office. Request outdoor duty if leaving for client or field work."
                  : "Please check in at your branch before requesting outdoor duty."}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsRequestModalOpen(true)}
              disabled={!hasPunchedInToday || hasPunchedOutToday}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold font-mono tracking-tight transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs shrink-0 focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
            >
              <Plus className="w-3.5 h-3.5 text-[#FFD200]" />
              Request Outdoor Duty
            </button>
          </div>
        )}
      </div>

      {/* 2. DIGITAL MOVEMENT REGISTER LOG (USER'S PERSONAL PASSES) */}
      <MovementHistory
        logs={historyLogs}
        title="My Outdoor Duty History"
        subtitle="Recent outdoor duty requests and approval records"
      />

      {/* MODAL: REQUEST MOVEMENT (GATE PASS) */}
      <Modal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        title="Request Outdoor Duty"
        description="Submit a request for customer visit, collection, or field duty"
      >
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Operational Purpose <span className="text-red-500">*</span>
            </label>
            <select
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            >
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {form.purpose === "Other" && (
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Specify Reason <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.customPurpose}
                onChange={(e) => setForm({ ...form, customPurpose: e.target.value })}
                placeholder="State specific purpose..."
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Destination Address / Client Location <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.destination}
              onChange={(e) => setForm({ ...form, destination: e.target.value })}
              placeholder="e.g. Sharma Enterprises, Sector 4 Market"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            />
            {fieldErrors.destination && (
              <p className="text-[11px] text-red-600 mt-1">
                {fieldErrors.destination}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Expected Return Time <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              value={form.expectedReturnTime}
              onChange={(e) => setForm({ ...form, expectedReturnTime: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            />
            {fieldErrors.expectedReturnTime && (
              <p className="text-[11px] text-red-600 mt-1">
                {fieldErrors.expectedReturnTime}
              </p>
            )}
          </div>

          {/* Dynamic Department & Approver Selection Card */}
          <div className="p-3.5 bg-[#F7F8FA] rounded-xl border border-[#E5E7EB] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#374151] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#006837]" />
                Approving Authority & Department Routing
              </span>
              <span className="text-[10px] text-[#6B7280] font-mono">Dynamic Escrow</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[#374151] mb-1">
                  Target Department
                </label>
                <select
                  value={selectedDeptId}
                  onChange={(e) => {
                    const newDeptId = e.target.value;
                    setSelectedDeptId(newDeptId);
                    if (newDeptId === "EXECUTIVE") {
                      if (approverDirectory.executiveApprovers[0]) {
                        setSelectedApproverId(approverDirectory.executiveApprovers[0].id);
                      }
                    } else {
                      const d = approverDirectory.departments.find((x) => x.id === newDeptId);
                      if (d?.approvers[0]) {
                        setSelectedApproverId(d.approvers[0].id);
                      } else if (approverDirectory.executiveApprovers[0]) {
                        setSelectedApproverId(approverDirectory.executiveApprovers[0].id);
                      }
                    }
                  }}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-[#111827]"
                >
                  {approverDirectory.departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                  <option value="EXECUTIVE">Executive / Corporate HR</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#374151] mb-1">
                  Specific Approver
                </label>
                <select
                  value={selectedApproverId}
                  onChange={(e) => setSelectedApproverId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-[#111827]"
                >
                  {availableApprovers.map((appr) => (
                    <option key={appr.id} value={appr.id}>
                      {appr.name} &bull; {appr.designationTitle} {appr.isHead ? "(Head)" : ""}
                    </option>
                  ))}
                  {selectedDeptId !== "EXECUTIVE" && (
                    <optgroup label="Global Fallback Approvers">
                      {approverDirectory.executiveApprovers.map((appr) => (
                        <option key={`exec-${appr.id}`} value={appr.id}>
                          {appr.name} &bull; {appr.designationTitle}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

            {/* Selected Approver Info Banner */}
            <div className="text-[11px] font-mono text-[#4B5563] bg-white p-2.5 rounded-lg border border-[#E5E7EB] flex items-center justify-between">
              <span>Selected Approver:</span>
              <span className="font-semibold text-[#006837]">
                {currentSelectedApprover?.name || "Auto System Default"} &ndash;{" "}
                {currentSelectedApprover?.designationTitle || "Reporting Manager"}
              </span>
            </div>
          </div>

          {/* Punch-Out Preference Toggle */}
          <div className="p-3 bg-[#F7F8FA] rounded-xl border border-[#E5E7EB] flex items-start gap-2.5">
            <input
              type="checkbox"
              id="willPunchOutToggle"
              checked={form.willPunchOutFromField}
              onChange={(e) =>
                setForm({ ...form, willPunchOutFromField: e.target.checked })
              }
              className="mt-0.5 rounded border-[#E5E7EB] text-[#006837] focus:ring-0"
            />
            <label htmlFor="willPunchOutToggle" className="text-xs text-[#374151] cursor-pointer">
              <span className="font-semibold block text-[#111827]">
                I will check out directly from the field without returning to the branch
              </span>
              <span className="text-[11px] text-[#6B7280] font-mono mt-0.5 block">
                When approved, you can check out directly from your field location.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setIsRequestModalOpen(false)}
              className="px-3.5 py-1.5 rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F1F3F5] text-xs font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-2xs disabled:opacity-50 transition-colors focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* CAMERA MODAL FOR FIELD PUNCH OUT */}
      <CameraModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={handleConfirmFieldPunchOut}
        actionType="PUNCH_OUT"
        isSubmitting={isPending}
      />
    </div>
  );
}
