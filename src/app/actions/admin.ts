"use server";

import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/auth";
import { execute, nowIso, queryOne } from "@/lib/db";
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

  const item = queryOne<ItemRow>("SELECT * FROM items WHERE id = ?", [itemId]);
  if (!item) return;

  const now = nowIso();
  let nextStatus = item.status;
  let message = "";

  if (action === "approve" && ["pending", "rejected"].includes(item.status)) {
    nextStatus = "active";
    message = "Listing approved and published.";
  } else if (action === "reject" && ["pending", "active"].includes(item.status)) {
    nextStatus = "rejected";
    message = "Listing rejected. It is hidden from the public gallery.";
  } else if (action === "archive" && ["active", "claimed", "recovered"].includes(item.status)) {
    nextStatus = "archived";
    message = "Listing archived.";
  } else if (action === "delete" && ["pending", "rejected", "archived"].includes(item.status)) {
    execute("DELETE FROM items WHERE id = ?", [item.id]);
    if (item.image_path) await deleteImage(item.image_path);
    audit(admin.id, "admin.item_deleted", "item", item.id, item.title);
    refreshItemViews(item.id);
    return;
  } else {
    return;
  }

  execute(
    `UPDATE items SET status = ?, moderation_note = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
      WHERE id = ?`,
    [nextStatus, note || item.moderation_note, admin.id, now, now, item.id],
  );
  audit(admin.id, `admin.item_${action}`, "item", item.id, note || item.title);

  if (action === "reject" && item.image_path) {
    await deleteImage(item.image_path);
    execute("UPDATE items SET image_path = '' WHERE id = ?", [item.id]);
  }

  refreshItemViews(item.id);
  void message;
}

export async function resolveFlagAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const flagId = cleanText(formData.get("flagId"), 40);
  const decision = formData.get("decision") === "dismiss" ? "dismissed" : "resolved";

  execute("UPDATE flags SET status = ?, resolved_by = ?, resolved_at = ? WHERE id = ? AND status = 'open'", [
    decision,
    admin.id,
    nowIso(),
    flagId,
  ]);
  audit(admin.id, `admin.flag_${decision}`, "flag", flagId);
  revalidatePath("/admin/flags");
  revalidatePath("/admin");
}

export async function setUserStatusAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = cleanText(formData.get("userId"), 40);
  const status = formData.get("status") === "suspended" ? "suspended" : "active";

  if (userId === admin.id) return;

  const target = queryOne<{ id: string; role: string; status: string }>(
    "SELECT id, role, status FROM users WHERE id = ?",
    [userId],
  );
  if (!target || target.status === status) return;

  execute("UPDATE users SET status = ? WHERE id = ?", [status, userId]);
  if (status === "suspended") {
    execute("DELETE FROM sessions WHERE user_id = ?", [userId]);
  }
  audit(admin.id, `admin.user_${status}`, "user", userId, target.role);
  revalidatePath("/admin/users");
  revalidatePath("/admin");
}

export async function setUserRoleAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = cleanText(formData.get("userId"), 40);
  const role = formData.get("role") === "admin" ? "admin" : "student";

  if (userId === admin.id) return;

  const target = queryOne<{ id: string; role: string }>("SELECT id, role FROM users WHERE id = ?", [
    userId,
  ]);
  if (!target || target.role === role) return;

  execute("UPDATE users SET role = ? WHERE id = ?", [role, userId]);
  audit(admin.id, `admin.user_role_${role}`, "user", userId);
  revalidatePath("/admin/users");
}
