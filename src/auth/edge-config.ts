import type { NextAuthConfig } from "next-auth";

// Minimal auth config for Edge runtime (middleware).
// Must NOT import Prisma, bcrypt, or any other Node.js-only module.
// Role-based redirects are intentionally NOT here — layouts handle them.
// Putting role checks in middleware risks infinite loops when token.role
// is not propagated into auth.user in the edge context.
export const edgeAuthConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isTeacherRoute = nextUrl.pathname.startsWith("/teacher");
      const isStudentRoute = nextUrl.pathname.startsWith("/student");

      // Only protect routes that require authentication.
      // Role-based access control is handled by the route layouts.
      if (!isLoggedIn && (isTeacherRoute || isStudentRoute)) {
        return Response.redirect(new URL("/login", nextUrl));
      }

      return true;
    },
  },
  providers: [],
  session: { strategy: "jwt" },
};
