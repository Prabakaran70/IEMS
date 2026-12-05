import { COMPANY_TIME_ZONE } from "@/lib/leave-approval-utils";

export function isLateCheckIn(punchInTime: Date): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: COMPANY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(punchInTime);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const secondsAfterMidnight = part("hour") * 3600 + part("minute") * 60 + part("second");
  return secondsAfterMidnight > 9 * 3600 + 45 * 60;
}
