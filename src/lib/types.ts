export type Role = "student" | "admin";
export type UserStatus = "active" | "suspended";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  status: UserStatus;
  department: string;
  phone: string;
  created_at: string;
  last_login_at: string | null;
  failed_attempts: number;
  locked_until: string | null;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  phone: string;
  createdAt: string;
}

export type ItemType = "Lost" | "Found";
export type ItemStatus =
  | "pending"
  | "active"
  | "rejected"
  | "claimed"
  | "recovered"
  | "archived";

export interface ItemRow {
  id: string;
  type: ItemType;
  title: string;
  category: string;
  description: string;
  secret_detail: string;
  location: string;
  occurred_on: string;
  status: ItemStatus;
  reporter_id: string;
  image_path: string;
  moderation_note: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  claimed_by: string | null;
  created_at: string;
  updated_at: string;
  recovered_at: string | null;
}

export interface ItemWithReporter extends ItemRow {
  reporter_name: string;
  reporter_department: string;
  claim_count: number;
  flag_count: number;
}

export interface ClaimRow {
  id: string;
  item_id: string;
  claimant_id: string;
  message: string;
  proof: string;
  status: "pending" | "approved" | "rejected" | "withdrawn";
  review_note: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ClaimWithPeople extends ClaimRow {
  claimant_name: string;
  claimant_email: string;
  claimant_phone: string;
  item_title: string;
  item_type: ItemType;
  item_status: ItemStatus;
}

export interface FlagRow {
  id: string;
  item_id: string;
  reporter_id: string;
  reason: string;
  note: string;
  status: "open" | "resolved" | "dismissed";
  created_at: string;
  resolved_by: string | null;
  resolved_at: string | null;
}

export interface FlagWithPeople extends FlagRow {
  reporter_name: string;
  item_title: string;
}

export interface UserUploadedItemSummary {
  id: string;
  type: ItemType;
  title: string;
  status: ItemStatus;
  has_photo: boolean;
  created_at: string;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  department: string;
  phone: string;
  created_at: string;
  last_login_at: string | null;
  report_count: number;
  active_sessions: number;
  lost_count: number;
  found_count: number;
  items: UserUploadedItemSummary[];
}

export interface AuditRow {
  id: number;
  actor_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string;
  meta: string;
  created_at: string;
}
