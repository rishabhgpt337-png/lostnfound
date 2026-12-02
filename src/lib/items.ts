import { getSupabaseAdmin, postgrestIlikePattern } from "./db";
import { staleAfterDays } from "./constants";
import type {
  AdminUserRow,
  AuditRow,
  ClaimWithPeople,
  FlagWithPeople,
  ItemStatus,
  ItemType,
  ItemWithReporter,
} from "./types";

const PUBLIC_STATUSES = ["active", "claimed", "recovered"] as const;

export type Tab = "All" | "Lost" | "Found" | "Recovered";

export interface ItemFilters {
  q?: string;
  tab?: Tab;
  category?: string;
  from?: string;
  to?: string;
  page?: number;
  perPage?: number;
  sort?: "newest" | "oldest" | "recent";
}

export interface ItemList {
  items: ItemWithReporter[];
  total: number;
  page: number;
  pages: number;
}

export interface TabCounts {
  all: number;
  lost: number;
  found: number;
  recovered: number;
}

function isIsoDate(value: string | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function searchOrFilter(q: string): string {
  const pattern = postgrestIlikePattern(q);
  return [
    `title.ilike.${pattern}`,
    `description.ilike.${pattern}`,
    `location.ilike.${pattern}`,
    `category.ilike.${pattern}`,
  ].join(",");
}

export async function listItems(filters: ItemFilters): Promise<ItemList> {
  const page = Math.max(1, Math.min(9999, filters.page ?? 1));
  const perPage = Math.max(1, Math.min(48, filters.perPage ?? 12));
  const tab: Tab = filters.tab ?? "All";

  let query = getSupabaseAdmin()
    .from("items_with_reporter")
    .select("*", { count: "exact" });

  if (tab === "Recovered") {
    query = query.eq("status", "recovered");
  } else if (tab === "Lost" || tab === "Found") {
    query = query.in("status", ["active", "claimed"]).eq("type", tab);
  } else {
    query = query.in("status", [...PUBLIC_STATUSES]);
  }

  const q = (filters.q ?? "").trim().slice(0, 100);
  if (q) {
    query = query.or(searchOrFilter(q));
  }
  if (filters.category && filters.category !== "All") {
    query = query.eq("category", filters.category);
  }
  if (isIsoDate(filters.from)) {
    query = query.gte("occurred_on", filters.from);
  }
  if (isIsoDate(filters.to)) {
    query = query.lte("occurred_on", filters.to);
  }

  if (filters.sort === "oldest") {
    query = query
      .order("occurred_on", { ascending: true })
      .order("created_at", { ascending: true });
  } else if (filters.sort === "recent") {
    query = query.order("created_at", { ascending: false });
  } else {
    query = query
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false });
  }

  const fromIdx = (page - 1) * perPage;
  const toIdx = fromIdx + perPage - 1;
  const { data, count, error } = await query.range(fromIdx, toIdx);
  if (error) {
    throw new Error(`Failed to list items: ${error.message}`);
  }

  const total = count ?? 0;
  return {
    items: (data ?? []) as ItemWithReporter[],
    total,
    page,
    pages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function tabCounts(
  filters: Omit<ItemFilters, "tab" | "page" | "perPage">,
): Promise<TabCounts> {
  const { data, error } = await getSupabaseAdmin().rpc("get_tab_counts", {
    p_q: (filters.q ?? "").trim().slice(0, 100) || null,
    p_category: filters.category && filters.category !== "All" ? filters.category : null,
    p_from: isIsoDate(filters.from) ? filters.from : null,
    p_to: isIsoDate(filters.to) ? filters.to : null,
  });

  if (error) {
    throw new Error(`Failed to fetch tab counts: ${error.message}`);
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        all_count?: number;
        lost_count?: number;
        found_count?: number;
        recovered_count?: number;
      }
    | undefined;

  return {
    all: Number(row?.all_count ?? 0),
    lost: Number(row?.lost_count ?? 0),
    found: Number(row?.found_count ?? 0),
    recovered: Number(row?.recovered_count ?? 0),
  };
}

export async function findItem(id: string): Promise<ItemWithReporter | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("items_with_reporter")
    .select("*")
    .eq("id", id)
    .maybeSingle<ItemWithReporter>();

  if (error) {
    throw new Error(`Failed to load item: ${error.message}`);
  }
  return data ?? null;
}

export async function findVisibleItem(id: string): Promise<ItemWithReporter | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("items_with_reporter")
    .select("*")
    .eq("id", id)
    .in("status", [...PUBLIC_STATUSES])
    .maybeSingle<ItemWithReporter>();

  if (error) {
    throw new Error(`Failed to load visible item: ${error.message}`);
  }
  return data ?? null;
}

export async function findItemForOwner(
  id: string,
  userId: string,
  isAdmin: boolean,
): Promise<ItemWithReporter | null> {
  if (isAdmin) return findItem(id);
  const { data, error } = await getSupabaseAdmin()
    .from("items_with_reporter")
    .select("*")
    .eq("id", id)
    .eq("reporter_id", userId)
    .maybeSingle<ItemWithReporter>();

  if (error) {
    throw new Error(`Failed to load owner item: ${error.message}`);
  }
  return data ?? null;
}

