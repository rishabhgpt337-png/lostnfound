"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark, Icon } from "./Icon";
import { initials } from "@/lib/format";
import { logoutAction } from "@/app/actions/auth";
import type { SessionUser } from "@/lib/types";

const LINKS = [
  { href: "/items", label: "Browse" },
  { href: "/items?tab=Lost", label: "Lost" },
  { href: "/items?tab=Found", label: "Found" },
  { href: "/guidelines", label: "Guidelines" },
];

function isActive(pathname: string, href: string) {
  if (href.includes("?")) return false;
  if (href === "/items") return pathname === "/items" || pathname.startsWith("/items/");
  return pathname === href;
}

export function SiteHeader({ user }: { user: SessionUser | null }) {
  const pathname = usePathname() ?? "/";

  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link href="/" className="brand" aria-label="Campus Lost and Found — home">
          <BrandMark size={32} />
          <span className="brand-text">
            <span className="brand-name">Campus Lost &amp; Found</span>
            <span className="brand-sub">Student Services</span>
          </span>
        </Link>

        <nav className="nav" aria-label="Main navigation">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`nav-link ${isActive(pathname, link.href) ? "is-active" : ""}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          {user ? (
            <>
              {user.role === "admin" ? (
                <Link href="/admin" className="admin-pill hide-sm">
                  Admin
                </Link>
              ) : null}
              <Link href="/dashboard" className="user-chip hide-sm" title="Your dashboard">
                <span className="avatar" aria-hidden="true">
                  {initials(user.name)}
                </span>
                {user.name.split(" ")[0]}
              </Link>
              <Link href="/report/lost" className="btn btn-primary btn-sm hide-sm">
                <Icon name="plus" size={15} /> Report item
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link href="/report/lost" className="btn btn-primary btn-sm hide-sm">
                Report item
              </Link>
            </>
          )}

          <details className="mobile-menu">
            <summary aria-label="Open menu">
              <Icon name="menu" size={18} />
            </summary>
            <div className="mobile-panel">
              {LINKS.map((link) => (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              ))}
              {user ? (
                <>
                  <Link href="/report/lost">Report a lost item</Link>
                  <Link href="/report/found">Report a found item</Link>
                  <Link href="/dashboard">Your dashboard</Link>
                  {user.role === "admin" ? <Link href="/admin">Admin panel</Link> : null}
                  <form action={logoutAction}>
                    <button type="submit">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login">Sign in</Link>
                  <Link href="/register">Create an account</Link>
                  <Link href="/report/lost">Report a lost item</Link>
                  <Link href="/report/found">Report a found item</Link>
                </>
              )}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
