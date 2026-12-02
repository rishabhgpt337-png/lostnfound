import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthAside } from "@/components/AuthAside";
import { LoginForm } from "@/components/AuthForms";
import { getCurrentUser, safeNextPath } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the campus lost and found registry.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(safeNextPath(params.next));

  return (
    <div className="wrap">
      <div className="auth-grid">
        <LoginForm next={params.next ? safeNextPath(params.next) : undefined} />
        <AuthAside
          title="One account. Every report in one place."
          intro="Sign in to post reports, claim items, and keep track of everything you have listed."
          footer={
            <>
              Trouble signing in? Contact{" "}
              <a href="mailto:lostfound@college.edu" className="link-quiet">
                lostfound@college.edu
              </a>{" "}
              or visit the student office.
            </>
          }
        />
      </div>
    </div>
  );
}
