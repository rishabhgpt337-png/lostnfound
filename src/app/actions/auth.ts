"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  audit,
  authenticate,
  createSession,
  destroySession,
  getCurrentSessionId,
  getCurrentUser,
  hashPassword,
  requireUser,
  safeNextPath,
  verifyPassword,
} from "@/lib/auth";
import { escapeLike, getSupabaseAdmin, newId, nowIso } from "@/lib/db";
import { clientKey, rateLimit, requestIp } from "@/lib/rate-limit";
import {
  cleanText,
  normalizeEmail,
  normalizePhone,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from "@/lib/validation";
import type { ActionState } from "@/lib/forms";
import type { UserRow } from "@/lib/types";

function allowedDomains(): string[] {
  return (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

export async function registerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const h = await headers();
  const ip = requestIp(h);
  const limit = rateLimit(clientKey("register", ip), 6, 60 * 60 * 1000);
  if (!limit.ok) {
    return { error: "Too many accounts were created from this network. Try again later." };
  }

  // Hidden honeypot — real students never fill this field.
  if (cleanText(formData.get("website"), 100)) {
    return { error: "We could not create that account. Please try again." };
  }

  const name = cleanText(formData.get("name"), 80);
  const email = normalizeEmail(formData.get("email"));
  const department = cleanText(formData.get("department"), 60);
  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  const confirm = typeof formData.get("confirmPassword") === "string"
    ? String(formData.get("confirmPassword"))
    : "";
  const next = safeNextPath(formData.get("next"));

  const fieldErrors: Record<string, string> = {};
  const nameError = validateName(name);
  if (nameError) fieldErrors.name = nameError;
  const emailError = validateEmail(email);
  if (emailError) fieldErrors.email = emailError;
  if (department.length > 60) fieldErrors.department = "Keep the department name under 60 characters.";
  const passwordError = validatePassword(password);
  if (passwordError) fieldErrors.password = passwordError;
  if (password !== confirm) fieldErrors.confirmPassword = "The two passwords do not match.";

  const domains = allowedDomains();
  if (!fieldErrors.email && domains.length > 0) {
    const domain = email.split("@")[1] ?? "";
    if (!domains.includes(domain)) {
      fieldErrors.email = `Registration is limited to college addresses (@${domains.join(", @")}).`;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors, values: { name, email, department } };
  }

  const db = getSupabaseAdmin();
  const { data: existing, error: lookupError } = await db
    .from("users")
    .select("id")
    .ilike("email", escapeLike(email))
    .maybeSingle<{ id: string }>();

  if (lookupError) {
    return { error: "We could not verify your email right now. Please try again." };
  }
  if (existing) {
    return {
      fieldErrors: { email: "An account with this email already exists. Try signing in instead." },
      values: { name, email, department },
    };
  }

  const id = newId();
  const { error: insertError } = await db.from("users").insert({
    id,
    name,
    email,
    password_hash: hashPassword(password),
    role: "student",
    status: "active",
    department,
    created_at: nowIso(),
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        fieldErrors: { email: "An account with this email already exists. Try signing in instead." },
        values: { name, email, department },
      };
    }
    return { error: "We could not create the account. Please try again." };
  }

  await audit(id, "account.created", "user", id, "Self-registration");
  await createSession(id);
  revalidatePath("/", "layout");
  redirect(next);
}

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const h = await headers();
  const ip = requestIp(h);
  const limit = rateLimit(clientKey("login", ip), 12, 15 * 60 * 1000);
  if (!limit.ok) {
    return { error: "Too many sign-in attempts from this network. Wait a few minutes and retry." };
  }

  const email = normalizeEmail(formData.get("email"));
  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  const next = safeNextPath(formData.get("next"));

  if (!email || !password) {
    return { error: "Enter your email and password.", values: { email } };
  }

  const result = await authenticate(email, password);
  if (!result.ok || !result.user) {
    await audit(null, "auth.login_failed", "user", "", email.slice(0, 100));
    return { error: result.error ?? "Could not sign you in.", values: { email } };
  }

  await createSession(result.user.id);
  await audit(result.user.id, "auth.login", "user", result.user.id);
  revalidatePath("/", "layout");
  redirect(next);
}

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

export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser("/dashboard/account");
  const current = typeof formData.get("currentPassword") === "string"
    ? String(formData.get("currentPassword"))
    : "";
  const nextPassword = typeof formData.get("newPassword") === "string"
    ? String(formData.get("newPassword"))
    : "";
  const confirm = typeof formData.get("confirmPassword") === "string"
    ? String(formData.get("confirmPassword"))
    : "";

  const db = getSupabaseAdmin();
  const { data: row, error: lookupError } = await db
    .from("users")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<UserRow>();

  if (lookupError || !row) return { error: "Account not found." };

  if (!verifyPassword(current, row.password_hash)) {
    return { fieldErrors: { currentPassword: "That is not your current password." } };
  }
  const error = validatePassword(nextPassword);
  if (error) return { fieldErrors: { newPassword: error } };
  if (nextPassword !== confirm) {
    return { fieldErrors: { confirmPassword: "The two passwords do not match." } };
  }
  if (nextPassword === current) {
    return { fieldErrors: { newPassword: "Choose a password you have not used here before." } };
  }

  const { error: updateError } = await db
    .from("users")
    .update({ password_hash: hashPassword(nextPassword) })
    .eq("id", user.id);

  if (updateError) {
    return { error: "Could not update your password. Please try again." };
  }

  // Sign out other devices, keep this session.
  const currentSessionId = await getCurrentSessionId();
  if (currentSessionId) {
    await db
      .from("sessions")
      .delete()
      .eq("user_id", user.id)
      .neq("id", currentSessionId);
  } else {
    await db
      .from("sessions")
      .delete()
      .eq("user_id", user.id)
      .lt("created_at", nowIso());
  }

  await audit(user.id, "account.password_changed", "user", user.id);
  return { success: "Password changed. Other devices have been signed out." };
}
