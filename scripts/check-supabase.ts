/**
 * Read-only inspection of the connected Supabase project.
 * Checks environment variables, existing tables, row counts, views/RPCs, and storage buckets
 * without creating, altering, or deleting any data.
 *
 * Run with: npm run db:check
 */
import { getSupabaseAdmin, isSupabaseConfigured, STORAGE_BUCKET } from "@/lib/db";

async function checkTable(table: string) {
  const db = getSupabaseAdmin();
  const { count, status, error } = await db
    .from(table)
    .select("*", { count: "exact" })
    .limit(1);

  if (error || status >= 400) {
    return {
      exists: false,
      count: 0,
      error: error?.message ?? `HTTP ${status}`,
    };
  }
  return { exists: true, count: count ?? 0, error: null };
}

async function detectItemsSchema() {
  const db = getSupabaseAdmin();
  const modern = await db.from("items").select("id, title, reporter_id, occurred_on").limit(1);
  if (!modern.error) return "modern";
  const legacy = await db.from("items").select("id, name, contact_name, date").limit(1);
  if (!legacy.error) return "legacy-prototype";
  return `unknown (${modern.error.message})`;
}

async function main() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  const service = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  console.log("── Supabase Connection Check ──────────────────────");
  console.log(`NEXT_PUBLIC_SUPABASE_URL:      ${url ? url : "MISSING"}`);
  console.log(`NEXT_PUBLIC_SUPABASE_ANON_KEY: ${anon ? "SET" : "MISSING"}`);
  console.log(`SUPABASE_SERVICE_ROLE_KEY:     ${service ? "SET" : "MISSING"}`);
  console.log(`SUPABASE_STORAGE_BUCKET:       ${STORAGE_BUCKET}`);

  if (!isSupabaseConfigured()) {
    console.error("\n✗ Supabase is not configured yet. Add the variables above to .env.local.");
    process.exit(1);
  }

  const db = getSupabaseAdmin();

  console.log("\n── Tables ─────────────────────────────────────────");
  for (const table of ["users", "sessions", "items", "items_legacy", "claims", "flags", "audit_log"]) {
    const res = await checkTable(table);
    if (res.exists) {
      console.log(`  ✓ ${table.padEnd(14)} (${res.count} rows)`);
    } else if (table === "items_legacy") {
      console.log(`  · ${table.padEnd(14)} not present (expected if no legacy migration needed)`);
    } else {
      console.log(`  ✗ ${table.padEnd(14)} missing — ${res.error}`);
    }
  }

  const itemsCheck = await checkTable("items");
  if (itemsCheck.exists) {
    const schemaKind = await detectItemsSchema();
    console.log(`\n  items schema detected: ${schemaKind}`);
    if (schemaKind === "legacy-prototype") {
      console.warn(
        "  ⚠ Existing `items` table uses the legacy prototype schema (" +
          `${itemsCheck.count} rows). Running supabase/migrations/001_initial_schema.sql will safely rename it to \`items_legacy\` without losing rows.`,
      );
    }
  }

  console.log("\n── Views & RPCs ───────────────────────────────────");
  for (const view of [
    "items_with_reporter",
    "claims_with_people",
    "flags_with_people",
    "audit_log_with_actor",
    "login_sessions_view",
    "login_history_view",
    "user_uploads_view",
    "user_activity_summary",
  ]) {
    const res = await checkTable(view);
    console.log(`  ${res.exists ? "✓" : "✗"} view ${view}${res.error ? ` — ${res.error}` : ""}`);
  }

  const statsRes = await db.rpc("get_platform_stats");
  console.log(
    `  ${statsRes.error ? "✗" : "✓"} rpc get_platform_stats${statsRes.error ? ` — ${statsRes.error.message}` : ""}`,
  );
  const tabRes = await db.rpc("get_tab_counts");
  console.log(
    `  ${tabRes.error ? "✗" : "✓"} rpc get_tab_counts${tabRes.error ? ` — ${tabRes.error.message}` : ""}`,
  );
  const usersRes = await db.rpc("get_admin_users");
  console.log(
    `  ${usersRes.error ? "✗" : "✓"} rpc get_admin_users${usersRes.error ? ` — ${usersRes.error.message}` : ""}`,
  );

  console.log("\n── Storage Buckets ────────────────────────────────");
  const { data: buckets, error: bucketErr } = await db.storage.listBuckets();
  if (bucketErr) {
    console.log(`  ✗ Failed to list buckets: ${bucketErr.message}`);
  } else {
    const names = (buckets ?? []).map((b) => `${b.name} (${b.public ? "public" : "private"})`);
    console.log(`  Buckets found: ${names.length ? names.join(", ") : "none"}`);
    const hasTarget = (buckets ?? []).some(
      (b) => b.name === STORAGE_BUCKET || b.id === STORAGE_BUCKET,
    );
    console.log(`  ${hasTarget ? "✓" : "✗"} target bucket "${STORAGE_BUCKET}"`);
  }
  console.log("───────────────────────────────────────────────────\n");
}

main().catch((err) => {
  console.error("Check failed:", err);
  process.exit(1);
});
