import Link from "next/link";
import { ClaimChip, StatusChip } from "@/components/Badges";
import { SubmitButton } from "@/components/Buttons";
import { EmptyState } from "@/components/ui";
import { reviewClaimAction } from "@/app/actions/claims";
import { requireAdmin } from "@/lib/auth";
import { allClaims, pendingClaims } from "@/lib/items";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminClaimsPage() {
  await requireAdmin();
  const [pending, all] = await Promise.all([pendingClaims(60), allClaims(40)]);
  const recent = all.filter((claim) => claim.status !== "pending");

  return (
    <>
      <div className="dash-head" style={{ padding: "0 0 20px" }}>
        <div>
          <span className="eyebrow">Ownership</span>
          <h1 className="admin-title" style={{ marginTop: 8 }}>
            Claims
          </h1>
          <p className="admin-sub">
            Verify that the claimant knows something only the owner would. Approving a claim releases
            contact details and declines every other pending claim on that item.
          </p>
        </div>
      </div>

      <div className="section-head" style={{ marginBottom: 14 }}>
        <div>
          <h2 className="section-title">Awaiting verification</h2>
          <p className="section-sub">{pending.length} open claims</p>
        </div>
      </div>

      {pending.length === 0 ? (
        <EmptyState icon="shield" title="No claims waiting">
          Claims submitted by students will appear here for verification.
        </EmptyState>
      ) : (
        <div className="panel divide">
          {pending.map((claim) => (
            <div key={claim.id} className="panel-body">
              <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
                <div>
                  <strong style={{ color: "var(--ink)" }}>{claim.item_title}</strong>
                  <div className="cell-sub">
                    Claimed by {claim.claimant_name} · {claim.claimant_email}
                    {claim.claimant_phone ? ` · ${claim.claimant_phone}` : ""}
                  </div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <Link href={`/items/${claim.item_id}`} className="btn btn-ghost btn-sm">
                    View item
                  </Link>
                  <span className="tag-note">{timeAgo(claim.created_at)}</span>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                  marginTop: 12,
                }}
                className="claim-grid"
              >
                <div>
                  <span className="tag-note">Message</span>
                  <p className="small" style={{ marginTop: 3 }}>
                    {claim.message}
                  </p>
                </div>
                <div
                  style={{
                    border: "1px dashed var(--line-strong)",
                    borderRadius: 6,
                    padding: "9px 11px",
                  }}
                >
                  <span className="tag-note">Private proof</span>
                  <p className="small" style={{ marginTop: 3, color: "var(--ink)" }}>
                    {claim.proof}
                  </p>
                </div>
              </div>

              <div className="row" style={{ marginTop: 12, justifyContent: "flex-end" }}>
                <form action={reviewClaimAction} className="mini-form">
                  <input type="hidden" name="claimId" value={claim.id} />
                  <input type="hidden" name="decision" value="approve" />
                  <input
                    className="mini-note"
                    name="note"
                    placeholder="Verification note"
                    maxLength={300}
                  />
                  <SubmitButton
                    className="btn btn-primary btn-sm"
                    pendingText="Approving…"
                    confirmMessage="Approve this claim? Contact details will be released to both parties."
                  >
                    Approve claim
                  </SubmitButton>
                </form>
                <form action={reviewClaimAction} className="mini-form">
                  <input type="hidden" name="claimId" value={claim.id} />
                  <input type="hidden" name="decision" value="reject" />
                  <input
                    className="mini-note"
                    name="note"
                    placeholder="Reason for declining"
                    maxLength={300}
                  />
                  <SubmitButton className="btn btn-danger-outline btn-sm" pendingText="…">
                    Decline
                  </SubmitButton>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="section-head" style={{ margin: "32px 0 14px" }}>
        <div>
          <h2 className="section-title">Recently reviewed</h2>
          <p className="section-sub">The last 40 decisions.</p>
        </div>
      </div>

      {recent.length === 0 ? (
        <p className="hint">No reviewed claims yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Claimant</th>
                <th>Decision</th>
                <th>Reviewed</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((claim) => (
                <tr key={claim.id}>
                  <td>
                    <Link href={`/items/${claim.item_id}`} className="cell-title">
                      {claim.item_title}
                    </Link>
                    <div className="cell-sub">
                      <StatusChip status={claim.item_status} />
                    </div>
                  </td>
                  <td>{claim.claimant_name}</td>
                  <td>
                    <ClaimChip status={claim.status} />
                  </td>
                  <td className="nowrap">{timeAgo(claim.reviewed_at ?? claim.created_at)}</td>
                  <td style={{ maxWidth: 320 }}>{claim.review_note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
