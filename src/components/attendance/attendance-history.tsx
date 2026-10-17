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
  [AttendanceStatus.PRESENT]: "bg-emerald-50 text-emerald-800 border-emerald-200",
  [AttendanceStatus.LATE]: "bg-amber-50 text-amber-800 border-amber-200",
  [AttendanceStatus.HALF_DAY]: "bg-blue-50 text-blue-800 border-blue-200",
  [AttendanceStatus.ABSENT]: "bg-rose-50 text-rose-800 border-rose-200",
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

  const calculateHoursWorked = (
    inTime: Date | string,
    outTime: Date | string | null | undefined
  ) => {
    if (!outTime) return "In Progress";
    const start = new Date(inTime).getTime();
    const end = new Date(outTime).getTime();
    const diffMs = Math.max(0, end - start);
    const hrs = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hrs}h ${mins}m`;
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-neutral-600" />
          <h2 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
            Past 30-Day Biometric Attendance Log ({records.length} records)
          </h2>
        </div>
        <span className="text-[11px] font-mono text-neutral-500">
          Click selfie thumbnail to inspect GPS audit data
        </span>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="px-4 py-2 font-medium">Punch In (Selfie & GPS)</th>
                <th className="px-4 py-2 font-medium">Punch Out (Selfie & GPS)</th>
                <th className="px-4 py-2 font-medium text-center">Hours Worked</th>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-xs">
              {records.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-neutral-500 font-mono"
                  >
                    No historical attendance records logged in the past 30 days.
                  </td>
                </tr>
              ) : (
                records.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-neutral-50/80 transition-colors h-9"
                  >
                    {/* Date */}
                    <td className="px-4 py-1.5 font-mono font-medium text-neutral-900">
                      {formatDate(item.date)}
                    </td>

                    {/* Punch In */}
                    <td className="px-4 py-1.5">
                      <div className="flex items-center gap-2">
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
                    </td>

                    {/* Punch Out */}
                    <td className="px-4 py-1.5">
                      {item.punchOutTime && item.punchOutSelfieUrl ? (
                        <div className="flex items-center gap-2">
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
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] text-neutral-400 italic">
                          Awaiting Checkout
                        </span>
                      )}
                    </td>

                    {/* Hours Worked */}
                    <td className="px-4 py-1.5 text-center font-mono text-[11px] text-neutral-700">
                      <span className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200">
                        {calculateHoursWorked(item.punchInTime, item.punchOutTime)}
                      </span>
                    </td>

                    {/* Type */}
                    <td className="px-4 py-1.5 font-mono text-[11px] text-neutral-600">
                      {item.type}
                    </td>

                    {/* Status Badge */}
                    <td className="px-4 py-1.5 text-right">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${
                          statusBadgeStyles[item.status]
                        }`}
                      >
                        {item.status === AttendanceStatus.LATE && (
                          <Clock3 className="w-3 h-3 mr-1 text-amber-600" />
                        )}
                        {item.status === AttendanceStatus.PRESENT && (
                          <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                        )}
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-between text-[11px] font-mono text-neutral-500">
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
            <div className="relative mx-auto w-64 h-64 rounded-xl border border-neutral-300 bg-neutral-950 overflow-hidden shadow-md">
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
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/70 backdrop-blur-xs text-white font-mono text-[10px]">
                {selectedAudit.type === "IN" ? "PUNCH IN VERIFIED" : "PUNCH OUT VERIFIED"}
              </div>
            </div>

            {/* Audit Metadata Card */}
            <div className="p-3 bg-neutral-50 rounded-md border border-neutral-200 text-xs font-mono space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-neutral-200">
                <span className="text-neutral-500">Timestamp:</span>
                <span className="font-semibold text-neutral-900">
                  {formatTime(
                    selectedAudit.type === "IN"
                      ? selectedAudit.record.punchInTime
                      : selectedAudit.record.punchOutTime
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between pb-1.5 border-b border-neutral-200">
                <span className="text-neutral-500">GPS Coordinates:</span>
                <span className="text-neutral-900 font-bold flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-neutral-600" />
                  {selectedAudit.type === "IN"
                    ? `${selectedAudit.record.punchInLat.toFixed(6)}, ${selectedAudit.record.punchInLng.toFixed(6)}`
                    : `${selectedAudit.record.punchOutLat?.toFixed(6) || "—"}, ${selectedAudit.record.punchOutLng?.toFixed(6) || "—"}`}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Attendance Status:</span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.2 text-[10px] font-medium border font-mono ${
                    statusBadgeStyles[selectedAudit.record.status]
                  }`}
                >
                  {selectedAudit.record.status}
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setSelectedAudit(null)}
                className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-100 text-xs font-medium"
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
