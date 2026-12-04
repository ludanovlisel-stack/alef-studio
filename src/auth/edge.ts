import NextAuth from "next-auth"
import type { NextAuthConfig } from "next-auth"

// Edge-compatible NextAuth v5 instance: no Prisma, no bcrypt.
// Reads the JWT token set by the full auth at sign-in and maps
// token.role → session.user.role for use in Edge route handlers.
const edgeConfig: NextAuthConfig = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    session({ session, token }) {
      if (token) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.locale = token.locale as string
      }
      return session
    },
  },
  pages: {
    signIn: "/login",
  },
}

export const { auth: edgeAuth } = NextAuth(edgeConfig)
