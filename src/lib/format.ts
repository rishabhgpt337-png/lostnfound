const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-04" → "4 Nov 2026" (no timezone drift for date-only values). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const datePart = String(value).slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) return datePart;
  const day = Number.parseInt(parts[2], 10);
  const monthIndex = Number.parseInt(parts[1], 10) - 1;
  if (!Number.isFinite(day) || monthIndex < 0 || monthIndex > 11) return datePart;
  return `${day} ${MONTHS[monthIndex]} ${parts[0]}`;
}

/** ISO timestamp → "3 days ago", "just now". */
export function timeAgo(value: string | null | undefined): string {
  if (!value) return "—";
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return "—";
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));

  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  return formatDate(value);
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** "Rahul Sharma" → "Rahul S." — names on public cards stay partially private. */
export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Student";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function isStale(createdAt: string, days: number): boolean {
  return Date.now() - new Date(createdAt).getTime() > days * 864e5;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function imageUrl(name: string): string {
  return name ? `/api/uploads/${name}` : "";
}
