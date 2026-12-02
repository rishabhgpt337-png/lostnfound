import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ClaimChip, StatusChip, TypeChip } from "@/components/Badges";
import { Alert, EmptyState, StatCard } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { staleAfterDays } from "@/lib/constants";
import { isStale, plural, timeAgo } from "@/lib/format";
import { claimsByUser, itemsByUser } from "@/lib/items";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your dashboard",
  robots: { index: false, follow: false },
};

function nextStepLabel(status: string, claimCount: number): string {
  if (status === "pending") return "Waiting for moderator approval";
  if (status === "rejected") return "Declined by moderator — you can withdraw it";
  if (status === "claimed") return "Handover approved — mark recovered after meetup";
  if (status === "recovered") return "Returned and closed";
  if (status === "archived") return "Archived";
  if (claimCount > 0) return `Review ${claimCount} pending claim${claimCount === 1 ? "" : "s"}`;
  return "Live in registry — awaiting a match";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; withdrawn?: string }>;
}) {
  const user = await requireUser("/dashboard");
  const { error, withdrawn } = await searchParams;

  const [reports, claims] = await Promise.all([
    itemsByUser(user.id),
    claimsByUser(user.id),
  ]);

  const live = reports.filter((item) => item.status === "active" || item.status === "claimed").length;
  const pending = reports.filter((item) => item.status === "pending").length;
  const recovered = reports.filter((item) => item.status === "recovered").length;
  const openClaims = claims.filter((claim) => claim.status === "pending").length;
  const staleDays = staleAfterDays();

  return (
    <div className="wrap">
      <div className="dash-head">
        <div>
          <h1 className="page-title">{user.name.split(" ")[0]}&rsquo;s reports</h1>
          <p className="page-sub">
            Everything you have listed, and every claim you have made — in one place.
          </p>
        </div>
        <div className="row">
          <Link href="/dashboard/account" className="btn btn-outline btn-sm">
            <Icon name="user" size={15} /> Account
          </Link>
          <Link href="/report/lost" className="btn btn-primary btn-sm">
            <Icon name="plus" size={15} /> New report
          </Link>
        </div>
      </div>

      {error === "admin-only" ? (
        <div style={{ marginBottom: 20 }}>
          <Alert tone="error">
            The admin panel is restricted to authorised staff accounts. If you believe you need access,
            contact the student office.
          </Alert>
        </div>
      ) : null}
      {withdrawn === "1" ? (
        <div style={{ marginBottom: 20 }}>
          <Alert tone="success">The report was withdrawn and removed from the registry.</Alert>
        </div>
      ) : null}

      <div className="stat-grid">
        <StatCard label="Live reports" value={live} note="Visible to everyone" />
        <StatCard label="Awaiting review" value={pending} note="Checked by a moderator" />
        <StatCard label="Recovered" value={recovered} note="Closed successfully" />
        <StatCard label="Open claims" value={openClaims} note="Claims you have made" />
      </div>

      <nav className="tab-links" aria-label="Dashboard sections">
        <a href="#reports" className="tab-link is-active">
          My reports
        </a>
        <a href="#claims" className="tab-link">
          My claims
        </a>
        <Link href="/dashboard/account" className="tab-link">
          Account
        </Link>
      </nav>

      <section className="section" id="reports" style={{ padding: "28px 0 8px" }}>
        <div className="section-head" style={{ marginBottom: 16 }}>
          <div>
            <h2 className="section-title">My reports</h2>
            <p className="section-sub">
              {reports.length === 0
                ? "You have not posted anything yet."
                : `${plural(reports.length, "report")} in total — open one to review claims and close it out.`}
            </p>
          </div>
        </div>

        {reports.length === 0 ? (
          <EmptyState
            icon="inbox"
            title="Nothing listed yet"
            action={{ href: "/report/lost", label: "Post your first report" }}
          >
            Reported a missing item? List it here so finders can reach you.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Claims</th>
                  <th>Listed</th>
                  <th className="right">Manage</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link href={`/items/${item.id}`} className="cell-title">
                        {item.title}
                      </Link>
                      <div className="cell-sub">
                        {item.location}
                        {isStale(item.created_at, staleDays) &&
                        ["active", "claimed"].includes(item.status) ? (
                          <span className="chip chip-warn" style={{ marginLeft: 8 }}>
                            Stale
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      <TypeChip type={item.type} />
                    </td>
                    <td>
                      <StatusChip status={item.status} />
                      <div className="cell-sub">
                        {nextStepLabel(item.status, item.claim_count)}
                      </div>
                    </td>
                    <td>
                      {item.claim_count > 0 ? (
                        <span className="chip chip-warn">{item.claim_count} awaiting</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td className="nowrap">{timeAgo(item.created_at)}</td>
                    <td className="right">
                      <Link
                        href={`/dashboard/items/${item.id}`}
                        className="btn btn-outline btn-sm"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section" id="claims" style={{ padding: "28px 0 40px" }}>
        <div className="section-head" style={{ marginBottom: 16 }}>
          <div>
            <h2 className="section-title">My claims</h2>
            <p className="section-sub">
              Claims you have submitted on found items. Contact details appear here once approved.
            </p>
          </div>
        </div>

        {claims.length === 0 ? (
          <EmptyState
            icon="shield"
            title="No claims yet"
            action={{ href: "/items?tab=Found", label: "Browse found items" }}
          >
            Seen something that looks like yours? Open the listing and submit a claim.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Reviewer note</th>
                  <th className="right">View</th>
                </tr>
              </thead>
              <tbody>
                {claims.map((claim) => (
                  <tr key={claim.id}>
                    <td>
                      <Link href={`/items/${claim.item_id}`} className="cell-title">
                        {claim.item_title}
                      </Link>
                      <div className="cell-sub">
                        {claim.item_type} item · {claim.item_status}
                      </div>
                    </td>
                    <td>
                      <ClaimChip status={claim.status} />
                    </td>
                    <td className="nowrap">{timeAgo(claim.created_at)}</td>
                    <td style={{ maxWidth: 280 }}>
                      {claim.review_note ? claim.review_note : <span className="muted">—</span>}
                    </td>
                    <td className="right">
                      <Link href={`/items/${claim.item_id}`} className="btn btn-ghost btn-sm">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
