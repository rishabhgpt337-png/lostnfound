import { queryAll, queryOne } from "./db";
import { staleAfterDays } from "./constants";
import type {
  AdminUserRow,
  AuditRow,
  ClaimWithPeople,
  FlagWithPeople,
  ItemStatus,
  ItemType,
  ItemWithReporter,
  UserRow,
} from "./types";

const PUBLIC_STATUSES = `('active','claimed','recovered')`;

const ITEM_SELECT = `
  SELECT i.*,
         u.name AS reporter_name,
         u.department AS reporter_department,
         (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id AND c.status = 'pending') AS claim_count,
         (SELECT COUNT(*) FROM flags f WHERE f.item_id = i.id AND f.status = 'open') AS flag_count
    FROM items i
    JOIN users u ON u.id = i.reporter_id
`;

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

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function isIsoDate(value: string | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function listItems(filters: ItemFilters): ItemList {
  const page = Math.max(1, Math.min(9999, filters.page ?? 1));
  const perPage = Math.max(1, Math.min(48, filters.perPage ?? 12));
  const where: string[] = [];
  const params: (string | number)[] = [];

  const tab: Tab = filters.tab ?? "All";

  if (tab === "Recovered") {
    where.push(`i.status = 'recovered'`);
  } else if (tab === "Lost" || tab === "Found") {
    where.push(`i.status IN ('active','claimed')`);
    where.push(`i.type = ?`);
    params.push(tab);
  } else {
    where.push(`i.status IN ${PUBLIC_STATUSES}`);
  }

  const q = (filters.q ?? "").trim().slice(0, 100);
  if (q) {
    const like = `%${escapeLike(q)}%`;
    where.push(`(i.title LIKE ? ESCAPE '\\' OR i.description LIKE ? ESCAPE '\\'
                 OR i.location LIKE ? ESCAPE '\\' OR i.category LIKE ? ESCAPE '\\')`);
    params.push(like, like, like, like);
  }

  if (filters.category && filters.category !== "All") {
    where.push(`i.category = ?`);
    params.push(filters.category);
  }
  if (isIsoDate(filters.from)) {
    where.push(`i.occurred_on >= ?`);
    params.push(filters.from);
  }
  if (isIsoDate(filters.to)) {
    where.push(`i.occurred_on <= ?`);
    params.push(filters.to);
  }

  const whereSql = `WHERE ${where.join(" AND ")}`;
  const sort =
    filters.sort === "oldest"
      ? "i.occurred_on ASC, i.created_at ASC"
      : filters.sort === "recent"
        ? "i.created_at DESC"
        : "i.occurred_on DESC, i.created_at DESC";

  const total = queryOne<{ n: number }>(
    `SELECT COUNT(*) AS n FROM items i ${whereSql}`,
    params,
  )?.n ?? 0;

  const items = queryAll<ItemWithReporter>(
    `${ITEM_SELECT} ${whereSql} ORDER BY ${sort} LIMIT ? OFFSET ?`,
    [...params, perPage, (page - 1) * perPage],
  );

  return {
    items,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export function tabCounts(filters: Omit<ItemFilters, "tab" | "page" | "perPage">): TabCounts {
  const where: string[] = [];
  const params: (string | number)[] = [];

  const q = (filters.q ?? "").trim().slice(0, 100);
  if (q) {
    const like = `%${escapeLike(q)}%`;
    where.push(`(i.title LIKE ? ESCAPE '\\' OR i.description LIKE ? ESCAPE '\\'
                 OR i.location LIKE ? ESCAPE '\\' OR i.category LIKE ? ESCAPE '\\')`);
    params.push(like, like, like, like);
  }
  if (filters.category && filters.category !== "All") {
    where.push(`i.category = ?`);
    params.push(filters.category);
  }
  if (isIsoDate(filters.from)) {
    where.push(`i.occurred_on >= ?`);
    params.push(filters.from);
  }
  if (isIsoDate(filters.to)) {
    where.push(`i.occurred_on <= ?`);
    params.push(filters.to);
  }

  const filterSql = where.length ? `AND ${where.join(" AND ")}` : "";
  const row = queryOne<{
    all_count: number;
    lost_count: number;
    found_count: number;
    recovered_count: number;
  }>(
    `SELECT
       SUM(CASE WHEN i.status IN ${PUBLIC_STATUSES} THEN 1 ELSE 0 END) AS all_count,
       SUM(CASE WHEN i.type = 'Lost' AND i.status IN ('active','claimed') THEN 1 ELSE 0 END) AS lost_count,
       SUM(CASE WHEN i.type = 'Found' AND i.status IN ('active','claimed') THEN 1 ELSE 0 END) AS found_count,
       SUM(CASE WHEN i.status = 'recovered' THEN 1 ELSE 0 END) AS recovered_count
     FROM items i
     WHERE 1 = 1 ${filterSql}`,
    params,
  );

  return {
    all: row?.all_count ?? 0,
    lost: row?.lost_count ?? 0,
    found: row?.found_count ?? 0,
    recovered: row?.recovered_count ?? 0,
  };
}

export function findItem(id: string): ItemWithReporter | null {
  return queryOne<ItemWithReporter>(`${ITEM_SELECT} WHERE i.id = ?`, [id]);
}

export function findVisibleItem(id: string): ItemWithReporter | null {
  return queryOne<ItemWithReporter>(
    `${ITEM_SELECT} WHERE i.id = ? AND i.status IN ${PUBLIC_STATUSES}`,
    [id],
  );
}

export function findItemForOwner(id: string, userId: string, isAdmin: boolean): ItemWithReporter | null {
  if (isAdmin) return findItem(id);
  return queryOne<ItemWithReporter>(`${ITEM_SELECT} WHERE i.id = ? AND i.reporter_id = ?`, [
    id,
    userId,
  ]);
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

export function platformStats(): PlatformStats {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const row = queryOne<Record<string, number>>(
    `SELECT
      (SELECT COUNT(*) FROM items WHERE type = 'Lost' AND status IN ('active','claimed')) AS liveLost,
      (SELECT COUNT(*) FROM items WHERE type = 'Found' AND status IN ('active','claimed')) AS liveFound,
      (SELECT COUNT(*) FROM items WHERE status = 'recovered') AS recovered,
      (SELECT COUNT(*) FROM items WHERE status = 'pending') AS pending,
      (SELECT COUNT(*) FROM claims WHERE status = 'pending') AS openClaims,
      (SELECT COUNT(*) FROM flags WHERE status = 'open') AS openFlags,
      (SELECT COUNT(*) FROM users WHERE role = 'student' AND status = 'active') AS students,
      (SELECT COUNT(*) FROM items) AS totalReports,
      (SELECT COUNT(*) FROM items WHERE status = 'recovered' AND recovered_at >= ?) AS returnedThisMonth`,
    [monthStart.toISOString()],
  ) ?? {};

  return {
    liveLost: Number(row.liveLost ?? 0),
    liveFound: Number(row.liveFound ?? 0),
    recovered: Number(row.recovered ?? 0),
    pending: Number(row.pending ?? 0),
    openClaims: Number(row.openClaims ?? 0),
    openFlags: Number(row.openFlags ?? 0),
    students: Number(row.students ?? 0),
    totalReports: Number(row.totalReports ?? 0),
    returnedThisMonth: Number(row.returnedThisMonth ?? 0),
  };
}

export function recentPublicItems(limit = 4): ItemWithReporter[] {
  return queryAll<ItemWithReporter>(
    `${ITEM_SELECT} WHERE i.status = 'active' ORDER BY i.created_at DESC LIMIT ?`,
    [limit],
  );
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

export function findPossibleDuplicates(
  type: ItemType,
  title: string,
  category: string,
): ItemWithReporter[] {
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const candidates = queryAll<ItemWithReporter>(
    `${ITEM_SELECT}
      WHERE i.type = ? AND i.category = ? AND i.created_at >= ?
        AND i.status IN ('pending','active','claimed')
      ORDER BY i.created_at DESC LIMIT 60`,
    [type, category, since],
  );
  return candidates
    .map((item) => ({ item, score: similarity(title, item.title) }))
    .filter((entry) => entry.score >= 0.6)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.item);
}

/* ------------------------------------------------------------------ claims */

export function claimsForItem(itemId: string): ClaimWithPeople[] {
  return queryAll<ClaimWithPeople>(
    `SELECT c.*, u.name AS claimant_name, u.email AS claimant_email, u.phone AS claimant_phone,
            i.title AS item_title, i.type AS item_type, i.status AS item_status
       FROM claims c
       JOIN users u ON u.id = c.claimant_id
       JOIN items i ON i.id = c.item_id
      WHERE c.item_id = ?
      ORDER BY CASE c.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
               c.created_at DESC`,
    [itemId],
  );
}

export function myClaimOnItem(itemId: string, userId: string): ClaimWithPeople | null {
  return queryOne<ClaimWithPeople>(
    `SELECT c.*, u.name AS claimant_name, u.email AS claimant_email, u.phone AS claimant_phone,
            i.title AS item_title, i.type AS item_type, i.status AS item_status
       FROM claims c
       JOIN users u ON u.id = c.claimant_id
       JOIN items i ON i.id = c.item_id
      WHERE c.item_id = ? AND c.claimant_id = ?
      ORDER BY c.created_at DESC LIMIT 1`,
    [itemId, userId],
  );
}

export function claimsByUser(userId: string): ClaimWithPeople[] {
  return queryAll<ClaimWithPeople>(
    `SELECT c.*, u.name AS claimant_name, u.email AS claimant_email, u.phone AS claimant_phone,
            i.title AS item_title, i.type AS item_type, i.status AS item_status
       FROM claims c
       JOIN users u ON u.id = c.claimant_id
       JOIN items i ON i.id = c.item_id
      WHERE c.claimant_id = ?
      ORDER BY c.created_at DESC`,
    [userId],
  );
}

export function pendingClaims(limit = 50): ClaimWithPeople[] {
  return queryAll<ClaimWithPeople>(
    `SELECT c.*, u.name AS claimant_name, u.email AS claimant_email, u.phone AS claimant_phone,
            i.title AS item_title, i.type AS item_type, i.status AS item_status
       FROM claims c
       JOIN users u ON u.id = c.claimant_id
       JOIN items i ON i.id = c.item_id
      WHERE c.status = 'pending'
      ORDER BY c.created_at ASC LIMIT ?`,
    [limit],
  );
}

export function claimById(id: string): ClaimWithPeople | null {
  return queryOne<ClaimWithPeople>(
    `SELECT c.*, u.name AS claimant_name, u.email AS claimant_email, u.phone AS claimant_phone,
            i.title AS item_title, i.type AS item_type, i.status AS item_status
       FROM claims c
       JOIN users u ON u.id = c.claimant_id
       JOIN items i ON i.id = c.item_id
      WHERE c.id = ?`,
    [id],
  );
}

export interface ContactDetails {
  name: string;
  email: string;
  phone: string;
  department: string;
}

export function contactFor(userId: string): ContactDetails | null {
  const row = queryOne<Pick<UserRow, "name" | "email" | "phone" | "department">>(
    "SELECT name, email, phone, department FROM users WHERE id = ?",
    [userId],
  );
  return row
    ? { name: row.name, email: row.email, phone: row.phone, department: row.department }
    : null;
}

/* -------------------------------------------------------------- owner view */

export interface OwnerReport extends ItemWithReporter {
  approved_claim_id: string | null;
}

export function itemsByUser(userId: string): OwnerReport[] {
  return queryAll<OwnerReport>(
    `${ITEM_SELECT.replace(
      "u.department AS reporter_department,",
      `u.department AS reporter_department,
       (SELECT c.id FROM claims c WHERE c.item_id = i.id AND c.status = 'approved' LIMIT 1) AS approved_claim_id,`,
    )}
      WHERE i.reporter_id = ?
      ORDER BY i.created_at DESC`,
    [userId],
  );
}

export function staleCutoff(): string {
  return new Date(Date.now() - staleAfterDays() * 864e5).toISOString();
}

/* ------------------------------------------------------------------- admin */

export function adminItems(status: string, q?: string): ItemWithReporter[] {
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (status && status !== "all") {
    where.push(`i.status = ?`);
    params.push(status);
  }
  if (q && q.trim()) {
    const like = `%${escapeLike(q.trim().slice(0, 80))}%`;
    where.push(`(i.title LIKE ? ESCAPE '\\' OR i.location LIKE ? ESCAPE '\\')`);
    params.push(like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  return queryAll<ItemWithReporter>(
    `${ITEM_SELECT} ${whereSql}
      ORDER BY CASE i.status WHEN 'pending' THEN 0 ELSE 1 END, i.created_at DESC
      LIMIT 200`,
    params,
  );
}

export function adminFlags(): FlagWithPeople[] {
  return queryAll<FlagWithPeople>(
    `SELECT f.*, u.name AS reporter_name, i.title AS item_title
       FROM flags f
       JOIN users u ON u.id = f.reporter_id
       JOIN items i ON i.id = f.item_id
      WHERE f.status = 'open'
      ORDER BY f.created_at ASC
      LIMIT 100`,
  );
}

export function allClaims(limit = 100): ClaimWithPeople[] {
  return queryAll<ClaimWithPeople>(
    `SELECT c.*, u.name AS claimant_name, u.email AS claimant_email, u.phone AS claimant_phone,
            i.title AS item_title, i.type AS item_type, i.status AS item_status
       FROM claims c
       JOIN users u ON u.id = c.claimant_id
       JOIN items i ON i.id = c.item_id
      ORDER BY CASE c.status WHEN 'pending' THEN 0 ELSE 1 END, c.created_at DESC
      LIMIT ?`,
    [limit],
  );
}

export function adminUsers(q?: string): AdminUserRow[] {
  const like = `%${escapeLike((q ?? "").trim().slice(0, 80))}%`;
  return queryAll<AdminUserRow>(
    `SELECT u.id, u.name, u.email, u.role, u.status, u.department, u.phone,
            u.created_at, u.last_login_at,
            (SELECT COUNT(*) FROM items i WHERE i.reporter_id = u.id) AS report_count
       FROM users u
      WHERE (? = '%%' OR u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\')
      ORDER BY CASE u.role WHEN 'admin' THEN 0 ELSE 1 END, u.created_at DESC
      LIMIT 200`,
    [like, like, like],
  );
}

export function auditEntries(limit = 100): AuditRow[] {
  return queryAll<AuditRow>(
    `SELECT a.id, a.actor_id, u.name AS actor_name, a.action, a.target_type,
            a.target_id, a.meta, a.created_at
       FROM audit_log a
       LEFT JOIN users u ON u.id = a.actor_id
      ORDER BY a.id DESC LIMIT ?`,
    [limit],
  );
}

export function statusLabelTone(status: ItemStatus): "neutral" | "warn" | "good" | "muted" {
  if (status === "active") return "good";
  if (status === "pending") return "warn";
  if (status === "recovered") return "neutral";
  return "muted";
}
