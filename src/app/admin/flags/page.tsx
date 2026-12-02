import Link from "next/link";
import { SubmitButton } from "@/components/Buttons";
import { EmptyState } from "@/components/ui";
import { moderateItemAction, resolveFlagAction } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { adminFlags } from "@/lib/items";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminFlagsPage() {
  await requireAdmin();
  const flags = await adminFlags();

  return (
    <>
      <div className="dash-head" style={{ padding: "0 0 20px" }}>
        <div>
          <span className="eyebrow">Trust &amp; safety</span>
          <h1 className="admin-title" style={{ marginTop: 8 }}>
            Flagged listings
          </h1>
          <p className="admin-sub">
            Listings reported by students. Resolve a flag when the concern is dealt with, or dismiss it
            if the listing is fine.
          </p>
        </div>
      </div>

      {flags.length === 0 ? (
        <EmptyState icon="check" title="Nothing flagged">
          When a student reports a listing, it will appear here with the reason and their note.
        </EmptyState>
      ) : (
        <div className="panel divide">
          {flags.map((flag) => (
            <div key={flag.id} className="panel-body">
              <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
                <div>
                  <Link href={`/items/${flag.item_id}`} className="cell-title">
                    {flag.item_title}
                  </Link>
                  <div className="cell-sub">
                    Reported by {flag.reporter_name} · {timeAgo(flag.created_at)}
                  </div>
                </div>
                <span className="chip chip-warn">{flag.reason}</span>
              </div>

              {flag.note ? (
                <p className="small" style={{ marginTop: 10 }}>
                  “{flag.note}”
                </p>
              ) : null}

              <div className="row" style={{ marginTop: 12, justifyContent: "flex-end" }}>
                <Link href={`/admin/items?status=active&q=`} className="btn btn-ghost btn-sm">
                  Moderation queue
                </Link>
                <form action={resolveFlagAction}>
                  <input type="hidden" name="flagId" value={flag.id} />
                  <input type="hidden" name="decision" value="dismiss" />
                  <SubmitButton className="btn btn-outline btn-sm" pendingText="…">
                    Dismiss
                  </SubmitButton>
                </form>
                <form action={resolveFlagAction}>
                  <input type="hidden" name="flagId" value={flag.id} />
                  <input type="hidden" name="decision" value="resolve" />
                  <SubmitButton className="btn btn-primary btn-sm" pendingText="…">
                    Mark resolved
                  </SubmitButton>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head">
          <h2>Taking down a listing</h2>
        </div>
        <div className="panel-body">
          <p className="small muted">
            To remove a listing, open the Reports queue, filter to its status, and use{" "}
            <strong>Reject</strong> (with a reason) or <strong>Archive</strong>. Rejecting a pending or
            live listing hides it from students immediately and deletes its photo.
          </p>
          <form action={moderateItemAction} style={{ display: "none" }}>
            <input type="hidden" name="action" value="archive" />
          </form>
        </div>
      </div>
    </>
  );
}
