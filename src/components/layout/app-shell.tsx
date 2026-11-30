"use client";

import { BookOpen, CalendarDays, ChefHat, Home, LayoutGrid, Link2, ListChecks, Refrigerator, ShoppingBasket, ShoppingCart, SlidersHorizontal, Store, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import * as React from "react";
import { ThemeToggle } from "@/components/providers/theme";
import { useSyncStatus } from "@/components/providers/sync-provider";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Главные разделы — боковая панель на компьютере и нижняя навигация на телефоне. */
const MAIN = [
  { href: "/", label: "Главная", short: "Главная", icon: Home },
  { href: "/planner", label: "Составить меню", short: "Составить", icon: SlidersHorizontal },
  { href: "/menu", label: "Моё меню", short: "Моё меню", icon: CalendarDays },
  { href: "/shopping", label: "Список покупок", short: "Покупки", icon: ListChecks },
];

/** Быстрые ссылки — отдельная строка под шапкой. */
const QUICK = [
  { href: "/recipes", label: "Рецепты", icon: BookOpen },
  { href: "/pantry", label: "Что дома", icon: Refrigerator },
  { href: "/cook", label: "Что приготовить", icon: ChefHat },
  { href: "/to-buy", label: "Докупить", icon: ShoppingCart },
  { href: "/stores", label: "Магазины", icon: Store },
];

const EXTRA = [
  { href: "/profile", label: "Профиль и аккаунт", icon: User },
  { href: "/recipes/import", label: "Импорт рецепта по ссылке", icon: Link2 },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-semibold">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
        <ShoppingBasket className="size-5" />
      </span>
      <span className="leading-tight">
        Умная корзина
        {!compact && <span className="block text-xs font-normal text-muted-foreground">меню и покупки</span>}
      </span>
    </Link>
  );
}

function SyncBadge() {
  const status = useSyncStatus((s) => s.status);
  const { data } = useSession();
  const text = {
    guest: "Данные хранятся на этом устройстве",
    loading: "Загружаем профиль…",
    synced: "Сохранено в профиле",
    saving: "Сохраняем…",
    error: "Ошибка синхронизации",
  }[status];
  return (
    <div className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
      <div className="flex items-center gap-2">
        <span className={cn("size-2 rounded-full", status === "synced" ? "bg-primary" : status === "error" ? "bg-danger" : status === "guest" ? "bg-input" : "bg-accent animate-pulse")} />
        {text}
      </div>
      {data?.user?.email && <div className="mt-1 truncate font-medium text-foreground">{data.user.email}</div>}
    </div>
  );
}

function ShoppingCount() {
  const plan = useApp((s) => s.plan);
  if (!plan) return null;
  return <span className="ml-auto size-2 rounded-full bg-primary" aria-label="есть активный список" />;
}

function useBuyCount() {
  return useApp((s) => s.buyList.filter((i) => i.qty > 0 && !i.checked).length);
}

/** Круглый значок профиля в шапке. */
function Avatar({ active, withName }: { active: boolean; withName?: boolean }) {
  const { data } = useSession();
  const label = data?.user?.name || data?.user?.email || "";
  const letter = label ? label[0].toUpperCase() : null;
  return (
    <Link
      href="/profile"
      aria-label="Профиль"
      aria-current={active ? "page" : undefined}
      className={cn("press flex items-center gap-2 rounded-full p-0.5 hover:bg-muted", withName && "pr-3")}
    >
      <span className={cn("grid size-9 place-items-center rounded-full border bg-muted text-sm font-bold", active && "border-primary bg-primary-soft text-primary")}>
        {letter ?? <User className="size-4" />}
      </span>
      {withName && <span className="max-w-40 truncate text-sm font-medium">{label || "Войти"}</span>}
    </Link>
  );
}

