import { revalidatePath } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { auth } from "@/auth";
import { prisma } from "@/server/db";
import { RESET_REQUEST_MARK } from "@/server/password-reset";
import { ResetLinkButton } from "../reset-link";
import { isAdminEmail, loadSupport } from "@/server/stats";

export const dynamic = "force-dynamic";

async function markRead() {
  "use server";
  if (!isAdminEmail((await auth())?.user?.email)) return;
  await prisma.supportMessage.updateMany({ where: { readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
}

/** Закрытая страница владельца: сообщения из окна «Поддержка». */
export default async function AdminMessagesPage() {
  if (!isAdminEmail((await auth())?.user?.email)) notFound();
  const list = await loadSupport();
  const unread = list.filter((m) => m.unread).length;
  return (
    <>
      <PageHeader title="Сообщения" description={unread ? `Новых: ${unread}` : "Новых сообщений нет"} />
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link href="/admin" className="text-sm text-brand">
          ← К статистике
        </Link>
        {unread > 0 && (
          <form action={markRead}>
            <Button type="submit" size="sm" variant="outline">
              Отметить прочитанными
            </Button>
          </form>
        )}
      </div>
      <ul className="space-y-3">
        {list.map((m) => (
          <li key={m.id} className={`rounded-2xl border bg-card p-4 ${m.unread ? "border-primary" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {new Date(m.createdAt).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "short", timeStyle: "short" })}
                {m.page && ` · ${m.page}`}
              </span>
              {m.unread && <span className="font-medium text-brand">новое</span>}
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{m.message}</p>
            <div className="mt-2 text-sm">
              {m.email ? (
                <a className="font-medium text-brand underline" href={`mailto:${m.email}?subject=${encodeURIComponent("Умная корзина: ответ на ваше сообщение")}`}>
                  Ответить: {m.email}
                </a>
              ) : (
                <span className="text-muted-foreground">Почту не оставили: ответить нельзя</span>
              )}
            </div>
            {m.email && m.message.startsWith(RESET_REQUEST_MARK) && <ResetLinkButton email={m.email} label="Создать ссылку для смены пароля" />}
          </li>
        ))}
        {list.length === 0 && <li className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">Пока сообщений нет.</li>}
      </ul>
    </>
  );
}
