export const SITE = {
  name: "Campus Lost & Found",
  short: "Lost & Found",
  institution: "College Student Services",
  tagline: "The campus registry for misplaced belongings.",
};

export const CATEGORIES = [
  "Electronics",
  "ID & Documents",
  "Wallets & Bags",
  "Books & Stationery",
  "Keys & Personal",
  "Clothing & Accessories",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const STATUS_LABELS: Record<string, string> = {
  pending: "Pending review",
  active: "Live",
  rejected: "Rejected",
  claimed: "Claim approved",
  recovered: "Recovered",
  archived: "Archived",
};

export const CLAIM_STATUS_LABELS: Record<string, string> = {
  pending: "Awaiting review",
  approved: "Approved",
  rejected: "Declined",
  withdrawn: "Withdrawn",
};

export const FLAG_REASONS = [
  "Spam or advertising",
  "Fake or misleading report",
  "Inappropriate content",
  "Exposes someone's private information",
  "Other concern",
] as const;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

export function approvalRequired(): boolean {
  return (process.env.REQUIRE_REPORT_APPROVAL ?? "true").toLowerCase() !== "false";
}

export function staleAfterDays(): number {
  const parsed = Number.parseInt(process.env.STALE_AFTER_DAYS ?? "45", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 45;
}