/** Строка быстрых ссылок: Рецепты · Докупить · Магазины. */
function QuickLinks({ path, className }: { path: string; className?: string }) {
  const buy = useBuyCount();
  return (
    <nav aria-label="Быстрые ссылки" className={cn("flex gap-2 overflow-x-auto scrollbar-none", className)}>
      {QUICK.map((q) => {
        const active = isActive(path, q.href);
        return (
          <Link
            key={q.href}
            href={q.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "press inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium [&_svg]:size-4",
              active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-border",
            )}
          >
            <q.icon />
            {q.label}
            {q.href === "/to-buy" && buy > 0 && (
              <span className={cn("grid min-w-5 place-items-center rounded-full px-1.5 text-xs font-semibold", active ? "bg-white/25" : "bg-primary text-primary-foreground")}>{buy}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);
  React.useEffect(() => setMoreOpen(false), [path]);
  const profileActive = isActive(path, "/profile");
  const moreActive = EXTRA.some((n) => isActive(path, n.href));
  // порядок внизу: Главная, Моё меню, Составить (по центру), Покупки, Ещё
  const bottom = [MAIN[0], MAIN[2], MAIN[1], MAIN[3]];

  return (
    <div className="min-h-dvh lg:flex">
      {/* Боковая панель (компьютер): только главные разделы */}
      <aside className="hidden print:!hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:gap-6 lg:border-r lg:bg-card lg:px-4 lg:py-6">
        <div className="px-2">
          <Logo />
        </div>
        <nav className="flex flex-col gap-1" aria-label="Основная навигация">
          {MAIN.map((n) => {
            const active = isActive(path, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "press flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                  active ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <n.icon className="size-5" />
                {n.label}
                {n.href === "/shopping" && <ShoppingCount />}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto">
          <SyncBadge />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Шапка (компьютер): быстрые ссылки слева, тема и профиль справа */}
        <header className="sticky top-0 z-30 hidden items-center justify-between gap-4 border-b bg-background/90 px-10 py-3 backdrop-blur print:hidden lg:flex">
          <QuickLinks path={path} />
          <div className="flex items-center gap-1">
            <ThemeToggle className="px-2" />
            <Avatar active={profileActive} withName />
          </div>
        </header>

        {/* Шапка (смартфон/планшет): логотип и профиль, ниже строка быстрых ссылок */}
        <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur print:hidden lg:hidden">
          <div className="flex items-center justify-between px-4 pt-2.5 pb-2">
            <Logo compact />
            <div className="flex items-center gap-0.5">
              <ThemeToggle className="px-2" />
              <Avatar active={profileActive} />
            </div>
          </div>
          <QuickLinks path={path} className="px-4 pb-2.5" />
        </header>

        <main key={path} className="page-enter mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-32 print:max-w-none print:p-0 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">{children}</main>
      </div>

      {/* Нижняя навигация (смартфон/планшет): плавающая панель с выпуклой кнопкой «Составить» */}
      <nav className="fixed inset-x-3 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-3xl border bg-card/95 shadow-[0_8px_24px_rgba(0,0,0,0.12)] backdrop-blur print:hidden lg:hidden" aria-label="Основная навигация">
        <div className="grid grid-cols-5">
          {bottom.map((n) => {
            const active = isActive(path, n.href);
            const central = n.href === "/planner";
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn("press flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium", active ? "text-primary" : "text-muted-foreground")}
              >
                {central ? (
                  <span className="-mt-6 grid size-[52px] place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_6px_14px_rgba(31,138,76,0.4)] transition-transform duration-200 ease-out">
                    <n.icon className="size-6" />
                  </span>
                ) : (
                  <n.icon className={cn("size-6 transition-transform duration-300 ease-out", active && "-translate-y-0.5 scale-110")} />
                )}
                <span className="truncate">{n.short}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={cn("press flex cursor-pointer flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium", moreActive || moreOpen ? "text-primary" : "text-muted-foreground")}
          >
            {moreOpen ? <X className="size-6" /> : <LayoutGrid className="size-6" />}
            Ещё
          </button>
        </div>
      </nav>
      {moreOpen && (
        <>
          <div className="fade-in fixed inset-0 z-30 bg-black/30 print:hidden lg:hidden" onClick={() => setMoreOpen(false)} aria-hidden />
          <div className="pop-in fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border bg-card p-2 shadow-xl print:hidden lg:hidden">
            {EXTRA.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn("press flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium", isActive(path, n.href) ? "bg-primary-soft text-primary" : "hover:bg-muted")}
              >
                <n.icon className="size-5" />
                {n.label}
              </Link>
            ))}
            <div className="mt-1 border-t pt-2">
              <SyncBadge />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between lg:mb-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">{title}</h1>
        {description && <div className="mt-1 text-sm text-muted-foreground lg:text-base">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
