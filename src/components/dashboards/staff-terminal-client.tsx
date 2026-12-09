"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Clock,
  Camera,
  MapPin,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Calendar,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Info,
  X,
} from "lucide-react";

interface CalendarDayItem {
  dateStr: string;
  dayNumber: number;
  dayName: string;
  isToday: boolean;
  isSunday: boolean;
  status: "PRESENT" | "ON_DUTY" | "LEAVE" | "ABSENT" | "WEEKLY_OFF" | "PENDING_TODAY";
  statusLabel: string;
  punchInTime: string | null;
  punchInAddress: string | null;
  punchOutTime: string | null;
  punchOutAddress: string | null;
  selfieUrl: string | null;
}

interface StaffTerminalClientProps {
  todayAttendance: {
    id: string;
    punchInTime: string | null;
    punchInSelfieUrl: string | null;
    punchInAddress: string | null;
    punchOutTime: string | null;
    punchOutAddress: string | null;
    type: string;
    status: string;
  } | null;
  branchName: string;
  hasActiveOD: boolean;
  calendarDays: CalendarDayItem[];
  stats: {
    presentDays: number;
    leaveDays: number;
    absentDays: number;
  };
}

export function StaffTerminalClient({
  todayAttendance,
  branchName,
  hasActiveOD,
  calendarDays,
  stats,
}: StaffTerminalClientProps) {
  // Live elapsed hours calculation
  const [elapsedText, setElapsedText] = useState<string>("00h 00m 00s");
  const [selectedDay, setSelectedDay] = useState<CalendarDayItem | null>(null);

  useEffect(() => {
    if (!todayAttendance?.punchInTime || todayAttendance.punchOutTime) {
      return;
    }

    const punchInMs = new Date(todayAttendance.punchInTime).getTime();

    const updateTimer = () => {
      const diffMs = Math.max(0, Date.now() - punchInMs);
      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

      const pad = (n: number) => String(n).padStart(2, "0");
      setElapsedText(`${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [todayAttendance]);

  // Formatted punch times
  const punchInFormatted = todayAttendance?.punchInTime
    ? new Date(todayAttendance.punchInTime).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    : null;

  const punchOutFormatted = todayAttendance?.punchOutTime
    ? new Date(todayAttendance.punchOutTime).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    : null;

  let totalDurationText = "";
  if (todayAttendance?.punchInTime && todayAttendance?.punchOutTime) {
    const diff =
      new Date(todayAttendance.punchOutTime).getTime() -
      new Date(todayAttendance.punchInTime).getTime();
    const h = Math.floor(diff / (1000 * 60 * 60));
    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    totalDurationText = `${h} hrs ${m} mins`;
  }

  return (
    <div className="space-y-6">
      {/* 1. Today's Status Widget */}
      {!todayAttendance ? (
        // STATE A: Not Punched In
        <div className="bg-white border-2 border-dashed border-neutral-300 rounded-md p-6 text-center shadow-xs">
          <div className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3 text-neutral-700">
            <Camera className="w-6 h-6" />
          </div>
          <h2 className="text-sm font-bold text-neutral-900 font-sans">
            You haven&apos;t checked in today
          </h2>
          <p className="text-xs text-neutral-500 font-sans mt-1 max-w-md mx-auto">
            Please mark your attendance to start your work day.
          </p>

          <div className="mt-5">
            <Link
              href="/attendance"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#006837] hover:bg-[#004D29] text-white text-xs font-bold font-sans tracking-wide uppercase rounded-lg shadow-xs transition-all focus:ring-2 focus:ring-[#FFD200]"
            >
              <Camera className="w-4 h-4" />
              <span>Check In Now</span>
              <ArrowRight className="w-4 h-4 ml-1 text-[#FFD200]" />
            </Link>
          </div>
        </div>
      ) : !todayAttendance.punchOutTime ? (
        // STATE B: Punched In (Shift In Progress)
        <div className="bg-white border border-[#A9D8BC] rounded-xl p-5 shadow-xs bg-[#E8F4ED]/20">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-4">
              {/* Selfie thumbnail preview */}
              <div className="w-16 h-16 rounded-lg bg-neutral-100 border border-[#E5E7EB] overflow-hidden shrink-0 shadow-2xs">
                {todayAttendance.punchInSelfieUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={todayAttendance.punchInSelfieUrl}
                    alt="Punch In Selfie"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-mono text-neutral-400">
                    PHOTO
                  </div>
                )}
              </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#006837] animate-pulse shrink-0" />
                      <span className="text-xs font-bold text-[#006837] uppercase tracking-wide font-sans">
                        Checked In &bull; Working
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[#E8F4ED] text-[#006837] font-semibold border border-[#A9D8BC]">
                        {todayAttendance.type === "ON_DUTY" ? "Outdoor" : "At Branch"}
                      </span>
                    </div>

                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-2xl font-bold font-mono text-[#111827]">
                        {elapsedText}
                      </span>
                      <span className="text-xs text-[#6B7280] font-sans">logged today</span>
                    </div>

                    <div className="mt-2 text-xs text-[#6B7280] space-y-0.5 font-sans">
                      <div className="flex items-center gap-1.5 text-[#111827]">
                        <Clock className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                        <span>Checked in at: <strong>{punchInFormatted}</strong></span>
                      </div>
                        <div className="flex items-center gap-1.5 text-[#6B7280] truncate w-full max-w-md">
                          <MapPin className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                          <span className="truncate">{todayAttendance.punchInAddress || branchName}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Punch Out Action Button */}
                  <div className="flex flex-col sm:items-end gap-2 shrink-0">
                    <Link
                      href="/attendance"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#006837] hover:bg-[#004D29] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
                    >
                      <span>Check Out</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#FFD200]" />
                    </Link>
                    {hasActiveOD && (
                      <span className="text-xs text-[#006837] bg-[#E8F4ED] border border-[#A9D8BC] px-2 py-0.5 rounded-md font-sans">
                        ✓ Outdoor duty pass active for today
                      </span>
                    )}
                  </div>
                </div>
              </div>
              ) : (
              // STATE C: Punched Out (Shift Complete)
              <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-[#006837] shrink-0" />
                      <div>
                        <h3 className="text-xs font-bold text-[#111827] uppercase font-sans tracking-wide">
                          Shift Complete
                        </h3>
                        <p className="text-xs text-[#6B7280] font-sans">
                          This session is recorded. You can start another session today.
                        </p>
                      </div>
                    </div>

                      <span className="self-start sm:self-auto text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] font-mono shrink-0">
                        {totalDurationText} Total
                      </span>
                  </div>

                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
                      <div className="p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E5E7EB]">
                        <span className="text-[10px] text-[#6B7280] uppercase block mb-0.5 font-semibold">Check In</span>
                        <span className="font-semibold text-[#111827] font-mono">{punchInFormatted}</span>
                        <span className="text-xs text-[#6B7280] block truncate mt-0.5" title={todayAttendance.punchInAddress || ""}>
                          {todayAttendance.punchInAddress || branchName}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E5E7EB]">
                        <span className="text-[10px] text-[#6B7280] uppercase block mb-0.5 font-semibold">Check Out</span>
                        <span className="font-semibold text-[#111827] font-mono">{punchOutFormatted}</span>
                        <span className="text-xs text-[#6B7280] block truncate mt-0.5" title={todayAttendance.punchOutAddress || ""}>
                          {todayAttendance.punchOutAddress || "Branch / Field"}
                        </span>
                      </div>
                    </div>
                    <Link
                      href="/attendance"
                      className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-[#006837] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#004D29]"
                    >
                      Check In Again
                      <ArrowRight className="h-3.5 w-3.5 text-[#FFD200]" />
                    </Link>
                  </div>
      )}

                  {/* 2. Quick-Action Toolbar */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Button 1: Outdoor Duty */}
                    <Link
                      href="/on-duty"
                      className="bg-white border border-[#E5E7EB] hover:border-[#006837]/40 p-4 rounded-xl shadow-xs flex items-center justify-between group transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#E8F4ED] text-[#006837] flex items-center justify-center shrink-0">
                          <Briefcase className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="text-xs font-bold text-[#111827] block font-sans group-hover:text-[#006837] transition-colors">
                            Request Outdoor Duty
                          </span>
                          <span className="text-xs text-[#6B7280] font-sans">
                            For client meetings, verification visits & field tasks
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#6B7280] group-hover:text-[#006837] group-hover:translate-x-0.5 transition-all" />
                    </Link>

                    {/* Button 2: Apply Leave */}
                    <Link
                      href="/leaves"
                      className="bg-white border border-[#E5E7EB] hover:border-[#006837]/40 p-4 rounded-xl shadow-xs flex items-center justify-between group transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#FFF9D9] text-[#7A6400] flex items-center justify-center shrink-0">
                          <CalendarCheck className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="text-xs font-bold text-[#111827] block font-sans group-hover:text-[#006837] transition-colors">
                            Apply for Leave
                          </span>
                          <span className="text-xs text-[#6B7280] font-sans">
                            Casual, Sick, or Earned leave request
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#6B7280] group-hover:text-[#006837] group-hover:translate-x-0.5 transition-all" />
                    </Link>
                  </div>

                  {/* 3. Mini 30-Day Attendance Grid */}
                  <div className="bg-white border border-neutral-200 rounded-md p-5 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 mb-4 border-b border-neutral-100">
                      <div>
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-neutral-700" />
                          <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-wider font-sans">
                            Past 30 Days Attendance
                          </h3>
                        </div>
                        <p className="text-xs text-neutral-500 font-sans mt-0.5">
                          Click any calendar day to view check-in details
                        </p>
                      </div>

                      {/* Color Legend */}
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-neutral-600 font-sans">
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          <span>Present</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-blue-500" />
                          <span>Outdoor</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          <span>Leave</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-rose-500" />
                          <span>Absent</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-neutral-300" />
                          <span>Off</span>
                        </div>
                      </div>
                    </div>

                    {/* 30-Day Grid */}
                    <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-15 gap-2">
                      {calendarDays.map((day) => {
                        let dotColor = "bg-neutral-200 border-neutral-300 text-neutral-500";
                        if (day.status === "PRESENT") {
                          dotColor = "bg-emerald-50 border-emerald-300 text-emerald-800";
                        } else if (day.status === "ON_DUTY") {
                          dotColor = "bg-blue-50 border-blue-300 text-blue-800";
                        } else if (day.status === "LEAVE") {
                          dotColor = "bg-amber-50 border-amber-300 text-amber-800";
                        } else if (day.status === "ABSENT") {
                          dotColor = "bg-rose-50 border-rose-300 text-rose-800";
                        } else if (day.status === "PENDING_TODAY") {
                          dotColor = "bg-neutral-100 border-dashed border-neutral-400 text-neutral-700 animate-pulse";
                        }

                        return (
                          <button
                            key={day.dateStr}
                            type="button"
                            onClick={() => setSelectedDay(day)}
                            className={`p-2 rounded border text-center transition-all flex flex-col items-center justify-between h-14 ${dotColor} ${day.isToday ? "ring-2 ring-neutral-900 ring-offset-1 font-bold" : ""
                              } hover:shadow-xs hover:scale-105`}
                          >
                            <span className="text-[9px] font-mono opacity-70 block leading-none">
                              {day.dayName}
                            </span>
                            <span className="text-xs font-mono font-bold block leading-none mt-1">
                              {day.dayNumber}
                            </span>
                            <span
                              className={`w-1.5 h-1.5 rounded-full mt-1 ${day.status === "PRESENT"
                                  ? "bg-emerald-600"
                                  : day.status === "ON_DUTY"
                                    ? "bg-blue-600"
                                    : day.status === "LEAVE"
                                      ? "bg-amber-600"
                                      : day.status === "ABSENT"
                                        ? "bg-rose-600"
                                        : "bg-neutral-400"
                                }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Day Inspect Popover / Drawer */}
                    {selectedDay && (
                      <div className="mt-4 p-3.5 rounded border border-neutral-200 bg-neutral-50/80 flex items-start justify-between gap-3 text-xs font-mono">
                            <div className="space-y-1 min-w-0 break-words">
                              <div className="font-bold text-neutral-900 flex flex-wrap items-center gap-2">
                                <span>Date: {selectedDay.dateStr}</span>
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-200 text-neutral-800 font-semibold">
                                  {selectedDay.statusLabel}
                                </span>
                              </div>
                              {selectedDay.punchInTime && (
                                <div className="text-neutral-600">
                                  Punch In: <strong>{selectedDay.punchInTime}</strong> &bull; Location: {selectedDay.punchInAddress || "Downtown Branch"}
                                </div>
                              )}
                              {selectedDay.punchOutTime && (
                                <div className="text-neutral-600">
                                  Punch Out: <strong>{selectedDay.punchOutTime}</strong> &bull; Location: {selectedDay.punchOutAddress || "Branch / Field"}
                                </div>
                              )}
                              {!selectedDay.punchInTime && selectedDay.status === "ABSENT" && (
                                <div className="text-rose-700 font-medium">
                                  No attendance or approved outdoor duty recorded for this date.
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => setSelectedDay(null)}
                              className="p-1 rounded text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200 transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
        )}
                        </div>
                      </div>
                    );
}
