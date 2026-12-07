import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/password-forms";
import { Button } from "@/components/ui/button";
import { findValidReset } from "@/server/password-reset";

export const dynamic = "force-dynamic";
// Ссылка содержит секрет: не отдаём её другим сайтам в заголовке Referer и не индексируем страницу.
export const metadata: Metadata = { title: "Новый пароль", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const reset = token ? await findValidReset(token) : null;
  return (
    <div className="mx-auto max-w-sm py-6">
      {reset ? (
        <>
          <h1 className="text-2xl font-medium tracking-tight">Новый пароль</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">Придумайте пароль, которым будете входить. Старый перестанет действовать.</p>
          <div className="rounded-2xl border bg-card p-5">
            <ResetPasswordForm token={token} email={reset.user.email} />
          </div>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-medium tracking-tight">Ссылка не работает</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">Она устарела (действует 24 часа), уже использована или скопирована не полностью. Запросите новую — это займёт минуту.</p>
          <Button asChild className="w-full" size="lg">
            <Link href="/forgot-password">Запросить новую ссылку</Link>
          </Button>
        </>
      )}
    </div>
  );
}
