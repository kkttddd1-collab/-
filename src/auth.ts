import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { credentialsSchema } from "@/lib/schemas";
import { prisma } from "@/server/db";
import { isAdminEmail } from "@/server/stats";
import { clientIp, rateLimit } from "@/server/rate-limit";

/** Хэш-пустышка: чтобы вход с несуществующим email занимал столько же времени, сколько и с существующим. */
const DUMMY_HASH = "$2b$12$TGyYIbkfCJWRnIAKEINOheUiGL7p2FyxvlOgqnydtvGzzNl2Gh6We";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        // Защита от перебора паролей: ограничение по адресу и по email.
        const ip = clientIp(request.headers);
        if (!(await rateLimit(`login:ip:${ip}`, 40, 15 * 60)) || !(await rateLimit(`login:email:${parsed.data.email}`, 10, 15 * 60))) return null;
        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
        if (!user) {
          await bcrypt.compare(parsed.data.password, DUMMY_HASH);
          return null;
        }
        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        return ok ? { id: user.id, email: user.email, name: user.name, pwv: user.passwordChangedAt?.getTime() ?? 0 } : null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        token.uid = user.id;
        token.pwv = (user as { pwv?: number }).pwv ?? 0;
        return token;
      }
      // Пароль сменили (или аккаунт удалили) после того, как этот вход был выполнен, — вход больше не действует.
      if (token.uid) {
        try {
          const u = await prisma.user.findUnique({ where: { id: token.uid as string }, select: { passwordChangedAt: true } });
          if (!u || (u.passwordChangedAt?.getTime() ?? 0) !== ((token.pwv as number | undefined) ?? 0)) return null;
        } catch (e) {
          // Сбой базы не должен выкидывать всех из аккаунтов.
          console.error("session check", e);
        }
      }
      return token;
    },
    session({ session, token }) {
      if (token.uid && session.user) session.user.id = token.uid as string;
      // Только флаг для показа кнопки «Админ»; сами страницы проверяют доступ на сервере.
      if (session.user) session.user.isAdmin = isAdminEmail(session.user.email);
      return session;
    },
  },
});

/** id текущего пользователя или null. */
export async function currentUserId(): Promise<string | null> {
  const s = await auth();
  return s?.user?.id ?? null;
}
