"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

export default function AuthCallbackPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function finishSignIn() {
      try {
        const params = new URLSearchParams(window.location.search);
        const oauthError = params.get("error_description") || params.get("error");
        if (oauthError) {
          if (!cancelled) setError(oauthError);
          return;
        }

        const next = params.get("next") || "/dashboard";
        const code = params.get("code");
        const supabase = getSupabaseBrowser();

        let accessToken = "";

        if (code) {
          const { data, error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr || !data.session?.access_token) {
            if (!cancelled) {
              setError(exchangeErr?.message || "Google sign-in expired. Please try again.");
            }
            return;
          }
          accessToken = data.session.access_token;
        } else if (window.location.hash.includes("access_token=")) {
          const hash = new URLSearchParams(window.location.hash.slice(1));
          accessToken = hash.get("access_token") ?? "";
        }

        if (!accessToken) {
          if (!cancelled) setError("No Google session was returned. Please try signing in again.");
          return;
        }

        const res = await fetch("/api/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken, next }),
        });

        await supabase.auth.signOut({ scope: "local" }).catch(() => {});

        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          redirectTo?: string;
          error?: string;
        };

        if (!res.ok || !payload.ok) {
          if (!cancelled) setError(payload.error || "Could not complete sign-in.");
          return;
        }

        window.location.replace(payload.redirectTo || "/dashboard");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not complete Google sign-in.");
        }
      }
    }

    finishSignIn();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="wrap-narrow" style={{ paddingTop: 64, paddingBottom: 64 }}>
      <div className="form-card">
        <div className="form-head">
          <h1>{error ? "Sign-in could not be completed" : "Completing Google sign-in…"}</h1>
          <p>
            {error
              ? "Your Google account was not signed into the registry."
              : "Verifying your Google account and loading your dashboard."}
          </p>
        </div>
        <div className="form-body">
          {error ? (
            <>
              <Alert tone="error">{error}</Alert>
              <div>
                <Link href="/login" className="btn btn-primary">
                  Back to sign in
                </Link>
              </div>
            </>
          ) : (
            <div className="row" style={{ gap: 10, color: "var(--muted)" }}>
              <span className="spinner" aria-hidden="true" />
              <span>One moment…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
