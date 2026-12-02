"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit, requireUser } from "@/lib/auth";
import { approvalRequired, FLAG_REASONS } from "@/lib/constants";
import { execute, newId, nowIso, queryOne } from "@/lib/db";
import { findItemForOwner, findPossibleDuplicates } from "@/lib/items";
import { clientKey, rateLimit, requestIp } from "@/lib/rate-limit";
import { deleteImage, saveImage, validateImageFile } from "@/lib/storage";
import { cleanText, parseItemForm, validateItem } from "@/lib/validation";
import type { ActionState } from "@/lib/forms";
import type { ItemRow } from "@/lib/types";

function duplicateRefs(items: ReturnType<typeof findPossibleDuplicates>) {
  return items.map((item) => ({
    id: item.id,
    title: item.title,
    location: item.location,
    occurredOn: item.occurred_on,
    createdAt: item.created_at,
  }));
}

export async function createItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const rawType = formData.get("type") === "Found" ? "Found" : "Lost";
  const user = await requireUser(`/report/${rawType.toLowerCase()}`);
  const h = await headers();
  const ip = requestIp(h);

  const hourly = rateLimit(clientKey("report-hour", user.id), 6, 60 * 60 * 1000);
  if (!hourly.ok) {
    return { error: "You have posted several reports in the last hour. Please try again later." };
  }
  const daily = rateLimit(clientKey("report-day", `${user.id}:${ip}`), 20, 24 * 60 * 60 * 1000);
  if (!daily.ok) {
    return { error: "Daily report limit reached. Contact the student office if this is urgent." };
  }
  if (cleanText(formData.get("website"), 100)) {
    return { error: "That submission looked automated. Please try again." };
  }

  const input = parseItemForm(formData);
  const validation = validateItem(input);
  if (!validation.ok) {
    return {
      fieldErrors: validation.errors,
      values: {
        title: input.title,
        category: input.category,
        description: input.description,
        secretDetail: input.secretDetail,
        location: input.location,
        occurredOn: input.occurredOn,
      },
    };
  }

  const image = await validateImageFile(formData.get("image") as File | null);
  if (!image.ok) {
    return {
      fieldErrors: { image: image.error ?? "Choose a different photo." },
      values: {
        title: input.title,
        category: input.category,
        description: input.description,
        secretDetail: input.secretDetail,
        location: input.location,
        occurredOn: input.occurredOn,
      },
    };
  }

  const force = formData.get("force") === "1";
  if (!force) {
    const duplicates = findPossibleDuplicates(input.type, input.title, input.category);
    if (duplicates.length > 0) {
      return {
        error:
          "A similar report already exists. Check the matches below — if yours is different, submit again to post anyway.",
        duplicates: duplicateRefs(duplicates),
        values: {
          title: input.title,
          category: input.category,
          description: input.description,
          secretDetail: input.secretDetail,
          location: input.location,
          occurredOn: input.occurredOn,
        },
      };
    }
  }

  let imageName = "";
  if (image.ok && image.buffer && image.ext) {
    try {
      imageName = await saveImage(image.buffer, image.ext);
    } catch {
      return { error: "The photo could not be stored. Try a smaller image, or submit without one." };
    }
  }

  const id = newId();
  const now = nowIso();
  const needsApproval = approvalRequired();

  execute(
    `INSERT INTO items
       (id, type, title, category, description, secret_detail, location, occurred_on,
        status, reporter_id, image_path, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.type,
      input.title,
      input.category,
      input.description,
      input.secretDetail,
      input.location,
      input.occurredOn,
      needsApproval ? "pending" : "active",
      user.id,
      imageName,
      now,
      now,
    ],
  );

  audit(user.id, "item.created", "item", id, `${input.type}: ${input.title}`);
  revalidatePath("/");
  revalidatePath("/items");
  revalidatePath("/dashboard");

  redirect(`/items/${id}?created=1`);
}

export async function markRecoveredAction(formData: FormData): Promise<void> {
  const itemId = cleanText(formData.get("itemId"), 40);
  const user = await requireUser();
  const item = findItemForOwner(itemId, user.id, user.role === "admin");
  if (!item) return;

  if (!["active", "claimed"].includes(item.status)) return;

  execute("UPDATE items SET status = 'recovered', recovered_at = ?, updated_at = ? WHERE id = ?", [
    nowIso(),
    nowIso(),
    item.id,
  ]);
  audit(user.id, "item.recovered", "item", item.id, item.title);
  revalidatePath("/");
  revalidatePath("/items");
  revalidatePath(`/items/${item.id}`);
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/items/${item.id}`);
  revalidatePath("/admin");
}

export async function deleteOwnReportAction(formData: FormData): Promise<void> {
  const itemId = cleanText(formData.get("itemId"), 40);
  const user = await requireUser();
  const item = findItemForOwner(itemId, user.id, false);
  if (!item) return;
  if (!["pending", "rejected"].includes(item.status)) return;

  execute("DELETE FROM items WHERE id = ?", [item.id]);
  if (item.image_path) await deleteImage(item.image_path);
  audit(user.id, "item.withdrawn", "item", item.id, item.title);
  revalidatePath("/dashboard");
  redirect("/dashboard?withdrawn=1");
}

export async function flagItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const itemId = cleanText(formData.get("itemId"), 40);
  const user = await requireUser(`/items/${itemId}`);

  const limit = rateLimit(clientKey("flag", user.id), 8, 24 * 60 * 60 * 1000);
  if (!limit.ok) {
    return { error: "You have sent several reports today. The student office will review the listing." };
  }

  const reason = cleanText(formData.get("reason"), 80);
  const note = cleanText(formData.get("note"), 300);
  if (!(FLAG_REASONS as readonly string[]).includes(reason)) {
    return { fieldErrors: { reason: "Choose a reason for the report." } };
  }

  const item = queryOne<ItemRow>("SELECT * FROM items WHERE id = ?", [itemId]);
  if (!item) return { error: "That listing no longer exists." };

  const existing = queryOne<{ id: string }>(
    "SELECT id FROM flags WHERE item_id = ? AND reporter_id = ? AND status = 'open'",
    [itemId, user.id],
  );
  if (existing) {
    return { success: "This listing is already with the moderators. Thank you." };
  }

  execute(
    `INSERT INTO flags (id, item_id, reporter_id, reason, note, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?)`,
    [newId(), itemId, user.id, reason, note, nowIso()],
  );
  audit(user.id, "flag.created", "item", itemId, reason);
  revalidatePath("/admin/flags");
  return { success: "Reported to the moderators. Thank you for keeping the registry clean." };
}
