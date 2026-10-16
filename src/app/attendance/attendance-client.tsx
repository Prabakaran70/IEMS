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
  CalendarCheck,
} from "lucide-react";
import { calculateDistanceMeters } from "@/lib/geo";
import { CameraModal } from "@/components/attendance/camera-modal";
import { AttendanceHistory, AttendanceRecordItem } from "@/components/attendance/attendance-history";
import { punchInAction, punchOutAction } from "@/actions/attendance";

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
  };
  branch: AssignedBranchData | null;
  todayAttendance: AttendanceRecordItem | null;
  todayApprovedLeave?: {
    id: string;
    leaveType: string;
    reason: string;
  } | null;
  historyRecords: AttendanceRecordItem[];
}

export function AttendanceClient({
  user,
  branch,
  todayAttendance: initialTodayAttendance,
  todayApprovedLeave,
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

  // Notifications
  const [notice, setNotice] = useState<{
    type: "success" | "error" | "warning";
    message: string;
  } | null>(null);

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
    setNotice(null);

    // If device coords not yet fetched
    if (!deviceCoords) {
      setNotice({
        type: "error",
        message: "GPS position not acquired. Please allow location access to punch.",
      });
      return;
    }

    // Geofence check
    if (!isInsideGeofence && currentDistanceMeters !== null) {
      setNotice({
        type: "error",
        message: `Geofence check failed: You are ${currentDistanceMeters}m away from ${targetBranch.name} (allowed limit: ${targetBranch.geofenceRadiusMeters}m). Punch is disabled outside branch perimeter.`,
      });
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
        address: null,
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
        setNotice({
          type: "success",
          message:
            activePunchType === "PUNCH_IN"
              ? `Punch In confirmed successfully at ${new Date().toLocaleTimeString()}!`
              : `Punch Out confirmed successfully! Shift complete.`,
        });
        router.refresh();
      } else {
        setNotice({
          type: "error",
          message: res.error || "Punch transaction failed. Please retry.",
        });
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
    setNotice({
      type: "success",
      message: `Simulated coordinates set inside ${targetBranch.name} boundary (15m offset).`,
    });
  };

  const handleSimulateOutsideGeofence = () => {
    setIsSimulationMode(true);
    // Offset by ~450 meters outside geofence
    setDeviceCoords({
      latitude: parseFloat((targetBranch.latitude + 0.004).toFixed(6)),
      longitude: parseFloat((targetBranch.longitude + 0.004).toFixed(6)),
      accuracy: 10,
    });
    setNotice({
      type: "warning",
      message: `Simulated coordinates set outside ${targetBranch.name} boundary (~450m away).`,
    });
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
      <div className="bg-white border border-neutral-200 rounded-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-500">
              OFFICE TIME
            </span>
          </div>
          <div className="text-2xl font-mono font-bold text-neutral-900 tracking-tight mt-0.5">
            {currentTime || "00:00:00 --"}
          </div>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            {currentDateFormatted || "Loading date..."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="p-2.5 rounded bg-neutral-50 border border-neutral-200 text-xs font-mono">
            <span className="text-neutral-500 block text-[10px] uppercase">Employee</span>
            <span className="font-bold text-neutral-900">{user.name}</span>
            <span className="text-neutral-500 text-[11px] ml-1">({user.employeeId})</span>
          </div>

          <div className="p-2.5 rounded bg-neutral-50 border border-neutral-200 text-xs font-mono">
            <span className="text-neutral-500 block text-[10px] uppercase">Daily Attendance</span>
            {isShiftComplete ? (
              <span className="text-neutral-700 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-neutral-900" />
                Shift Completed
              </span>
            ) : hasPunchedIn ? (
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                Active on Duty ({formatTimeString(todayRecord?.punchInTime)})
              </span>
            ) : (
              <span className="text-amber-700 font-bold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Pending Check-In
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`p-3 rounded-md text-xs font-mono border flex items-start justify-between gap-3 ${
            notice.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-300"
              : notice.type === "warning"
              ? "bg-amber-50 text-amber-900 border-amber-300"
              : "bg-rose-50 text-rose-900 border-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === "success" && (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            {notice.type === "warning" && (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            {notice.type === "error" && (
              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-neutral-400 hover:text-neutral-700 font-bold px-1"
          >
            &times;
          </button>
        </div>
      )}

      {/* 2 & 3. DUAL STATUS CARDS: ASSIGNED BRANCH & REAL-TIME PROXIMITY */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Assigned Branch Card */}
        <div className="bg-white border border-neutral-200 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-neutral-600" />
              <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
                Assigned Branch
              </h3>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-neutral-700 font-bold">
              {targetBranch.code}
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div>
              <span className="text-neutral-500 text-[11px] block">Branch Name:</span>
              <span className="font-semibold text-neutral-900 text-sm">
                {targetBranch.name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-neutral-100">
              <div>
                <span className="text-neutral-500 text-[11px] block">Coordinates:</span>
                <span className="text-neutral-800">
                  {targetBranch.latitude.toFixed(4)}, {targetBranch.longitude.toFixed(4)}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 text-[11px] block">Allowed Range:</span>
                <span className="font-bold text-neutral-900">
                  {targetBranch.geofenceRadiusMeters} meters
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Location & Proximity Card */}
        <div className="bg-white border border-neutral-200 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-neutral-600" />
              <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
                Current Location
              </h3>
            </div>
            <button
              type="button"
              onClick={fetchCurrentPosition}
              disabled={isAcquiringGps}
              className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-600 hover:text-neutral-900 transition-colors"
              title="Refresh GPS Coordinates"
            >
              <Navigation className={`w-3 h-3 ${isAcquiringGps ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          <div className="space-y-2 text-xs font-mono">
            {gpsError ? (
              <p className="text-[11px] text-rose-600 font-mono bg-rose-50 p-2 rounded border border-rose-200">
                {gpsError}
              </p>
            ) : isAcquiringGps ? (
              <div className="flex items-center gap-2 text-neutral-500 py-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Detecting your location...</span>
              </div>
            ) : deviceCoords ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 text-[11px]">Current Location:</span>
                  <span className="text-neutral-900 font-semibold">
                    {deviceCoords.latitude.toFixed(6)}, {deviceCoords.longitude.toFixed(6)}
                    {deviceCoords.accuracy && ` (±${deviceCoords.accuracy}m)`}
                  </span>
                </div>

                {/* Proximity Status Badge */}
                <div className="pt-1">
                  {isInsideGeofence ? (
                    <div className="p-2.5 rounded-md border text-xs font-mono font-medium flex items-center justify-between text-emerald-700 bg-emerald-50 border-emerald-200">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>You are at the branch</span>
                      </div>
                      <span className="font-bold">{currentDistanceMeters}m away</span>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-md border text-xs font-mono font-medium flex items-center justify-between text-rose-700 bg-rose-50 border-rose-200">
                      <div className="flex items-center gap-2">
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>Outside branch location</span>
                      </div>
                      <span className="font-bold">{currentDistanceMeters}m away</span>
                    </div>
                  )}
                </div>
              </>
            ) : null}

            {/* Test Simulation Strip */}
            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[10px]">
              <span className="text-neutral-400 flex items-center gap-1 font-mono">
                <SlidersHorizontal className="w-3 h-3" />
                Test Simulation:
              </span>
              <div className="flex items-center gap-1.5 font-mono">
                <button
                  type="button"
                  onClick={handleSimulateAtBranch}
                  className="px-2 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200"
                >
                  Inside (15m)
                </button>
                <button
                  type="button"
                  onClick={handleSimulateOutsideGeofence}
                  className="px-2 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200"
                >
                  Outside (450m)
                </button>
                {isSimulationMode && (
                  <button
                    type="button"
                    onClick={handleResetToRealGps}
                    className="px-2 py-0.5 rounded bg-neutral-800 text-white"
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

          {/* Approved Leave or Shift Complete Summary Card */}
          {todayApprovedLeave && !hasPunchedIn ? (
            <div className="p-5 rounded-xl border border-[#FDEB84] bg-[#FFF9D9]/70 space-y-2 text-center">
              <div className="w-12 h-12 rounded-full bg-[#FFF9D9] border border-[#FDEB84] flex items-center justify-center mx-auto text-[#7A6400]">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFF9D9] text-[#7A6400] border border-[#FDEB84] uppercase font-mono">
                On Approved Leave ({todayApprovedLeave.leaveType})
              </div>
              <h4 className="text-base font-bold text-[#17231C]">
                Attendance Check-In Blocked
              </h4>
              <p className="text-xs text-[#66736A] max-w-md mx-auto">
                {todayApprovedLeave.reason ? `"${todayApprovedLeave.reason}" • ` : ""}
                You are on scheduled leave today. Attendance punching is blocked to preserve your approved leave record.
              </p>
            </div>
          ) : isShiftComplete ? (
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
                  <div className="py-2.5 px-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Checked In at {formatTimeString(todayRecord?.punchInTime)}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenPunchModal("PUNCH_IN")}
                    disabled={isPending || !isInsideGeofence}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-bold font-mono tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-xs focus:ring-2 focus:ring-[#F5D000]"
                  >
                    <LogIn className="w-4 h-4 text-[#F5D000]" />
                    CHECK IN
                  </button>
                )}
              </div>

              {/* Punch Out Button Card */}
              <div className="p-4 rounded-md border border-neutral-200 bg-neutral-50 flex flex-col justify-between space-y-3">
                <div className="text-left font-mono">
                  <span className="text-[11px] text-neutral-500 block uppercase">
                    Step 2 &bull; Evening
                  </span>
                  <span className="font-bold text-neutral-900 text-sm">
                    Check Out
                  </span>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Requires prior check-in & photo at branch
                  </p>
                </div>

                {!hasPunchedIn ? (
                  <button
                    type="button"
                    disabled
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-md bg-neutral-200 text-neutral-400 text-xs font-bold font-mono cursor-not-allowed"
                  >
                    <LogOut className="w-4 h-4" />
                    CHECK IN FIRST
                  </button>
                ) : hasPunchedOut ? (
                  <div className="py-2.5 px-3 rounded bg-neutral-100 border border-neutral-300 text-neutral-800 text-xs font-mono font-bold flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Checked Out at {formatTimeString(todayRecord?.punchOutTime)}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenPunchModal("PUNCH_OUT")}
                    disabled={isPending || !isInsideGeofence}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-bold font-mono tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-xs focus:ring-2 focus:ring-[#F5D000]"
                  >
                    <LogOut className="w-4 h-4 text-[#F5D000]" />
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
