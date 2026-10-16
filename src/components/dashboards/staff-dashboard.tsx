import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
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
} from "lucide-react";
import { StaffTerminalClient } from "@/components/dashboards/staff-terminal-client";
import { AttendanceType, AttendanceStatus, LeaveStatus } from "@prisma/client";

interface StaffDashboardProps {
  user: any;
}

export async function StaffDashboard({ user }: StaffDashboardProps) {
  const now = new Date();
  const todayDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  // Past 30 days start date
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  const thirtyDaysAgoDate = new Date(
    thirtyDaysAgo.getFullYear(),
    thirtyDaysAgo.getMonth(),
    thirtyDaysAgo.getDate()
  );

  // Fetch today's attendance, user branch, past 30 days attendances, and leaves
  const [
    todayAttendance,
    userProfile,
    pastAttendances,
    pastLeaves,
    todayApprovedOD,
  ] = await Promise.all([
    prisma.attendance.findUnique({
      where: {
        userId_date: {
          userId: user.id,
          date: todayDate,
        },
      },
    }),
    prisma.user.findUnique({
      where: { id: user.id },
      include: {
        branch: true,
        designation: true,
        product: true,
      },
    }),
    prisma.attendance.findMany({
      where: {
        userId: user.id,
        date: { gte: thirtyDaysAgoDate },
      },
      orderBy: { date: "asc" },
    }),
    prisma.leaveRequest.findMany({
      where: {
        userId: user.id,
        status: LeaveStatus.APPROVED,
        endDate: { gte: thirtyDaysAgoDate },
      },
    }),
    prisma.onDutyRequest.findFirst({
      where: {
        userId: user.id,
        status: "APPROVED",
        createdAt: { gte: todayDate },
      },
    }),
  ]);

  // Construct 30-day attendance timeline array
  const attendanceMap = new Map<string, any>();
  for (const att of pastAttendances) {
    const key = att.date.toISOString().split("T")[0];
    attendanceMap.set(key, att);
  }

  const calendarDays = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(todayDate);
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().split("T")[0];
    const isToday = i === 0;
    const isSunday = d.getDay() === 0;

    const att = attendanceMap.get(dateKey);

    // Check if on leave
    const coveringLeave = pastLeaves.find((lv) => {
      const s = new Date(lv.startDate).toISOString().split("T")[0];
      const e = new Date(lv.endDate).toISOString().split("T")[0];
      return dateKey >= s && dateKey <= e;
    });

    let status: "PRESENT" | "ON_DUTY" | "LEAVE" | "ABSENT" | "WEEKLY_OFF" | "PENDING_TODAY" = "ABSENT";
    let statusLabel = "Absent";

    if (att) {
      if (att.type === AttendanceType.ON_DUTY) {
        status = "ON_DUTY";
        statusLabel = "On-Duty Field Punch";
      } else {
        status = "PRESENT";
        statusLabel = att.status === AttendanceStatus.LATE ? "Present (Late)" : "Present";
      }
    } else if (coveringLeave) {
      status = "LEAVE";
      statusLabel = `Leave (${coveringLeave.leaveType})`;
    } else if (isSunday) {
      status = "WEEKLY_OFF";
      statusLabel = "Weekly Off (Sunday)";
    } else if (isToday) {
      status = "PENDING_TODAY";
      statusLabel = "Not Yet Punched Today";
    }

    calendarDays.push({
      dateStr: dateKey,
      dayNumber: d.getDate(),
      dayName: d.toLocaleDateString("en-US", { weekday: "short" }),
      isToday,
      isSunday,
      status,
      statusLabel,
      punchInTime: att?.punchInTime ? new Date(att.punchInTime).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }) : null,
      punchInAddress: att?.punchInAddress || null,
      punchOutTime: att?.punchOutTime ? new Date(att.punchOutTime).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }) : null,
      punchOutAddress: att?.punchOutAddress || null,
      selfieUrl: att?.punchInSelfieUrl || null,
    });
  }

  // Count past 30-day stats
  const presentDays = calendarDays.filter((c) => c.status === "PRESENT" || c.status === "ON_DUTY").length;
  const leaveDays = calendarDays.filter((c) => c.status === "LEAVE").length;
  const absentDays = calendarDays.filter((c) => c.status === "ABSENT").length;

  // Find if user has an approved leave today
  const todayDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const todayApprovedLeave = pastLeaves.find((lv) => {
    const s = new Date(lv.startDate).toISOString().split("T")[0];
    const e = new Date(lv.endDate).toISOString().split("T")[0];
    return todayDateStr >= s && todayDateStr <= e;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Employee Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-neutral-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold tracking-tight text-neutral-900 font-sans">
              Welcome back, {user.name}
            </h1>
          </div>
          <p className="text-xs text-neutral-500 font-sans mt-0.5">
            {userProfile?.designation?.title} &bull; {userProfile?.branch?.name || "Downtown Branch"}
          </p>
        </div>

        {/* Branch location pill */}
        <div className="flex items-center gap-2 text-xs text-neutral-600 bg-white border border-neutral-200 rounded px-2.5 py-1 shadow-2xs font-sans">
          <MapPin className="w-3.5 h-3.5 text-neutral-500" />
          <span>{userProfile?.branch?.name || "Assigned Branch"}</span>
        </div>
      </div>

      {/* 1. Today's Status Widget (Interactive Client Component with Live Elapsed Hours Timer) */}
      <StaffTerminalClient
        todayAttendance={todayAttendance ? {
          id: todayAttendance.id,
          punchInTime: todayAttendance.punchInTime.toISOString(),
          punchInSelfieUrl: todayAttendance.punchInSelfieUrl,
          punchInAddress: todayAttendance.punchInAddress,
          punchOutTime: todayAttendance.punchOutTime ? todayAttendance.punchOutTime.toISOString() : null,
          punchOutAddress: todayAttendance.punchOutAddress,
          type: todayAttendance.type,
          status: todayAttendance.status,
        } : null}
        todayApprovedLeave={todayApprovedLeave ? {
          id: todayApprovedLeave.id,
          leaveType: todayApprovedLeave.leaveType,
          reason: todayApprovedLeave.reason,
          startDate: todayApprovedLeave.startDate.toISOString(),
          endDate: todayApprovedLeave.endDate.toISOString(),
        } : null}
        branchName={userProfile?.branch?.name || "Assigned Branch"}
        hasActiveOD={!!todayApprovedOD}
        calendarDays={calendarDays}
        stats={{
          presentDays,
          leaveDays,
          absentDays,
        }}
      />
    </div>
  );
}
