import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { audit, createSession, safeNextPath } from "@/lib/auth";
import { escapeLike, getSupabaseAdmin, newId, nowIso } from "@/lib/db";
import { clientKey, rateLimit, requestIp } from "@/lib/rate-limit";
import type { UserRow } from "@/lib/types";
import { cleanText, normalizeEmail, validateEmail } from "@/lib/validation";

export const dynamic = "force-dynamic";

function allowedDomains(): string[] {
  return (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function deriveName(meta: Record<string, unknown> | undefined, email: string): string {
  const raw =
    (typeof meta?.full_name === "string" && meta.full_name) ||
    (typeof meta?.name === "string" && meta.name) ||
    email.split("@")[0].replace(/[._-]+/g, " ");
  const cleaned = cleanText(raw, 80);
  return cleaned.length >= 2 ? cleaned : "Campus Student";
}

export async function POST(request: Request) {
  const h = await headers();
  const ip = requestIp(h);
  const limit = rateLimit(clientKey("google-auth", ip), 25, 15 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many sign-in attempts from this network. Wait a few minutes and retry." },
      { status: 429 },
    );
  }

  let body: { accessToken?: unknown; next?: unknown };
  try {
    body = (await request.json()) as { accessToken?: unknown; next?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid sign-in request." }, { status: 400 });
  }

  const accessToken = typeof body.accessToken === "string" ? body.accessToken.trim() : "";
  const next = safeNextPath(body.next);

  if (!accessToken || accessToken.length < 20) {
    return NextResponse.json({ error: "Missing Google authentication token." }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { data: authData, error: authError } = await db.auth.getUser(accessToken);

  if (authError || !authData?.user) {
    return NextResponse.json(
      { error: "Google sign-in could not be verified. Please try again." },
      { status: 401 },
    );
  }

  const email = normalizeEmail(authData.user.email ?? "");
  const emailErr = validateEmail(email);
  if (emailErr) {
    return NextResponse.json(
      { error: "Your Google account did not return a valid email address." },
      { status: 400 },
    );
  }

  const domains = allowedDomains();
  if (domains.length > 0) {
    const domain = email.split("@")[1] ?? "";
    if (!domains.includes(domain)) {
      await audit(null, "auth.login_failed", "user", "", `Domain rejected: ${email.slice(0, 100)}`);
      return NextResponse.json(
        { error: `Sign-in is limited to college Google accounts (@${domains.join(", @")}).` },
        { status: 403 },
      );
    }
  }

  const isConfiguredAdmin = adminEmails().includes(email);
  const now = nowIso();

  const { data: existing, error: lookupError } = await db
    .from("users")
    .select("*")
    .ilike("email", escapeLike(email))
    .maybeSingle<UserRow>();

  if (lookupError) {
    return NextResponse.json(
      { error: "Could not look up your account right now. Please try again." },
      { status: 500 },
    );
  }

  let userId: string;

  if (!existing) {
    userId = newId();
    const displayName = deriveName(authData.user.user_metadata, email);
    const { error: insertError } = await db.from("users").insert({
      id: userId,
      name: displayName,
      email,
      password_hash: "",
      role: isConfiguredAdmin ? "admin" : "student",
      status: "active",
      department: "",
      created_at: now,
      last_login_at: now,
    });

    if (insertError) {
      return NextResponse.json(
        { error: "We could not create your account right now. Please try again." },
        { status: 500 },
      );
    }

    await audit(userId, "account.created", "user", userId, "Google sign-in");
  } else {
    if (existing.status !== "active") {
      await audit(existing.id, "auth.login_failed", "user", existing.id, "Suspended account");
      return NextResponse.json(
        { error: "This account has been suspended. Contact the student office." },
        { status: 403 },
      );
    }

    userId = existing.id;
    const nextRole = isConfiguredAdmin ? "admin" : existing.role;
    await db
      .from("users")
      .update({
        role: nextRole,
        failed_attempts: 0,
        locked_until: null,
        last_login_at: now,
      })
      .eq("id", userId);
  }

  await createSession(userId);
  await audit(userId, "auth.login", "user", userId, "Google");

  return NextResponse.json({ ok: true, redirectTo: next });
}
