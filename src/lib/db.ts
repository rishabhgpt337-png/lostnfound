import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client backed by the service role key.
 *
 * All database and storage access is performed on the Next.js server after
 * verifying the user's httpOnly session cookie and permissions. Direct
 * client/anon PostgREST access is locked down by Row Level Security policies.
 */

export const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "item-photos";

declare global {
  var __lostFoundSupabase: SupabaseClient | undefined;
}

function getSupabaseConfig(): { url: string; serviceKey: string } {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return { url, serviceKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, serviceKey } = getSupabaseConfig();
  return Boolean(url && serviceKey && url.startsWith("https://"));
}

export function getSupabaseAdmin(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Supabase admin client must only be used on the server.");
  }
  if (globalThis.__lostFoundSupabase) {
    return globalThis.__lostFoundSupabase;
  }

  const { url, serviceKey } = getSupabaseConfig();
  if (!url || !serviceKey) {
    throw new Error(
      "Missing Supabase credentials. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  const client = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  globalThis.__lostFoundSupabase = client;
  return client;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

/** Formats a search string safely for PostgREST `.or()` ILIKE filters. */
export function postgrestIlikePattern(value: string): string {
  const escaped = escapeLike(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"%${escaped}%"`;
}

export function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}
