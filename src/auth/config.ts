import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { CredentialsSignin } from "next-auth";
import { loginSucceeded, requestIp, startLoginAttempt } from "@/server/services/login-guard";
import { db } from "@/server/db";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { cache } from "react";
import { verifyImpersonationToken, verifyTesterSwitchToken } from "@/lib/impersonation";
import { testerSandbox } from "@/server/services/tester-access";

const loginSchema = z.object({
  email: z.string().email().max(200),
  // Any length here: old accounts may have short passwords; the length rule is for new passwords
  password: z.string().min(1).max(200),
});

/** The user's current session version; asked once per request however many times auth() runs */
const sessionState = cache((id: string) =>
  db.user.findUnique({ where: { id }, select: { sessionVersion: true, deletedAt: true } }),
);

/** Shown on the sign-in page as «слишком много попыток» */
class TooManyAttempts extends CredentialsSignin {
  code = "too_many";
}

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.locale = user.locale;
        token.sv = (await sessionState(user.id!))?.sessionVersion ?? 0;
        return token;
      }
      // Every request: the account must still exist and no password change or closed access since this sign-in.
      // Sign-ins made before this check existed carry no version and count as 0.
      if (typeof token.id === "string") {
        const row = await sessionState(token.id);
        const version = typeof token.sv === "number" ? token.sv : 0;
        if (!row || row.deletedAt || row.sessionVersion !== version) return null;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.locale = token.locale as string;
      }
      return session;
    },
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isTeacherRoute = nextUrl.pathname.startsWith("/teacher");
      const isStudentRoute = nextUrl.pathname === "/student" || nextUrl.pathname.startsWith("/student/");
      const isAuthRoute = nextUrl.pathname.startsWith("/login") || nextUrl.pathname.startsWith("/register");

      if (isAuthRoute) {
        if (isLoggedIn) {
          const role = auth.user.role;
          return Response.redirect(new URL(role === "TEACHER" ? "/teacher" : "/student", nextUrl));
        }
        return true;
      }

      if (!isLoggedIn && (isTeacherRoute || isStudentRoute)) {
        return Response.redirect(new URL("/login", nextUrl));
      }

      if (isTeacherRoute && auth?.user?.role !== "TEACHER") {
        return Response.redirect(new URL("/student", nextUrl));
      }

      if (isStudentRoute && auth?.user?.role !== "STUDENT") {
        return Response.redirect(new URL("/teacher", nextUrl));
      }

      return true;
    },
  },
  providers: [
    // Impersonation provider — teacher uses a signed token to log in as a student
    Credentials({
      id: "impersonate",
      credentials: { token: {} },
      async authorize(credentials) {
        if (!credentials?.token || typeof credentials.token !== "string") return null;
        const userId = await verifyImpersonationToken(credentials.token);
        if (!userId) return null;
        const user = await db.user.findUnique({ where: { id: userId, role: "STUDENT" } });
        if (!user) return null;
        return { id: user.id, email: user.email!, name: user.name, role: user.role, locale: user.locale ?? "ru" };
      },
    }),
    // The tester's cabinet switch: only between the test teacher and its own students, while the tester's sign-in is open
    Credentials({
      id: "tester-switch",
      credentials: { token: {} },
      async authorize(credentials) {
        if (!credentials?.token || typeof credentials.token !== "string") return null;
        const userId = await verifyTesterSwitchToken(credentials.token);
        if (!userId || !(await testerSandbox(userId))) return null;
        const user = await db.user.findUnique({ where: { id: userId, deletedAt: null } });
        if (!user) return null;
        return { id: user.id, email: user.email, name: user.name, role: user.role, locale: user.locale ?? "ru" };
      },
    }),
    Credentials({
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        // Too many wrong passwords lately (for this email or from this address): wait, then try again.
        // The attempt is counted before the password is checked, so parallel attempts are counted too.
        const email = parsed.data.email.trim().toLowerCase();
        const ip = requestIp(request);
        const attempt = await startLoginAttempt(email, ip, request?.headers?.get?.("user-agent") ?? null);
        if (attempt.blocked) throw new TooManyAttempts();

        // Case-insensitive: older accounts may have been saved with capital letters.
        // The final check is exact: «_» or «%» in the typed address must not match some other account.
        const found = await db.user.findMany({
          where: { email: { equals: email, mode: "insensitive" }, deletedAt: null },
          take: 10,
        });
        const user = found.find((u) => u.email.toLowerCase() === email) ?? null;

        const isValid = !!user?.hashedPassword && (await bcrypt.compare(parsed.data.password, user.hashedPassword));
        if (!user || !isValid) return null;
        await loginSucceeded(attempt.id);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          locale: user.locale,
        };
      },
    }),
  ],
  session: { strategy: "jwt" },
};
