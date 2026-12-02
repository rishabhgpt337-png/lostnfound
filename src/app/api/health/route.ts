import { queryOne } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const row = queryOne<{ ok: number }>("SELECT 1 AS ok");
    return Response.json(
      { status: "ok", database: row?.ok === 1 ? "connected" : "unavailable", time: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { status: "error", database: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
