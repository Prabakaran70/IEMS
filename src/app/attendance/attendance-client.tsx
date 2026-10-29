"use client";

import React, { useState, useEffect, useTransition, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  MapPin,
  Building2,
  Compass,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Navigation,
  Loader2,
  Camera,
  LogOut,
  LogIn,
  RotateCcw,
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

  // Punch workflow
  const handleOpenPunchModal = (type: "PUNCH_IN" | "PUNCH_OUT") => {
    // If device coords not yet fetched
    if (!deviceCoords) {
      toast.error("GPS position not acquired. Please allow location access to punch.");
      return;
    }

    // Geofence check (Super Admin has global punch access)
    const isSuperAdmin =
      user.roleLevel === "SUPER_ADMIN" ||
      user.designationTitle?.toLowerCase().includes("super admin");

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
    // Slightly offset by 15 meters within the geofence
    setDeviceCoords({
      latitude: parseFloat((targetBranch.latitude + 0.0001).toFixed(6)),
      longitude: parseFloat((targetBranch.longitude + 0.0001).toFixed(6)),
      accuracy: 5,
    });
    toast.success(`Simulated coordinates set inside ${targetBranch.name} boundary (15m offset).`);
  };

  const handleSimulateOutsideGeofence = () => {
    setIsSimulationMode(true);
    // Offset by ~450 meters outside geofence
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

  // Status computation for punch buttons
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

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* 1. LIVE STATUS HEADER */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#1E9A5A] animate-pulse" />
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#6B7280]">
              OFFICE TIME
            </span>
          </div>
          <div className="text-2xl font-mono font-bold text-[#111827] tracking-tight mt-0.5">
            {currentTime || "00:00:00 --"}
          </div>
          <p className="text-xs text-[#6B7280] font-mono mt-0.5">
            {currentDateFormatted || "Loading date..."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E5E7EB] text-xs font-mono">
            <span className="text-[#6B7280] block text-[10px] uppercase font-semibold">Employee</span>
            <span className="font-bold text-[#111827]">{user.name}</span>
            <span className="text-[#6B7280] text-[11px] ml-1">({user.employeeId})</span>
          </div>

          <div className="p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E5E7EB] text-xs font-mono">
            <span className="text-[#6B7280] block text-[10px] uppercase font-semibold">Daily Attendance</span>
            {isShiftComplete ? (
              <span className="text-[#374151] font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#006837]" />
                Shift Completed
              </span>
            ) : hasPunchedIn ? (
              <span className="text-[#006837] font-bold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#1E9A5A]" />
                Active on Duty ({formatTimeString(todayRecord?.punchInTime)})
              </span>
            ) : (
              <span className="text-[#B45309] font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" />
                Pending Check-In
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2 & 3. DUAL STATUS CARDS: ASSIGNED BRANCH & REAL-TIME PROXIMITY */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Assigned Branch Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#F1F3F5]">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#006837]" />
              <h3 className="text-xs font-bold text-[#111827] uppercase tracking-tight">
                Assigned Branch
              </h3>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F1F3F5] border border-[#E5E7EB] text-[#374151] font-bold">
              {targetBranch.code}
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div>
              <span className="text-[#6B7280] text-[11px] block">Branch Name:</span>
              <span className="font-semibold text-[#111827] text-sm">
                {targetBranch.name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#F1F3F5]">
              <div>
                <span className="text-[#6B7280] text-[11px] block">Coordinates:</span>
                <span className="text-[#374151]">
                  {targetBranch.latitude.toFixed(4)}, {targetBranch.longitude.toFixed(4)}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] text-[11px] block">Allowed Range:</span>
                <span className="font-bold text-[#111827]">
                  {targetBranch.geofenceRadiusMeters} meters
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Location & Proximity Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#F1F3F5]">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#006837]" />
              <h3 className="text-xs font-bold text-[#111827] uppercase tracking-tight">
                Current Location
              </h3>
            </div>
            <button
              type="button"
              onClick={fetchCurrentPosition}
              disabled={isAcquiringGps}
              className="inline-flex items-center gap-1 text-[11px] font-mono text-[#374151] hover:text-[#006837] transition-colors"
              title="Refresh GPS Coordinates"
            >
              <Navigation className={`w-3 h-3 ${isAcquiringGps ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          <div className="space-y-2 text-xs font-mono">
            {gpsError ? (
              <p className="text-[11px] text-[#DC2626] font-mono bg-[#FEF2F2] p-2.5 rounded-lg border border-[#FCA5A5]">
                {gpsError}
              </p>
            ) : isAcquiringGps ? (
              <div className="flex items-center gap-2 text-[#6B7280] py-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#006837]" />
                <span>Detecting your location...</span>
              </div>
            ) : deviceCoords ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280] text-[11px]">Current Location:</span>
                  <span className="text-[#111827] font-semibold">
                    {deviceCoords.latitude.toFixed(6)}, {deviceCoords.longitude.toFixed(6)}
                    {deviceCoords.accuracy && ` (±${deviceCoords.accuracy}m)`}
                  </span>
                </div>

                {/* Proximity Status Badge */}
                <div className="pt-1">
                  {isInsideGeofence ? (
                    <div className="p-2.5 rounded-lg border text-xs font-mono font-medium flex items-center justify-between text-[#006837] bg-[#E8F4ED] border-[#A9D8BC]">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#006837] shrink-0" />
                        <span>You are at the branch</span>
                      </div>
                      <span className="font-bold">{currentDistanceMeters}m away</span>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-lg border text-xs font-mono font-medium flex items-center justify-between text-[#DC2626] bg-[#FEF2F2] border-[#FCA5A5]">
                      <div className="flex items-center gap-2">
                        <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                        <span>Outside branch location</span>
                      </div>
                      <span className="font-bold">{currentDistanceMeters}m away</span>
                    </div>
                  )}
                </div>
              </>
            ) : null}

            {/* Test Simulation Strip */}
            <div className="pt-2 border-t border-[#F1F3F5] flex items-center justify-between text-[10px]">
              <span className="text-[#6B7280] flex items-center gap-1 font-mono">
                <SlidersHorizontal className="w-3 h-3 text-[#006837]" />
                Test Simulation:
              </span>
              <div className="flex items-center gap-1.5 font-mono">
                <button
                  type="button"
                  onClick={handleSimulateAtBranch}
                  className="px-2 py-0.5 rounded bg-[#F1F3F5] hover:bg-[#E8F4ED] text-[#374151] hover:text-[#006837] border border-[#E5E7EB] transition-colors"
                >
                  Inside (15m)
                </button>
                <button
                  type="button"
                  onClick={handleSimulateOutsideGeofence}
                  className="px-2 py-0.5 rounded bg-[#F1F3F5] hover:bg-[#FEE2E2] text-[#374151] hover:text-[#DC2626] border border-[#E5E7EB] transition-colors"
                >
                  Outside (450m)
                </button>
                {isSimulationMode && (
                  <button
                    type="button"
                    onClick={handleResetToRealGps}
                    className="px-2 py-0.5 rounded bg-[#004D29] hover:bg-[#006837] text-white font-medium transition-colors"
                  >
                    Reset GPS
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. PRIMARY ACTION CARDS */}
      <div className="bg-white border border-neutral-200 rounded-md p-6">
        <div className="max-w-xl mx-auto space-y-4 text-center">
          <div>
            <h3 className="text-sm font-bold text-neutral-900 uppercase font-mono tracking-wider">
              Mark Attendance
            </h3>
            <p className="text-xs text-neutral-500 font-mono mt-0.5">
              Verify your location and take a quick photo to check in or out
            </p>
          </div>

          {/* Shift Complete Summary Card */}
          {isShiftComplete ? (
            <div className="p-4 rounded-md border border-neutral-200 bg-neutral-50 space-y-2">
              <div className="flex items-center justify-center gap-2 text-neutral-800 font-mono font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Shift Complete ({formatTimeString(todayRecord?.punchInTime)} &ndash; {formatTimeString(todayRecord?.punchOutTime)})
              </div>
              <p className="text-xs text-neutral-500 font-mono">
                Both daily check-in and checkout milestones have been securely recorded.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {/* Punch In Button Card */}
              <div className="p-4 rounded-md border border-neutral-200 bg-neutral-50 flex flex-col justify-between space-y-3">
                <div className="text-left font-mono">
                  <span className="text-[11px] text-neutral-500 block uppercase">
                    Step 1 &bull; Morning
                  </span>
                  <span className="font-bold text-neutral-900 text-sm">
                    Check In
                  </span>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Target start: 09:30 AM &bull; Photo verification required
                  </p>
                </div>

                {hasPunchedIn ? (
                  <div className="py-2.5 px-3 rounded-lg bg-[#E8F4ED] border border-[#A9D8BC] text-[#006837] text-xs font-mono font-bold flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#006837]" />
                    Checked In at {formatTimeString(todayRecord?.punchInTime)}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenPunchModal("PUNCH_IN")}
                    disabled={isPending || !isInsideGeofence}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-bold font-mono tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-xs focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
                  >
                    <LogIn className="w-4 h-4 text-[#FFD200]" />
                    CHECK IN
                  </button>
                )}
              </div>

              {/* Punch Out Button Card */}
              <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs flex flex-col justify-between space-y-3">
                <div className="text-left font-mono">
                  <span className="text-[11px] text-[#6B7280] block uppercase">
                    Step 2 &bull; Evening
                  </span>
                  <span className="font-bold text-[#111827] text-sm">
                    Check Out
                  </span>
                  <p className="text-[11px] text-[#6B7280] mt-0.5">
                    Requires prior check-in & photo at branch
                  </p>
                </div>

                {!hasPunchedIn ? (
                  <button
                    type="button"
                    disabled
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#F1F3F5] text-[#9CA3AF] text-xs font-bold font-mono cursor-not-allowed border border-[#E5E7EB]"
                  >
                    <LogOut className="w-4 h-4" />
                    CHECK IN FIRST
                  </button>
                ) : hasPunchedOut ? (
                  <div className="py-2.5 px-3 rounded-lg bg-[#F1F3F5] border border-[#E5E7EB] text-[#374151] text-xs font-mono font-bold flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#006837]" />
                    Checked Out at {formatTimeString(todayRecord?.punchOutTime)}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenPunchModal("PUNCH_OUT")}
                    disabled={isPending || !isInsideGeofence}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-bold font-mono tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-xs focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
                  >
                    <LogOut className="w-4 h-4 text-[#FFD200]" />
                    CHECK OUT
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 5. PAST 30-DAY ATTENDANCE LOG */}
      <AttendanceHistory records={historyRecords} />

      {/* CAMERA SELFIE MODAL */}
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