export interface PlatformStats {
  liveLost: number;
  liveFound: number;
  recovered: number;
  pending: number;
  openClaims: number;
  openFlags: number;
  students: number;
  totalReports: number;
  returnedThisMonth: number;
}

export async function platformStats(): Promise<PlatformStats> {
  const { data, error } = await getSupabaseAdmin().rpc("get_platform_stats");
  if (error) {
    throw new Error(`Failed to load platform stats: ${error.message}`);
  }
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, number> | undefined;

  return {
    liveLost: Number(row?.live_lost ?? 0),
    liveFound: Number(row?.live_found ?? 0),
    recovered: Number(row?.recovered ?? 0),
    pending: Number(row?.pending ?? 0),
    openClaims: Number(row?.open_claims ?? 0),
    openFlags: Number(row?.open_flags ?? 0),
    students: Number(row?.students ?? 0),
    totalReports: Number(row?.total_reports ?? 0),
    returnedThisMonth: Number(row?.returned_this_month ?? 0),
  };
}

export async function recentPublicItems(limit = 4): Promise<ItemWithReporter[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("items_with_reporter")
    .select("*")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load recent items: ${error.message}`);
  }
  return (data ?? []) as ItemWithReporter[];
}

/* -------------------------------------------------------------- duplicates */

function titleTokens(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2),
  );
}

function similarity(a: string, b: string): number {
  const setA = titleTokens(a);
  const setB = titleTokens(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const word of setA) if (setB.has(word)) shared += 1;
  return shared / Math.min(setA.size, setB.size);
}

export async function findPossibleDuplicates(
  type: ItemType,
  title: string,
  category: string,
): Promise<ItemWithReporter[]> {
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const { data, error } = await getSupabaseAdmin()
    .from("items_with_reporter")
    .select("*")
    .eq("type", type)
    .eq("category", category)
    .gte("created_at", since)
    .in("status", ["pending", "active", "claimed"])
    .order("created_at", { ascending: false })
    .limit(60);

  if (error) {
    throw new Error(`Failed to check duplicate reports: ${error.message}`);
  }

  const candidates = (data ?? []) as ItemWithReporter[];
  return candidates
    .map((item) => ({ item, score: similarity(title, item.title) }))
    .filter((entry) => entry.score >= 0.6)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.item);
}

/* ------------------------------------------------------------------ claims */

function claimStatusRank(status: ClaimWithPeople["status"]): number {
  if (status === "pending") return 0;
  if (status === "approved") return 1;
  return 2;
}

export async function claimsForItem(itemId: string): Promise<ClaimWithPeople[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("claims_with_people")
    .select("*")
    .eq("item_id", itemId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load claims for item: ${error.message}`);
  }
  const rows = (data ?? []) as ClaimWithPeople[];
  return rows.sort((a, b) => claimStatusRank(a.status) - claimStatusRank(b.status));
}

export async function myClaimOnItem(
  itemId: string,
  userId: string,
): Promise<ClaimWithPeople | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("claims_with_people")
    .select("*")
    .eq("item_id", itemId)
    .eq("claimant_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ClaimWithPeople>();

  if (error) {
    throw new Error(`Failed to load user claim: ${error.message}`);
  }
  return data ?? null;
}

export async function claimsByUser(userId: string): Promise<ClaimWithPeople[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("claims_with_people")
    .select("*")
    .eq("claimant_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load claims by user: ${error.message}`);
  }
  return (data ?? []) as ClaimWithPeople[];
}

export async function pendingClaims(limit = 50): Promise<ClaimWithPeople[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("claims_with_people")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load pending claims: ${error.message}`);
  }
  return (data ?? []) as ClaimWithPeople[];
}

export async function claimById(id: string): Promise<ClaimWithPeople | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("claims_with_people")
    .select("*")
    .eq("id", id)
    .maybeSingle<ClaimWithPeople>();

  if (error) {
    throw new Error(`Failed to load claim: ${error.message}`);
  }
  return data ?? null;
}

export interface ContactDetails {
  name: string;
  email: string;
  phone: string;
  department: string;
}

export async function contactFor(userId: string): Promise<ContactDetails | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("users")
    .select("name, email, phone, department")
    .eq("id", userId)
    .maybeSingle<ContactDetails>();

  if (error) {
    throw new Error(`Failed to load contact details: ${error.message}`);
  }
  return data ?? null;
}

/* -------------------------------------------------------------- owner view */

export interface OwnerReport extends ItemWithReporter {
  approved_claim_id: string | null;
}

export async function itemsByUser(userId: string): Promise<OwnerReport[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("items_with_reporter")
    .select("*")
    .eq("reporter_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load user reports: ${error.message}`);
  }
  return (data ?? []) as OwnerReport[];
}

export function staleCutoff(): string {
  return new Date(Date.now() - staleAfterDays() * 864e5).toISOString();
}

/* ------------------------------------------------------------------- admin */

