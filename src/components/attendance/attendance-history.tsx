"use client";

import React, { useState } from "react";
import { AttendanceStatus, AttendanceType } from "@prisma/client";
import {
  Calendar,
  Clock,
  MapPin,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock3,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";

export interface AttendanceRecordItem {
  id: string;
  date: Date | string;
  punchInTime: Date | string;
  punchInSelfieUrl: string;
  punchInLat: number;
  punchInLng: number;
  punchInAddress: string | null;
  punchOutTime: Date | string | null;
  punchOutSelfieUrl: string | null;
  punchOutLat: number | null;
  punchOutLng: number | null;
  punchOutAddress: string | null;
  type: AttendanceType;
  status: AttendanceStatus;
}

interface AttendanceHistoryProps {
  records: AttendanceRecordItem[];
}

const statusBadgeStyles: Record<AttendanceStatus, string> = {
  [AttendanceStatus.PRESENT]: "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]",
  [AttendanceStatus.LATE]: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  [AttendanceStatus.HALF_DAY]: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  [AttendanceStatus.ABSENT]: "bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5]",
};

export function AttendanceHistory({ records }: AttendanceHistoryProps) {
  const [selectedAudit, setSelectedAudit] = useState<{
    record: AttendanceRecordItem;
    type: "IN" | "OUT";
  } | null>(null);

  const formatTime = (val: Date | string | null | undefined) => {
    if (!val) return "—";
    const d = new Date(val);
    return d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const formatDate = (val: Date | string) => {
    const d = new Date(val);
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const calculateDailyHoursWorked = (dayRecords: AttendanceRecordItem[]) => {
    if (dayRecords.some((item) => !item.punchOutTime)) return "In Progress";

    const totalMs = dayRecords.reduce((total, item) => {
      if (!item.punchOutTime) return total;
      const start = new Date(item.punchInTime).getTime();
      const end = new Date(item.punchOutTime).getTime();
      return total + Math.max(0, end - start);
    }, 0);
    const hrs = Math.floor(totalMs / (1000 * 60 * 60));
    const mins = Math.floor((totalMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hrs}h ${mins}m`;
  };

  const groupedRecords = Array.from(
    records.reduce((groups, item) => {
      const dateKey = new Date(item.date).toISOString().slice(0, 10);
      const dayRecords = groups.get(dateKey) || [];
      dayRecords.push(item);
      groups.set(dateKey, dayRecords);
      return groups;
    }, new Map<string, AttendanceRecordItem[]>())
  );

  return (
    <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#006837]" />
            <h2 className="text-xs font-bold text-[#111827] uppercase tracking-tight">
              Past 30-Day Biometric Attendance Log ({records.length} records)
            </h2>
          </div>
          <span className="text-[11px] font-mono text-[#6B7280]">
            Click selfie thumbnail to inspect GPS audit data
          </span>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-[#F1F3F5] text-[11px] font-mono font-semibold text-[#374151] uppercase tracking-wider h-9">
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Punch In (Selfie & GPS)</th>
                    <th className="px-4 py-2">Punch Out (Selfie & GPS)</th>
                    <th className="px-4 py-2 text-center">Hours Worked</th>
                    <th className="px-4 py-2">Type</th>
                    <th className="px-4 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-xs">
                  {records.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-xs text-[#6B7280] font-mono"
                      >
                        No historical attendance records logged in the past 30 days.
                      </td>
                    </tr>
                  ) : (
                    groupedRecords.map(([dateKey, dayRecords]) => (
                      <tr
                        key={dateKey}
                        className="hover:bg-[#E8F4ED]/20 transition-colors"
                      >
                        {/* Date */}
                        <td className="px-4 py-1.5 align-top font-mono font-medium text-neutral-900">
                          <div className="flex min-h-7 items-center">
                            {formatDate(dayRecords[0].date)}
                          </div>
                        </td>

                        {/* Punch In */}
                        <td className="px-4 py-1.5 align-top">
                          <div className="flex flex-col gap-1">
                            {dayRecords.map((item) => (
                              <div key={item.id} className="flex min-h-7 items-center gap-2">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={item.punchInSelfieUrl}
                                  alt="Punch In Selfie"
                                  onClick={() => setSelectedAudit({ record: item, type: "IN" })}
                                  title="Click to view full photo & GPS audit"
                                  className="w-7 h-7 rounded border border-neutral-300 object-cover cursor-pointer hover:border-neutral-900 transition-colors shrink-0 shadow-2xs"
                                />
                                <div className="font-mono text-[11px] text-neutral-800">
                                  {formatTime(item.punchInTime)}
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>

                        {/* Punch Out */}
                        <td className="px-4 py-1.5 align-top">
                          <div className="flex flex-col gap-1">
                            {dayRecords.map((item) => (
                              <div key={item.id} className="flex min-h-7 items-center gap-2">
                                {item.punchOutTime && item.punchOutSelfieUrl ? (
                                  <>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={item.punchOutSelfieUrl}
                                      alt="Punch Out Selfie"
                                      onClick={() => setSelectedAudit({ record: item, type: "OUT" })}
                                      title="Click to view full photo & GPS audit"
                                      className="w-7 h-7 rounded border border-neutral-300 object-cover cursor-pointer hover:border-neutral-900 transition-colors shrink-0 shadow-2xs"
                                    />
                                    <div className="font-mono text-[11px] text-neutral-800">
                                      {formatTime(item.punchOutTime)}
                                    </div>
                                  </>
                                ) : (
                                  <span className="font-mono text-[11px] text-neutral-400 italic">
                                    Awaiting Checkout
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>

                        {/* Hours Worked */}
                        <td className="px-4 py-1.5 align-top text-center font-mono text-[11px] text-neutral-700">
                          <div className="flex flex-col items-center gap-1">
                            <span className="flex min-h-7 items-center px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200">
                              {calculateDailyHoursWorked(dayRecords)}
                            </span>
                          </div>
                        </td>

                        {/* Type */}
                        <td className="px-4 py-1.5 align-top font-mono text-[11px] text-neutral-600">
                          <div className="flex min-h-7 flex-col justify-center gap-1">
                            {dayRecords.map((item) => (
                              <span key={item.id} className="flex min-h-7 items-center">
                                {item.type}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="px-4 py-1.5 align-top text-right">
                          <div className="flex flex-col items-end gap-1">
                            {dayRecords.map((item) => (
                              <span
                                key={item.id}
                                className={`inline-flex min-h-7 items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${statusBadgeStyles[item.status]}`}
                              >
                                {item.status === AttendanceStatus.LATE && (
                                  <Clock3 className="w-3 h-3 mr-1 text-[#F59E0B]" />
                                )}
                                {item.status === AttendanceStatus.PRESENT && (
                                  <CheckCircle2 className="w-3 h-3 mr-1 text-[#006837]" />
                                )}
                                {item.status}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
          </div>

            <div className="px-4 py-2.5 border-t border-[#E5E7EB] bg-[#F7F8FA] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] font-mono text-[#6B7280]">
              <span>Standard Shift Target: 09:30 AM &bull; Geofence Verified</span>
              <span>Records cryptographically bound to biometric capture</span>
            </div>
          </div>

          {/* MODAL: SELFIE & GPS AUDIT INSPECTOR */}
          <Modal
            isOpen={!!selectedAudit}
            onClose={() => setSelectedAudit(null)}
            title={
              selectedAudit
                ? `Biometric Audit: Punch ${selectedAudit.type === "IN" ? "In" : "Out"}`
                : ""
            }
            description="High-resolution live capture frame with verified GPS coordinates and timestamp"
            maxWidth="max-w-md"
          >
            {selectedAudit && (
              <div className="space-y-4">
                {/* Full Selfie Frame */}
                  <div className="relative mx-auto w-56 h-56 sm:w-64 sm:h-64 rounded-xl border border-[#E5E7EB] bg-neutral-950 overflow-hidden shadow-xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        selectedAudit.type === "IN"
                          ? selectedAudit.record.punchInSelfieUrl
                          : selectedAudit.record.punchOutSelfieUrl || ""
                      }
                      alt="Audit Snapshot"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-xs text-white font-mono text-[10px] font-semibold">
                      {selectedAudit.type === "IN" ? "PUNCH IN VERIFIED" : "PUNCH OUT VERIFIED"}
                    </div>
                  </div>

                  {/* Audit Metadata Card */}
                  <div className="p-3.5 bg-[#F7F8FA] rounded-xl border border-[#E5E7EB] text-xs font-mono space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-[#E5E7EB]">
                      <span className="text-[#6B7280]">Timestamp:</span>
                      <span className="font-semibold text-[#111827]">
                        {formatTime(
                          selectedAudit.type === "IN"
                            ? selectedAudit.record.punchInTime
                            : selectedAudit.record.punchOutTime
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pb-1.5 border-b border-[#E5E7EB]">
                      <span className="text-[#6B7280]">GPS Coordinates:</span>
                      <span className="text-[#111827] font-bold flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#006837]" />
                        {selectedAudit.type === "IN"
                          ? `${selectedAudit.record.punchInLat.toFixed(6)}, ${selectedAudit.record.punchInLng.toFixed(6)}`
                          : `${selectedAudit.record.punchOutLat?.toFixed(6) || "—"}, ${selectedAudit.record.punchOutLng?.toFixed(6) || "—"}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#6B7280]">Attendance Status:</span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border font-mono ${statusBadgeStyles[selectedAudit.record.status]
                          }`}
                      >
                        {selectedAudit.record.status}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2 border-t border-[#E5E7EB]">
                    <button
                      type="button"
                      onClick={() => setSelectedAudit(null)}
                      className="px-3.5 py-1.5 rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F1F3F5] text-xs font-medium transition-colors"
                    >
                      Close Audit View
                    </button>
                  </div>
                </div>
        )}
              </Modal>
    </div>
        );
}
