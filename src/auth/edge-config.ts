import type { NextAuthConfig } from "next-auth";

// Minimal auth config for Edge runtime (middleware).
// Must NOT import Prisma, bcrypt, or any other Node.js-only module.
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
      const isAuthRoute =
        nextUrl.pathname.startsWith("/login") ||
        nextUrl.pathname.startsWith("/register");

      if (isAuthRoute) {
        if (isLoggedIn) {
          const role = (auth.user as { role?: string }).role;
          return Response.redirect(
            new URL(role === "TEACHER" ? "/teacher" : "/student", nextUrl)
          );
        }
        return true;
      }

      if (!isLoggedIn && (isTeacherRoute || isStudentRoute)) {
        return Response.redirect(new URL("/login", nextUrl));
      }

      if (isTeacherRoute && (auth?.user as { role?: string })?.role !== "TEACHER") {
        return Response.redirect(new URL("/student", nextUrl));
      }

      if (isStudentRoute && (auth?.user as { role?: string })?.role !== "STUDENT") {
        return Response.redirect(new URL("/teacher", nextUrl));
      }

      return true;
    },
  },
  providers: [],
  session: { strategy: "jwt" },
};
