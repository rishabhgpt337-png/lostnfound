"use server";

import { revalidatePath } from "next/cache";
import { audit, requireUser } from "@/lib/auth";
import { getSupabaseAdmin, newId, nowIso } from "@/lib/db";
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

  const db = getSupabaseAdmin();
  const { data: item } = await db
    .from("items")
    .select("*")
    .eq("id", itemId)
    .maybeSingle<ItemRow>();

  if (!item || item.status !== "active") {
    return { error: "This item is no longer open for claims." };
  }
  if (item.type !== "Found") {
    return { error: "Ownership claims are only accepted on found-item reports." };
  }
  if (item.reporter_id === user.id) {
    return { error: "You reported this item, so you cannot claim it." };
  }

  const { data: existing } = await db
    .from("claims")
    .select("status")
    .eq("item_id", itemId)
    .eq("claimant_id", user.id)
    .in("status", ["pending", "approved"])
    .limit(1)
    .maybeSingle<{ status: string }>();

  if (existing) {
    return { error: "You already have a claim open on this item. Check your dashboard for updates." };
  }

  const { error: insertError } = await db.from("claims").insert({
    id: newId(),
    item_id: itemId,
    claimant_id: user.id,
    message: input.message,
    proof: input.proof,
    status: "pending",
    created_at: nowIso(),
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return { error: "You already have a claim open on this item. Check your dashboard for updates." };
    }
    return { error: "Could not submit your claim right now. Please try again." };
  }

  await audit(user.id, "claim.submitted", "item", itemId, item.title);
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

  const claim = await claimById(claimId);
  if (!claim || claim.status !== "pending") return;

  const item = await findItem(claim.item_id);
  if (!item) return;

  const isAdmin = user.role === "admin";
  const isReporter = item.reporter_id === user.id;
  if (!isAdmin && !isReporter) return;

  const db = getSupabaseAdmin();

  if (decision === "approve") {
    if (item.status !== "active") return;
    const { data: approved, error } = await db.rpc("approve_claim_tx", {
      p_claim_id: claim.id,
      p_item_id: item.id,
      p_claimant_id: claim.claimant_id,
      p_reviewer_id: user.id,
      p_note: note,
    });
    if (error || !approved) return;
    await audit(user.id, "claim.approved", "item", item.id, claim.claimant_name);
  } else {
    const { error } = await db
      .from("claims")
      .update({
        status: "rejected",
        review_note: note,
        reviewed_by: user.id,
        reviewed_at: nowIso(),
      })
      .eq("id", claim.id)
      .eq("status", "pending");

    if (error) return;
    await audit(user.id, "claim.rejected", "item", item.id, claim.claimant_name);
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
  const db = getSupabaseAdmin();

  const { data: claim } = await db
    .from("claims")
    .select("id, claimant_id, item_id, status")
    .eq("id", claimId)
    .maybeSingle<{ id: string; claimant_id: string; item_id: string; status: string }>();

  if (!claim || claim.claimant_id !== user.id || claim.status !== "pending") return;

  const { error } = await db
    .from("claims")
    .update({ status: "withdrawn", reviewed_at: nowIso() })
    .eq("id", claim.id)
    .eq("claimant_id", user.id)
    .eq("status", "pending");

  if (error) return;

  await audit(user.id, "claim.withdrawn", "item", claim.item_id);
  revalidatePath("/dashboard");
  revalidatePath(`/items/${claim.item_id}`);
}
