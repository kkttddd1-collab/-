"use client";

import { AlertTriangle, Info, RefreshCw } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { useCatalog } from "@/components/providers/catalog-provider";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import type { PriceSource, Recipe } from "@/domain/types";
import { PRICE_SOURCE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

const GRADIENTS = [
  "from-amber-100 to-orange-200 dark:from-amber-900/40 dark:to-orange-900/40",
  "from-emerald-100 to-lime-200 dark:from-emerald-900/40 dark:to-lime-900/30",
  "from-rose-100 to-orange-100 dark:from-rose-900/40 dark:to-orange-900/30",
  "from-sky-100 to-cyan-200 dark:from-sky-900/40 dark:to-cyan-900/30",
  "from-yellow-100 to-amber-200 dark:from-yellow-900/40 dark:to-amber-900/30",
  "from-violet-100 to-fuchsia-100 dark:from-violet-900/40 dark:to-fuchsia-900/30",
];

function hashIdx(s: string, n: number) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % n;
}

/**
 * Изображение блюда. Если у рецепта есть imageUrl — показываем фото,
 * иначе — оформленную иллюстрацию (эмодзи на фирменном градиенте).
 */
export function RecipeImage({ recipe, className, size = "md" }: { recipe: Pick<Recipe, "id" | "name" | "emoji" | "imageUrl">; className?: string; size?: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = React.useState(false);
  const emojiSize = { sm: "text-2xl", md: "text-5xl", lg: "text-7xl" }[size];
  if (recipe.imageUrl && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={recipe.imageUrl} alt={recipe.name} onError={() => setFailed(true)} referrerPolicy="no-referrer" className={cn("object-cover", className)} loading="lazy" />;
  }
  return (
    <div role="img" aria-label={recipe.name} className={cn("grid place-items-center bg-gradient-to-br", GRADIENTS[hashIdx(recipe.id, GRADIENTS.length)], className)}>
      <span className={cn(emojiSize, "drop-shadow-sm select-none")} aria-hidden>
        {recipe.emoji || "🍽️"}
      </span>
    </div>
  );
}

export function PriceSourceBadge({ source, className }: { source: PriceSource | null; className?: string }) {
  if (!source) return null;
  return (
    <Badge tone={source === "demo" ? "warning" : source === "manual" ? "primary" : "default"} className={className}>
      {PRICE_SOURCE_LABEL[source]}
    </Badge>
  );
}

export function DemoPricesNote({ className }: { className?: string }) {
  return (
    <div className={cn("flex gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-xs text-warning", className)}>
      <Info className="mt-0.5 size-4 shrink-0" />
      <p>
        Цены Пятёрочки, Магнита и Чижика — <b>демонстрационные ориентиры</b>, а не актуальные цены магазинов. Свои цены можно ввести вручную в разделе{" "}
        <Link href="/stores" className="underline font-medium">
          «Магазины»
        </Link>
        .
      </p>
    </div>
  );
}

/** Показывает загрузку/ошибку каталога и рендерит содержимое, когда каталог готов. */
export function WithCatalog({ children }: { children: (index: CatalogIndex) => React.ReactNode }) {
  const { index, loading, error, reload } = useCatalog();
  const hydrated = useApp((s) => s.hydrated);
  if (error)
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-5 text-danger">
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="size-5" /> Не удалось загрузить каталог продуктов
        </div>
        <p className="text-sm">{error}. Проверьте подключение к интернету и попробуйте ещё раз.</p>
        <Button variant="outline" onClick={reload}>
          <RefreshCw /> Повторить
        </Button>
      </div>
    );
  if (loading || !index || !hydrated)
    return (
      <div className="space-y-3" aria-busy>
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  return <>{children(index)}</>;
}

export function StoreDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ background: color }} aria-hidden />;
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "primary" | "danger" | "default" }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("text-lg font-semibold tabular sm:text-xl", tone === "primary" && "text-primary", tone === "danger" && "text-danger")}>{value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
