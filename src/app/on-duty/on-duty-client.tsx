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
  Calendar,
} from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { CameraModal } from "@/components/attendance/camera-modal";
import { MovementHistory, MovementLogItem } from "@/components/on-duty/movement-history";
import { requestOnDutyAction, markReturnedAction } from "@/actions/on-duty";
import { punchOutAction } from "@/actions/attendance";

interface ActiveOnDutyData {
  id: string;
  purpose: string;
  destination: string;
  expectedReturnTime: Date | string;
  status: OnDutyStatus;
  createdAt: Date | string;
}

export interface UpcomingOnDutyItem {
  id: string;
  dutyDate: Date | string;
  purpose: string;
  destination: string;
  expectedReturnTime: Date | string;
  status: OnDutyStatus;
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
  upcomingRequests?: UpcomingOnDutyItem[];
  historyLogs: MovementLogItem[];
  pendingApprovalsCount?: number;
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
  upcomingRequests = [],
  historyLogs,
  pendingApprovalsCount = 0,
}: OnDutyClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeRequest, setActiveRequest] = useState<ActiveOnDutyData | null>(
    initialActiveRequest
  );

  // Date calculation strings
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;

  // Modal states
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);

  // Notification state
  const [notification, setNotification] = useState<{
    type: "success" | "error" | "warning";
    message: string;
  } | null>(null);

  // GPS for field punch-out
  const [deviceCoords, setDeviceCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  // Form State
  const [form, setForm] = useState({
    dutyDate: hasPunchedInToday && !hasPunchedOutToday ? todayStr : tomorrowStr,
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
    setNotification(null);

    const resolvedPurpose =
      form.purpose === "Other" && form.customPurpose.trim()
        ? form.customPurpose.trim()
        : form.purpose;

    startTransition(async () => {
      const res = await requestOnDutyAction({
        dutyDate: form.dutyDate,
        purpose: resolvedPurpose,
        destination: form.destination,
        expectedReturnTime: form.expectedReturnTime,
        willPunchOutFromField: form.willPunchOutFromField,
      });

      if (res.success && res.data) {
        setIsRequestModalOpen(false);
        if (form.dutyDate === todayStr) {
          setActiveRequest(res.data as ActiveOnDutyData);
        }
        const isFuture = form.dutyDate > todayStr;
        setNotification({
          type: "success",
          message: isFuture
            ? `Advance Outdoor Duty for ${new Date(form.dutyDate).toLocaleDateString()} scheduled successfully. Awaiting Branch Manager approval.`
            : "Movement gate pass submitted successfully. Awaiting Branch Manager approval.",
        });
        router.refresh();
      } else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        if (res.error) setNotification({ type: "error", message: res.error });
      }
    });
  };

  // Mark Returned to Branch
  const handleMarkReturned = () => {
    if (!activeRequest) return;
    setNotification(null);

    startTransition(async () => {
      const res = await markReturnedAction(activeRequest.id);
      if (res.success) {
        setActiveRequest(null);
        setNotification({
          type: "success",
          message:
            "Status updated: You are verified as returned to branch office.",
        });
        router.refresh();
      } else {
        setNotification({
          type: "error",
          message: res.error || "Failed to mark return",
        });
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
    setNotification(null);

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
        setNotification({
          type: "success",
          message: `Field Punch Out confirmed at ${new Date().toLocaleTimeString()}! Geofence waived via approved On-Duty pass. Attendance logged as ON_DUTY.`,
        });
        router.refresh();
      } else {
        setIsCameraModalOpen(false);
        setNotification({
          type: "error",
          message: res.error || "Field punch-out failed.",
        });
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Outdoor Duty & Movement Register
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Field visits, client meetings, recovery duties, and outdoor check-out
          </p>
        </div>

        {isManagerOrAdmin && (
          <Link
            href="/on-duty/approvals"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold shadow-xs transition-colors"
          >
            <CheckSquare className="w-3.5 h-3.5 text-neutral-600" />
            <span>Pending Approvals</span>
            {pendingApprovalsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-mono text-[10px]">
                {pendingApprovalsCount}
              </span>
            )}
          </Link>
        )}
      </div>

      {/* Alert Notification */}
      {notification && (
        <div
          className={`p-3 rounded-md text-xs font-mono border flex items-center justify-between ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : notification.type === "warning"
              ? "bg-amber-50 text-amber-800 border-amber-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === "success" && (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            {notification.type === "warning" && (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            {notification.type === "error" && (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-neutral-400 hover:text-neutral-700 font-bold px-1"
          >
            &times;
          </button>
        </div>
      )}

      {/* 1. CURRENT MOVEMENT STATUS WIDGET */}
      <div className="bg-white border border-neutral-200 rounded-md p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-neutral-600" />
            <h3 className="text-xs font-bold text-neutral-900 uppercase font-mono tracking-tight">
              Current Duty Status
            </h3>
          </div>
          <span className="text-[11px] font-mono text-neutral-500">
            Assigned Branch: <strong className="text-neutral-900">{branch?.name || "Corporate HQ"}</strong>
          </span>
        </div>

        {/* State 1: OUT ON DUTY (APPROVED) */}
        {activeRequest && activeRequest.status === OnDutyStatus.APPROVED && (
          <div className="p-4 rounded-md border border-blue-200 bg-blue-50/70 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
                <span className="font-mono text-xs font-bold text-blue-900 uppercase tracking-tight">
                  OUT ON FIELD DUTY: {activeRequest.destination}
                </span>
              </div>
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border bg-blue-100 text-blue-800 border-blue-300 font-mono">
                APPROVED &bull; FIELD CHECK-OUT ENABLED
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono bg-white/80 p-3 rounded border border-blue-200">
              <div>
                <span className="text-neutral-500 text-[11px] block">Purpose:</span>
                <span className="font-semibold text-neutral-900">{activeRequest.purpose}</span>
              </div>
              <div>
                <span className="text-neutral-500 text-[11px] block">Destination:</span>
                <span className="font-semibold text-neutral-900">{activeRequest.destination}</span>
              </div>
              <div>
                <span className="text-neutral-500 text-[11px] block">Expected Return Time:</span>
                <span className="font-bold text-neutral-900">{formatTime(activeRequest.expectedReturnTime)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleMarkReturned}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-semibold font-mono transition-colors disabled:opacity-50"
              >
                <Building2 className="w-3.5 h-3.5" />
                Mark Returned to Branch
              </button>

              <button
                type="button"
                onClick={handleOpenFieldPunchOut}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-semibold font-mono shadow-xs transition-colors disabled:opacity-50"
              >
                <Camera className="w-3.5 h-3.5 text-[#F5D000]" />
                Check Out from Field (Photo & Location)
              </button>
            </div>
          </div>
        )}

        {/* State 2: MOVEMENT REQUESTED (PENDING) */}
        {activeRequest && activeRequest.status === OnDutyStatus.PENDING && (
          <div className="p-4 rounded-md border border-amber-200 bg-amber-50/70 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600 animate-spin" />
                <span className="font-mono text-xs font-bold text-amber-900 uppercase tracking-tight">
                  REQUEST SUBMITTED &bull; AWAITING MANAGER APPROVAL
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[#FFF9D9] text-[#7A6400] border border-[#FDEB84]">
                PENDING APPROVAL
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono bg-white/80 p-3 rounded border border-amber-200">
              <div>
                <span className="text-neutral-500 text-[11px] block">Purpose:</span>
                <span className="font-semibold text-neutral-900">{activeRequest.purpose}</span>
              </div>
              <div>
                <span className="text-neutral-500 text-[11px] block">Destination:</span>
                <span className="font-semibold text-neutral-900">{activeRequest.destination}</span>
              </div>
              <div>
                <span className="text-neutral-500 text-[11px] block">Expected Return Time:</span>
                <span className="font-bold text-neutral-900">{formatTime(activeRequest.expectedReturnTime)}</span>
              </div>
            </div>

            <p className="text-[11px] text-amber-800 font-mono">
              Please wait for your Branch Manager to approve this request before leaving the office.
            </p>
          </div>
        )}

        {/* State 3: INSIDE BRANCH (NORMAL STATE) */}
        {(!activeRequest || activeRequest.status === OnDutyStatus.COMPLETED || activeRequest.status === OnDutyStatus.REJECTED) && (
          <div className="p-4 rounded-md border border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#087443]" />
                <span className="font-mono text-xs font-bold text-neutral-900 uppercase">
                  At Office ({branch?.code || "HQ"})
                </span>
              </div>
              <p className="text-xs text-neutral-500 font-mono">
                {hasPunchedInToday
                  ? hasPunchedOutToday
                    ? "Shift completed for today. You can still schedule advance field duty for tomorrow / future dates."
                    : "Checked in at office. Request same-day departure or schedule advance field duty."
                  : "Not checked in today. You can schedule Advance Outdoor Duty for tomorrow / future dates."}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!hasPunchedInToday || hasPunchedOutToday) {
                  setForm((prev) => ({ ...prev, dutyDate: tomorrowStr }));
                }
                setIsRequestModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-semibold font-mono tracking-tight transition-colors shadow-xs shrink-0 focus:ring-2 focus:ring-[#F5D000] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Request Outdoor Duty
            </button>
          </div>
        )}

        {/* Scheduled / Advance Field Duties for Upcoming Dates */}
        {upcomingRequests && upcomingRequests.length > 0 && (
          <div className="p-4 rounded-md border border-blue-200 bg-blue-50/60 space-y-2.5">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-700" />
              <span className="font-mono text-xs font-bold text-blue-900 uppercase">
                Upcoming & Advance Scheduled Duties
              </span>
            </div>
            <div className="divide-y divide-blue-200/60">
              {upcomingRequests.map((req) => (
                <div key={req.id} className="py-2 flex items-center justify-between text-xs font-mono">
                  <div>
                    <span className="font-bold text-neutral-900 mr-2">
                      {new Date(req.dutyDate).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}:
                    </span>
                    <span className="text-neutral-700">{req.purpose} &rarr; {req.destination}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      req.status === OnDutyStatus.APPROVED
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                        : "bg-amber-100 text-amber-800 border border-amber-300"
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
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
          {/* Duty Date Field with Quick Presets */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-neutral-700">
                Duty Date <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, dutyDate: todayStr })}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer ${
                    form.dutyDate === todayStr
                      ? "bg-[#087443] text-white"
                      : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, dutyDate: tomorrowStr })}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer ${
                    form.dutyDate === tomorrowStr
                      ? "bg-[#087443] text-white"
                      : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                  }`}
                >
                  Tomorrow
                </button>
              </div>
            </div>
            <input
              type="date"
              min={todayStr}
              value={form.dutyDate}
              onChange={(e) => setForm({ ...form, dutyDate: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            />
            {form.dutyDate > todayStr ? (
              <p className="text-[11px] text-[#087443] font-medium mt-1">
                ✓ Advance Field Duty: You can proceed directly to the field without coming to the office first.
              </p>
            ) : !hasPunchedInToday ? (
              <p className="text-[11px] text-amber-600 font-medium mt-1">
                ⚠️ You have not punched in today. Click &quot;Tomorrow&quot; above to schedule advance field duty.
              </p>
            ) : null}
          </div>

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

          {/* Punch-Out Preference Toggle */}
          <div className="p-3 bg-neutral-50 rounded-md border border-neutral-200 flex items-start gap-2.5">
            <input
              type="checkbox"
              id="willPunchOutToggle"
              checked={form.willPunchOutFromField}
              onChange={(e) =>
                setForm({ ...form, willPunchOutFromField: e.target.checked })
              }
              className="mt-0.5 rounded border-neutral-300 text-neutral-900 focus:ring-0"
            />
            <label htmlFor="willPunchOutToggle" className="text-xs text-neutral-700 cursor-pointer">
              <span className="font-semibold block text-neutral-900">
                I will check out directly from the field without returning to the branch
              </span>
              <span className="text-[11px] text-neutral-500 font-mono mt-0.5 block">
                When approved, you can check out directly from your field location.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setIsRequestModalOpen(false)}
              className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-semibold shadow-xs disabled:opacity-50"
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
