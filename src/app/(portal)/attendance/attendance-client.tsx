"use client";

import React, { useState, useEffect, useTransition, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Navigation,
  Loader2,
  LogOut,
  LogIn,
  SlidersHorizontal,
} from "lucide-react";
import { calculateDistanceMeters } from "@/lib/geo";
import { CameraModal } from "@/components/attendance/camera-modal";
import { AttendanceHistory, AttendanceRecordItem } from "@/components/attendance/attendance-history";
import { punchInAction, punchOutAction } from "@/actions/attendance";
import { toast } from "@/components/ui/toast";

interface AssignedBranchData {
  id: string;
  name: string;
  code: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
}

interface AttendanceClientProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    employeeId: string;
    designationTitle: string;
    roleLevel?: string;
  };
  branch: AssignedBranchData | null;
  todayAttendance: AttendanceRecordItem | null;
  historyRecords: AttendanceRecordItem[];
}

export function AttendanceClient({
  user,
  branch,
  todayAttendance: initialTodayAttendance,
  historyRecords,
}: AttendanceClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Live ticking clock state
  const [currentTime, setCurrentTime] = useState<string>("");
  const [currentDateFormatted, setCurrentDateFormatted] = useState<string>("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
      setCurrentDateFormatted(
        now.toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // GPS Location state
  const [deviceCoords, setDeviceCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy?: number;
  } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isAcquiringGps, setIsAcquiringGps] = useState(false);
  const [isSimulationMode, setIsSimulationMode] = useState(false);

  // Today's attendance state
  const [todayRecord, setTodayRecord] = useState<AttendanceRecordItem | null>(
    initialTodayAttendance
  );

  // Camera modal state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [activePunchType, setActivePunchType] = useState<"PUNCH_IN" | "PUNCH_OUT">("PUNCH_IN");

  // Retrieve browser GPS coordinates
  const fetchCurrentPosition = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by this browser.");
      return;
    }

    setIsAcquiringGps(true);
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDeviceCoords({
          latitude: parseFloat(pos.coords.latitude.toFixed(6)),
          longitude: parseFloat(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
        });
        setIsAcquiringGps(false);
      },
      (err) => {
        setIsAcquiringGps(false);
        setGpsError(
          `Unable to retrieve device GPS coordinates: ${err.message}. Please verify browser location permissions.`
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, []);

  // Fetch initial location on mount
  useEffect(() => {
    fetchCurrentPosition();
  }, [fetchCurrentPosition]);

  // Fallback branch if user has no assigned branch (e.g. HQ Admin)
  const targetBranch: AssignedBranchData = branch || {
    id: "hq-root",
    name: "Corporate Headquarters",
    code: "HQ-001",
    latitude: deviceCoords ? deviceCoords.latitude : 12.9716,
    longitude: deviceCoords ? deviceCoords.longitude : 77.5946,
    geofenceRadiusMeters: 100,
  };

  // Calculate real-time distance
  const currentDistanceMeters = deviceCoords
    ? calculateDistanceMeters(
      deviceCoords.latitude,
      deviceCoords.longitude,
      targetBranch.latitude,
      targetBranch.longitude
    )
    : null;

  const isInsideGeofence =
    currentDistanceMeters !== null &&
    currentDistanceMeters <= targetBranch.geofenceRadiusMeters;

  // Super Admin has global punch access
  const isSuperAdmin =
    user.roleLevel === "SUPER_ADMIN" ||
    !!user.designationTitle?.toLowerCase().includes("super admin");

  // Punch workflow
  const handleOpenPunchModal = (type: "PUNCH_IN" | "PUNCH_OUT") => {
    if (!deviceCoords) {
      toast.error("GPS position not acquired. Please allow location access to punch.");
      return;
    }

    if (!isSuperAdmin && !isInsideGeofence && currentDistanceMeters !== null) {
      toast.error(
        `Geofence check failed: You are ${currentDistanceMeters}m away from ${targetBranch.name} (allowed limit: ${targetBranch.geofenceRadiusMeters}m). Punch is disabled outside branch perimeter.`
      );
      return;
    }

    setActivePunchType(type);
    setIsCameraOpen(true);
  };

  // Submit live punch capture
  const handleProcessPunch = (selfieBase64: string) => {
    if (!deviceCoords) return;

    startTransition(async () => {
      const payload = {
        latitude: deviceCoords.latitude,
        longitude: deviceCoords.longitude,
        selfieBase64,
        address: `${targetBranch.name} Perimeter`,
      };

      let res;
      if (activePunchType === "PUNCH_IN") {
        res = await punchInAction(payload);
      } else {
        res = await punchOutAction(payload);
      }

      if (res.success && res.data) {
        setIsCameraOpen(false);
        setTodayRecord(res.data as AttendanceRecordItem);
        toast.success(
          activePunchType === "PUNCH_IN"
            ? `Punch In confirmed successfully at ${new Date().toLocaleTimeString()}!`
            : `Punch Out confirmed successfully! Shift complete.`
        );
        router.refresh();
      } else {
        toast.error(res.error || "Punch transaction failed. Please retry.");
        setIsCameraOpen(false);
      }
    });
  };

  // Developer Simulation Helpers
  const handleSimulateAtBranch = () => {
    setIsSimulationMode(true);
    setDeviceCoords({
      latitude: parseFloat((targetBranch.latitude + 0.0001).toFixed(6)),
      longitude: parseFloat((targetBranch.longitude + 0.0001).toFixed(6)),
      accuracy: 5,
    });
    toast.success(`Simulated coordinates set inside ${targetBranch.name} boundary (15m offset).`);
  };

  const handleSimulateOutsideGeofence = () => {
    setIsSimulationMode(true);
    setDeviceCoords({
      latitude: parseFloat((targetBranch.latitude + 0.004).toFixed(6)),
      longitude: parseFloat((targetBranch.longitude + 0.004).toFixed(6)),
      accuracy: 10,
    });
    toast.warning(`Simulated coordinates set outside ${targetBranch.name} boundary (~450m away).`);
  };

  const handleResetToRealGps = () => {
    setIsSimulationMode(false);
    fetchCurrentPosition();
  };

  // Status computation
  const hasPunchedIn = !!todayRecord?.punchInTime;
  const hasPunchedOut = !!todayRecord?.punchOutTime;
  const isShiftComplete = hasPunchedIn && hasPunchedOut;

  const formatTimeString = (iso: Date | string | null | undefined) => {
    if (!iso) return "";
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // ---- UI-only derived state ----
  const canPunch = !!deviceCoords && (isSuperAdmin || isInsideGeofence);
  const nextAction: "PUNCH_IN" | "PUNCH_OUT" =
    hasPunchedIn && !isShiftComplete ? "PUNCH_OUT" : "PUNCH_IN";
  const lowAccuracy =
    !!deviceCoords?.accuracy && deviceCoords.accuracy > targetBranch.geofenceRadiusMeters;

  // Why the main button is disabled (shown right under it)
  let blockedReason: string | null = null;
  if (isAcquiringGps && !deviceCoords) {
    blockedReason = "Finding your location…";
  } else if (gpsError) {
    blockedReason = "Turn on location access, then tap Refresh.";
  } else if (!deviceCoords) {
    blockedReason = "Waiting for your location.";
  } else if (!canPunch) {
    blockedReason = `You're ${currentDistanceMeters}m away. Move within ${targetBranch.geofenceRadiusMeters}m of ${targetBranch.name} to continue.`;
  }

  const initials = (user.name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const distanceRatio =
    currentDistanceMeters !== null
      ? Math.min(100, Math.round((currentDistanceMeters / (targetBranch.geofenceRadiusMeters * 3)) * 100))
      : 0;

  return (
      <div className="mx-auto w-full max-w-6xl space-y-4 lg:space-y-6">
        {/* Greeting */}
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E8F4ED] text-sm font-semibold text-[#006837]">
            {initials}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-gray-900 sm:text-xl">
              {user.name || "Employee"}
            </h1>
            <p className="truncate text-sm text-gray-500">
              {user.designationTitle} · {user.employeeId}
            </p>
          </div>
        </div>

        {/* Main grid: action + location */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-6">
          {/* ACTION CARD */}
          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8 lg:col-span-3">
            <div className="text-center">
              <p className="text-sm text-gray-500">{currentDateFormatted || "\u00A0"}</p>
              <p
                className="mt-1 text-4xl font-semibold tabular-nums tracking-tight text-gray-900 sm:text-6xl"
                aria-live="off"
              >
                {currentTime || "\u00A0"}
              </p>

              {/* Status pill */}
              <div className="mt-4 flex justify-center">
                {isShiftComplete ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700">
                    <CheckCircle2 className="h-4 w-4 text-[#006837]" />
                    Shift complete
                  </span>
                ) : hasPunchedIn ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F4ED] px-3 py-1.5 text-sm font-medium text-[#006837]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#1E9A5A]" />
                    On duty since {formatTimeString(todayRecord?.punchInTime)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-700">
                    <AlertTriangle className="h-4 w-4" />
                    Not checked in yet
                  </span>
                )}
              </div>
            </div>

            {/* Primary action */}
            <div className="mx-auto mt-8 max-w-md">
              {isShiftComplete && (
                <div className="rounded-xl bg-gray-50 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-[#006837]" />
                  <p className="mt-2 text-base font-semibold text-gray-900">
                    This session is complete
                  </p>
                  <p className="mt-1 text-sm text-gray-500 tabular-nums">
                    {formatTimeString(todayRecord?.punchInTime)} – {formatTimeString(todayRecord?.punchOutTime)}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleOpenPunchModal(nextAction)}
                disabled={isPending || !canPunch}
                className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#006837] px-6 text-base font-semibold text-white shadow-sm transition hover:bg-[#004D29] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#006837]/30 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500 disabled:shadow-none"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Saving…
                  </>
                ) : nextAction === "PUNCH_IN" ? (
                  <>
                    <LogIn className="h-5 w-5" />
                    {todayRecord ? "Start another session" : "Check in"}
                  </>
                ) : (
                  <>
                    <LogOut className="h-5 w-5" />
                    Check out
                  </>
                )}
              </button>

              <p
                className={`mt-3 min-h-[1.25rem] text-center text-sm ${blockedReason ? "text-amber-700" : "text-gray-500"
                  }`}
                role="status"
              >
                {blockedReason ||
                  (isShiftComplete
                    ? "Check in again to start another session today."
                    : "A quick selfie is needed to confirm.")}
              </p>
            </div>
          </section>

          {/* LOCATION CARD */}
          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900">Your location</h2>
              <button
                type="button"
                onClick={fetchCurrentPosition}
                disabled={isAcquiringGps}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#006837] transition hover:bg-[#E8F4ED] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#006837]/40 disabled:opacity-50"
              >
                <Navigation className={`h-4 w-4 ${isAcquiringGps ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>

            {/* Branch */}
            <div className="mt-3 flex items-start gap-3 rounded-xl bg-gray-50 p-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#006837]" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-gray-900">{targetBranch.name}</p>
                <p className="text-sm text-gray-500">
                  Allowed within {targetBranch.geofenceRadiusMeters}m
                </p>
              </div>
            </div>

            {/* Status */}
            <div className="mt-4">
              {gpsError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {gpsError}
                </div>
              ) : isAcquiringGps && !deviceCoords ? (
                <div className="flex items-center gap-2 py-2 text-sm text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#006837]" />
                  Detecting your location…
                </div>
              ) : deviceCoords ? (
                <div className="space-y-3">
                  <div
                    className={`flex items-center justify-between rounded-xl p-3 ${isInsideGeofence ? "bg-[#E8F4ED] text-[#006837]" : "bg-red-50 text-red-700"
                      }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {isInsideGeofence ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <AlertTriangle className="h-5 w-5" />
                      )}
                      {isInsideGeofence ? "You're at the branch" : "Outside branch area"}
                    </div>
                    <span className="text-sm font-semibold tabular-nums">
                      {currentDistanceMeters}m
                    </span>
                  </div>

                  {/* Distance bar */}
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-full transition-all ${isInsideGeofence ? "bg-[#1E9A5A]" : "bg-red-400"
                        }`}
                      style={{ width: `${Math.max(distanceRatio, 3)}%` }}
                    />
                  </div>

                  {lowAccuracy && (
                    <p className="text-sm text-amber-700">
                      GPS signal is weak (±{deviceCoords.accuracy}m). Step outside or refresh for a better reading.
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            {/* Dev-only simulation */}
            {process.env.NODE_ENV === "development" && (
              <details className="mt-4 border-t border-gray-100 pt-3">
                <summary className="flex cursor-pointer items-center gap-1.5 text-xs text-gray-400">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Developer tools
                </summary>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSimulateAtBranch}
                    className="h-9 rounded-lg border border-gray-200 px-3 text-xs text-gray-700 hover:bg-gray-50"
                  >
                    Simulate inside
                  </button>
                  <button
                    type="button"
                    onClick={handleSimulateOutsideGeofence}
                    className="h-9 rounded-lg border border-gray-200 px-3 text-xs text-gray-700 hover:bg-gray-50"
                  >
                    Simulate outside
                  </button>
                  {isSimulationMode && (
                    <button
                      type="button"
                      onClick={handleResetToRealGps}
                      className="h-9 rounded-lg bg-gray-900 px-3 text-xs text-white"
                    >
                      Reset GPS
                    </button>
                  )}
                </div>
              </details>
            )}
          </section>
        </div>

        {/* History */}
        <AttendanceHistory records={historyRecords} />

        {/* Camera selfie modal */}
        <CameraModal
          isOpen={isCameraOpen}
          onClose={() => setIsCameraOpen(false)}
          onCapture={handleProcessPunch}
          actionType={activePunchType}
          isSubmitting={isPending}
        />
      </div>
      );
}