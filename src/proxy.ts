import { NextRequest, NextResponse } from "next/server";

// Lightweight middleware: redirect unauthenticated users away from protected routes.
// Role-based access control is handled by the route layouts, which use auth()
// with full cryptographic JWT verification.
// Avoids using NextAuth's authorized callback, which caused redirect loops in v5 beta.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtectedRoute =
    pathname === "/student" || pathname.startsWith("/student/") ||
    pathname === "/teacher" || pathname.startsWith("/teacher/");

  if (isProtectedRoute) {
    const hasSession =
      request.cookies.has("authjs.session-token") ||
      request.cookies.has("__Secure-authjs.session-token") ||
      request.cookies.has("next-auth.session-token") ||
      request.cookies.has("__Secure-next-auth.session-token");

    if (!hasSession) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|images|icons).*)"],
};
