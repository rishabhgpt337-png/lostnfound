import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { status: "error", database: "unconfigured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { error } = await getSupabaseAdmin()
      .from("users")
      .select("id")
      .limit(1);

    if (error) {
      throw error;
    }

    return Response.json(
      { status: "ok", database: "connected", time: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { status: "error", database: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
