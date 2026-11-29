"use client";

import {
  BookOpen,
  CalendarDays,
  Home,
  LayoutGrid,
  ListChecks,
  ShoppingBasket,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import * as React from "react";
import { ThemeToggle } from "@/components/providers/theme";
import { useSyncStatus } from "@/components/providers/sync-provider";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

const NAV = [
  { href: "/", label: "Главная", icon: Home },
  { href: "/planner", label: "Составить меню", icon: SlidersHorizontal },
  { href: "/menu", label: "Моё меню", icon: CalendarDays },
  { href: "/shopping", label: "Список покупок", icon: ListChecks },
  { href: "/to-buy", label: "Докупить", icon: ShoppingCart },
  { href: "/stores", label: "Магазины", icon: Store },
  { href: "/recipes", label: "Рецепты", icon: BookOpen },
  { href: "/profile", label: "Профиль", icon: User },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-semibold">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
        <ShoppingBasket className="size-5" />
      </span>
      <span className="leading-tight">
        Умная корзина
        <span className="block text-xs font-normal text-muted-foreground">меню и покупки</span>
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
        <span
          className={cn(
            "size-2 rounded-full",
            status === "synced" ? "bg-primary" : status === "error" ? "bg-danger" : status === "guest" ? "bg-input" : "bg-accent animate-pulse",
          )}
        />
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

function BuyCount() {
  const n = useApp((s) => s.buyList.filter((i) => i.qty > 0 && !i.checked).length);
  if (!n) return null;
  return <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">{n}</span>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);
  React.useEffect(() => setMoreOpen(false), [path]);

  const bottom = [NAV[0], NAV[2], NAV[1], NAV[3]];
  const more = [NAV[4], NAV[5], NAV[6], NAV[7]];
  const moreActive = more.some((n) => isActive(path, n.href));

  return (
    <div className="min-h-dvh lg:flex">
      {/* Боковая навигация (компьютер) */}
      <aside className="print:!hidden hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:gap-6 lg:border-r lg:bg-card lg:px-4 lg:py-6 lg:sticky lg:top-0 lg:h-dvh">
        <div className="px-2">
          <Logo />
        </div>
        <nav className="flex flex-col gap-1" aria-label="Основная навигация">
          {NAV.map((n) => {
            const active = isActive(path, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <n.icon className="size-5" />
                {n.label}
                {n.href === "/shopping" && <ShoppingCount />}
                {n.href === "/to-buy" && <BuyCount />}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-2">
          <ThemeToggle withLabel className="text-muted-foreground" />
          <SyncBadge />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Шапка (смартфон/планшет) */}
        <header className="print:hidden sticky top-0 z-30 flex items-center justify-between border-b bg-card/90 px-4 py-2.5 backdrop-blur lg:hidden">
          <Logo />
          <ThemeToggle className="px-2" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 print:max-w-none print:p-0 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">{children}</main>
      </div>

      {/* Нижняя навигация (смартфон/планшет) */}
      <nav className="print:hidden fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur pb-safe lg:hidden" aria-label="Навигация">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {bottom.map((n) => {
            const active = isActive(path, n.href);
            const central = n.href === "/planner";
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center gap-0.5 pt-2 pb-1 text-[11px] font-medium", active ? "text-primary" : "text-muted-foreground")}
              >
                {central ? (
                  <span className={cn("-mt-5 grid size-12 place-items-center rounded-2xl shadow-lg", active ? "bg-primary text-primary-foreground" : "bg-primary text-primary-foreground")}>
                    <n.icon className="size-6" />
                  </span>
                ) : (
                  <n.icon className="size-6" />
                )}
                <span className="truncate">{central ? "Составить" : n.label.replace("Список покупок", "Покупки")}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={cn("flex flex-col items-center gap-0.5 pt-2 pb-1 text-[11px] font-medium cursor-pointer", moreActive || moreOpen ? "text-primary" : "text-muted-foreground")}
          >
            {moreOpen ? <X className="size-6" /> : <LayoutGrid className="size-6" />}
            Ещё
          </button>
        </div>
      </nav>
      {moreOpen && (
        <>
          <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setMoreOpen(false)} aria-hidden />
          <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 rounded-2xl border bg-card p-2 shadow-xl lg:hidden">
            {more.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn("flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium", isActive(path, n.href) ? "bg-primary-soft text-primary" : "hover:bg-muted")}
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
