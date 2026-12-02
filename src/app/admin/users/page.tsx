import Link from "next/link";
import { Icon } from "@/components/Icon";
import { SubmitButton, ConfirmButton } from "@/components/Buttons";
import { EmptyState } from "@/components/ui";
import { setUserRoleAction, setUserStatusAction } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { adminUsers } from "@/lib/items";
import { formatDate, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const q = params.q ?? "";
  const users = await adminUsers(q);

  return (
    <>
      <div className="dash-head" style={{ padding: "0 0 20px" }}>
        <div>
          <span className="eyebrow">Accounts</span>
          <h1 className="admin-title" style={{ marginTop: 8 }}>
            Students &amp; staff
          </h1>
          <p className="admin-sub">
            {users.length} {users.length === 1 ? "account" : "accounts"}. Suspending an account signs
            the user out immediately and blocks sign-in.
          </p>
        </div>
      </div>

      <form className="filter-panel" method="get" action="/admin/users">
        <div className="filter-grid" style={{ gridTemplateColumns: "1.6fr auto" }}>
          <div className="field">
            <label className="label" htmlFor="user-q">
              Search by name or email
            </label>
            <input
              id="user-q"
              className="input"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="e.g. ananya or name@college.edu"
            />
          </div>
          <div className="field">
            <span className="label">&nbsp;</span>
            <button type="submit" className="btn btn-primary">
              <Icon name="search" size={15} /> Search
            </button>
          </div>
        </div>
      </form>

      <div style={{ marginTop: 18 }}>
        {users.length === 0 ? (
          <EmptyState icon="users" title="No accounts match">
            Try a different name or email address.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 860 }}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Role</th>
                  <th>Reports</th>
                  <th>Joined</th>
                  <th>Last sign-in</th>
                  <th className="right">Access</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = user.id === admin.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="cell-title">{user.name}</div>
                        <div className="cell-sub">
                          {user.email}
                          {user.department ? ` · ${user.department}` : ""}
                        </div>
                        {user.status === "suspended" ? (
                          <span className="chip chip-danger" style={{ marginTop: 4 }}>
                            Suspended
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <span className={`chip ${user.role === "admin" ? "chip-found" : "chip-neutral"}`}>
                          {user.role}
                        </span>
                      </td>
                      <td>
                        <div>
                          {user.report_count === 0 ? (
                            <span className="muted">0</span>
                          ) : (
                            <>
                              <span className="small" style={{ color: "var(--ink)" }}>
                                {user.lost_count} lost · {user.found_count} found
                              </span>
                              <div className="stack" style={{ gap: 3, marginTop: 4 }}>
                                {user.items.slice(0, 3).map((item) => (
                                  <Link
                                    key={item.id}
                                    href={`/items/${item.id}`}
                                    className="cell-sub"
                                    style={{ textDecoration: "underline" }}
                                  >
                                    {item.type}: {item.title}
                                    {item.has_photo ? " (photo)" : ""}
                                  </Link>
                                ))}
                                {user.items.length > 3 ? (
                                  <span className="cell-sub">
                                    +{user.items.length - 3} more
                                  </span>
                                ) : null}
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="nowrap">{formatDate(user.created_at)}</td>
                      <td className="nowrap">
                        <div>{user.last_login_at ? timeAgo(user.last_login_at) : "—"}</div>
                        {user.active_sessions > 0 ? (
                          <span className="chip chip-good" style={{ marginTop: 4 }}>
                            Signed in
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                          {isSelf ? (
                            <span className="tag-note">Your account</span>
                          ) : (
                            <>
                              <form action={setUserStatusAction}>
                                <input type="hidden" name="userId" value={user.id} />
                                <input
                                  type="hidden"
                                  name="status"
                                  value={user.status === "active" ? "suspended" : "active"}
                                />
                                {user.status === "active" ? (
                                  <ConfirmButton
                                    className="btn btn-danger-outline btn-sm"
                                    confirmMessage={`Suspend ${user.name}? They will be signed out immediately.`}
                                  >
                                    Suspend
                                  </ConfirmButton>
                                ) : (
                                  <SubmitButton className="btn btn-outline btn-sm" pendingText="…">
                                    Reinstate
                                  </SubmitButton>
                                )}
                              </form>
                              <form action={setUserRoleAction}>
                                <input type="hidden" name="userId" value={user.id} />
                                <input
                                  type="hidden"
                                  name="role"
                                  value={user.role === "admin" ? "student" : "admin"}
                                />
                                <SubmitButton
                                  className="btn btn-ghost btn-sm"
                                  pendingText="…"
                                  confirmMessage={
                                    user.role === "admin"
                                      ? `Remove admin access from ${user.name}?`
                                      : `Give ${user.name} full admin access?`
                                  }
                                >
                                  {user.role === "admin" ? "Make student" : "Make admin"}
                                </SubmitButton>
                              </form>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="hint" style={{ marginTop: 14 }}>
        Admin accounts can moderate every report, review claims, and manage other accounts. Grant the
        role sparingly and review the audit log regularly.
      </p>
    </>
  );
}
