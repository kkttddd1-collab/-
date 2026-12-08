import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/app-shell";
import { auth } from "@/auth";
import { dayTitle } from "@/domain/visits";
import { isAdminEmail, loadVisits } from "@/server/stats";

export const dynamic = "force-dynamic";

const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10;
  const m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};

/** Закрытая страница владельца: кто из зарегистрированных и когда открывал сайт. Для остальных её «нет». */
export default async function AdminVisitsPage() {
  const session = await auth();
  if (!isAdminEmail(session?.user?.email)) notFound();
  const days = await loadVisits(14);
  const now = Date.now();
  return (
    <>
      <PageHeader
        title="Кто заходил"
        description="Заходы зарегистрированных за 14 дней (время по Москве). Один заход — если между открытиями прошло больше 30 минут. Гости без регистрации здесь не видны. Не передавайте эти данные третьим лицам."
      />
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href="/admin" className="text-brand">
          ← К статистике
        </Link>
        <Link href="/admin/users" className="text-brand">
          Список зарегистрированных →
        </Link>
      </div>
      <div className="mt-3 space-y-3">
        {days.map((d) => (
          <section key={d.day} className="overflow-hidden rounded-2xl border bg-card">
            <h2 className="font-display flex items-baseline justify-between gap-3 border-b px-4 py-2.5 text-base">
              <span>{dayTitle(d.day, now)}</span>
              <span className="text-xs font-normal text-muted-foreground tabular">
                {d.people} {plural(d.people, "человек", "человека", "человек")} · {d.visits.length} {plural(d.visits.length, "заход", "захода", "заходов")}
              </span>
            </h2>
            <ul className="divide-y">
              {d.visits.map((v) => (
                <li key={v.at + v.email} className="flex items-baseline gap-3 px-4 py-2 text-sm">
                  <span className="w-12 shrink-0 font-medium tabular text-brand">{new Date(v.at).toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow", hour: "2-digit", minute: "2-digit" })}</span>
                  <span className="min-w-0 truncate">{v.email}</span>
                  {v.name && <span className="ml-auto shrink-0 truncate text-xs text-muted-foreground">{v.name}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {days.length === 0 && (
          <p className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
            Пока ни одного захода: журнал только начал вестись. Откройте сайт под своим аккаунтом, и запись появится здесь.
          </p>
        )}
      </div>
    </>
  );
}
