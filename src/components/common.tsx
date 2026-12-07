"use client";

import { AlertTriangle, Info, RefreshCw } from "lucide-react";
import Link from "next/link";
import { cityById, cityPricesDate } from "@/data/cities";
import { ruDate, useCityId } from "@/lib/use-city";
import * as React from "react";
import { useCatalog } from "@/components/providers/catalog-provider";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import type { PriceSource, Recipe } from "@/domain/types";
import { DishArt } from "@/lib/dish-art";
import { PRICE_SOURCE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Изображение блюда: иллюстрация, которая автоматически рисуется по названию и составу (фотографии не используются). */
export function RecipeImage({
  recipe,
  className,
}: {
  recipe: Pick<Recipe, "id" | "name"> & Partial<Pick<Recipe, "ingredients" | "mealTypes">>;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  return <DishArt dish={recipe} className={cn("block", className)} />;
}

export function PriceSourceBadge({ source, className }: { source: PriceSource | null; className?: string }) {
  if (!source) return null;
  return (
    <Badge tone={source === "demo" ? "warning" : source === "manual" || source === "catalog" ? "primary" : "default"} className={className}>
      {PRICE_SOURCE_LABEL[source]}
    </Badge>
  );
}

export function DemoPricesNote({ className }: { className?: string }) {
  const cityId = useCityId();
  return (
    <div className={cn("flex gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-xs text-warning", className)}>
      <Info className="mt-0.5 size-4 shrink-0" />
      <p>
        Цены в магазинах — <b>ориентиры</b>, а не цены с кассы. Для большинства продуктов указаны <b>обычные цены (без акций) с сайта Шопоклик на {ruDate(cityPricesDate(cityId))}</b> ({cityById(cityId).name}, помечены «реальная цена с сайта»), для остальных — демонстрационные. Свои цены можно ввести вручную в разделе{" "}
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
        <div className="flex items-center gap-2 font-medium">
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
      <div className={cn("text-lg font-medium tabular sm:text-xl", tone === "primary" && "text-brand", tone === "danger" && "text-danger")}>{value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
