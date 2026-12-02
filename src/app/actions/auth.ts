"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, destroySession, getCurrentUser, requireUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/db";
import type { ActionState } from "@/lib/forms";
import { cleanText, normalizePhone, validateName, validatePhone } from "@/lib/validation";

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  if (user) await audit(user.id, "auth.logout", "user", user.id);
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser("/dashboard/account");
  const name = cleanText(formData.get("name"), 80);
  const department = cleanText(formData.get("department"), 60);
  const phone = normalizePhone(cleanText(formData.get("phone"), 20));

  const fieldErrors: Record<string, string> = {};
  const nameError = validateName(name);
  if (nameError) fieldErrors.name = nameError;
  if (department.length > 60) fieldErrors.department = "Keep the department name under 60 characters.";
  const phoneError = validatePhone(phone);
  if (phoneError) fieldErrors.phone = phoneError;

  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors, values: { name, department, phone } };
  }

  const { error } = await getSupabaseAdmin()
    .from("users")
    .update({ name, department, phone })
    .eq("id", user.id);

  if (error) {
    return { error: "Could not save your contact details. Please try again." };
  }

  await audit(user.id, "account.profile_updated", "user", user.id);
  revalidatePath("/", "layout");
  return { success: "Contact details saved." };
}
