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
  return (
    <form className="filter-panel" action="/items" method="get" role="search">
      <input type="hidden" name="tab" value={tab} />
      <div className="filter-grid">
        <div className="field field-search">
          <label className="label" htmlFor="filter-q">
            Search
          </label>
          <div style={{ position: "relative" }}>
            <Icon
              name="search"
              size={16}
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--faint)",
              }}
            />
            <input
              id="filter-q"
              className="input"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Item, place, or a word from the description"
              style={{ paddingLeft: 34 }}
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

        <div className="field">
          <label className="label" htmlFor="filter-from">
            From
          </label>
          <input id="filter-from" className="input" type="date" name="from" defaultValue={from} />
        </div>

        <div className="field">
          <label className="label" htmlFor="filter-to">
            To
          </label>
          <input id="filter-to" className="input" type="date" name="to" defaultValue={to} />
        </div>

        <div className="field">
          <label className="label" htmlFor="filter-sort">
            Order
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
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 12,
          flexWrap: "wrap",
        }}
      >
        {hasFilters ? (
          <a href={`/items?tab=${encodeURIComponent(tab)}`} className="btn btn-ghost btn-sm">
            Clear filters
          </a>
        ) : null}
        <button type="submit" className="btn btn-primary btn-sm">
          <Icon name="search" size={15} /> Apply filters
        </button>
      </div>
    </form>
  );
}
