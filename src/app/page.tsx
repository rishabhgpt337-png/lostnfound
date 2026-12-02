import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ItemCard } from "@/components/ItemCard";
import { StatusChip, TypeChip } from "@/components/Badges";
import { EmptyState } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { platformStats, recentPublicItems } from "@/lib/items";
import { formatDate, plural } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, stats, recent] = await Promise.all([
    getCurrentUser(),
    Promise.resolve(platformStats()),
    Promise.resolve(recentPublicItems(6)),
  ]);

  const latest = recent.slice(0, 3);

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <span className="eyebrow">Campus registry · {new Date().getFullYear()}</span>
            <h1 className="hero-title">
              Lost something? <em>Start here.</em>
            </h1>
            <p className="hero-sub">
              A single, moderated record of everything misplaced and found on campus — classrooms,
              library, canteen and grounds. Post a report in under a minute, or search the registry
              before you retrace your steps.
            </p>
            <div className="hero-actions">
              <Link href="/report/lost" className="btn btn-primary btn-lg">
                <Icon name="plus" size={16} /> Report a lost item
              </Link>
              <Link href={user ? "/report/found" : "/items"} className="btn btn-outline btn-lg">
                {user ? "I found something" : "Browse the registry"}
                <Icon name="arrow-right" size={16} />
              </Link>
            </div>
            <div className="hero-note">
              <Icon name="shield" size={15} />
              Student accounts · Moderated listings · Contact details kept private
            </div>
          </div>

          <aside className="notice-panel" aria-label="Latest notices">
            <div className="notice-head">
              <h2>Latest notices</h2>
              <Link href="/items" className="btn-link">
                View all
              </Link>
            </div>
            {latest.length === 0 ? (
              <div style={{ padding: "28px 18px", textAlign: "center" }}>
                <p className="small muted">No live reports yet. The registry is ready for its first entry.</p>
              </div>
            ) : (
              <ul className="notice-list">
                {latest.map((item) => (
                  <li key={item.id}>
                    <Link href={`/items/${item.id}`} className="notice-item">
                      <div className="notice-item-top">
                        <TypeChip type={item.type} />
                        {item.status !== "active" ? <StatusChip status={item.status} /> : null}
                        <span className="notice-meta" style={{ marginLeft: "auto" }}>
                          {formatDate(item.occurred_on)}
                        </span>
                      </div>
                      <div className="notice-title">{item.title}</div>
                      <div className="notice-meta">
                        <Icon name="pin" size={13} /> {item.location}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="notice-foot">
              <span>
                <strong>{stats.recovered}</strong> {stats.recovered === 1 ? "item" : "items"} returned
                so far
              </span>
              <Link href="/items?tab=Recovered" className="link-quiet">
                See recovered
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <div className="wrap">
        <div className="statband">
          <div className="statband-item">
            <div className="statband-value">{stats.liveLost}</div>
            <div className="statband-label">Open lost reports</div>
          </div>
          <div className="statband-item">
            <div className="statband-value">{stats.liveFound}</div>
            <div className="statband-label">Items waiting to be claimed</div>
          </div>
          <div className="statband-item">
            <div className="statband-value">{stats.returnedThisMonth}</div>
            <div className="statband-label">Returned this month</div>
          </div>
          <div className="statband-item">
            <div className="statband-value">{stats.students}</div>
            <div className="statband-label">Registered students</div>
          </div>
        </div>
      </div>

      <section className="section" id="how-it-works">
        <div className="wrap">
          <div className="section-head">
            <div>
              <span className="eyebrow">How it works</span>
              <h2 className="section-title" style={{ marginTop: 10 }}>
                Three steps, no office visits
              </h2>
            </div>
            <Link href="/guidelines" className="btn btn-ghost btn-sm">
              Read the guidelines <Icon name="arrow-right" size={14} />
            </Link>
          </div>

          <div className="how-grid">
            <div className="step">
              <div className="step-num">01 — REPORT</div>
              <h3>Post what you lost or found</h3>
              <p>
                Add a photo, the place, and the date. Sign in with your college email so claims can be
                verified — nothing personal is shown publicly.
              </p>
            </div>
            <div className="step">
              <div className="step-num">02 — MATCH</div>
              <h3>Search before you give up</h3>
              <p>
                Filter by category, date and place. Found reports are listed with enough detail to
                recognise an item, but not enough to fake a claim.
              </p>
            </div>
            <div className="step">
              <div className="step-num">03 — CLAIM</div>
              <h3>Verify, meet, close the loop</h3>
              <p>
                Submit a claim with one detail only the owner would know. Once it is approved, contact
                details are exchanged and the item is marked recovered.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <div>
              <span className="eyebrow">Recently listed</span>
              <h2 className="section-title" style={{ marginTop: 10 }}>
                New on the registry
              </h2>
              <p className="section-sub">
                {recent.length > 0
                  ? `${plural(recent.length, "live report")} shown — browse everything, or search for your item.`
                  : "Nothing posted yet. Reports appear here once a moderator approves them."}
              </p>
            </div>
            <Link href="/items" className="btn btn-outline btn-sm">
              Browse all items <Icon name="arrow-right" size={14} />
            </Link>
          </div>

          {recent.length === 0 ? (
            <EmptyState
              icon="inbox"
              title="The registry is empty"
              action={{ href: "/report/found", label: "Post the first report" }}
            >
              If you have found something on campus, logging it here is the fastest way to return it.
            </EmptyState>
          ) : (
            <div className="grid-items">
              {recent.slice(0, 3).map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
