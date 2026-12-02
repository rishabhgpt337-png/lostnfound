import Link from "next/link";
import { Icon } from "@/components/Icon";
import { StatusChip, TypeChip } from "@/components/Badges";
import { ConfirmButton, SubmitButton } from "@/components/Buttons";
import { EmptyState } from "@/components/ui";
import { moderateItemAction } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { adminItems } from "@/lib/items";
import { imageUrl, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUSES = ["pending", "active", "claimed", "recovered", "rejected", "archived", "all"];

export default async function AdminItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const status = STATUSES.includes(params.status ?? "") ? (params.status as string) : "pending";
  const q = params.q ?? "";
  const items = await adminItems(status, q);

  return (
    <>
      <div className="dash-head" style={{ padding: "0 0 20px" }}>
        <div>
          <span className="eyebrow">Moderation</span>
          <h1 className="admin-title" style={{ marginTop: 8 }}>
            Reports
          </h1>
          <p className="admin-sub">
            Approve, reject or archive reports. Rejected listings are hidden immediately.
          </p>
        </div>
      </div>

      <form className="filter-panel" method="get" action="/admin/items">
        <div className="filter-grid" style={{ gridTemplateColumns: "1.4fr 1fr auto" }}>
          <div className="field">
            <label className="label" htmlFor="admin-q">
              Search title or location
            </label>
            <input
              id="admin-q"
              className="input"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="e.g. wallet, library"
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="admin-status">
              Status
            </label>
            <select
              id="admin-status"
              className="select"
              name="status"
              defaultValue={status}
            >
              {STATUSES.map((entry) => (
                <option key={entry} value={entry}>
                  {entry === "all" ? "All statuses" : entry.charAt(0).toUpperCase() + entry.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="label">&nbsp;</span>
            <button type="submit" className="btn btn-primary">
              <Icon name="search" size={15} /> Filter
            </button>
          </div>
        </div>
      </form>

      <div style={{ marginTop: 18 }}>
        {items.length === 0 ? (
          <EmptyState icon="check" title={`No ${status === "all" ? "" : status + " "}reports`}>
            Nothing to show for this filter. Try another status or clear the search.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 920 }}>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Type</th>
                  <th>Reported by</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th className="right">Decision</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                        {item.image_path ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            className="thumb"
                            src={imageUrl(item.image_path)}
                            alt=""
                          />
                        ) : (
                          <span
                            className="thumb"
                            style={{ display: "grid", placeItems: "center", color: "var(--faint)" }}
                          >
                            <Icon name="tag" size={16} />
                          </span>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <Link href={`/items/${item.id}`} className="cell-title">
                            {item.title}
                          </Link>
                          <div className="cell-sub">
                            {item.category} · {item.location}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <TypeChip type={item.type} />
                    </td>
                    <td>
                      {item.reporter_name}
                      <div className="cell-sub">{item.reporter_department || "—"}</div>
                    </td>
                    <td>
                      <StatusChip status={item.status} />
                      {item.claim_count > 0 ? (
                        <div className="cell-sub">{item.claim_count} claim(s)</div>
                      ) : null}
                    </td>
                    <td className="nowrap">{timeAgo(item.created_at)}</td>
                    <td>
                      <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                        <Link href={`/items/${item.id}`} className="btn btn-ghost btn-sm">
                          View
                        </Link>

                        {["pending", "rejected"].includes(item.status) ? (
                          <form action={moderateItemAction}>
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="action" value="approve" />
                            <SubmitButton
                              className="btn btn-primary btn-sm"
                              pendingText="…"
                            >
                              Approve
                            </SubmitButton>
                          </form>
                        ) : null}

                        {["pending", "active"].includes(item.status) ? (
                          <form action={moderateItemAction} className="mini-form">
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="action" value="reject" />
                            <input
                              className="mini-note"
                              name="note"
                              placeholder="Reason"
                              maxLength={300}
                            />
                            <SubmitButton
                              className="btn btn-danger-outline btn-sm"
                              pendingText="…"
                            >
                              Reject
                            </SubmitButton>
                          </form>
                        ) : null}

                        {["active", "claimed", "recovered"].includes(item.status) ? (
                          <form action={moderateItemAction}>
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="action" value="archive" />
                            <SubmitButton className="btn btn-outline btn-sm" pendingText="…">
                              Archive
                            </SubmitButton>
                          </form>
                        ) : null}

                        {["pending", "rejected", "archived"].includes(item.status) ? (
                          <form action={moderateItemAction}>
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="action" value="delete" />
                            <ConfirmButton
                              className="btn btn-ghost btn-sm"
                              confirmMessage="Permanently delete this report and its photo?"
                            >
                              Delete
                            </ConfirmButton>
                          </form>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="hint" style={{ marginTop: 14 }}>
        Every decision is recorded in the audit log with your account and an optional note.
      </p>
    </>
  );
}
