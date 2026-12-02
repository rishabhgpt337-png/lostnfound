import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { escapeLike, getSupabaseAdmin, nowIso, unwrapRelation } from "./db";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "./password";
import type { SessionUser, UserRow } from "./types";

const COOKIE_NAME = "lf_session";
const SESSION_DAYS = 7;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

/* ---------------------------------------------------------------- passwords */

export { hashPassword, verifyPassword };

/* ----------------------------------------------------------------- sessions */

export function sessionIdFromToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function toSessionUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    department: row.department,
    phone: row.phone,
    createdAt: row.created_at,
  };
}

export async function getCurrentSessionId(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token || token.length < 20) return null;
  return sessionIdFromToken(token);
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const sessionId = await getCurrentSessionId();
  if (!sessionId) return null;

  const { data, error } = await getSupabaseAdmin()
    .from("sessions")
    .select("users!inner(*)")
    .eq("id", sessionId)
    .gt("expires_at", nowIso())
    .eq("users.status", "active")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to verify session: ${error.message}`);
  }
  const userRow = unwrapRelation(
    (data as { users?: UserRow | UserRow[] } | null)?.users,
  );
  return userRow ? toSessionUser(userRow) : null;
});

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const jar = await cookies();
  const h = await headers();
  const secure = (h.get("x-forwarded-proto") ?? "http").split(",")[0].trim() === "https";

  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const db = getSupabaseAdmin();

  await db.from("sessions").delete().lte("expires_at", nowIso());

  const { error } = await db.from("sessions").insert({
    id: sessionIdFromToken(token),
    user_id: userId,
    created_at: nowIso(),
    expires_at: expires.toISOString(),
    user_agent: (h.get("user-agent") ?? "").slice(0, 200),
  });
  if (error) {
    throw new Error(`Failed to create session: ${error.message}`);
  }

  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (token) {
    await getSupabaseAdmin()
      .from("sessions")
      .delete()
      .eq("id", sessionIdFromToken(token));
  }
  jar.delete(COOKIE_NAME);
}

/* ------------------------------------------------------------------ guards */

export function safeNextPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}

export async function requireUser(nextPath = "/dashboard"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(safeNextPath(nextPath))}`);
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=%2Fadmin");
  }
  if (user.role !== "admin") {
    redirect("/dashboard?error=admin-only");
  }
  return user;
}

/* ------------------------------------------------------------------- login */

export interface AuthResult {
  ok: boolean;
  error?: string;
  user?: UserRow;
}

export async function authenticate(email: string, password: string): Promise<AuthResult> {
  const db = getSupabaseAdmin();
  const { data: user, error } = await db
    .from("users")
    .select("*")
    .ilike("email", escapeLike(email))
    .maybeSingle<UserRow>();

  if (error) {
    throw new Error(`Authentication lookup failed: ${error.message}`);
  }

  const now = nowIso();

  if (!user) {
    verifyPassword(password, DUMMY_PASSWORD_HASH);
    return { ok: false, error: "Email or password is incorrect." };
  }

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    const minutes = Math.max(
      1,
      Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000),
    );
    return {
      ok: false,
      error: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  if (!verifyPassword(password, user.password_hash)) {
    const attempts = user.failed_attempts + 1;
    const lock =
      attempts >= MAX_FAILED_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
        : null;
    await db
      .from("users")
      .update({
        failed_attempts: lock ? 0 : attempts,
        locked_until: lock,
      })
      .eq("id", user.id);

    return {
      ok: false,
      error: lock
        ? `Too many failed attempts. This account is locked for ${LOCK_MINUTES} minutes.`
        : "Email or password is incorrect.",
    };
  }

  if (user.status !== "active") {
    return { ok: false, error: "This account has been suspended. Contact the student office." };
  }

  await db
    .from("users")
    .update({
      failed_attempts: 0,
      locked_until: null,
      last_login_at: now,
    })
    .eq("id", user.id);

  return { ok: true, user };
}

/* ------------------------------------------------------------------- audit */

export async function audit(
  actorId: string | null,
  action: string,
  targetType = "",
  targetId = "",
  meta = "",
): Promise<void> {
  const { error } = await getSupabaseAdmin().from("audit_log").insert({
    actor_id: actorId,
    action,
    target_type: targetType,
    target_id: targetId,
    meta: meta.slice(0, 500),
    created_at: nowIso(),
  });
  if (error) {
    console.error("Failed to write audit log:", error.message);
  }
}
