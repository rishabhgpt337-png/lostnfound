import Link from "next/link";
import { Icon } from "./Icon";
import { StatusChip, TypeChip } from "./Badges";
import { imageUrl, timeAgo } from "@/lib/format";
import { CATEGORIES } from "@/lib/constants";
import type { ItemWithReporter } from "@/lib/types";

interface ItemCardProps {
  item: ItemWithReporter;
  showStatus?: boolean;
  showReporter?: boolean;
  headingAs?: "h2" | "h3";
}

function CategoryPlaceholder({ category }: { category: string }) {
  const known = (CATEGORIES as readonly string[]).includes(category);
  return (
    <div className="card-placeholder">
      <Icon name="tag" size={24} />
      <span>{known ? category : "Uncategorised"}</span>
    </div>
  );
}

export function ItemCard({
  item,
  showStatus = true,
  showReporter = true,
  headingAs = "h3",
}: ItemCardProps) {
  const Heading = headingAs;
  return (
    <article className="item-card">
      <div className="card-media">
        {item.image_path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl(item.image_path)}
            alt={item.title}
            loading="lazy"
            width={480}
            height={320}
          />
        ) : (
          <CategoryPlaceholder category={item.category} />
        )}
        <div className="card-badges">
          <TypeChip type={item.type} />
          {showStatus && item.status !== "active" ? <StatusChip status={item.status} /> : null}
        </div>
      </div>

      <div className="card-body">
        <div className="card-kicker">{item.category}</div>
        <Heading className="card-title">
          <Link href={`/items/${item.id}`}>{item.title}</Link>
        </Heading>
        <p className="card-desc">{item.description}</p>

        <ul className="card-meta">
          <li>
            <Icon name="pin" size={15} />
            <span>{item.location}</span>
          </li>
          <li>
            <Icon name="calendar" size={15} />
            <span>
              {item.type === "Lost" ? "Lost on " : "Found on "}
              {new Date(`${item.occurred_on}T00:00:00Z`).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "UTC",
              })}
            </span>
          </li>
          {showReporter ? (
            <li>
              <Icon name="user" size={15} />
              <span>Reported by {item.reporter_name.split(" ")[0]}</span>
            </li>
          ) : null}
        </ul>

        <div className="card-foot">
          <span title={item.created_at}>Listed {timeAgo(item.created_at)}</span>
          <Link href={`/items/${item.id}`} className="link-arrow">
            View details <Icon name="arrow-right" size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}
