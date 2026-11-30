import type { NextAuthConfig } from "next-auth";

// Minimal auth config for Edge runtime (middleware).
// Must NOT import Prisma, bcrypt, or any other Node.js-only module.
export const edgeAuthConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    // Propagate custom JWT fields (role) into session.user
    // so the authorized callback can read auth.user.role.
    async session({ session, token }) {
      if (token && session.user) {
        (session.user as { role?: string }).role = token.role as string | undefined;
      }
      return session;
    },
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const role = (auth?.user as { role?: string } | undefined)?.role;
      const isTeacherRoute = nextUrl.pathname.startsWith("/teacher");
      const isStudentRoute = nextUrl.pathname.startsWith("/student");
      const isAuthRoute =
        nextUrl.pathname.startsWith("/login") ||
        nextUrl.pathname.startsWith("/register");

      if (isAuthRoute) {
        if (isLoggedIn) {
          return Response.redirect(
            new URL(role === "TEACHER" ? "/teacher" : "/student", nextUrl)
          );
        }
        return true;
      }

      if (!isLoggedIn && (isTeacherRoute || isStudentRoute)) {
        return Response.redirect(new URL("/login", nextUrl));
      }

      if (isTeacherRoute && role !== "TEACHER") {
        return Response.redirect(new URL("/student", nextUrl));
      }

      if (isStudentRoute && role !== "STUDENT") {
        return Response.redirect(new URL("/teacher", nextUrl));
      }

      return true;
    },
  },
  providers: [],
  session: { strategy: "jwt" },
};
