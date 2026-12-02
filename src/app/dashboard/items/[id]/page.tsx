import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { ClaimChip, StatusChip, StatusExplainer, TypeChip } from "@/components/Badges";
import { ConfirmButton, SubmitButton } from "@/components/Buttons";
import { Alert } from "@/components/ui";
import { markRecoveredAction, deleteOwnReportAction } from "@/app/actions/items";
import { reviewClaimAction } from "@/app/actions/claims";
import { requireUser } from "@/lib/auth";
import { formatDate, imageUrl, publicName, timeAgo } from "@/lib/format";
import { claimsForItem, findItemForOwner } from "@/lib/items";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Manage report",
  robots: { index: false, follow: false },
};

export default async function ManageReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/items/${id}`);
  const item = await findItemForOwner(id, user.id, user.role === "admin");
  if (!item) notFound();

  const claims = await claimsForItem(item.id);
  const pendingClaims = claims.filter((claim) => claim.status === "pending");
  const isOwner = item.reporter_id === user.id;
  const canReview = isOwner || user.role === "admin";

  return (
    <div className="wrap">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/dashboard">Dashboard</Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--ink)" }}>Manage report</span>
      </nav>

      <div className="dash-head" style={{ paddingTop: 24 }}>
        <div>
          <div className="row" style={{ marginBottom: 10 }}>
            <TypeChip type={item.type} />
            <StatusChip status={item.status} />
            {item.status === "pending" ? (
              <span className="chip chip-warn">Awaiting moderator</span>
            ) : null}
          </div>
          <h1 className="page-title" style={{ fontSize: "clamp(1.8rem, 3.4vw, 2.4rem)" }}>
            {item.title}
          </h1>
          <p className="page-sub">
            {item.location} · {item.type === "Lost" ? "Lost" : "Found"} on{" "}
            {formatDate(item.occurred_on)} · listed {timeAgo(item.created_at)}
          </p>
          <div style={{ marginTop: 10 }}>
            <StatusExplainer status={item.status} />
          </div>
        </div>
        <div className="row">
          <Link href={`/items/${item.id}`} className="btn btn-outline btn-sm">
            <Icon name="eye" size={15} /> Public view
          </Link>
          {["active", "claimed"].includes(item.status) ? (
            <form action={markRecoveredAction}>
              <input type="hidden" name="itemId" value={item.id} />
              <ConfirmButton
                className="btn btn-primary btn-sm"
                confirmMessage="Mark this item as recovered? This closes the report for everyone."
              >
                <Icon name="check" size={15} /> Mark recovered
              </ConfirmButton>
            </form>
          ) : null}
        </div>
      </div>

      {item.moderation_note ? (
        <div style={{ marginBottom: 20 }}>
          <Alert tone={item.status === "rejected" ? "error" : "info"}>
            <strong>Moderator note:</strong> {item.moderation_note}
          </Alert>
        </div>
      ) : null}

      <div className="detail-grid" style={{ paddingTop: 0 }}>
        <div className="stack">
          <div className="panel">
            <div className="panel-head">
              <h2>Report details</h2>
              <span className="tag-note">Ref {item.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <div className="panel-body">
              {item.image_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl(item.image_path)}
                  alt={item.title}
                  style={{
                    width: "100%",
                    aspectRatio: "16/9",
                    objectFit: "cover",
                    borderRadius: 7,
                    border: "1px solid var(--line)",
                    marginBottom: 16,
                  }}
                />
              ) : null}
              <p style={{ whiteSpace: "pre-line", color: "var(--ink-2)" }}>{item.description}</p>
              <dl style={{ margin: "18px 0 0" }}>
                <div className="kv">
                  <dt>Category</dt>
                  <dd>{item.category}</dd>
                </div>
                <div className="kv">
                  <dt>Private detail</dt>
                  <dd>{item.secret_detail || <span className="muted">Not provided</span>}</dd>
                </div>
                <div className="kv">
                  <dt>Location</dt>
                  <dd>{item.location}</dd>
                </div>
                <div className="kv">
                  <dt>Date</dt>
                  <dd>{formatDate(item.occurred_on)}</dd>
                </div>
              </dl>
            </div>
          </div>

          {["pending", "rejected"].includes(item.status) ? (
            <div className="panel">
              <div className="panel-head">
                <h2>Withdraw this report</h2>
              </div>
              <div className="panel-body">
                <p className="hint" style={{ marginBottom: 12 }}>
                  If you no longer need this listing — for example you found the item yourself — you
                  can remove it. This cannot be undone.
                </p>
                <form action={deleteOwnReportAction}>
                  <input type="hidden" name="itemId" value={item.id} />
                  <ConfirmButton
                    className="btn btn-danger-outline btn-sm"
                    confirmMessage="Withdraw and delete this report permanently?"
                  >
                    Withdraw report
                  </ConfirmButton>
                </form>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="detail-side">
          <div className="panel">
            <div className="panel-head">
              <h2>Ownership claims</h2>
              <span className="chip chip-neutral">{claims.length}</span>
            </div>
            <div className="panel-body" style={{ display: "grid", gap: 14 }}>
              {claims.length === 0 ? (
                <p className="hint">
                  No claims yet. When someone claims this item, their message and private proof will
                  appear here for review.
                </p>
              ) : null}

              {claims.map((claim) => (
                <div
                  key={claim.id}
                  style={{
                    border: "1px solid var(--line)",
                    borderRadius: 7,
                    padding: 13,
                    background: "var(--surface-2)",
                  }}
                >
                  <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                    <strong style={{ fontSize: 13.5, color: "var(--ink)" }}>
                      {publicName(claim.claimant_name)}
                    </strong>
                    <ClaimChip status={claim.status} />
                  </div>
                  <p style={{ fontSize: 13, color: "var(--ink-2)" }}>{claim.message}</p>
                  <div
                    style={{
                      marginTop: 10,
                      padding: "8px 10px",
                      border: "1px dashed var(--line-strong)",
                      borderRadius: 6,
                      fontSize: 12.5,
                    }}
                  >
                    <span className="tag-note">Private proof</span>
                    <div style={{ marginTop: 2, color: "var(--ink)" }}>{claim.proof}</div>
                  </div>

                  {claim.status === "pending" && canReview ? (
                    <div className="stack" style={{ marginTop: 12 }}>
                      <div className="row" style={{ gap: 6 }}>
                        <Icon name="phone" size={13} />
                        <span className="small">Contact: {claim.claimant_email}</span>
                      </div>
                      {claim.claimant_phone ? (
                        <div className="row" style={{ gap: 6 }}>
                          <Icon name="phone" size={13} />
                          <span className="small">{claim.claimant_phone}</span>
                        </div>
                      ) : null}
                      <form action={reviewClaimAction} className="mini-form">
                        <input type="hidden" name="claimId" value={claim.id} />
                        <input type="hidden" name="decision" value="approve" />
                        <input
                          className="mini-note"
                          name="note"
                          placeholder="Note (optional)"
                          maxLength={300}
                        />
                        <SubmitButton
                          className="btn btn-primary btn-sm"
                          pendingText="Approving…"
                          confirmMessage="Approve this claim and release contact details to both sides?"
                        >
                          Approve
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
                        <SubmitButton
                          className="btn btn-danger-outline btn-sm"
                          pendingText="Declining…"
                        >
                          Decline
                        </SubmitButton>
                      </form>
                    </div>
                  ) : null}

                  {claim.review_note ? (
                    <p className="hint" style={{ marginTop: 8 }}>
                      Note: {claim.review_note}
                    </p>
                  ) : null}
                  <p className="hint" style={{ marginTop: 8 }}>
                    Submitted {timeAgo(claim.created_at)}
                  </p>
                </div>
              ))}

              {pendingClaims.length > 1 ? (
                <Alert tone="warn">
                  Approving one claim automatically declines the others on this item.
                </Alert>
              ) : null}
            </div>
          </div>

          <div className="privacy-note">
            <Icon name="shield" size={15} />
            <span>
              Only the reporter and moderators can see claim proofs. Share contact details only with
              the claimant you approve.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
