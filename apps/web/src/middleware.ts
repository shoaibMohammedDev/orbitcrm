import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "orbit_session";
const WORKSPACE_COOKIE = "x-workspace-id";

export function middleware(request: NextRequest) {
  const isPublicRoute =
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/register") ||
    request.nextUrl.pathname.startsWith("/api");

  if (!isPublicRoute && !request.cookies.get(SESSION_COOKIE)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  const requestHeaders = new Headers(request.headers);
  const workspaceId =
    request.cookies.get(WORKSPACE_COOKIE)?.value ??
    request.headers.get("x-workspace-id");
  if (workspaceId) {
    requestHeaders.set("x-workspace-id", workspaceId);
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};