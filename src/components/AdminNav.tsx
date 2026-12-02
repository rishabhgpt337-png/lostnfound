"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const LINKS: { href: string; label: string; icon: IconName; countKey?: string }[] = [
  { href: "/admin", label: "Overview", icon: "chart" },
  { href: "/admin/items", label: "Reports", icon: "inbox", countKey: "pending" },
  { href: "/admin/claims", label: "Claims", icon: "shield", countKey: "openClaims" },
  { href: "/admin/flags", label: "Flagged", icon: "flag", countKey: "openFlags" },
  { href: "/admin/users", label: "Students", icon: "users" },
  { href: "/admin/audit", label: "Audit log", icon: "clock" },
];

export function AdminNav({ counts }: { counts: Record<string, number> }) {
  const pathname = usePathname() ?? "/admin";

  return (
    <nav className="admin-nav" aria-label="Admin sections">
      {LINKS.map((link) => {
        const active =
          link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
        const count = link.countKey ? counts[link.countKey] : undefined;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`admin-link ${active ? "is-active" : ""}`}
          >
            <Icon name={link.icon} size={15} />
            {link.label}
            {count && count > 0 ? <span className="count">{count}</span> : null}
          </Link>
        );
      })}
      <Link href="/" className="admin-link">
        <Icon name="arrow-left" size={15} />
        Back to site
      </Link>
    </nav>
  );
}
