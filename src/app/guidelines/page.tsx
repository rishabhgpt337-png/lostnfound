import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = {
  title: "Claim & safety guidelines",
  description:
    "How to post a report, claim an item safely, and what the registry does with your data.",
};

export default function GuidelinesPage() {
  return (
    <div className="wrap-narrow" style={{ paddingTop: 44, paddingBottom: 24 }}>
      <span className="eyebrow">Registry handbook</span>
      <h1 className="page-title" style={{ marginTop: 12 }}>
        Claim &amp; safety guidelines
      </h1>
      <p className="page-sub">
        The registry only works if it is trustworthy. These are the rules every student, finder and
        moderator follows. They are short on purpose.
      </p>

      <div className="panel" style={{ marginTop: 32 }}>
        <div className="panel-body">
          <h2 style={{ fontSize: 22 }}>Posting a report</h2>
          <ul className="meta-list" style={{ marginTop: 16, gap: 14 }}>
            <li>
              <Icon name="check" size={16} />
              <div>
                <strong>Be specific, not revealing</strong>
                Describe colour, brand, condition and contents. Never post passwords, bank details,
                or a full ID or account number.
              </div>
            </li>
            <li>
              <Icon name="check" size={16} />
              <div>
                <strong>Use the private detail field</strong>
                Keep one identifying mark out of the public description so you can verify the right
                person before a handover.
              </div>
            </li>
            <li>
              <Icon name="check" size={16} />
              <div>
                <strong>Check for duplicates first</strong>
                If a similar report already exists, open it. One clear record is better than three
                partial ones.
              </div>
            </li>
            <li>
              <Icon name="check" size={16} />
              <div>
                <strong>Report once, then leave it</strong>
                Reports are reviewed by a moderator. Re-posting the same item every day slows
                moderation for everyone.
              </div>
            </li>
          </ul>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-body">
          <h2 style={{ fontSize: 22 }}>Claiming an item</h2>
          <p className="detail-desc" style={{ marginTop: 12 }}>
            Claims are accepted on found-item reports. You will be asked for a short message and one
            detail that only the owner would know. That detail is visible to the finder and a
            moderator — never to the public. When your claim is approved, contact details are
            exchanged and the item moves to <em>Claim approved</em>.
          </p>
          <div className="alert alert-warn" style={{ marginTop: 16 }}>
            <Icon name="alert" size={16} />
            <div>
              False claims are recorded against your account and can lead to suspension. If you are
              unsure whether an item is yours, contact the student office instead of claiming it.
            </div>
          </div>
          <p className="hint" style={{ marginTop: 14 }}>
            Arrange handovers in a public place on campus — the library desk, the security cabin, or
            the student office. Never send money to “release” an item; that is not how this registry
            works.
          </p>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20 }} id="privacy">
        <div className="panel-body">
          <h2 style={{ fontSize: 22 }}>Privacy and data</h2>
          <ul className="meta-list" style={{ marginTop: 16, gap: 14 }}>
            <li>
              <Icon name="shield" size={16} />
              <div>
                <strong>What is public</strong>
                The item title, description, category, location, date, status, photo, and your first
                name with a surname initial. Nothing else.
              </div>
            </li>
            <li>
              <Icon name="lock" size={16} />
              <div>
                <strong>What stays private</strong>
                Your email address, phone number, full name, private identifying detail, and the
                proof inside a claim.
              </div>
            </li>
            <li>
              <Icon name="clock" size={16} />
              <div>
                <strong>Housekeeping</strong>
                Unresolved reports are flagged as stale after 45 days and may be archived by a
                moderator. Recovered listings stay visible so the campus can see the registry working.
              </div>
            </li>
            <li>
              <Icon name="user" size={16} />
              <div>
                <strong>Your account</strong>
                You can update your contact details or change your password from your dashboard at any
                time. Suspended accounts lose access immediately.
              </div>
            </li>
          </ul>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-body">
          <h2 style={{ fontSize: 22 }}>Moderation &amp; takedowns</h2>
          <p className="detail-desc" style={{ marginTop: 12 }}>
            Moderators approve reports before they appear publicly, review every ownership claim, and
            can remove listings that are spam, fake, abusive, or that expose another person&apos;s
            private information. Every moderation action is recorded in an audit log.
          </p>
          <p className="hint" style={{ marginTop: 12 }}>
            See something wrong? Use the “Report this listing” link on any item page. For urgent
            safety concerns, contact campus security directly.
          </p>
          <div className="row" style={{ marginTop: 20 }}>
            <Link href="/items" className="btn btn-primary btn-sm">
              Browse the registry
            </Link>
            <Link href="/report/found" className="btn btn-outline btn-sm">
              Post a found item
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
