"use client";

import { User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import * as React from "react";
import { AppearanceButton } from "@/components/appearance-editor";
import { BrandMark } from "@/components/brand-mark";
import { CityBanner, CityButton, PricesAttribution } from "@/components/city-picker";
import { NavArt, type NavArtName } from "@/components/nav-art";
import { useCatalog } from "@/components/providers/catalog-provider";
import { ThemeToggle } from "@/components/providers/theme";
import { SupportButton } from "@/components/support-dialog";
import { useSyncStatus } from "@/components/providers/sync-provider";
import { computeBasketView } from "@/lib/basket-view";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Разделы боковой панели на компьютере. */
const MAIN: { href: string; label: string; art: NavArtName }[] = [
  { href: "/", label: "Главная", art: "home" },
  { href: "/menu", label: "Моё меню", art: "menu" },
  { href: "/shopping", label: "Список покупок", art: "list" },
  { href: "/pantry", label: "Холодильник", art: "fridge" },
];

/** Нижняя панель на телефоне: пять равных пунктов. «Составить меню» открывается с главной и из меню. */
const BOTTOM: { href: string; label: string; art: NavArtName }[] = [
  { href: "/", label: "Главная", art: "home" },
  { href: "/menu", label: "Меню", art: "menu" },
  { href: "/pantry", label: "Холодильник", art: "fridge" },
  { href: "/shopping", label: "Покупки", art: "list" },
  { href: "/profile", label: "Профиль", art: "profile" },
];

/** Остальные разделы — строка ссылок в шапке на компьютере; на телефоне они на главной странице («Что ещё можно»). */
const QUICK: { href: string; label: string; art: NavArtName }[] = [
  { href: "/planner", label: "Составить меню", art: "planner" },
  { href: "/recipes", label: "Рецепты", art: "recipes" },
  { href: "/cook", label: "Что приготовить", art: "cook" },
  { href: "/to-buy", label: "Докупить", art: "buy" },
  { href: "/stores", label: "Магазины", art: "stores" },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

/** Название сайта: ведёт на главную. Без рамки, чтобы не выглядеть кнопкой с другим действием. `large` — для боковой панели на компьютере. */
function Logo({ large }: { large?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Самобранка: на главную"
      className={cn("press inline-flex items-center rounded-xl leading-none transition-colors hover:text-brand", large ? "gap-2.5" : "h-10 gap-2 max-[379px]:gap-1.5")}
    >
      {/* На узких телефонах (iPhone SE и mini, старые Android) знак и слово чуть меньше, чтобы все кнопки справа помещались. */}
      <BrandMark size={large ? 50 : 34} className={large ? undefined : "max-[379px]:size-7 max-[359px]:size-[26px]"} />
      <span className="flex min-w-0 flex-col">
        <span className={cn("font-wordmark", large ? "text-[26px]" : "text-[22px] max-[379px]:text-[18px] max-[359px]:text-[17px]")}>Самобранка</span>
        <span className={cn("whitespace-nowrap font-normal text-muted-foreground", large ? "mt-1.5 text-[12.5px]" : "mt-1 text-[10.5px] max-[379px]:text-[9.5px] max-[359px]:hidden")}>меню и покупки на неделю</span>
      </span>
    </Link>
  );
}

/** Плашка раздела: одинаковая в верхней строке и в боковой панели. `full` — на всю ширину (боковая панель). */
function NavChip({
  href,
  label,
  art,
  active,
  badge,
  full,
  compact,
}: {
  href: string;
  label: string;
  art: NavArtName;
  active: boolean;
  badge?: number;
  full?: boolean;
  /** Узкий экран: у неактивной плашки только иллюстрация (подпись в подсказке). */
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      title={label}
      className={cn(
        "press group inline-flex shrink-0 items-center rounded-xl border-solid text-sm transition-[transform,background-color,border-color,box-shadow] duration-200 sm:hover:-translate-y-px",
        full ? "h-12 gap-2.5 py-1 pr-3 pl-2 text-[15px]" : "h-11 gap-1.5 py-1 pr-2 pl-1.5 2xl:gap-2 2xl:pr-3.5 2xl:pl-2",
        active ? "border border-primary/50 bg-primary-soft font-medium text-brand shadow-sm" : "border border-primary/20 text-foreground/85 hover:border-primary/40 hover:bg-primary-soft/60 hover:text-brand",
      )}
    >
      <NavArt name={art} className={cn("transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110", full ? "size-[34px]" : "size-8")} />
      <span className={compact && !active ? "max-2xl:sr-only" : ""}>{label}</span>
      {!!badge && badge > 0 && <span className={cn("tabular grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs leading-5 text-primary-foreground", full && "ml-auto")}>{badge}</span>}
    </Link>
  );
}

function SyncBadge() {
  const status = useSyncStatus((s) => s.status);
  const peers = useSyncStatus((s) => s.peers);
  const remoteAt = useSyncStatus((s) => s.remoteAt);
  const { data } = useSession();
  // «Обновлено с другого устройства» показываем несколько секунд.
  const [flash, setFlash] = React.useState(false);
  React.useEffect(() => {
    if (!remoteAt) return;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 4000);
    return () => clearTimeout(t);
  }, [remoteAt]);
  const text =
    status === "synced"
      ? flash
        ? "Обновлено с другого устройства"
        : peers > 0
          ? `Открыто на ${peers + 1} ${(peers + 1) % 10 === 1 && (peers + 1) % 100 !== 11 ? "устройстве" : "устройствах"}`
          : "Сохранено в профиле"
      : {
          guest: "Без аккаунта: только на этом устройстве",
          loading: "Загружаем профиль…",
          saving: "Сохраняем…",
          error: "Ошибка синхронизации",
          offline: "Нет связи — сохраним, когда появится",
        }[status];
  return (
    <div className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
      <div className="flex items-center gap-2">
        <span className={cn("size-2 rounded-full", status === "synced" ? "bg-success" : status === "error" ? "bg-danger" : status === "guest" ? "bg-input" : "bg-accent animate-pulse")} />
        {text}
      </div>
      {data?.user?.email && <div className="mt-1 truncate font-medium text-foreground">{data.user.email}</div>}
    </div>
  );
}

/** Сколько позиций осталось купить в списке покупок (без отмеченных). */
function useShoppingLeft(): number {
  const { index } = useCatalog();
  const plan = useApp((s) => s.plan);
  const pantry = useApp((s) => s.pantry);
  const shopping = useApp((s) => s.shopping);
  return React.useMemo(() => {
    if (!plan || !index) return 0;
    const view = computeBasketView(index, plan, pantry, shopping);
    return view.items.filter((i) => i.toBuy > 0 && !shopping.checked[i.productId]).length + view.manual.filter((m) => !shopping.checked[m.id]).length;
  }, [index, plan, pantry, shopping]);
}

function useBuyCount() {
  return useApp((s) => s.buyList.filter((i) => i.qty > 0 && !i.checked).length);
}

/** Значок профиля в шапке. */
function Avatar({ active, withName }: { active: boolean; withName?: boolean }) {
  const { data } = useSession();
  const label = data?.user?.name || data?.user?.email || "";
  const letter = label ? label[0].toUpperCase() : null;
  return (
    <Link href="/profile" aria-label="Профиль" aria-current={active ? "page" : undefined} className={cn("press flex items-center gap-2 rounded-xl p-0.5 hover:bg-muted", withName && "pr-3")}>
      <span className={cn("grid size-8 place-items-center rounded-[10px] bg-muted text-sm text-muted-foreground", active && "bg-primary-soft text-brand")}>{letter ?? <User className="size-4" />}</span>
      {withName && <span className="max-w-40 truncate text-sm">{label || "Войти"}</span>}
    </Link>
  );
}

/** Строка разделов в шапке: плашки с иллюстрацией; активная залита акцентом и в рамке. */
function QuickLinks({ path, className }: { path: string; className?: string }) {
  const buy = useBuyCount();
  return (
    <nav aria-label="Разделы" className={cn("flex gap-2 overflow-x-auto py-2 scrollbar-none", className)}>
      {QUICK.map((q) => (
        <NavChip key={q.href} href={q.href} label={q.label} art={q.art} active={isActive(path, q.href)} badge={q.href === "/to-buy" ? buy : undefined} compact />
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const profileActive = isActive(path, "/profile");
  const bottomIndex = BOTTOM.findIndex((n) => isActive(path, n.href));
  const shoppingLeft = useShoppingLeft();

  return (
    <div className="min-h-dvh lg:flex">
      {/* Боковая панель (компьютер) */}
      <aside className="hidden print:!hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:gap-6 lg:border-r lg:bg-card lg:px-4 lg:py-6">
        <div className="px-1 pb-2">
          <Logo large />
        </div>
        <nav className="flex flex-col gap-2" aria-label="Основная навигация">
          {MAIN.map((n) => (
            <NavChip key={n.href} href={n.href} label={n.label} art={n.art} active={isActive(path, n.href)} badge={n.href === "/shopping" ? shoppingLeft : undefined} full />
          ))}
        </nav>
        <div className="mt-auto">
          <SyncBadge />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col pb-[var(--bottom-nav-h)] print:pb-0 lg:pb-0">
        {/* Шапка (компьютер): ссылки слева, тема и профиль справа */}
        <header className="sticky top-0 z-30 hidden items-center justify-between gap-4 border-b bg-background/95 px-6 backdrop-blur print:hidden lg:flex xl:px-10">
          <QuickLinks path={path} />
          <div className="flex items-center gap-1">
            <CityButton />
            <SupportButton />
            <AppearanceButton className="px-2" />
            <ThemeToggle className="px-2" />
            <Avatar active={profileActive} withName />
          </div>
        </header>

        {/* Шапка (телефон): название и профиль, ниже ссылки */}
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur print:hidden lg:hidden">
          <div className="flex h-12 items-center justify-between px-4 max-[379px]:px-3 max-[359px]:px-2.5">
            <Logo />
            <div className="flex items-center gap-0.5">
              <CityButton className="max-[399px]:px-1.5 max-[359px]:px-1" />
              <SupportButton className="max-[399px]:size-8" />
              <AppearanceButton className="px-2 max-[399px]:px-1.5 max-[359px]:px-1" />
              <ThemeToggle className="px-2 max-[399px]:px-1.5 max-[359px]:px-1" />
              <Avatar active={profileActive} />
            </div>
          </div>
        </header>

        <CityBanner />
        <main key={path} className="page-enter mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-6 print:max-w-none print:p-0 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 pb-4 print:hidden sm:px-6 lg:px-10">
          <PricesAttribution />
          <p className="mt-2 text-xs text-muted-foreground">
            <Link href="/privacy" className="underline-offset-2 hover:underline">
              Политика конфиденциальности
            </Link>
            {" · "}
            <Link href="/terms" className="underline-offset-2 hover:underline">
              Соглашение
            </Link>
          </p>
        </footer>
        {/* Нижняя панель (телефон и планшет). Закреплена через fixed, а не sticky: на iPhone липкая панель отстаёт от прокрутки,
            «плавает» и пропадает. Место под неё отдано отступом колонки (--bottom-nav-h). */}
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background print:hidden lg:hidden" aria-label="Основная навигация" style={{ paddingBottom: "max(env(safe-area-inset-bottom), 0.875rem)", transform: "translateZ(0)" }}>
          <div className="relative mx-auto grid max-w-md grid-cols-5 px-3 pt-2 pb-2">
            <span
              aria-hidden
              className="nav-indicator pointer-events-none absolute top-2 bottom-2 rounded-[12px] border border-primary/40 bg-primary-soft"
              style={{ left: "calc(0.75rem + 2px)", width: "calc((100% - 1.5rem) / 5 - 4px)", transform: `translateX(calc(${Math.max(bottomIndex, 0)} * (100% + 4px)))`, opacity: bottomIndex < 0 ? 0 : 1 }}
            />
            {BOTTOM.map((n) => {
              const active = isActive(path, n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("press relative grid min-w-0 justify-items-center gap-1 rounded-[10px] px-0 py-2 text-[10px] leading-3", active ? "text-brand" : "text-muted-foreground")}
                >
                  <NavArt name={n.art} className="nav-icon size-6" />
                  <span className="max-w-full truncate">{n.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between lg:mb-7">
      <div>
        <h1 className="font-display text-[28px] leading-8 lg:text-3xl lg:leading-9">{title}</h1>
        {description && <div className="mt-1 text-sm text-muted-foreground lg:text-base">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
