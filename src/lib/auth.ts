import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateKey, requestAddress } from "@/lib/rate-limit";
import { authPolicy } from "@/lib/auth-inputs";
import { isSessionRevoked } from "@/lib/session-policy";

export const { handlers, auth, signIn, signOut } = NextAuth({
  useSecureCookies: process.env.NODE_ENV === "production",
  session: { strategy: "jwt", maxAge: authPolicy.sessionMaxAgeSeconds },
  pages: { signIn: "/login", error: "/login" },
  providers: [Credentials({
    name: "Email and password",
    credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
    async authorize(credentials, request) {
      const email = String(credentials?.email ?? "").trim().toLowerCase();
      const password = String(credentials?.password ?? "");
      if (!email || !password || password.length > 128) return null;
      const key = rateKey(`${requestAddress(request)}:${email}`);
      if (!(await checkRateLimit(`login:${key}`, authPolicy.loginAttempts, authPolicy.loginWindowSeconds))) return null;
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user?.active || !(await compare(password, user.passwordHash))) return null;
      return { id: user.id, name: user.name, email: user.email, role: user.role };
    },
  })],
  callbacks: {
    async jwt({ token, user }) {
      if (user && "role" in user) { token.role = user.role as string; token.authTime = Date.now(); }
      if (!token.sub) return null;
      const account = await prisma.user.findUnique({ where: { id: token.sub }, select: { active: true, role: true, sessionRevokedAt: true } });
      if (!account?.active) return null;
      const issuedAt = typeof token.authTime === "number" ? token.authTime : (token.iat ?? 0) * 1000;
      if (!user && isSessionRevoked(issuedAt, account.sessionRevokedAt)) return null;
      token.role = account.role;
      return token;
    },
    async session({ session, token }) { if (session.user) { session.user.id = String(token.sub); session.user.role = String(token.role ?? "CUSTOMER"); } return session; },
  },
});
