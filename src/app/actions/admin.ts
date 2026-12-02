"use server";

import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/auth";
import { getSupabaseAdmin, nowIso } from "@/lib/db";
import { deleteImage } from "@/lib/storage";
import { cleanText } from "@/lib/validation";
import type { ItemRow } from "@/lib/types";

function refreshItemViews(itemId: string) {
  revalidatePath("/");
  revalidatePath("/items");
  revalidatePath(`/items/${itemId}`);
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/items/${itemId}`);
  revalidatePath("/admin");
  revalidatePath("/admin/items");
  revalidatePath("/admin/claims");
  revalidatePath("/admin/flags");
}

export async function moderateItemAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const itemId = cleanText(formData.get("itemId"), 40);
  const action = cleanText(formData.get("action"), 20);
  const note = cleanText(formData.get("note"), 300);

  const db = getSupabaseAdmin();
  const { data: item } = await db
    .from("items")
    .select("*")
    .eq("id", itemId)
    .maybeSingle<ItemRow>();

  if (!item) return;

  const now = nowIso();
  let nextStatus = item.status;

  if (action === "approve" && ["pending", "rejected"].includes(item.status)) {
    nextStatus = "active";
  } else if (action === "reject" && ["pending", "active"].includes(item.status)) {
    nextStatus = "rejected";
  } else if (action === "archive" && ["active", "claimed", "recovered"].includes(item.status)) {
    nextStatus = "archived";
  } else if (action === "delete" && ["pending", "rejected", "archived"].includes(item.status)) {
    const { error } = await db.from("items").delete().eq("id", item.id);
    if (error) return;
    if (item.image_path) await deleteImage(item.image_path);
    await audit(admin.id, "admin.item_deleted", "item", item.id, item.title);
    refreshItemViews(item.id);
    return;
  } else {
    return;
  }

  const { error: updateError } = await db
    .from("items")
    .update({
      status: nextStatus,
      moderation_note: note || item.moderation_note,
      reviewed_by: admin.id,
      reviewed_at: now,
      updated_at: now,
    })
    .eq("id", item.id);

  if (updateError) return;

  await audit(admin.id, `admin.item_${action}`, "item", item.id, note || item.title);

  if (action === "reject" && item.image_path) {
    await deleteImage(item.image_path);
    await db.from("items").update({ image_path: "" }).eq("id", item.id);
  }

  refreshItemViews(item.id);
}

export async function resolveFlagAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const flagId = cleanText(formData.get("flagId"), 40);
  const decision = formData.get("decision") === "dismiss" ? "dismissed" : "resolved";

  const { error } = await getSupabaseAdmin()
    .from("flags")
    .update({ status: decision, resolved_by: admin.id, resolved_at: nowIso() })
    .eq("id", flagId)
    .eq("status", "open");

  if (error) return;

  await audit(admin.id, `admin.flag_${decision}`, "flag", flagId);
  revalidatePath("/admin/flags");
  revalidatePath("/admin");
}

export async function setUserStatusAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = cleanText(formData.get("userId"), 40);
  const status = formData.get("status") === "suspended" ? "suspended" : "active";

  if (userId === admin.id) return;

  const db = getSupabaseAdmin();
  const { data: target } = await db
    .from("users")
    .select("id, role, status")
    .eq("id", userId)
    .maybeSingle<{ id: string; role: string; status: string }>();

  if (!target || target.status === status) return;

  const { error } = await db.from("users").update({ status }).eq("id", userId);
  if (error) return;

  if (status === "suspended") {
    await db.from("sessions").delete().eq("user_id", userId);
  }
  await audit(admin.id, `admin.user_${status}`, "user", userId, target.role);
  revalidatePath("/admin/users");
  revalidatePath("/admin");
}

export async function setUserRoleAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = cleanText(formData.get("userId"), 40);
  const role = formData.get("role") === "admin" ? "admin" : "student";

  if (userId === admin.id) return;

  const db = getSupabaseAdmin();
  const { data: target } = await db
    .from("users")
    .select("id, role")
    .eq("id", userId)
    .maybeSingle<{ id: string; role: string }>();

  if (!target || target.role === role) return;

  const { error } = await db.from("users").update({ role }).eq("id", userId);
  if (error) return;

  await audit(admin.id, `admin.user_role_${role}`, "user", userId);
  revalidatePath("/admin/users");
}
