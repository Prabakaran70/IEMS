import { prisma } from "@/lib/prisma";
import { LeaveStatus, LeaveType } from "@prisma/client";

export interface LeaveTypeSettingItem {
  id: string;
  code: string;
  name: string;
  daysAllowed: number;
  period: string; // "YEARLY" | "MONTHLY"
  description: string | null;
  isActive: boolean;
  color: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DynamicLeaveBalance {
  id: string;
  code: string;
  name: string;
  total: number;
  used: number;
  remaining: number;
  period: string;
  color: string;
  description: string;
  isActive: boolean;
}

export const DEFAULT_LEAVE_TYPES = [
  {
    code: "CASUAL",
    name: "Casual Leave (CL)",
    daysAllowed: 12,
    period: "YEARLY",
    description: "Unplanned personal leaves, emergency commitments, and personal affairs",
    color: "blue",
    isActive: true,
  },
  {
    code: "SICK",
    name: "Sick Leave (SL)",
    daysAllowed: 8,
    period: "YEARLY",
    description: "Medical recovery and illness. Medical slip recommended if exceeding 2 consecutive days",
    color: "rose",
    isActive: true,
  },
  {
    code: "EARNED",
    name: "Earned Leave (EL)",
    daysAllowed: 15,
    period: "YEARLY",
    description: "Accrued annual privilege leave intended for advance-planned vacations and family functions",
    color: "emerald",
    isActive: true,
  },
  {
    code: "SHORT_PERMISSION",
    name: "Short Permission",
    daysAllowed: 2,
    period: "MONTHLY",
    description: "Short personal absence permissions during working hours (up to 2 hours per occurrence)",
    color: "purple",
    isActive: true,
  },
];

/**
 * Ensures initial default leave policies exist in the database and returns all settings.
 */
export async function getOrCreateLeaveSettings(): Promise<LeaveTypeSettingItem[]> {
  const existing = await prisma.leaveTypeSetting.findMany({
    orderBy: { createdAt: "asc" },
  });

  if (existing.length > 0) {
    return existing;
  }

  // Seed default 4 leave types
  const created: LeaveTypeSettingItem[] = [];
  for (const item of DEFAULT_LEAVE_TYPES) {
    const record = await prisma.leaveTypeSetting.upsert({
      where: { code: item.code },
      update: {},
      create: {
        code: item.code,
        name: item.name,
        daysAllowed: item.daysAllowed,
        period: item.period,
        description: item.description,
        color: item.color,
        isActive: item.isActive,
      },
    });
    created.push(record);
  }

  return created;
}

/**
 * Calculates dynamic balances for an employee based on configured daysAllowed.
 */
export async function calculateUserLeaveBalances(
  userId: string,
  targetYear = new Date().getFullYear()
) {
  const settings = await getOrCreateLeaveSettings();

  const now = new Date();
  const yearStart = new Date(targetYear, 0, 1);
  const yearEnd = new Date(targetYear, 11, 31, 23, 59, 59, 999);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  // Fetch approved leaves for this user
  const approvedLeaves = await prisma.leaveRequest.findMany({
    where: {
      userId,
      status: LeaveStatus.APPROVED,
      startDate: { gte: yearStart },
      endDate: { lte: yearEnd },
    },
  });

  const calculateDays = (start: Date, end: Date) => {
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    const days = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, days);
  };

  const dynamicBalances: DynamicLeaveBalance[] = settings.map((s) => {
    let usedCount = 0;

    for (const l of approvedLeaves) {
      if (l.leaveType === s.code) {
        // If policy is monthly (e.g. short permission), only count approved leaves in current month
        if (s.period === "MONTHLY") {
          const lDate = new Date(l.startDate);
          if (lDate >= monthStart && lDate <= monthEnd) {
            usedCount += calculateDays(l.startDate, l.endDate);
          }
        } else {
          usedCount += calculateDays(l.startDate, l.endDate);
        }
      }
    }

    return {
      id: s.id,
      code: s.code,
      name: s.name,
      total: s.daysAllowed,
      used: usedCount,
      remaining: Math.max(0, s.daysAllowed - usedCount),
      period: s.period,
      color: s.color || "blue",
      description: s.description || "",
      isActive: s.isActive,
    };
  });

  // Backward compatibility object for existing components expecting balances.casual, etc.
  const casual = dynamicBalances.find((b) => b.code === "CASUAL") ?? {
    total: 12,
    used: 0,
    remaining: 12,
  };
  const sick = dynamicBalances.find((b) => b.code === "SICK") ?? {
    total: 8,
    used: 0,
    remaining: 8,
  };
  const earned = dynamicBalances.find((b) => b.code === "EARNED") ?? {
    total: 15,
    used: 0,
    remaining: 15,
  };
  const shortPermission = dynamicBalances.find(
    (b) => b.code === "SHORT_PERMISSION"
  ) ?? { total: 2, used: 0, remaining: 2 };

  return {
    dynamicBalances,
    legacyBalances: {
      casual: { total: casual.total, used: casual.used, remaining: casual.remaining },
      sick: { total: sick.total, used: sick.used, remaining: sick.remaining },
      earned: { total: earned.total, used: earned.used, remaining: earned.remaining },
      shortPermission: {
        total: shortPermission.total,
        used: shortPermission.used,
        remaining: shortPermission.remaining,
      },
    },
  };
}
