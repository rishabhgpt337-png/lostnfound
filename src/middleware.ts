import { NextResponse, type NextRequest } from "next/server";

/**
 * Gate for authenticated areas.
 *
 * This only checks that a session cookie is present — it does not trust it.
 * Every page and server action still verifies the session against the database
 * and re-checks role permissions. The middleware exists so unauthenticated
 * visitors get a real 307 redirect (with a `next` return path) instead of a
 * client-side soft redirect after the page shell has streamed.
 */
export function middleware(request: NextRequest) {
  const token = request.cookies.get("lf_session")?.value;
  if (token) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/dashboard/:path*", "/report/:path*", "/admin/:path*"],
};
