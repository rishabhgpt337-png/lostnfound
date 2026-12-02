import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { StatusChip, TypeChip } from "@/components/Badges";
import { ClaimForm, FlagForm } from "@/components/ItemInteractions";
import { Alert } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, imageUrl, publicName, timeAgo } from "@/lib/format";
import { contactFor, findItem, myClaimOnItem } from "@/lib/items";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const item = await findItem(id);
  if (!item) return { title: "Item not found" };
  return {
    title: item.title,
    description: `${item.type} · ${item.category} · ${item.location}. ${item.description.slice(0, 120)}`,
    robots: item.status === "active" ? undefined : { index: false, follow: false },
  };
}

export default async function ItemDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { created } = await searchParams;
  const [item, user] = await Promise.all([findItem(id), getCurrentUser()]);
  if (!item) notFound();

  const isOwner = user?.id === item.reporter_id;
  const isAdmin = user?.role === "admin";

  const hidden = ["pending", "rejected", "archived"].includes(item.status);
  if (hidden && !isOwner && !isAdmin) notFound();

  const myClaim = user && !isOwner ? await myClaimOnItem(item.id, user.id) : null;
  const contactVisible =
    Boolean(user) &&
    ["claimed", "recovered"].includes(item.status) &&
    (isOwner || (user && item.claimed_by === user.id));

  const counterpartyId =
    user && item.claimed_by && user.id === item.claimed_by ? item.reporter_id : item.claimed_by;
  const contact = contactVisible && counterpartyId ? await contactFor(counterpartyId) : null;

  const showPrivateDetail = isOwner || isAdmin || (myClaim?.status === "approved");

  return (
    <div className="wrap">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/items">Registry</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/items?tab=${item.type}`}>{item.type}</Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--ink)" }}>{item.title}</span>
      </nav>

      <div className="detail-grid">
        <div className="detail-main">
          {created === "1" && item.status === "pending" ? (
            <div style={{ marginTop: 18 }}>
              <Alert tone="success">
                <strong>Report received.</strong> A moderator will check it shortly. You will see it
                switch to “Live” in your dashboard — usually within a few hours on college days.
              </Alert>
            </div>
          ) : null}
          {created === "1" && item.status === "active" ? (
            <div style={{ marginTop: 18 }}>
              <Alert tone="success">
                <strong>Your report is live.</strong> Anyone on campus can now see it in the registry.
              </Alert>
            </div>
          ) : null}

          <div className="detail-media" style={{ marginTop: 18 }}>
            {item.image_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl(item.image_path)} alt={item.title} />
            ) : (
              <div className="card-placeholder">
                <Icon name="tag" size={34} />
                <span>{item.category} · no photo provided</span>
              </div>
            )}
          </div>

          <div style={{ marginTop: 28 }}>
            <span className="eyebrow">{item.category}</span>
            <h1 className="detail-title">{item.title}</h1>
            <div className="row" style={{ marginTop: 12 }}>
              <TypeChip type={item.type} />
              <StatusChip status={item.status} />
              <span className="small muted">
                Ref <span className="mono">{item.id.slice(0, 8).toUpperCase()}</span>
              </span>
            </div>

            <p className="detail-desc">{item.description}</p>

            {showPrivateDetail && item.secret_detail ? (
              <div className="alert alert-info" style={{ marginTop: 20 }}>
                <Icon name="lock" size={16} />
                <div>
                  <strong>Private detail</strong> — never shown publicly. Use it to verify ownership
                  before handing the item over.
                  <div style={{ marginTop: 4, color: "var(--ink)" }}>{item.secret_detail}</div>
                </div>
              </div>
            ) : null}

            <div className="panel" style={{ marginTop: 28 }}>
              <div className="panel-head">
                <h2>Item details</h2>
                <span className="tag-note">Listing record</span>
              </div>
              <div className="panel-body tight">
                <dl style={{ margin: 0 }}>
                  <div className="kv">
                    <dt>Category</dt>
                    <dd>{item.category}</dd>
                  </div>
                  <div className="kv">
                    <dt>{item.type === "Lost" ? "Date lost" : "Date found"}</dt>
                    <dd>{formatDate(item.occurred_on)}</dd>
                  </div>
                  <div className="kv">
                    <dt>Location</dt>
                    <dd>{item.location}</dd>
                  </div>
                  <div className="kv">
                    <dt>Reported by</dt>
                    <dd>
                      {publicName(item.reporter_name)}
                      {item.reporter_department ? (
                        <span className="muted"> · {item.reporter_department}</span>
                      ) : null}
                    </dd>
                  </div>
                  <div className="kv">
                    <dt>Listed</dt>
                    <dd>
                      {timeAgo(item.created_at)}
                      <span className="muted"> · {formatDate(item.created_at)}</span>
                    </dd>
                  </div>
                  <div className="kv">
                    <dt>Status</dt>
                    <dd>
                      {item.status === "active"
                        ? "Open"
                        : item.status === "claimed"
                          ? "Claim approved — awaiting handover"
                          : item.status === "recovered"
                            ? `Recovered${item.recovered_at ? ` on ${formatDate(item.recovered_at)}` : ""}`
                            : item.status === "pending"
                              ? "Awaiting moderator review"
                              : item.status === "rejected"
                                ? "Rejected by a moderator"
                                : "Archived"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <aside className="detail-side">
          <div className="panel">
            <div className="panel-body">
              <div>
                <TypeChip type={item.type} />
                <h2 className="side-title">{item.title}</h2>
              </div>

              <ul className="meta-list">
                <li>
                  <Icon name="pin" size={15} />
                  <div>
                    <strong>Location</strong>
                    {item.location}
                  </div>
                </li>
                <li>
                  <Icon name="calendar" size={15} />
                  <div>
                    <strong>{item.type === "Lost" ? "Lost on" : "Found on"}</strong>
                    {formatDate(item.occurred_on)}
                  </div>
                </li>
                <li>
                  <Icon name="user" size={15} />
                  <div>
                    <strong>Reported by</strong>
                    {publicName(item.reporter_name)}
                  </div>
                </li>
                <li>
                  <Icon name="clock" size={15} />
                  <div>
                    <strong>Listed</strong>
                    {timeAgo(item.created_at)}
                  </div>
                </li>
              </ul>

              <hr className="rule" />

              {contact ? (
                <div className="contact-card">
                  <strong>Contact details released</strong>
                  <span>{contact.name}{contact.department ? ` · ${contact.department}` : ""}</span>
                  <a href={`mailto:${contact.email}`} className="row" style={{ gap: 6 }}>
                    <Icon name="mail" size={14} /> {contact.email}
                  </a>
                  {contact.phone ? (
                    <a href={`tel:${contact.phone}`} className="row" style={{ gap: 6 }}>
                      <Icon name="phone" size={14} /> {contact.phone}
                    </a>
                  ) : (
                    <span className="muted small">No phone number on file — use email.</span>
                  )}
                  <span className="hint">Arrange a handover in a public campus location.</span>
                </div>
              ) : null}

              {!user ? (
                <div className="stack">
                  <p className="small muted">
                    Sign in with your college account to claim this item or contact the person who
                    reported it.
                  </p>
                  <Link href={`/login?next=/items/${item.id}`} className="btn btn-primary btn-block">
                    Sign in to continue
                  </Link>
                </div>
              ) : isOwner ? (
                <div className="stack">
                  <div className="alert alert-info" style={{ fontSize: 12.5 }}>
                    <Icon name="user" size={15} />
                    <div>You posted this report.</div>
                  </div>
                  <Link
                    href={`/dashboard/items/${item.id}`}
                    className="btn btn-primary btn-block"
                  >
                    Manage report &amp; claims
                  </Link>
                  {item.status === "pending" ? (
                    <p className="hint">
                      It is awaiting moderator review. You will see it go live in your dashboard.
                    </p>
                  ) : null}
                </div>
              ) : myClaim ? (
                <div className="stack">
                  <Alert tone={myClaim.status === "approved" ? "success" : "info"}>
                    {myClaim.status === "approved"
                      ? "Your claim was approved. Contact details are shown above — please arrange a handover."
                      : myClaim.status === "rejected"
                        ? "Your claim was declined. If you believe this is a mistake, speak to the student office."
                        : "Your claim is awaiting review. You will see the outcome in your dashboard."}
                  </Alert>
                  <Link href="/dashboard#claims" className="btn btn-outline btn-block">
                    Track this claim
                  </Link>
                </div>
              ) : item.status === "active" && item.type === "Found" ? (
                <div className="stack">
                  <div>
                    <h3 style={{ fontSize: 16 }}>Is this yours?</h3>
                    <p className="hint" style={{ marginTop: 4 }}>
                      Submit a claim with one detail only the owner would know. The finder and a
                      moderator review every claim.
                    </p>
                  </div>
                  <ClaimForm itemId={item.id} />
                </div>
              ) : item.type === "Lost" && item.status === "active" ? (
                <div className="stack">
                  <p className="small muted">
                    Found this item? Post a separate found report so the owner can verify and claim it.
                  </p>
                  <Link href="/report/found" className="btn btn-primary btn-block">
                    I found this item
                  </Link>
                </div>
              ) : (
                <p className="small muted">
                  {item.status === "claimed"
                    ? "Ownership has been verified for this item. Claims are closed."
                    : item.status === "recovered"
                      ? "This item has already been returned to its owner."
                      : "This listing is not open for claims."}
                </p>
              )}

              <div className="privacy-note">
                <Icon name="shield" size={15} />
                <span>
                  Personal contact details are never shown on public listings. They are exchanged only
                  after a claim is approved.
                </span>
              </div>
            </div>
          </div>

          {user && !isOwner ? <FlagForm itemId={item.id} /> : null}
        </aside>
      </div>
    </div>
  );
}