export async function adminItems(status: string, q?: string): Promise<ItemWithReporter[]> {
  const db = getSupabaseAdmin();
  const trimmedQ = (q ?? "").trim().slice(0, 80);
  const pattern = trimmedQ ? postgrestIlikePattern(trimmedQ) : null;

  const buildQuery = () => {
    let query = db.from("items_with_reporter").select("*");
    if (pattern) {
      query = query.or(`title.ilike.${pattern},location.ilike.${pattern}`);
    }
    return query.order("created_at", { ascending: false });
  };

  if (status && status !== "all") {
    const { data, error } = await buildQuery().eq("status", status).limit(200);
    if (error) {
      throw new Error(`Failed to load admin items: ${error.message}`);
    }
    return (data ?? []) as ItemWithReporter[];
  }

  const [pendingRes, restRes] = await Promise.all([
    buildQuery().eq("status", "pending").limit(200),
    buildQuery().neq("status", "pending").limit(200),
  ]);

  if (pendingRes.error) {
    throw new Error(`Failed to load pending admin items: ${pendingRes.error.message}`);
  }
  if (restRes.error) {
    throw new Error(`Failed to load admin items: ${restRes.error.message}`);
  }

  return [
    ...((pendingRes.data ?? []) as ItemWithReporter[]),
    ...((restRes.data ?? []) as ItemWithReporter[]),
  ].slice(0, 200);
}

export async function adminFlags(): Promise<FlagWithPeople[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("flags_with_people")
    .select("*")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    throw new Error(`Failed to load flagged listings: ${error.message}`);
  }
  return (data ?? []) as FlagWithPeople[];
}

export async function allClaims(limit = 100): Promise<ClaimWithPeople[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("claims_with_people")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load claims: ${error.message}`);
  }
  const rows = (data ?? []) as ClaimWithPeople[];
  return rows.sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1));
}

export async function adminUsers(q?: string): Promise<AdminUserRow[]> {
  const db = getSupabaseAdmin();
  const { data, error } = await db.rpc("get_admin_users", {
    p_q: (q ?? "").trim().slice(0, 80) || null,
  });

  if (error) {
    throw new Error(`Failed to load users: ${error.message}`);
  }

  const baseUsers = (data ?? []) as Omit<
    AdminUserRow,
    "active_sessions" | "lost_count" | "found_count" | "items"
  >[];
  if (baseUsers.length === 0) return [];

  const userIds = baseUsers.map((u) => u.id);
  const now = new Date().toISOString();

  const [sessionsRes, itemsRes] = await Promise.all([
    db
      .from("sessions")
      .select("user_id")
      .in("user_id", userIds)
      .gt("expires_at", now),
    db
      .from("items")
      .select("id, type, title, status, image_path, reporter_id, created_at")
      .in("reporter_id", userIds)
      .order("created_at", { ascending: false }),
  ]);

  const sessionCounts = new Map<string, number>();
  for (const row of (sessionsRes.data ?? []) as { user_id: string }[]) {
    sessionCounts.set(row.user_id, (sessionCounts.get(row.user_id) ?? 0) + 1);
  }

  const itemsByReporter = new Map<string, AdminUserRow["items"]>();
  for (const row of (itemsRes.data ?? []) as {
    id: string;
    type: ItemType;
    title: string;
    status: ItemStatus;
    image_path: string;
    reporter_id: string;
    created_at: string;
  }[]) {
    const list = itemsByReporter.get(row.reporter_id) ?? [];
    list.push({
      id: row.id,
      type: row.type,
      title: row.title,
      status: row.status,
      has_photo: Boolean(row.image_path),
      created_at: row.created_at,
    });
    itemsByReporter.set(row.reporter_id, list);
  }

  return baseUsers.map((row) => {
    const userItems = itemsByReporter.get(row.id) ?? [];
    return {
      ...row,
      report_count: Number(row.report_count ?? 0),
      active_sessions: sessionCounts.get(row.id) ?? 0,
      lost_count: userItems.filter((item) => item.type === "Lost").length,
      found_count: userItems.filter((item) => item.type === "Found").length,
      items: userItems,
    };
  });
}

export async function auditEntries(limit = 100): Promise<AuditRow[]> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("audit_log_with_actor")
    .select("*")
    .order("id", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load audit log: ${error.message}`);
  }

  const rows = (data ?? []) as Omit<AuditRow, "actor_email">[];
  const actorIds = Array.from(
    new Set(rows.map((r) => r.actor_id).filter((id): id is string => Boolean(id))),
  );

  const emailMap = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: users } = await db
      .from("users")
      .select("id, email")
      .in("id", actorIds);
    for (const u of (users ?? []) as { id: string; email: string }[]) {
      emailMap.set(u.id, u.email);
    }
  }

  return rows.map((row) => ({
    ...row,
    actor_email: row.actor_id ? (emailMap.get(row.actor_id) ?? null) : null,
  }));
}

export function statusLabelTone(status: ItemStatus): "neutral" | "warn" | "good" | "muted" {
  if (status === "active") return "good";
  if (status === "pending") return "warn";
  if (status === "recovered") return "neutral";
  return "muted";
}
