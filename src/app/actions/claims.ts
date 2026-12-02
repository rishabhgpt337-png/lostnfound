"use server";

import { revalidatePath } from "next/cache";
import { audit, requireUser } from "@/lib/auth";
import { execute, newId, nowIso, queryOne, transaction } from "@/lib/db";
import { claimById, findItem } from "@/lib/items";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { cleanText, parseClaimForm } from "@/lib/validation";
import type { ActionState } from "@/lib/forms";
import type { ItemRow } from "@/lib/types";

export async function submitClaimAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const itemId = cleanText(formData.get("itemId"), 40);
  const user = await requireUser(`/items/${itemId}`);

  const limit = rateLimit(clientKey("claim", user.id), 5, 60 * 60 * 1000);
  if (!limit.ok) {
    return { error: "You have sent several claims in the last hour. Please try again later." };
  }

  const { input, errors } = parseClaimForm(formData);
  if (Object.keys(errors).length > 0) {
    return { fieldErrors: errors, values: { message: input.message, proof: input.proof } };
  }

  const item = queryOne<ItemRow>("SELECT * FROM items WHERE id = ?", [itemId]);
  if (!item || item.status !== "active") {
    return { error: "This item is no longer open for claims." };
  }
  if (item.type !== "Found") {
    return { error: "Ownership claims are only accepted on found-item reports." };
  }
  if (item.reporter_id === user.id) {
    return { error: "You reported this item, so you cannot claim it." };
  }

  const existing = queryOne<{ status: string }>(
    "SELECT status FROM claims WHERE item_id = ? AND claimant_id = ? AND status IN ('pending','approved')",
    [itemId, user.id],
  );
  if (existing) {
    return { error: "You already have a claim open on this item. Check your dashboard for updates." };
  }

  execute(
    `INSERT INTO claims (id, item_id, claimant_id, message, proof, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
    [newId(), itemId, user.id, input.message, input.proof, nowIso()],
  );
  audit(user.id, "claim.submitted", "item", itemId, item.title);
  revalidatePath(`/items/${itemId}`);
  revalidatePath("/dashboard");
  revalidatePath("/admin/claims");
  return {
    success:
      "Claim sent. The person holding the item (and a moderator) will review it. You can track the outcome in your dashboard.",
  };
}

export async function reviewClaimAction(formData: FormData): Promise<void> {
  const claimId = cleanText(formData.get("claimId"), 40);
  const decision = formData.get("decision") === "approve" ? "approve" : "reject";
  const note = cleanText(formData.get("note"), 300);
  const user = await requireUser();

  const claim = claimById(claimId);
  if (!claim || claim.status !== "pending") return;

  const item = findItem(claim.item_id);
  if (!item) return;

  const isAdmin = user.role === "admin";
  const isReporter = item.reporter_id === user.id;
  if (!isAdmin && !isReporter) return;

  const now = nowIso();

  if (decision === "approve") {
    if (item.status !== "active") return;
    transaction(() => {
      execute(
        `UPDATE claims SET status = 'approved', review_note = ?, reviewed_by = ?, reviewed_at = ?
          WHERE id = ?`,
        [note, user.id, now, claim.id],
      );
      execute(
        `UPDATE claims SET status = 'rejected', review_note = ?, reviewed_by = ?, reviewed_at = ?
          WHERE item_id = ? AND id <> ? AND status = 'pending'`,
        ["Another student's claim was approved for this item.", user.id, now, item.id, claim.id],
      );
      execute(
        "UPDATE items SET status = 'claimed', claimed_by = ?, updated_at = ? WHERE id = ?",
        [claim.claimant_id, now, item.id],
      );
    });
    audit(user.id, "claim.approved", "item", item.id, claim.claimant_name);
  } else {
    execute(
      `UPDATE claims SET status = 'rejected', review_note = ?, reviewed_by = ?, reviewed_at = ?
        WHERE id = ?`,
      [note, user.id, now, claim.id],
    );
    audit(user.id, "claim.rejected", "item", item.id, claim.claimant_name);
  }

  revalidatePath(`/items/${item.id}`);
  revalidatePath(`/dashboard/items/${item.id}`);
  revalidatePath("/dashboard");
  revalidatePath("/admin");
  revalidatePath("/admin/claims");
}

export async function withdrawClaimAction(formData: FormData): Promise<void> {
  const claimId = cleanText(formData.get("claimId"), 40);
  const user = await requireUser();
  const claim = queryOne<{ id: string; claimant_id: string; item_id: string; status: string }>(
    "SELECT id, claimant_id, item_id, status FROM claims WHERE id = ?",
    [claimId],
  );
  if (!claim || claim.claimant_id !== user.id || claim.status !== "pending") return;

  execute("UPDATE claims SET status = 'withdrawn', reviewed_at = ? WHERE id = ?", [
    nowIso(),
    claim.id,
  ]);
  audit(user.id, "claim.withdrawn", "item", claim.item_id);
  revalidatePath("/dashboard");
  revalidatePath(`/items/${claim.item_id}`);
}
