import Link from "next/link";
import { STATUS_LABELS } from "@/lib/constants";
import type { ItemStatus, ItemType } from "@/lib/types";

const STATUS_TONE: Record<ItemStatus, string> = {
  pending: "chip-warn",
  active: "chip-found",
  rejected: "chip-danger",
  claimed: "chip-good",
  recovered: "chip-neutral",
  archived: "chip-neutral",
};

export function StatusChip({ status }: { status: ItemStatus | string }) {
  const tone = STATUS_TONE[status as ItemStatus] ?? "chip-neutral";
  return <span className={`chip ${tone}`}>{STATUS_LABELS[status] ?? status}</span>;
}

export function TypeChip({ type }: { type: ItemType | string }) {
  return (
    <span className={`chip ${type === "Lost" ? "chip-lost" : "chip-found"}`}>
      {type === "Lost" ? "Lost" : "Found"}
    </span>
  );
}

export function ClaimChip({ status }: { status: string }) {
  const label =
    status === "approved"
      ? "Approved"
      : status === "rejected"
        ? "Declined"
        : status === "withdrawn"
          ? "Withdrawn"
          : "Awaiting review";
  const tone =
    status === "approved"
      ? "chip-found"
      : status === "rejected"
        ? "chip-danger"
        : status === "withdrawn"
          ? "chip-neutral"
          : "chip-warn";
  return <span className={`chip ${tone}`}>{label}</span>;
}

export function StatusExplainer({ status }: { status: ItemStatus }) {
  const copy: Partial<Record<ItemStatus, string>> = {
    pending:
      "This report is waiting for a moderator. It is visible only to you and the admin team until approved.",
    active: "This listing is live and visible to everyone on campus.",
    rejected: "A moderator declined this report. It is hidden from the public gallery.",
    claimed: "Ownership has been verified. The finder and owner can now see each other's contact details.",
    recovered: "This item has been returned. Thank you for closing the loop.",
    archived: "This listing was archived because it is no longer active.",
  };
  const text = copy[status];
  if (!text) return null;
  return <p className="hint">{text}</p>;
}

export function ItemTitleLink({ id, title }: { id: string; title: string }) {
  return (
    <Link href={`/items/${id}`} className="cell-title">
      {title}
    </Link>
  );
}
