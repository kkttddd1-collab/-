import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/app-shell";
import { auth } from "@/auth";
import { mailProvider } from "@/server/mail";
import { countUnreadSupport, isAdminEmail, loadStats } from "@/server/stats";
import { ExportButton } from "./export-button";
import { TestMailButton } from "./mail-test";

export const dynamic = "force-dynamic";

function Tile({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="font-display mt-1 text-3xl tabular">{value.toLocaleString("ru-RU")}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

/** Закрытая страница владельца: только суммарные числа, без адресов и личных данных. Для остальных её «нет». */
export default async function AdminPage() {
  const session = await auth();
  if (!isAdminEmail(session?.user?.email)) notFound();
  const [s, unread] = await Promise.all([loadStats(), countUnreadSupport()]);
  const max = Math.max(1, ...s.perDay.map((d) => Math.max(d.users, d.menus)));
  const todayKey = s.perDay[s.perDay.length - 1]?.day;
  const pct = s.users.total ? Math.round((s.users.withMenu / s.users.total) * 100) : 0;
  return (
    <>
      <PageHeader title="Статистика" description="Только суммарные числа по зарегистрированным пользователям. Посещения сайта (в том числе без регистрации) смотрите в Vercel: проект, раздел Analytics." />
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1">
        <Link href="/admin/messages" className="text-sm font-medium text-brand">
          Сообщения из поддержки{unread > 0 ? ` (новых: ${unread})` : ""} →
        </Link>
        <Link href="/admin/visits" className="text-sm font-medium text-brand">
          Кто и когда заходил →
        </Link>
        <Link href="/admin/users" className="text-sm font-medium text-brand">
          Список зарегистрированных →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Зарегистрировались сегодня" value={s.users.today} hint={`вчера: ${s.users.yesterday} · сутки по Москве`} />
        <Tile label="Зарегистрировано всего" value={s.users.total} />
        <Tile label="Новые за 7 дней" value={s.users.last7} hint={`за 30 дней: ${s.users.last30}`} />
        <Tile label="Заходили сегодня" value={s.users.activeToday} hint="зарегистрированные · сутки по Москве" />
        <Tile label="Заходили за 7 дней" value={s.users.activeLast7} hint="журнал ведётся с момента его включения" />
        <Tile label="Составили меню" value={s.users.withMenu} hint={`${pct}% зарегистрированных`} />
        <Tile label="Меню всего" value={s.menus.total} hint={`сегодня: ${s.menus.today} · за 7 дней: ${s.menus.last7}`} />
        <Tile label="Семей" value={s.families.households} hint={`участников: ${s.families.members}`} />
        <Tile label="Продуктов в холодильниках" value={s.usage.pantryItems} />
        <Tile label="Избранных рецептов" value={s.usage.favorites} hint={`своих рецептов: ${s.usage.customRecipes} · устройств с уведомлениями: ${s.usage.pushDevices}`} />
      </div>

      <section className="mt-6 rounded-2xl border bg-card p-4">
        <h2 className="font-display text-lg">Последние 14 дней</h2>
        <p className="text-xs text-muted-foreground">
          <span className="mr-1 inline-block size-2 rounded-full bg-primary" /> новые пользователи · <span className="mr-1 ml-1 inline-block size-2 rounded-full bg-accent" /> составленные меню
        </p>
        <ul className="mt-3 space-y-1.5">
          {s.perDay.map((d) => (
            <li key={d.day} className="flex items-center gap-3 text-xs">
              <span className="w-24 shrink-0 text-muted-foreground tabular">{d.day.slice(5).split("-").reverse().join(".")}{d.day === todayKey ? " сегодня" : ""}</span>
              <span className="flex-1 space-y-0.5">
                <span className="block h-1.5 rounded-full bg-primary" style={{ width: `${(d.users / max) * 100}%`, minWidth: d.users ? 4 : 0 }} />
                <span className="block h-1.5 rounded-full bg-accent" style={{ width: `${(d.menus / max) * 100}%`, minWidth: d.menus ? 4 : 0 }} />
              </span>
              <span className="w-14 shrink-0 text-right tabular">
                {d.users} · {d.menus}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-6 rounded-2xl border bg-card p-4">
        <h2 className="font-display text-lg">Почта для сброса пароля</h2>
        <p className="text-sm text-muted-foreground">
          {mailProvider() === "resend"
            ? "Настроена через Resend: письма со ссылкой уходят сами."
            : mailProvider() === "smtp"
              ? "Настроена через SMTP (Gmail): письма со ссылкой уходят сами."
              : "Не настроена: заявки на сброс приходят вам в «Сообщения». Как подключить — в README, раздел «Письма»."}
        </p>
        {mailProvider() && <TestMailButton />}
      </section>
      <section className="mt-6 rounded-2xl border bg-card p-4">
        <h2 className="font-display text-xl">Перенос на другой сервер</h2>
        <p className="mt-1 text-sm text-muted-foreground">Временная выгрузка всей базы одним файлом. Порядок переноса описан в README.</p>
        <ExportButton />
      </section>
      <p className="mt-4 text-xs text-muted-foreground">Тестовые адреса (@t.io, @example.com, @test.local, @e2e.local) в числах не учитываются.</p>
      <p className="mt-1 text-xs text-muted-foreground">Обновлено {new Date(s.generatedAt).toLocaleString("ru-RU")}</p>
    </>
  );
}
