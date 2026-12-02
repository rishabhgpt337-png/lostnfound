import Link from "next/link";
import { Icon } from "@/components/Icon";

export default function NotFound() {
  return (
    <div className="wrap-narrow" style={{ padding: "80px 24px 100px", textAlign: "center" }}>
      <div className="empty-icon" style={{ width: 56, height: 56 }}>
        <Icon name="search" size={24} />
      </div>
      <span className="eyebrow" style={{ justifyContent: "center" }}>
        Error 404
      </span>
      <h1 className="page-title" style={{ marginTop: 14 }}>
        That page is not in the registry
      </h1>
      <p className="page-sub" style={{ margin: "10px auto 24px" }}>
        The item may have been removed, archived, or the link may be wrong. Try searching the registry
        for the item instead.
      </p>
      <div className="row" style={{ justifyContent: "center" }}>
        <Link href="/items" className="btn btn-primary">
          Browse items
        </Link>
        <Link href="/" className="btn btn-outline">
          Back home
        </Link>
      </div>
    </div>
  );
}
