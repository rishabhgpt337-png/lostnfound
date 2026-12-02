import Link from "next/link";
import { Icon, type IconName } from "./Icon";

export function Alert({
  tone = "info",
  children,
}: {
  tone?: "info" | "success" | "error" | "warn";
  children: React.ReactNode;
}) {
  const icon: IconName = tone === "error" ? "alert" : tone === "success" ? "check" : "shield";
  return (
    <div className={`alert alert-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <Icon name={icon} size={16} />
      <div>{children}</div>
    </div>
  );
}

export function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <span className="error-text">
      <Icon name="alert" size={13} style={{ marginTop: 2 }} />
      {children}
    </span>
  );
}

export function EmptyState({
  icon = "inbox",
  title,
  children,
  action,
  headingAs = "h3",
}: {
  icon?: IconName;
  title: string;
  children?: React.ReactNode;
  action?: { href: string; label: string };
  headingAs?: "h2" | "h3";
}) {
  const Heading = headingAs;
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={20} />
      </div>
      <Heading>{title}</Heading>
      {children ? <p>{children}</p> : null}
      {action ? (
        <Link href={action.href} className="btn btn-outline btn-sm">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  note,
}: {
  label: string;
  value: number | string;
  note?: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-card-label">{label}</div>
      <div className="stat-card-value">{value}</div>
      {note ? <div className="stat-card-note">{note}</div> : null}
    </div>
  );
}

export function Pagination({
  page,
  pages,
  total,
  params,
}: {
  page: number;
  pages: number;
  total: number;
  params: Record<string, string | undefined>;
}) {
  if (pages <= 1) {
    return (
      <div className="pagination">
        <span>{total} matching reports</span>
      </div>
    );
  }

  const buildHref = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value && key !== "page") query.set(key, value);
    }
    if (target > 1) query.set("page", String(target));
    const suffix = query.toString();
    return `/items${suffix ? `?${suffix}` : ""}`;
  };

  const windowStart = Math.max(1, Math.min(page - 2, pages - 4));
  const windowEnd = Math.min(pages, windowStart + 4);
  const numbers: number[] = [];
  for (let index = windowStart; index <= windowEnd; index += 1) numbers.push(index);

  return (
    <nav className="pagination" aria-label="Pagination">
      <span>
        Page {page} of {pages} · {total} matching reports
      </span>
      <div className="pagination-links">
        <Link
          href={buildHref(page - 1)}
          className={`page-link ${page <= 1 ? "is-disabled" : ""}`}
          aria-disabled={page <= 1}
        >
          Previous
        </Link>
        {numbers.map((number) => (
          <Link
            key={number}
            href={buildHref(number)}
            className={`page-link ${number === page ? "is-current" : ""}`}
            aria-current={number === page ? "page" : undefined}
          >
            {number}
          </Link>
        ))}
        <Link
          href={buildHref(page + 1)}
          className={`page-link ${page >= pages ? "is-disabled" : ""}`}
          aria-disabled={page >= pages}
        >
          Next
        </Link>
      </div>
    </nav>
  );
}
