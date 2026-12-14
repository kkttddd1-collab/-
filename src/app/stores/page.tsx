"use client";

import { Camera, Crown, Plus, Star, TrendingDown } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";
import { CityCard } from "@/components/city-picker";
import { WithCatalog } from "@/components/common";
import { LogoUploader, StoreMark } from "@/components/store-mark";
import { useCatalog } from "@/components/providers/catalog-provider";
import { PageHeader } from "@/components/layout/app-shell";
import { AddStoreDialog } from "@/components/stores/add-store-dialog";
import { PriceImportDialog } from "@/components/stores/price-import-dialog";
import { PriceEditor } from "@/components/stores/price-editor";
import { Button, ButtonArt } from "@/components/ui/button";
import { Badge, Segmented, Switch } from "@/components/ui/primitives";
import { computeNeeds } from "@/domain/aggregate";
import { compareStores } from "@/domain/compare";
import type { CatalogIndex } from "@/domain/pricing";
import { formatMoney, formatQty } from "@/domain/units";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

function StoresView({ index }: { index: CatalogIndex }) {
  const { base } = useCatalog();
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const removeStore = useApp((s) => s.removeStore);
  const plan = useApp((s) => s.plan);
  const pantry = useApp((s) => s.pantry);
  const updatePlan = useApp((s) => s.updatePlan);
  const [adding, setAdding] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [tab, setTab] = React.useState<"compare" | "prices">("compare");
  const stores = index.catalog.stores;

  /** Меняет настройки и сразу пересчитывает текущий список покупок. */
  const setBoth = (patch: Partial<typeof settings>) => {
    setSettings(patch);
    if (plan) updatePlan((p) => ({ ...p, settings: { ...p.settings, ...patch } }));
  };

  const toggleStore = (id: string) => {
    const on = settings.storeIds.includes(id);
    if (on && settings.storeIds.length === 1) return toast.error("Должен остаться хотя бы один магазин");
    setBoth({
      storeIds: on ? settings.storeIds.filter((x) => x !== id) : [...settings.storeIds, id],
      priorityStoreId: on && settings.priorityStoreId === id ? undefined : settings.priorityStoreId,
    });
  };

  const cmpStores = stores.map((s) => s.id);
  const comparison = React.useMemo(() => {
    if (!plan) return null;
    const needs = computeNeeds(plan, index.recipes, pantry);
    return compareStores(index, needs, cmpStores);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, pantry, index]);

  const best = comparison?.stores.find((s) => s.storeId === comparison.bestSingleStoreId);
  const worst = comparison?.stores.filter((s) => !s.missing.length).sort((a, b) => b.fullTotal - a.fullTotal)[0];

  const applyChoice = (opts: { strategy: "single" | "split"; priority?: string }) => {
    setSettings({ shoppingStrategy: opts.strategy, priorityStoreId: opts.priority, storeIds: Array.from(new Set([...settings.storeIds, ...(opts.priority ? [opts.priority] : [])])) });
    if (plan)
      updatePlan((p) => ({
        ...p,
        settings: {
          ...p.settings,
          shoppingStrategy: opts.strategy,
          priorityStoreId: opts.priority,
          storeIds: opts.strategy === "split" ? cmpStores : Array.from(new Set([...p.settings.storeIds, ...(opts.priority ? [opts.priority] : [])])),
        },
      }));
    toast.success("Список покупок пересчитан под выбранный вариант");
  };

  return (
    <>
      <PageHeader
        title="Магазины"
        description="Выберите, где покупать, сравните стоимость корзины и введите свои цены."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Добавить магазин
          </Button>
        }
      />

      <CityCard className="mb-4" />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[...stores]
          .sort((a, b) => Number(settings.storeIds.includes(b.id)) - Number(settings.storeIds.includes(a.id)))
          .map((s) => {
          const on = settings.storeIds.includes(s.id);
          const priority = settings.priorityStoreId === s.id;
          const storePrices = index.catalog.prices.filter((p) => p.storeId === s.id && p.price > 0);
          const count = storePrices.length;
          const realCount = storePrices.filter((p) => p.source === "catalog" || p.source === "manual").length;
          return (
            <div key={s.id} className={cn("rounded-2xl border bg-card p-4 transition-colors", !on && "border-dashed bg-muted/40")}>
              <div className="flex items-start gap-3">
                <StoreMark store={s} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 font-medium">
                    {s.name} {priority && <Star className="size-4 fill-accent text-accent" aria-label="приоритетный" />}
                  </div>
                  <div className="text-xs text-muted-foreground">{s.note}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {s.custom ? <Badge tone="primary">свои цены</Badge> : realCount > 0 ? <Badge tone="primary">реальные цены: {realCount} из {count}</Badge> : <Badge tone="warning">ориентировочные цены</Badge>}
                    {!s.custom && realCount > 0 && realCount < count && <Badge tone="warning">остальные — ориентир</Badge>}
                  </div>
                </div>
                <Switch checked={on} onCheckedChange={() => toggleStore(s.id)} aria-label={`Использовать ${s.name}`} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <LogoUploader store={s} />
                <Button size="sm" variant={priority ? "soft" : "outline"} disabled={!on} onClick={() => setBoth({ priorityStoreId: priority ? undefined : s.id, shoppingStrategy: "single" })}>
                  <Star /> {priority ? "Приоритетный" : "Сделать приоритетным"}
                </Button>
                {s.custom && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      if (confirm(`Удалить магазин «${s.name}» вместе с его ценами?`)) {
                        removeStore(s.id);
                        toast(`Магазин «${s.name}» удалён`);
                      }
                    }}
                  >
                    <ButtonArt name="trash" /> Удалить
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <Segmented
          ariaLabel="Раздел"
          className="max-w-md"
          value={tab}
          onChange={setTab}
          options={[
            { value: "compare", label: "Сравнение корзины" },
            { value: "prices", label: "Цены вручную" },
          ]}
        />
      </div>

      {tab === "prices" && base && (
        <div className="mt-4 rounded-2xl border bg-card p-4">
          <Button variant="outline" className="mb-3" onClick={() => setImporting(true)}>
            <Camera /> Добавить цены: фото чека или файл
          </Button>
          <PriceEditor index={index} base={base} />
        </div>
      )}

      {tab === "compare" &&
        (!comparison ? (
          <div className="mt-4 rounded-2xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
            Сравнение строится по списку покупок из вашего меню.{" "}
            <Link href="/planner" className="font-medium text-brand">
              Составьте меню
            </Link>
            , чтобы увидеть, где корзина выйдет дешевле.
          </div>
        ) : comparison.rows.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Покупать ничего не нужно — всё есть дома.</p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[...comparison.stores]
                .sort((a, b) => a.fullTotal - b.fullTotal)
                .map((q) => {
                  const s = stores.find((x) => x.id === q.storeId)!;
                  const isBest = q.storeId === comparison.bestSingleStoreId;
                  const diff = best ? q.fullTotal - best.fullTotal : 0;
                  return (
                    <div key={q.storeId} className={cn("rounded-2xl border bg-card p-4", isBest && "border-primary ring-2 ring-primary/20")}>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 font-medium">
                          <StoreMark store={s} size="sm" /> {s.name}
                        </span>
                        {isBest && (
                          <Badge tone="primary">
                            <Crown /> выгоднее всего
                          </Badge>
                        )}
                      </div>
                      <div className="mt-2 font-display text-2xl tabular">{formatMoney(q.fullTotal)}</div>
                      <div className="text-xs text-muted-foreground">
                        {q.missing.length ? `нет ${q.missing.length} товаров — докупить в другом магазине` : "вся корзина в одном магазине"}
                      </div>
                      {diff > 0 && <div className="mt-1 text-sm text-danger tabular">+{formatMoney(diff)} к лучшему</div>}
                      <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => applyChoice({ strategy: "single", priority: q.storeId })}>
                        Покупать здесь
                      </Button>
                    </div>
                  );
                })}
              <div className="rounded-2xl border bg-success-soft p-4">
                <div className="flex items-center gap-2 font-medium text-success">
                  <TrendingDown className="size-4" /> В разных магазинах
                </div>
                <div className="mt-2 font-display text-2xl tabular">{formatMoney(comparison.splitTotal)}</div>
                <div className="text-xs text-muted-foreground">
                  {Object.entries(comparison.splitByStore)
                    .map(([sid, v]) => `${stores.find((x) => x.id === sid)?.name}: ${formatMoney(v)}`)
                    .join(" · ")}
                </div>
                <div className="mt-1 text-sm font-medium text-success">
                  {comparison.splitSavings > 0 ? `Экономия ${formatMoney(comparison.splitSavings)}` : "Выгоды нет — проще в одном магазине"}
                </div>
                <Button size="sm" className="mt-3 w-full" onClick={() => applyChoice({ strategy: "split" })}>
                  Разделить покупки
                </Button>
              </div>
            </div>

            {best && worst && worst.storeId !== best.storeId && (
              <p className="rounded-xl bg-muted px-4 py-3 text-sm">
                Разница между самым дорогим и самым дешёвым магазином — <b className="tabular">{formatMoney(worst.fullTotal - best.fullTotal)}</b>.
              </p>
            )}

            <div className="overflow-hidden rounded-2xl border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium sm:px-4">Продукт</th>
                      {comparison.stores.map((q) => (
                        <th key={q.storeId} className="px-1.5 py-2.5 text-right text-[11px] font-medium sm:px-3 sm:text-xs">
                          {stores.find((x) => x.id === q.storeId)?.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {comparison.rows.map((r) => {
                      const p = index.products.get(r.productId)!;
                      return (
                        <tr key={r.productId}>
                          <td className="px-3 py-2 sm:px-4">
                            {p.name}
                            <div className="text-xs text-muted-foreground">{formatQty(r.toBuy, p.unit)}</div>
                          </td>
                          {comparison.stores.map((q) => {
                            const v = r.costs[q.storeId];
                            const cheapest = r.cheapestStoreId === q.storeId;
                            return (
                              <td key={q.storeId} className={cn("whitespace-nowrap px-1.5 py-2 text-right tabular sm:px-3", cheapest && "font-medium text-success")}>
                                {v === null ? <span className="text-muted-foreground">нет</span> : formatMoney(v)}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="border-t px-4 py-2 text-xs text-muted-foreground">Стоимость с учётом фасовки: столько придётся заплатить на кассе. Зелёным — самая низкая цена.</p>
            </div>
          </div>
        ))}

      <PriceImportDialog index={index} open={importing} onOpenChange={setImporting} />
      <AddStoreDialog open={adding} onOpenChange={setAdding} index={index} />
    </>
  );
}

export default function StoresPage() {
  return <WithCatalog>{(index) => <StoresView index={index} />}</WithCatalog>;
}
