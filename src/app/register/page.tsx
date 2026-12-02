import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthAside } from "@/components/AuthAside";
import { RegisterForm } from "@/components/AuthForms";
import { getCurrentUser, safeNextPath } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create your student account for the campus lost and found registry.",
  robots: { index: false, follow: false },
};

export default async function RegisterPage({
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
        <RegisterForm next={params.next ? safeNextPath(params.next) : undefined} />
        <AuthAside
          title="Verified students only."
          intro="Accounts keep the registry trustworthy: every report is tied to a person, and every claim can be reviewed."
          footer={
            <>
              By creating an account you agree to use the registry honestly and to follow the{" "}
              <a href="/guidelines" className="link-quiet">
                guidelines
              </a>
              .
            </>
          }
        />
      </div>
    </div>
  );
}
