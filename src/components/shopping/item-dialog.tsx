"use client";

import { RotateCcw } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { PriceSourceBadge, StoreDot } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/primitives";
import type { BasketItem } from "@/domain/basket";
import type { CatalogIndex } from "@/domain/pricing";
import { applyProductSubstitution, substituteOptions } from "@/domain/substitutions";
import type { MenuPlan } from "@/domain/types";
import { formatMoney, formatQty, priceUnitLabel, unitShort } from "@/domain/units";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Редактирование позиции: количество, магазин, замена продукта. */
export function ItemDialog({ item, plan, index, open, onOpenChange }: { item: BasketItem | null; plan: MenuPlan; index: CatalogIndex; open: boolean; onOpenChange: (o: boolean) => void }) {
  const setShopping = useApp((s) => s.setShopping);
  const updatePlan = useApp((s) => s.updatePlan);
  const shopping = useApp((s) => s.shopping);
  const [qty, setQty] = React.useState("");
  const [paid, setPaid] = React.useState("");
  const product = item ? index.products.get(item.productId) : undefined;

  React.useEffect(() => {
    if (item && product) {
      setQty(String(Math.round(item.toBuy * 100) / 100));
      setPaid(String(Math.round(item.purchaseCost)));
    }
  }, [item, product, open]);

  if (!item || !product) return null;
  const storeIds = plan.settings.storeIds.filter((id) => index.catalog.stores.some((s) => s.id === id));
  const override = shopping.overrides[item.productId] ?? {};
  const subs = substituteOptions(item.productId, plan.settings, index).slice(0, 6);
  const curUnit = index.bestUnitPrice(item.productId, storeIds);

  const patch = (o: Partial<typeof override>) =>
    setShopping((s) => ({ ...s, overrides: { ...s.overrides, [item.productId]: { ...s.overrides[item.productId], ...o } } }));

  const saveQty = () => {
    const v = Number(qty.replace(",", "."));
    if (!Number.isFinite(v) || v < 0 || v > 100000) return toast.error("Введите корректное количество");
    patch({ qty: v });
    toast.success("Количество изменено, стоимость пересчитана");
  };

  const savePaid = () => {
    const v = Number(paid.replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(v) || v < 0 || v > 1_000_000) return toast.error("Введите сумму в рублях");
    patch({ price: Math.round(v * 100) / 100 });
    toast.success("Цена сохранена, бюджет пересчитан");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={product.name} description={`Для меню нужно ${formatQty(item.need, product.unit)}${item.fromPantry > 0 ? `, дома есть ${formatQty(item.fromPantry, product.unit)}` : ""}`}>
        <div className="space-y-5">
          <div>
            <Label htmlFor="qty">Сколько купить, {unitShort(product.unit)}</Label>
            <div className="mt-1.5 flex gap-2">
              <Input id="qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
              <Button onClick={saveQty}>Сохранить</Button>
            </div>
            {override.qty !== undefined && (
              <button type="button" className="mt-1.5 inline-flex items-center gap-1 text-xs text-brand hover:underline cursor-pointer" onClick={() => patch({ qty: undefined })}>
                <RotateCcw className="size-3" /> Вернуть расчёт по меню
              </button>
            )}
          </div>

          <div>
            <Label htmlFor="paid">Сколько заплатили за эту покупку, ₽</Label>
            <p className="text-xs text-muted-foreground">Если в магазине вышло дешевле или дороже, чем посчитало приложение, впишите сумму из чека.</p>
            <div className="mt-1.5 flex gap-2">
              <Input id="paid" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} />
              <Button onClick={savePaid}>Сохранить</Button>
            </div>
            {override.price !== undefined && (
              <button type="button" className="mt-1.5 inline-flex items-center gap-1 text-xs text-brand hover:underline cursor-pointer" onClick={() => patch({ price: undefined })}>
                <RotateCcw className="size-3" /> Вернуть расчётную цену
              </button>
            )}
          </div>

          <div>
            <Label>Магазин</Label>
            <ul className="mt-1.5 space-y-1.5">
              {storeIds.map((sid) => {
                const store = index.catalog.stores.find((s) => s.id === sid)!;
                const q = index.quote(item.productId, item.toBuy, sid);
                const active = item.storeId === sid;
                return (
                  <li key={sid}>
                    <button
                      type="button"
                      disabled={!q}
                      onClick={() => patch({ storeId: sid })}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
                        active ? "border-primary bg-primary-soft" : "hover:bg-muted",
                      )}
                    >
                      <StoreDot color={store.color} />
                      <span className="flex-1 font-medium">{store.name}</span>
                      {q ? (
                        <>
                          <span className="text-xs text-muted-foreground">{q.picks.map((p) => (p.loose ? formatQty(p.size * p.count, product.unit) : `${p.count} × ${p.label}`)).join(" + ")}</span>
                          <span className="font-medium tabular">{formatMoney(q.cost)}</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">нет в продаже</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {override.storeId && (
              <button type="button" className="mt-1.5 inline-flex items-center gap-1 text-xs text-brand hover:underline cursor-pointer" onClick={() => patch({ storeId: undefined })}>
                <RotateCcw className="size-3" /> Выбирать магазин автоматически
              </button>
            )}
            <div className="mt-2">
              <PriceSourceBadge source={item.priceSource} />
            </div>
          </div>

          {subs.length > 0 && (
            <div>
              <Label>Заменить продукт во всём меню</Label>
              <p className="text-xs text-muted-foreground">Блюда останутся прежними, продукт будет заменён во всех рецептах.</p>
              <ul className="mt-1.5 space-y-1.5">
                {subs.map((o) => {
                  const diff = curUnit !== null && o.unitPrice !== null ? (o.unitPrice - curUnit) * item.need : null;
                  return (
                    <li key={o.product.id}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm hover:bg-muted cursor-pointer"
                        onClick={() => {
                          updatePlan((p) => applyProductSubstitution(p, item.productId, o.product.id));
                          onOpenChange(false);
                          toast.success(`«${product.name}» заменён на «${o.product.name}». Стоимость пересчитана.`);
                        }}
                      >
                        <span className="flex-1">
                          {o.product.name}
                          {o.recommended && <span className="ml-1.5 text-xs text-brand">рекомендуем</span>}
                          {o.unitPrice !== null && (
                            <span className="block text-xs text-muted-foreground">
                              ≈ {formatMoney(o.unitPrice * (product.unit === "pcs" ? 1 : 1000))}/{priceUnitLabel(product.unit)}
                            </span>
                          )}
                        </span>
                        {diff !== null && (
                          <span className={cn("text-xs font-medium tabular", diff > 0 ? "text-danger" : "text-success")}>
                            {diff > 0 ? "+" : "−"}
                            {formatMoney(Math.abs(diff))}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
