import { isSupabaseConfigured } from "@/lib/db";
import { imageContentType, isValidImageName, readImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  if (!isValidImageName(name)) {
    return new Response("Not found", { status: 404 });
  }
  if (!isSupabaseConfigured()) {
    return new Response("Storage unavailable", { status: 503 });
  }

  let buffer: Buffer | null = null;
  try {
    buffer = await readImage(name);
  } catch {
    return new Response("Storage unavailable", { status: 503 });
  }
  if (!buffer) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": imageContentType(name),
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": "inline",
    },
  });
}
