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
    platformStats(),
    recentPublicItems(6),
  ]);

  const latest = recent.slice(0, 3);

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <h1 className="hero-title">
              Lost something? <span style={{ color: "var(--accent)" }}>Start here.</span>
            </h1>
            <p className="hero-sub">
              The campus registry for misplaced and found belongings. Search live listings in
              seconds, post a report without sharing your phone number publicly, and claim what is
              yours with verified proof.
            </p>

            <form className="hero-search" action="/items" method="get" role="search">
              <div className="hero-search-input-wrap">
                <Icon name="search" size={16} />
                <input
                  className="input"
                  type="search"
                  name="q"
                  aria-label="Search lost and found items"
                  placeholder="Search wallet, bottle, calculator, library…"
                />
              </div>
              <button type="submit" className="btn btn-ink btn-lg">
                Search
              </button>
            </form>

            <div className="hero-actions">
              <Link href="/report/lost" className="btn btn-primary btn-lg">
                <Icon name="plus" size={16} /> Report a lost item
              </Link>
              <Link href="/report/found" className="btn btn-outline btn-lg">
                I found something
              </Link>
              <Link href="/items" className="btn btn-ghost btn-lg">
                Browse all <Icon name="arrow-right" size={15} />
              </Link>
            </div>

            <div className="hero-note">
              <Icon name="shield" size={15} />
              Moderated by student services · Contact details shared only after claim approval
            </div>
          </div>

          <aside className="notice-panel" aria-label="Live campus ledger">
            <div className="notice-head">
              <div className="notice-head-title">
                <span className="ledger-eyelet" aria-hidden="true" />
                <h2>Live campus ledger</h2>
              </div>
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
                        <span className="notice-meta" style={{ marginLeft: "auto", marginTop: 0 }}>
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
                to owners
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
            <div className="statband-label">Found items waiting</div>
          </div>
          <div className="statband-item">
            <div className="statband-value">{stats.recovered}</div>
            <div className="statband-label">Returned to owners</div>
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
              <h2 className="section-title">How items get back to their owners</h2>
              <p className="section-sub">
                Three clear steps — no noticeboard clutter and no public phone numbers.
              </p>
            </div>
            <Link href="/guidelines" className="btn btn-outline btn-sm">
              Read guidelines <Icon name="arrow-right" size={14} />
            </Link>
          </div>

          <div className="how-grid">
            <div className="step">
              <div className="step-tag">
                <Icon name="plus" size={14} /> Report
              </div>
              <h3>Log what you lost or found</h3>
              <p>
                Add a photo, where it happened, and one private identifying detail. Moderators
                check every entry before it appears publicly.
              </p>
            </div>
            <div className="step">
              <div className="step-tag">
                <Icon name="search" size={14} /> Search
              </div>
              <h3>Filter by place, type, and date</h3>
              <p>
                Browse open reports across classrooms, labs, library, and canteen without having
                to visit the student office first.
              </p>
            </div>
            <div className="step">
              <div className="step-tag">
                <Icon name="shield" size={14} /> Verify &amp; collect
              </div>
              <h3>Confirm ownership safely</h3>
              <p>
                Submit a claim with proof only the owner knows. Once approved, contact details are
                shared so you can meet on campus.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <div>
              <h2 className="section-title">New on the registry</h2>
              <p className="section-sub">
                {recent.length > 0
                  ? `${plural(recent.length, "live report")} — open any item to view details or submit a claim.`
                  : "Nothing posted yet. Reports appear here once approved."}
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
              action={{ href: user ? "/report/found" : "/items", label: "Post the first report" }}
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
