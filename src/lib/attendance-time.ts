import { COMPANY_TIME_ZONE } from "@/lib/leave-approval-utils";
import { AttendanceStatus } from "@prisma/client";

export const OFFICE_CHECK_IN_SECONDS = 9 * 3600 + 30 * 60; // 9:30 AM
export const OFFICE_CHECK_OUT_SECONDS = 18 * 3600 + 30 * 60; // 6:30 PM

/**
 * Returns seconds elapsed since midnight in COMPANY_TIME_ZONE for a given Date.
 */
export function getCompanySecondsAfterMidnight(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: COMPANY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const part = (type: string) =>
    Number(parts.find((item) => item.type === type)?.value ?? 0);

  return part("hour") * 3600 + part("minute") * 60 + part("second");
}

/**
 * Returns true if the check-in timestamp is strictly after 9:30:00 AM in COMPANY_TIME_ZONE.
 */
export function isLateCheckIn(punchInTime: Date): boolean {
  return getCompanySecondsAfterMidnight(punchInTime) > OFFICE_CHECK_IN_SECONDS;
}

/**
 * Derives daily attendance from the saved first check-in while preserving
 * explicitly assigned half-day records.
 */
export function getAttendanceStatus(
  punchInTime: Date | null,
  currentStatus?: AttendanceStatus
): AttendanceStatus {
  if (currentStatus === AttendanceStatus.HALF_DAY) {
    return AttendanceStatus.HALF_DAY;
  }
  if (!punchInTime) {
    return AttendanceStatus.ABSENT;
  }
  return isLateCheckIn(punchInTime)
    ? AttendanceStatus.LATE
    : AttendanceStatus.PRESENT;
}

/**
 * Formats a non-negative duration in whole minutes as "0 mins", "1 min", "15 mins", "1 hr", "1 hr 30 mins".
 */
export function formatDurationMinutes(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return "0 mins";
  }

  const rounded = Math.floor(totalMinutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;

  if (hours === 0) {
    return `${mins} ${mins === 1 ? "min" : "mins"}`;
  }
  if (mins === 0) {
    return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
  }
  return `${hours} ${hours === 1 ? "hr" : "hrs"} ${mins} ${mins === 1 ? "min" : "mins"}`;
}

/**
 * Calculates late duration in minutes relative to 9:30 AM in COMPANY_TIME_ZONE.
 * Returns 0 if punchInTime is null or at/before 9:30:00 AM.
 */
export function calculateLateMinutes(punchInTime: Date | null): number {
  if (!punchInTime) return 0;
  const diffSeconds =
    getCompanySecondsAfterMidnight(punchInTime) - OFFICE_CHECK_IN_SECONDS;
  if (diffSeconds <= 0) return 0;
  return Math.max(1, Math.floor(diffSeconds / 60));
}

/**
 * Formats late duration for display: "--" when not late, otherwise e.g. "1 min" / "15 mins".
 */
export function formatLateDuration(punchInTime: Date | null): string {
  const lateMinutes = calculateLateMinutes(punchInTime);
  if (lateMinutes <= 0) return "--";
  return formatDurationMinutes(lateMinutes);
}

/**
 * Calculates extra time in minutes after 6:30 PM in COMPANY_TIME_ZONE.
 * Returns 0 if punchOutTime is null or at/before 6:30:00 PM.
 */
export function calculateExtraMinutes(punchOutTime: Date | null): number {
  if (!punchOutTime) return 0;
  const diffSeconds =
    getCompanySecondsAfterMidnight(punchOutTime) - OFFICE_CHECK_OUT_SECONDS;
  if (diffSeconds <= 0) return 0;
  return Math.floor(diffSeconds / 60);
}

/**
 * Formats extra duration for display: "--" when not checked out yet, "0 mins" when
 * checked out at or before 6:30 PM, or e.g. "5 mins" / "1 hr 30 mins".
 */
export function formatExtraDuration(punchOutTime: Date | null): string {
  if (!punchOutTime) return "--";
  const extraMinutes = calculateExtraMinutes(punchOutTime);
  return formatDurationMinutes(extraMinutes);
}
