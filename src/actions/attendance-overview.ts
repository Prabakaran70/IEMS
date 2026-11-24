"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AttendanceStatus, LeaveStatus, UserStatus } from "@prisma/client";
import { AttendanceDayData } from "@/components/dashboards/attendance-overview-chart";

export type PeriodOption = "Day" | "Week" | "Month" | "Custom";

export interface GetAttendanceOverviewParams {
  period: PeriodOption | "Today" | "This Week" | "This Month" | "Custom Month";
  year?: number;
  month?: number; // 1-12
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
}

export interface AttendanceOverviewResult {
  success: boolean;
  period: PeriodOption;
  selectedMonthYear?: string;
  data: AttendanceDayData[];
  summary: {
    present: number;
    absent: number;
    onLeave: number;
    totalEmployees: number;
  };
  error?: string;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export async function getAttendanceOverviewData(
  params: GetAttendanceOverviewParams
): Promise<AttendanceOverviewResult> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return {
        success: false,
        period: (params.period === "Today" ? "Day" : params.period === "This Week" ? "Week" : params.period === "This Month" || params.period === "Custom Month" ? "Month" : params.period) as PeriodOption,
        data: [],
        summary: { present: 0, absent: 0, onLeave: 0, totalEmployees: 0 },
        error: "Unauthorized session",
      };
    }

    const totalEmployees = await prisma.user.count({
      where: { status: UserStatus.ACTIVE },
    });

    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = now.getMonth();
    const todayD = now.getDate();

    const todayUtc = new Date(Date.UTC(todayY, todayM, todayD));
    const todayStart = new Date(todayY, todayM, todayD, 0, 0, 0, 0);
    const todayEnd = new Date(todayY, todayM, todayD, 23, 59, 59, 999);
    const todayStr = `${todayY}-${String(todayM + 1).padStart(2, "0")}-${String(todayD).padStart(2, "0")}`;

    // Normalize period
    const rawPeriod = params.period;
    const period: PeriodOption =
      rawPeriod === "Day" || rawPeriod === "Today"
        ? "Day"
        : rawPeriod === "Week" || rawPeriod === "This Week"
        ? "Week"
        : rawPeriod === "Month" || rawPeriod === "This Month" || rawPeriod === "Custom Month"
        ? "Month"
        : "Custom";

    // 1. DAY (Default selection: today's single stacked bar)
    if (period === "Day") {
      const [attendances, leaves] = await Promise.all([
        prisma.attendance.findMany({
          where: {
            OR: [
              { date: todayUtc },
              { punchInTime: { gte: todayStart, lte: todayEnd } },
            ],
          },
          select: {
            userId: true,
            status: true,
            punchInTime: true,
          },
        }),
        prisma.leaveRequest.findMany({
          where: {
            status: LeaveStatus.APPROVED,
            startDate: { lte: todayUtc },
            endDate: { gte: todayUtc },
          },
          select: { userId: true },
        }),
      ]);

      const presentUsers = new Set<string>();
      attendances.forEach((a) => {
        if (
          a.status === AttendanceStatus.PRESENT ||
          a.status === AttendanceStatus.LATE ||
          a.status === AttendanceStatus.HALF_DAY
        ) {
          presentUsers.add(a.userId);
        }
      });
      const present = presentUsers.size;

      const onLeaveUsers = new Set<string>();
      leaves.forEach((l) => {
        if (!presentUsers.has(l.userId)) {
          onLeaveUsers.add(l.userId);
        }
      });
      const onLeave = onLeaveUsers.size;
      const absent = Math.max(0, totalEmployees - present - onLeave);

      const dayName = now.toLocaleDateString("en-GB", { weekday: "short" });
      const dateLabel = `${todayD} ${MONTH_NAMES[todayM].substring(0, 3)}`;

      const dataPoints: AttendanceDayData[] = [
        {
          day: "Today",
          dateLabel,
          present,
          absent,
          onLeave,
        },
      ];

      return {
        success: true,
        period: "Day",
        data: dataPoints,
        summary: {
          present,
          absent,
          onLeave,
          totalEmployees,
        },
      };
    }

    // 2. WEEK (Monday to Sunday: 7 stacked bars)
    if (period === "Week") {
      const d = new Date(now);
      const dayOfWeek = d.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(d);
      monday.setDate(d.getDate() + diffToMonday);

      const weekDays: { day: string; dateUtc: Date; dateLabel: string; dateStr: string }[] = [];

      for (let i = 0; i < 7; i++) {
        const cur = new Date(monday);
        cur.setDate(monday.getDate() + i);
        const y = cur.getFullYear();
        const m = cur.getMonth();
        const dt = cur.getDate();
        const dateUtc = new Date(Date.UTC(y, m, dt));
        const dateStr = `${y}-${String(m + 1).padStart(2, "0")}-${String(dt).padStart(2, "0")}`;

        weekDays.push({
          day: DAY_NAMES[i],
          dateUtc,
          dateLabel: cur.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
          dateStr,
        });
      }

      const weekStartUtc = weekDays[0].dateUtc;
      const weekEndUtc = new Date(
        Date.UTC(
          weekDays[6].dateUtc.getUTCFullYear(),
          weekDays[6].dateUtc.getUTCMonth(),
          weekDays[6].dateUtc.getUTCDate(),
          23,
          59,
          59,
          999
        )
      );

      const [attendances, leaves] = await Promise.all([
        prisma.attendance.findMany({
          where: {
            date: {
              gte: weekStartUtc,
              lte: weekEndUtc,
            },
          },
          select: {
            id: true,
            userId: true,
            date: true,
            status: true,
            punchInTime: true,
          },
        }),
        prisma.leaveRequest.findMany({
          where: {
            status: LeaveStatus.APPROVED,
            startDate: { lte: weekEndUtc },
            endDate: { gte: weekStartUtc },
          },
          select: {
            userId: true,
            startDate: true,
            endDate: true,
          },
        }),
      ]);

      const data: AttendanceDayData[] = weekDays.map(({ day, dateUtc, dateLabel, dateStr }) => {
        const dayAtts = attendances.filter((a) => {
          const aStr = new Date(a.date).toISOString().split("T")[0];
          const punchStr = a.punchInTime ? new Date(a.punchInTime).toISOString().split("T")[0] : null;
          return aStr === dateStr || punchStr === dateStr;
        });

        const presentUsers = new Set<string>();
        dayAtts.forEach((a) => {
          if (
            a.status === AttendanceStatus.PRESENT ||
            a.status === AttendanceStatus.LATE ||
            a.status === AttendanceStatus.HALF_DAY
          ) {
            presentUsers.add(a.userId);
          }
        });
        const present = presentUsers.size;

        const onLeave = leaves.filter((l) => {
          const startStr = new Date(l.startDate).toISOString().split("T")[0];
          const endStr = new Date(l.endDate).toISOString().split("T")[0];
          return dateStr >= startStr && dateStr <= endStr;
        }).length;

        const isPastOrToday = dateUtc <= todayUtc;
        const absent =
          isPastOrToday && totalEmployees > 0
            ? Math.max(0, totalEmployees - present - onLeave)
            : 0;

        return {
          day,
          dateLabel,
          present,
          absent,
          onLeave,
        };
      });

      const todayMatch =
        data.find((d) => d.day === DAY_NAMES[dayOfWeek === 0 ? 6 : dayOfWeek - 1]) || data[0];

      return {
        success: true,
        period: "Week",
        data,
        summary: {
          present: todayMatch.present,
          absent: todayMatch.absent,
          onLeave: todayMatch.onLeave ?? 0,
          totalEmployees,
        },
      };
    }

    // 3. MONTH (Calendar days in selected month: 28-31 stacked bars)
    if (period === "Month") {
      let targetYear = todayY;
      let targetMonth = todayM; // 0-indexed

      if (params.year && params.month) {
        targetYear = params.year;
        targetMonth = params.month - 1;
      }

      const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
      const monthStartUtc = new Date(Date.UTC(targetYear, targetMonth, 1));
      const monthEndUtc = new Date(
        Date.UTC(targetYear, targetMonth, daysInMonth, 23, 59, 59, 999)
      );
      const selectedMonthYear = `${MONTH_NAMES[targetMonth]} ${targetYear}`;

      const [attendances, leaves] = await Promise.all([
        prisma.attendance.findMany({
          where: {
            date: {
              gte: monthStartUtc,
              lte: monthEndUtc,
            },
          },
          select: {
            id: true,
            userId: true,
            date: true,
            status: true,
            punchInTime: true,
          },
        }),
        prisma.leaveRequest.findMany({
          where: {
            status: LeaveStatus.APPROVED,
            startDate: { lte: monthEndUtc },
            endDate: { gte: monthStartUtc },
          },
          select: {
            userId: true,
            startDate: true,
            endDate: true,
          },
        }),
      ]);

      const data: AttendanceDayData[] = [];
      let sumPresent = 0;
      let sumAbsent = 0;
      let sumOnLeave = 0;
      let pastDaysCount = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const curUtc = new Date(Date.UTC(targetYear, targetMonth, d));
        const curStr = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const isPastOrToday = curUtc <= todayUtc;

        const dayAtts = attendances.filter((a) => {
          const aStr = new Date(a.date).toISOString().split("T")[0];
          const punchStr = a.punchInTime ? new Date(a.punchInTime).toISOString().split("T")[0] : null;
          return aStr === curStr || punchStr === curStr;
        });

        const presentUsers = new Set<string>();
        dayAtts.forEach((a) => {
          if (
            a.status === AttendanceStatus.PRESENT ||
            a.status === AttendanceStatus.LATE ||
            a.status === AttendanceStatus.HALF_DAY
          ) {
            presentUsers.add(a.userId);
          }
        });
        const present = presentUsers.size;

        const onLeave = leaves.filter((l) => {
          const startStr = new Date(l.startDate).toISOString().split("T")[0];
          const endStr = new Date(l.endDate).toISOString().split("T")[0];
          return curStr >= startStr && curStr <= endStr;
        }).length;

        const absent =
          isPastOrToday && totalEmployees > 0
            ? Math.max(0, totalEmployees - present - onLeave)
            : 0;

        if (isPastOrToday) {
          sumPresent += present;
          sumAbsent += absent;
          sumOnLeave += onLeave;
          pastDaysCount++;
        }

        data.push({
          day: String(d),
          dateLabel: `${d} ${MONTH_NAMES[targetMonth].substring(0, 3)}`,
          present,
          absent,
          onLeave,
        });
      }

      const isCurrentMonth = targetYear === todayY && targetMonth === todayM;
      const todayInMonth = data.find((d) => d.day === String(todayD));

      const summary =
        isCurrentMonth && todayInMonth
          ? {
              present: todayInMonth.present,
              absent: todayInMonth.absent,
              onLeave: todayInMonth.onLeave,
              totalEmployees,
            }
          : {
              present: pastDaysCount > 0 ? Math.round(sumPresent / pastDaysCount) : 0,
              absent: pastDaysCount > 0 ? Math.round(sumAbsent / pastDaysCount) : 0,
              onLeave: pastDaysCount > 0 ? Math.round(sumOnLeave / pastDaysCount) : 0,
              totalEmployees,
            };

      return {
        success: true,
        period: "Month",
        selectedMonthYear,
        data,
        summary,
      };
    }

    // 4. CUSTOM (Selected start date and end date range)
    let startDateObj: Date;
    let endDateObj: Date;

    if (params.startDate && params.endDate) {
      const [sy, sm, sd] = params.startDate.split("-").map(Number);
      const [ey, em, ed] = params.endDate.split("-").map(Number);
      startDateObj = new Date(sy, sm - 1, sd);
      endDateObj = new Date(ey, em - 1, ed);
    } else {
      // Default to past 7 days ending today
      endDateObj = new Date(now);
      startDateObj = new Date(now);
      startDateObj.setDate(endDateObj.getDate() - 6);
    }

    // Ensure valid range and order
    if (isNaN(startDateObj.getTime()) || isNaN(endDateObj.getTime()) || startDateObj > endDateObj) {
      endDateObj = new Date(now);
      startDateObj = new Date(now);
      startDateObj.setDate(endDateObj.getDate() - 6);
    }

    // Cap range to max 60 days for performance
    const diffDays = Math.ceil((endDateObj.getTime() - startDateObj.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 60) {
      startDateObj = new Date(endDateObj);
      startDateObj.setDate(endDateObj.getDate() - 59);
    }

    const startUtc = new Date(Date.UTC(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate()));
    const endUtc = new Date(Date.UTC(endDateObj.getFullYear(), endDateObj.getMonth(), endDateObj.getDate(), 23, 59, 59, 999));

    const selectedRangeLabel = `${startDateObj.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
    })} – ${endDateObj.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })}`;

    const [attendances, leaves] = await Promise.all([
      prisma.attendance.findMany({
        where: {
          date: {
            gte: startUtc,
            lte: endUtc,
          },
        },
        select: {
          id: true,
          userId: true,
          date: true,
          status: true,
          punchInTime: true,
        },
      }),
      prisma.leaveRequest.findMany({
        where: {
          status: LeaveStatus.APPROVED,
          startDate: { lte: endUtc },
          endDate: { gte: startUtc },
        },
        select: {
          userId: true,
          startDate: true,
          endDate: true,
        },
      }),
    ]);

    const customData: AttendanceDayData[] = [];
    const iterator = new Date(startDateObj);
    let sumPresent = 0;
    let sumAbsent = 0;
    let sumOnLeave = 0;
    let countedDays = 0;

    while (iterator <= endDateObj) {
      const curY = iterator.getFullYear();
      const curM = iterator.getMonth();
      const curD = iterator.getDate();
      const curUtc = new Date(Date.UTC(curY, curM, curD));
      const curStr = `${curY}-${String(curM + 1).padStart(2, "0")}-${String(curD).padStart(2, "0")}`;
      const isPastOrToday = curUtc <= todayUtc;

      const dayAtts = attendances.filter((a) => {
        const aStr = new Date(a.date).toISOString().split("T")[0];
        const punchStr = a.punchInTime ? new Date(a.punchInTime).toISOString().split("T")[0] : null;
        return aStr === curStr || punchStr === curStr;
      });

      const presentUsers = new Set<string>();
      dayAtts.forEach((a) => {
        if (
          a.status === AttendanceStatus.PRESENT ||
          a.status === AttendanceStatus.LATE ||
          a.status === AttendanceStatus.HALF_DAY
        ) {
          presentUsers.add(a.userId);
        }
      });
      const present = presentUsers.size;

      const onLeave = leaves.filter((l) => {
        const startStr = new Date(l.startDate).toISOString().split("T")[0];
        const endStr = new Date(l.endDate).toISOString().split("T")[0];
        return curStr >= startStr && curStr <= endStr;
      }).length;

      const absent =
        isPastOrToday && totalEmployees > 0
          ? Math.max(0, totalEmployees - present - onLeave)
          : 0;

      if (isPastOrToday) {
        sumPresent += present;
        sumAbsent += absent;
        sumOnLeave += onLeave;
        countedDays++;
      }

      const dateLabel = iterator.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      const dayLabel = diffDays <= 14
        ? iterator.toLocaleDateString("en-GB", { weekday: "short" })
        : String(curD);

      customData.push({
        day: dayLabel,
        dateLabel,
        present,
        absent,
        onLeave,
      });

      iterator.setDate(iterator.getDate() + 1);
    }

    const lastPoint = customData[customData.length - 1] || {
      present: 0,
      absent: 0,
      onLeave: 0,
    };

    return {
      success: true,
      period: "Custom",
      selectedMonthYear: selectedRangeLabel,
      data: customData,
      summary: {
        present: lastPoint.present,
        absent: lastPoint.absent,
        onLeave: lastPoint.onLeave,
        totalEmployees,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch attendance overview";
    return {
      success: false,
      period: (params.period === "Today" ? "Day" : params.period === "This Week" ? "Week" : params.period === "This Month" || params.period === "Custom Month" ? "Month" : params.period) as PeriodOption,
      data: [],
      summary: { present: 0, absent: 0, onLeave: 0, totalEmployees: 0 },
      error: message,
    };
  }
}
