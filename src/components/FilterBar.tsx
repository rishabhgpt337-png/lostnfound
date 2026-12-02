"use client";

import { CATEGORIES } from "@/lib/constants";
import { Icon } from "./Icon";

interface FilterBarProps {
  q: string;
  tab: string;
  category: string;
  from: string;
  to: string;
  sort: string;
  hasFilters: boolean;
}

export function FilterBar({ q, tab, category, from, to, sort, hasFilters }: FilterBarProps) {
  const hasSecondary = Boolean(from || to || (sort && sort !== "newest"));

  return (
    <form className="filter-panel" action="/items" method="get" role="search">
      <input type="hidden" name="tab" value={tab} />

      <div className="filter-primary">
        <div className="field field-search">
          <label className="label" htmlFor="filter-q">
            Search items
          </label>
          <div style={{ position: "relative" }}>
            <Icon
              name="search"
              size={16}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--faint)",
                pointerEvents: "none",
              }}
            />
            <input
              id="filter-q"
              className="input"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Item, place, or keyword from description"
              style={{ paddingLeft: 36 }}
            />
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="filter-category">
            Category
          </label>
          <select
            id="filter-category"
            className="select"
            name="category"
            defaultValue={category}
            onChange={(event) => event.currentTarget.form?.requestSubmit()}
          >
            <option value="All">All categories</option>
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn btn-primary">
          <Icon name="search" size={15} /> Search
        </button>
      </div>

      <details className="filter-more" open={hasSecondary}>
        <summary className="filter-more-summary">
          <Icon name="chevron-down" size={15} />
          Date range &amp; sorting
          {hasSecondary ? (
            <span className="chip chip-neutral" style={{ marginLeft: 4 }}>
              Active
            </span>
          ) : null}
        </summary>

        <div className="filter-more-grid">
          <div className="field">
            <label className="label" htmlFor="filter-from">
              From date
            </label>
            <input id="filter-from" className="input" type="date" name="from" defaultValue={from} />
          </div>

          <div className="field">
            <label className="label" htmlFor="filter-to">
              To date
            </label>
            <input id="filter-to" className="input" type="date" name="to" defaultValue={to} />
          </div>

          <div className="field">
            <label className="label" htmlFor="filter-sort">
              Sort order
            </label>
            <select
              id="filter-sort"
              className="select"
              name="sort"
              defaultValue={sort}
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
            >
              <option value="newest">Newest first</option>
              <option value="recent">Recently listed</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>

          <div className="row" style={{ gap: 8 }}>
            {hasFilters ? (
              <a href={`/items?tab=${encodeURIComponent(tab)}`} className="btn btn-outline btn-sm">
                Clear all
              </a>
            ) : null}
            <button type="submit" className="btn btn-outline btn-sm">
              Apply
            </button>
          </div>
        </div>
      </details>
    </form>
  );
}
