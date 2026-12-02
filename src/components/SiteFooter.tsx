import Link from "next/link";
import { Icon } from "./Icon";
import { SITE } from "@/lib/constants";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <span className="brand-mark" aria-hidden="true">
            L&amp;F
          </span>
          <div>
            <span className="brand-name">{SITE.name}</span>
            <p>
              A student-run registry for belongings misplaced on campus. Every listing is moderated;
              personal contact details stay private until a claim is verified.
            </p>
          </div>
        </div>

        <div className="footer-col">
          <h3>Registry</h3>
          <ul>
            <li>
              <Link href="/items">Browse all items</Link>
            </li>
            <li>
              <Link href="/report/lost">Report a lost item</Link>
            </li>
            <li>
              <Link href="/report/found">Report a found item</Link>
            </li>
            <li>
              <Link href="/dashboard">Your reports</Link>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h3>Using the registry</h3>
          <ul>
            <li>
              <Link href="/guidelines">Claim &amp; safety guidelines</Link>
            </li>
            <li>
              <Link href="/guidelines#privacy">Privacy and data</Link>
            </li>
            <li>
              <Link href="/login">Student sign in</Link>
            </li>
            <li>
              <a href="mailto:lostfound@college.edu">lostfound@college.edu</a>
            </li>
          </ul>
        </div>
      </div>

      <div className="wrap footer-bottom">
        <span>
          © {new Date().getFullYear()} {SITE.institution}. Managed with the Student Council.
        </span>
        <span className="row" style={{ gap: 6 }}>
          <Icon name="shield" size={13} /> Contact details are never shown publicly.
        </span>
      </div>
    </footer>
  );
}
