import { EmptyState } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { auditEntries } from "@/lib/items";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  await requireAdmin();
  const entries = await auditEntries(150);

  return (
    <>
      <div className="dash-head" style={{ padding: "0 0 20px" }}>
        <div>
          <span className="eyebrow">Accountability</span>
          <h1 className="admin-title" style={{ marginTop: 8 }}>
            Audit log
          </h1>
          <p className="admin-sub">
            The last 150 actions across the registry. Entries are append-only and cannot be edited.
          </p>
        </div>
      </div>

      {entries.length === 0 ? (
        <EmptyState icon="clock" title="No activity yet">
          Sign-ins, reports and moderation decisions will appear here.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table" style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th>When</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="nowrap">{timeAgo(entry.created_at)}</td>
                  <td>
                    <div>{entry.actor_name ?? "System"}</div>
                    {entry.actor_email ? (
                      <div className="cell-sub">{entry.actor_email}</div>
                    ) : null}
                  </td>
                  <td>
                    <span className="mono" style={{ fontSize: 11.5 }}>
                      {entry.action}
                    </span>
                  </td>
                  <td className="mono" style={{ fontSize: 11.5 }}>
                    {entry.target_type ? `${entry.target_type}:${entry.target_id.slice(0, 8)}` : "—"}
                  </td>
                  <td style={{ maxWidth: 340 }}>{entry.meta || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
