import type { Metadata } from "next";
import { AdminNav } from "@/components/AdminNav";
import { requireAdmin } from "@/lib/auth";
import { platformStats } from "@/lib/items";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin panel",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const stats = await platformStats();

  return (
    <div className="wrap">
      <div className="admin-shell">
        <aside className="admin-side">
          <div className="admin-side-title">Moderation</div>
          <AdminNav
            counts={{
              pending: stats.pending,
              openClaims: stats.openClaims,
              openFlags: stats.openFlags,
            }}
          />
          <div
            style={{
              marginTop: 24,
              padding: "12px 12px",
              border: "1px solid var(--line)",
              borderRadius: 7,
              background: "var(--surface)",
              fontSize: 12,
              color: "var(--muted)",
            }}
          >
            Signed in as
            <div style={{ color: "var(--ink)", fontWeight: 600, marginTop: 2 }}>
              {admin.name}
            </div>
            <div className="mono" style={{ fontSize: 10.5, marginTop: 3 }}>
              {admin.email}
            </div>
          </div>
        </aside>
        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
