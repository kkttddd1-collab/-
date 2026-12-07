import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/app-shell";
import { auth } from "@/auth";
import { isAdminEmail, loadUsers } from "@/server/stats";
import { ResetLinkButton } from "../reset-link";

export const dynamic = "force-dynamic";

/** Закрытая страница владельца: адреса зарегистрированных. Для остальных её «нет». */
export default async function AdminUsersPage() {
  const session = await auth();
  if (!isAdminEmail(session?.user?.email)) notFound();
  const users = await loadUsers();
  return (
    <>
      <PageHeader title="Пользователи" description={`Последние ${users.length} регистраций (по Москве). Адреса нужны для поддержки: не публикуйте их и не передавайте третьим лицам.`} />
      <Link href="/admin" className="text-sm text-brand">
        ← К статистике
      </Link>
      <ul className="mt-3 divide-y rounded-2xl border bg-card">
        {users.map((u) => (
          <li key={u.email} className="px-4 py-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-medium">{u.email}</div>
                <div className="text-xs text-muted-foreground">
                  {u.name ? `${u.name} · ` : ""}
                  {new Date(u.createdAt).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "short", timeStyle: "short" })}
                </div>
              </div>
              <div className="shrink-0 text-right text-xs text-muted-foreground tabular">
                меню: {u.menus}
                {u.family && " · семья"}
              </div>
            </div>
            <ResetLinkButton email={u.email} />
          </li>
        ))}
        {users.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">Пока никого.</li>}
      </ul>
    </>
  );
}
