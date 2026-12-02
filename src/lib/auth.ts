import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { execute, nowIso, queryOne } from "./db";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "./password";
import type { SessionUser, UserRow } from "./types";

const COOKIE_NAME = "lf_session";
const SESSION_DAYS = 7;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

/* ---------------------------------------------------------------- passwords */

export { hashPassword, verifyPassword };

/* ----------------------------------------------------------------- sessions */

function sessionIdFromToken(token: string): string {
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

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token || token.length < 20) return null;

  const row = queryOne<UserRow>(
    `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ? AND u.status = 'active'`,
    [sessionIdFromToken(token), nowIso()],
  );
  return row ? toSessionUser(row) : null;
});

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const jar = await cookies();
  const h = await headers();
  const secure = (h.get("x-forwarded-proto") ?? "http").split(",")[0].trim() === "https";

  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  execute("DELETE FROM sessions WHERE expires_at <= ?", [nowIso()]);
  execute(
    `INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent)
     VALUES (?, ?, ?, ?, ?)`,
    [
      sessionIdFromToken(token),
      userId,
      nowIso(),
      expires.toISOString(),
      (h.get("user-agent") ?? "").slice(0, 200),
    ],
  );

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
    execute("DELETE FROM sessions WHERE id = ?", [sessionIdFromToken(token)]);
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

export function authenticate(email: string, password: string): AuthResult {
  const user = queryOne<UserRow>("SELECT * FROM users WHERE email = ? COLLATE NOCASE", [email]);
  const now = nowIso();

  if (!user) {
    verifyPassword(password, DUMMY_PASSWORD_HASH);
    return { ok: false, error: "Email or password is incorrect." };
  }

  if (user.locked_until && user.locked_until > now) {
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
    execute("UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?", [
      lock ? 0 : attempts,
      lock,
      user.id,
    ]);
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

  execute(
    "UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?",
    [now, user.id],
  );
  return { ok: true, user };
}

/* ------------------------------------------------------------------- audit */

export function audit(
  actorId: string | null,
  action: string,
  targetType = "",
  targetId = "",
  meta = "",
): void {
  execute(
    `INSERT INTO audit_log (actor_id, action, target_type, target_id, meta, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [actorId, action, targetType, targetId, meta.slice(0, 500), nowIso()],
  );
}
