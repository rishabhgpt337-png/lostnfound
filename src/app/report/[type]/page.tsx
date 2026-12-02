import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportForm } from "@/components/ReportForm";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Post a report",
  description: "Report a lost or found item on campus.",
};

export default async function ReportPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (type !== "lost" && type !== "found") notFound();

  await requireUser(`/report/${type}`);

  return (
    <div className="wrap-narrow" style={{ paddingTop: 36, paddingBottom: 24 }}>
      <ReportForm type={type === "lost" ? "Lost" : "Found"} />
      <p className="hint" style={{ marginTop: 16, textAlign: "center" }}>
        Never include passwords, bank details, or full ID numbers in a public description.
      </p>
    </div>
  );
}
