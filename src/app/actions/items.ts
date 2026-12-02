"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit, requireUser } from "@/lib/auth";
import { approvalRequired, FLAG_REASONS } from "@/lib/constants";
import { getSupabaseAdmin, newId, nowIso } from "@/lib/db";
import { findItemForOwner, findPossibleDuplicates } from "@/lib/items";
import { clientKey, rateLimit, requestIp } from "@/lib/rate-limit";
import { deleteImage, saveImage, validateImageFile } from "@/lib/storage";
import { cleanText, parseItemForm, validateItem } from "@/lib/validation";
import type { ActionState } from "@/lib/forms";
import type { ItemWithReporter } from "@/lib/types";

function duplicateRefs(items: ItemWithReporter[]) {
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
    const duplicates = await findPossibleDuplicates(input.type, input.title, input.category);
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
      imageName = await saveImage(image.buffer, image.ext, image.contentType);
    } catch {
      return { error: "The photo could not be stored. Try a smaller image, or submit without one." };
    }
  }

  const id = newId();
  const now = nowIso();
  const needsApproval = approvalRequired();

  const { error: insertError } = await getSupabaseAdmin().from("items").insert({
    id,
    type: input.type,
    title: input.title,
    category: input.category,
    description: input.description,
    secret_detail: input.secretDetail,
    location: input.location,
    occurred_on: input.occurredOn,
    status: needsApproval ? "pending" : "active",
    reporter_id: user.id,
    image_path: imageName,
    created_at: now,
    updated_at: now,
  });

  if (insertError) {
    if (imageName) await deleteImage(imageName);
    return { error: "Could not save your report right now. Please try again." };
  }

  await audit(user.id, "item.created", "item", id, `${input.type}: ${input.title}`);
  revalidatePath("/");
  revalidatePath("/items");
  revalidatePath("/dashboard");

  redirect(`/items/${id}?created=1`);
}

export async function markRecoveredAction(formData: FormData): Promise<void> {
  const itemId = cleanText(formData.get("itemId"), 40);
  const user = await requireUser();
  const item = await findItemForOwner(itemId, user.id, user.role === "admin");
  if (!item) return;

  if (!["active", "claimed"].includes(item.status)) return;

  const now = nowIso();
  const { error } = await getSupabaseAdmin()
    .from("items")
    .update({ status: "recovered", recovered_at: now, updated_at: now })
    .eq("id", item.id);

  if (error) return;

  await audit(user.id, "item.recovered", "item", item.id, item.title);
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
  const item = await findItemForOwner(itemId, user.id, false);
  if (!item) return;
  if (!["pending", "rejected"].includes(item.status)) return;

  const { error } = await getSupabaseAdmin()
    .from("items")
    .delete()
    .eq("id", item.id)
    .eq("reporter_id", user.id);

  if (error) return;

  if (item.image_path) await deleteImage(item.image_path);
  await audit(user.id, "item.withdrawn", "item", item.id, item.title);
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

  const db = getSupabaseAdmin();
  const { data: item } = await db
    .from("items")
    .select("id")
    .eq("id", itemId)
    .maybeSingle<{ id: string }>();

  if (!item) return { error: "That listing no longer exists." };

  const { data: existing } = await db
    .from("flags")
    .select("id")
    .eq("item_id", itemId)
    .eq("reporter_id", user.id)
    .eq("status", "open")
    .maybeSingle<{ id: string }>();

  if (existing) {
    return { success: "This listing is already with the moderators. Thank you." };
  }

  const { error } = await db.from("flags").insert({
    id: newId(),
    item_id: itemId,
    reporter_id: user.id,
    reason,
    note,
    status: "open",
    created_at: nowIso(),
  });

  if (error) {
    return { error: "Could not submit your flag right now. Please try again." };
  }

  await audit(user.id, "flag.created", "item", itemId, reason);
  revalidatePath("/admin/flags");
  return { success: "Reported to the moderators. Thank you for keeping the registry clean." };
}
