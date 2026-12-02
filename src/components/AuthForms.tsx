"use client";

import { useState } from "react";
import Link from "next/link";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { Alert } from "./ui";

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.84Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.87-3.01c-1.07.72-2.45 1.15-4.08 1.15-3.13 0-5.79-2.11-6.74-4.96H1.26v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.26 14.28A7.2 7.2 0 0 1 4.88 12c0-.79.14-1.56.38-2.28V6.61H1.26a12 12 0 0 0 0 10.78l4-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.35.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.61l4 3.11C6.21 6.87 8.87 4.76 12 4.76Z"
      />
    </svg>
  );
}

function safeNextClient(next?: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return "/dashboard";
  }
  return next;
}

function GoogleAuthCard({
  heading,
  badge,
  badgeTone,
  subtitle,
  next,
}: {
  heading: string;
  badge: string;
  badgeTone: "chip-neutral" | "chip-found";
  subtitle: string;
  next?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setError(null);
    setLoading(true);
    try {
      const supabase = getSupabaseBrowser();
      const targetNext = safeNextClient(next);
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(targetNext)}`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: { prompt: "select_account" },
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start Google sign-in.");
      setLoading(false);
    }
  }

  return (
    <div className="form-card">
      <div className="form-head">
        <span className={`chip ${badgeTone}`}>{badge}</span>
        <h1>{heading}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="form-body">
        {error ? <Alert tone="error">{error}</Alert> : null}

        <button
          type="button"
          className="btn btn-outline btn-lg btn-block"
          onClick={handleGoogleSignIn}
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Redirecting to Google…
            </>
          ) : (
            <>
              <GoogleGlyph />
              Continue with Google
            </>
          )}
        </button>

        <p className="hint">
          Your name and email come from your Google account. You can add your department and phone
          number after signing in — contact details stay private until a claim is approved.
        </p>

        <div className="form-actions" style={{ borderTop: 0, paddingTop: 4 }}>
          <span className="form-note">
            New to the registry? Signing in with Google sets up your account automatically.
          </span>
          <Link href="/guidelines" className="link-quiet small">
            Safety guidelines
          </Link>
        </div>
      </div>
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  return (
    <GoogleAuthCard
      heading="Welcome back"
      badge="Google sign in"
      badgeTone="chip-neutral"
      subtitle="Sign in with your Google account to post reports, claim belongings, and track updates. Sessions last seven days on this device."
      next={next}
    />
  );
}

export function RegisterForm({ next }: { next?: string }) {
  return (
    <GoogleAuthCard
      heading="Create your account"
      badge="Google sign in"
      badgeTone="chip-found"
      subtitle="Use your Google account to join the campus registry. Your email and phone number are never shown on public listings."
      next={next}
    />
  );
}
