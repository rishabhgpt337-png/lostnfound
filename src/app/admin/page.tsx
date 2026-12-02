import Link from "next/link";
import { Icon } from "@/components/Icon";
import { StatusChip, TypeChip } from "@/components/Badges";
import { Alert, EmptyState, StatCard } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { adminFlags, auditEntries, pendingClaims, platformStats, adminItems } from "@/lib/items";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdmin();

  const [stats, pendingAll, claims, flagsAll, audit] = await Promise.all([
    platformStats(),
    adminItems("pending"),
    pendingClaims(5),
    adminFlags(),
    auditEntries(7),
  ]);
  const pending = pendingAll.slice(0, 6);
  const flags = flagsAll.slice(0, 4);

  return (
    <>
      <div className="dash-head" style={{ padding: "0 0 20px" }}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1 className="admin-title" style={{ marginTop: 8 }}>
            Platform overview
          </h1>
          <p className="admin-sub">
            Review new reports, verify claims, and keep the registry accurate.
          </p>
        </div>
        <Link href="/admin/items" className="btn btn-primary btn-sm">
          <Icon name="inbox" size={15} /> Open moderation queue
        </Link>
      </div>

      <div className="stat-grid">
        <StatCard
          label="Awaiting review"
          value={stats.pending}
          note={stats.pending > 0 ? "Reports need a decision" : "Queue is clear"}
        />
        <StatCard label="Open claims" value={stats.openClaims} note="Awaiting verification" />
        <StatCard label="Flagged listings" value={stats.openFlags} note="Reported by students" />
        <StatCard label="Registered students" value={stats.students} note="Active accounts" />
      </div>

      <div className="stat-grid" style={{ marginTop: 14 }}>
        <StatCard label="Live lost reports" value={stats.liveLost} />
        <StatCard label="Found items held" value={stats.liveFound} />
        <StatCard label="Recovered all time" value={stats.recovered} />
        <StatCard label="Total reports" value={stats.totalReports} />
      </div>

      <section className="admin-section">
        <div className="section-head" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="section-title">Moderation queue</h2>
            <p className="section-sub">Newest reports waiting to go live.</p>
          </div>
          <Link href="/admin/items" className="btn btn-ghost btn-sm">
            View all <Icon name="arrow-right" size={14} />
          </Link>
        </div>

        {pending.length === 0 ? (
          <EmptyState icon="check" title="Queue clear">
            There are no reports waiting for review. New submissions will appear here automatically.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Type</th>
                  <th>Reported by</th>
                  <th>Submitted</th>
                  <th className="right">Review</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="cell-title">{item.title}</span>
                      <div className="cell-sub">{item.location}</div>
                    </td>
                    <td>
                      <TypeChip type={item.type} />
                    </td>
                    <td>
                      {item.reporter_name}
                      <div className="cell-sub">{item.reporter_department || "—"}</div>
                    </td>
                    <td className="nowrap">{timeAgo(item.created_at)}</td>
                    <td className="right">
                      <Link href="/admin/items" className="btn btn-outline btn-sm">
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="detail-grid" style={{ padding: "28px 0 0", gap: 20, gridTemplateColumns: "1fr 1fr" }}>
        <div>
          <div className="section-head" style={{ marginBottom: 14 }}>
            <div>
              <h2 className="section-title">Claims to verify</h2>
              <p className="section-sub">Oldest first.</p>
            </div>
            <Link href="/admin/claims" className="btn btn-ghost btn-sm">
              All claims
            </Link>
          </div>
          {claims.length === 0 ? (
            <div className="panel">
              <div className="panel-body">
                <p className="hint">No pending claims. Ownership requests appear here.</p>
              </div>
            </div>
          ) : (
            <div className="panel divide">
              {claims.map((claim) => (
                <div key={claim.id} className="panel-body tight">
                  <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: 13.5, color: "var(--ink)" }}>
                      {claim.claimant_name}
                    </strong>
                    <span className="tag-note">{timeAgo(claim.created_at)}</span>
                  </div>
                  <p className="small" style={{ marginTop: 4 }}>
                    on <strong>{claim.item_title}</strong>
                  </p>
                  <p className="hint" style={{ marginTop: 4 }}>
                    {claim.proof}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="section-head" style={{ marginBottom: 14 }}>
            <div>
              <h2 className="section-title">Flags &amp; activity</h2>
              <p className="section-sub">Student reports and recent actions.</p>
            </div>
            <Link href="/admin/audit" className="btn btn-ghost btn-sm">
              Audit log
            </Link>
          </div>

          {flags.length > 0 ? (
            <div style={{ marginBottom: 14 }}>
              <Alert tone="warn">
                <Link href="/admin/flags" style={{ textDecoration: "underline" }}>
                  {flags.length} flagged {flags.length === 1 ? "listing" : "listings"}
                </Link>{" "}
                need a decision.
              </Alert>
            </div>
          ) : null}

          <div className="panel divide">
            {audit.length === 0 ? (
              <div className="panel-body">
                <p className="hint">No admin activity recorded yet.</p>
              </div>
            ) : (
              audit.map((entry) => (
                <div key={entry.id} className="panel-body tight">
                  <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                    <span className="small" style={{ color: "var(--ink)" }}>
                      {entry.action.replaceAll("_", " ").replaceAll(".", " · ")}
                    </span>
                    <span className="tag-note">{timeAgo(entry.created_at)}</span>
                  </div>
                  <div className="hint">
                    {entry.actor_name ?? "System"}
                    {entry.meta ? ` — ${entry.meta}` : ""}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <section className="admin-section">
        <div className="panel">
          <div className="panel-head">
            <h2>Moderation policy in one line</h2>
            <Icon name="shield" size={16} />
          </div>
          <div className="panel-body">
            <p className="small muted">
              Approve only listings that describe an item without exposing private information.
              Reject spam, duplicates, offensive content, and anything that identifies a person by ID
              number. Claims must include a specific, verifiable detail — when in doubt, ask the
              claimant to bring the item to the student office with proof of ownership.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
