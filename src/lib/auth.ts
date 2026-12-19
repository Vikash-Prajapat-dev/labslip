import bcrypt from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { auditNow } from "./audit";
import { db } from "./db";
import { isDemo } from "./demo";
import { createLimiter } from "./rate-limit";
import { normalisePhone } from "./schemas";

/** Five wrong passwords for a phone number lock it for 15 minutes. */
const loginLimiter = createLimiter(5, 15 * 60 * 1000);
// Compared when there is no such user, so the reply takes just as long.
const DUMMY_HASH = bcrypt.hashSync("no-such-user", 12);

class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters (see .env.example)");

  return {
    secret,
    // The app is reached by the lab PC's LAN address, which is not known in advance.
    trustHost: true,
    session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
    pages: { signIn: "/login" },
    providers: [
      Credentials({
        credentials: { phone: {}, password: {} },
        async authorize(credentials) {
          const phone = normalisePhone(String(credentials.phone ?? ""));
          const password = String(credentials.password ?? "");
          // The demo password is public, so a lockout would only let one visitor shut out the rest.
          if (!isDemo() && loginLimiter.blocked(phone)) throw new RateLimited();

          const user = await db.user.findUnique({ where: { phone } });
          const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
          if (!user || !user.active || !matches) {
            loginLimiter.fail(phone);
            // Only for a real account: what strangers type is not stored.
            if (user) await auditNow({ actorUserId: null, action: "login.failed", entity: "User", entityId: user.id });
            return null;
          }
          loginLimiter.reset(phone);
          await auditNow({ actorUserId: user.id, action: "login", entity: "User", entityId: user.id });
          return { id: user.id, name: user.name, sessionVersion: user.sessionVersion };
        },
      }),
    ],
    callbacks: {
      jwt({ token, user }) {
        if (user) {
          token.sub = user.id;
          token.sessionVersion = (user as { sessionVersion: number }).sessionVersion;
        }
        return token;
      },
      session({ session, token }) {
        return { ...session, userId: token.sub, sessionVersion: token.sessionVersion };
      },
    },
  };
});
