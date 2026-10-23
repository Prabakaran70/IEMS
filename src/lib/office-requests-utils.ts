// Office & Department Requests Utilities and Helpers
// Separate from server actions to allow safe client-side import

export const FORBIDDEN_IT_KEYWORDS = [
  "laptop",
  "macbook",
  "thinkpad",
  "desktop",
  "cpu",
  "gpu",
  "monitor",
  "display screen",
  "keyboard",
  "mouse",
  "webcam",
  "headset",
  "ram",
  "ssd",
  "hard disk",
  "hard drive",
  "server",
  "switch",
  "router",
  "access point",
  "firewall",
  "it equipment",
  "docking station",
];

export function checkIsITRequirement(text: string): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  for (const keyword of FORBIDDEN_IT_KEYWORDS) {
    const regex = new RegExp(`\\b${keyword}s?\\b`, "i");
    if (regex.test(lower)) {
      return keyword;
    }
  }
  return null;
}
