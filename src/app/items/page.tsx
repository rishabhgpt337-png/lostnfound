import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/FilterBar";
import { ItemCard } from "@/components/ItemCard";
import { EmptyState, Pagination } from "@/components/ui";
import { isCategory } from "@/lib/constants";
import { listItems, tabCounts, type Tab } from "@/lib/items";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Browse the registry",
  description: "Search and filter every lost and found report on campus.",
};

type SearchParams = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

const TABS: { key: Tab; label: string }[] = [
  { key: "All", label: "All" },
  { key: "Lost", label: "Lost" },
  { key: "Found", label: "Found" },
  { key: "Recovered", label: "Recovered" },
];

export default async function ItemsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const q = one(params.q).slice(0, 100);
  const rawTab = one(params.tab);
  const tab: Tab = (["All", "Lost", "Found", "Recovered"] as Tab[]).includes(rawTab as Tab)
    ? (rawTab as Tab)
    : "All";
  const rawCategory = one(params.category);
  const category = isCategory(rawCategory) ? rawCategory : "All";
  const from = /^\d{4}-\d{2}-\d{2}$/.test(one(params.from)) ? one(params.from) : "";
  const to = /^\d{4}-\d{2}-\d{2}$/.test(one(params.to)) ? one(params.to) : "";
  const sort = ["newest", "oldest", "recent"].includes(one(params.sort))
    ? one(params.sort)
    : "newest";
  const page = Math.max(1, Number.parseInt(one(params.page) || "1", 10) || 1);

  const filters = { q, category, from, to, sort: sort as "newest" | "oldest" | "recent" };
  const [result, counts] = await Promise.all([
    listItems({ ...filters, tab, page, perPage: 12 }),
    tabCounts(filters),
  ]);

  const hasFilters = Boolean(q || category !== "All" || from || to);
  const tabHref = (nextTab: Tab) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (category !== "All") query.set("category", category);
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    if (sort !== "newest") query.set("sort", sort);
    if (nextTab !== "All") query.set("tab", nextTab);
    const suffix = query.toString();
    return `/items${suffix ? `?${suffix}` : ""}`;
  };

  return (
    <div className="wrap">
      <div className="page-head">
        <div>
          <span className="eyebrow">The registry</span>
          <h1 className="page-title" style={{ marginTop: 10 }}>
            Browse lost &amp; found
          </h1>
          <p className="page-sub">
            Every approved report in one place. Search by item, place, or description — or narrow it
            down by category and date.
          </p>
        </div>
        <div className="quick-report-btns row">
          <Link href="/report/lost" className="btn btn-primary btn-sm">
            <span className="chip chip-lost" style={{ marginLeft: -4 }}>Lost</span> Report
          </Link>
          <Link href="/report/found" className="btn btn-outline btn-sm">
            <span className="chip chip-found" style={{ marginLeft: -4 }}>Found</span> Report
          </Link>
        </div>
      </div>

      <FilterBar
        q={q}
        tab={tab}
        category={category}
        from={from}
        to={to}
        sort={sort}
        hasFilters={hasFilters}
      />

      <div className="tabs-row">
        <div className="tabs" role="tablist" aria-label="Filter by type">
          {TABS.map((entry) => {
            const count =
              entry.key === "All"
                ? counts.all
                : entry.key === "Lost"
                  ? counts.lost
                  : entry.key === "Found"
                    ? counts.found
                    : counts.recovered;
            return (
              <Link
                key={entry.key}
                href={tabHref(entry.key)}
                className={`tab ${tab === entry.key ? "is-active" : ""}`}
                role="tab"
                aria-selected={tab === entry.key}
              >
                {entry.label}
                <span className="tab-count">{count}</span>
              </Link>
            );
          })}
        </div>
        <span className="small muted">
          {result.total} {result.total === 1 ? "report" : "reports"} found
        </span>
      </div>

      <div className="results-bar">
        <span>
          {q ? (
            <>
              Results for <strong style={{ color: "var(--ink)" }}>“{q}”</strong>
              {category !== "All" ? ` in ${category}` : ""}
            </>
          ) : (
            <>
              {tab === "All"
                ? "All live and recovered reports"
                : tab === "Recovered"
                  ? "Items that have been returned"
                  : `Open ${tab.toLowerCase()} reports`}
              {category !== "All" ? ` · ${category}` : ""}
            </>
          )}
        </span>
        {result.total > 0 ? (
          <span className="mono" style={{ fontSize: 11, letterSpacing: "0.04em" }}>
            {result.total} {result.total === 1 ? "MATCH" : "MATCHES"}
          </span>
        ) : null}
      </div>

      {result.items.length === 0 ? (
        <EmptyState
          icon="search"
          title={hasFilters ? "No reports match those filters" : "No reports here yet"}
          action={
            hasFilters
              ? { href: "/items", label: "Clear all filters" }
              : { href: "/report/found", label: "Post a found item" }
          }
        >
          {hasFilters
            ? "Try a broader search term, a different category, or a wider date range. New reports are added as they are approved."
            : "Once students start reporting, their items will appear here. Check back soon."}
        </EmptyState>
      ) : (
        <div className="grid-items">
          {result.items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <Pagination
        page={result.page}
        pages={result.pages}
        total={result.total}
        params={{ q, tab, category, from, to, sort }}
      />
    </div>
  );
}
