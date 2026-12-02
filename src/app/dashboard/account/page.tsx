import type { Metadata } from "next";
import Link from "next/link";
import { UpdateProfileForm } from "@/components/AccountForms";
import { Icon } from "@/components/Icon";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Account settings",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const user = await requireUser("/dashboard/account");

  return (
    <div className="wrap-narrow" style={{ paddingTop: 36, paddingBottom: 20 }}>
      <nav className="breadcrumb" aria-label="Breadcrumb" style={{ paddingTop: 0 }}>
        <Link href="/dashboard">Dashboard</Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--ink)" }}>Account</span>
      </nav>

      <div style={{ paddingTop: 22 }}>
        <h1 className="page-title">Account settings</h1>
        <p className="page-sub">
          Keep your contact details current so a handover can be arranged without delays.
        </p>
      </div>

      <div className="panel" style={{ marginTop: 28 }}>
        <div className="panel-head">
          <h2>Public and private information</h2>
          <span className={`chip ${user.role === "admin" ? "chip-found" : "chip-neutral"}`}>
            {user.role === "admin" ? "Administrator" : "Student"}
          </span>
        </div>
        <div className="panel-body">
          <dl style={{ margin: 0 }}>
            <div className="kv">
              <dt>Google email</dt>
              <dd>{user.email}</dd>
            </div>
            <div className="kv">
              <dt>Member since</dt>
              <dd>{formatDate(user.createdAt)}</dd>
            </div>
            <div className="kv">
              <dt>Shown publicly</dt>
              <dd>
                {user.name.split(" ")[0]}{" "}
                {user.name.split(" ").length > 1
                  ? `${user.name.split(" ").at(-1)?.[0]?.toUpperCase()}.`
                  : ""}
                <span className="muted"> — never your email or phone</span>
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head">
          <h2>Contact details</h2>
        </div>
        <div className="panel-body">
          <UpdateProfileForm user={user} />
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head">
          <h2>Sign-in security</h2>
          <span className="row" style={{ gap: 6 }}>
            <Icon name="lock" size={14} />
            <span className="tag-note">Google</span>
          </span>
        </div>
        <div className="panel-body">
          <p className="small muted">
            This account signs in through Google. Manage your password and two-factor security in
            your Google account settings.
          </p>
        </div>
      </div>
    </div>
  );
}
