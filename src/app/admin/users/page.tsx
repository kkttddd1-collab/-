import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/app-shell";
import { auth } from "@/auth";
import { lastSeenLabel } from "@/domain/visits";
import { isAdminEmail, loadUsers } from "@/server/stats";
import { ResetLinkButton } from "../reset-link";

export const dynamic = "force-dynamic";

/** Закрытая страница владельца: адреса зарегистрированных. Для остальных её «нет». */
export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const session = await auth();
  if (!isAdminEmail(session?.user?.email)) notFound();
  const sort = (await searchParams).sort === "created" ? "created" : "seen";
  const users = await loadUsers(sort);
  const now = Date.now();
  return (
    <>
      <PageHeader
        title="Пользователи"
        description={`Первые ${users.length} (время по Москве). «Заходил(а)» ведётся с момента включения журнала: раньше данных нет. Адреса нужны для поддержки: не публикуйте их и не передавайте третьим лицам.`}
      />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <Link href="/admin" className="text-brand">
          ← К статистике
        </Link>
        <Link href="/admin/visits" className="font-medium text-brand">
          Журнал заходов →
        </Link>
        <span className="text-muted-foreground">
          Сортировка:{" "}
          {sort === "seen" ? (
            <b className="text-foreground">по последнему заходу</b>
          ) : (
            <Link href="/admin/users" className="text-brand">
              по последнему заходу
            </Link>
          )}
          {" · "}
          {sort === "created" ? (
            <b className="text-foreground">по регистрации</b>
          ) : (
            <Link href="/admin/users?sort=created" className="text-brand">
              по регистрации
            </Link>
          )}
        </span>
      </div>
      <ul className="mt-3 divide-y rounded-2xl border bg-card">
        {users.map((u) => (
          <li key={u.email} className="px-4 py-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-medium">{u.email}</div>
                <div className="text-xs text-muted-foreground">
                  {u.name ? `${u.name} · ` : ""}
                  зарегистрирован(а) {new Date(u.createdAt).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "short", timeStyle: "short" })}
                </div>
                <div className={u.lastSeenAt ? "text-xs font-medium text-brand" : "text-xs text-muted-foreground"}>заходил(а): {lastSeenLabel(u.lastSeenAt, now)}</div>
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
