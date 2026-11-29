"use client";

import { RotateCcw, Search } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { PriceSourceBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import type { Catalog } from "@/domain/types";
import { formatMoney, priceUnitLabel } from "@/domain/units";
import { useApp } from "@/store/app-store";

function PriceInput({ value, onSave, label }: { value: number | null; onSave: (v: number | null) => void; label: string }) {
  const [text, setText] = React.useState(value === null ? "" : String(value));
  React.useEffect(() => setText(value === null ? "" : String(value)), [value]);
  const commit = () => {
    const t = text.trim().replace(",", ".");
    if (t === "" && value === null) return;
    if (t === "") return onSave(null);
    const v = Number(t);
    if (!Number.isFinite(v) || v < 0 || v > 1_000_000) {
      toast.error("Некорректная цена");
      setText(value === null ? "" : String(value));
      return;
    }
    if (v !== value) onSave(v);
  };
  return (
    <div className="relative w-28">
      <Input
        aria-label={label}
        inputMode="decimal"
        value={text}
        placeholder="нет"
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        className="h-9 pr-7 text-right"
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">₽</span>
    </div>
  );
}

/** Ручное редактирование цен по упаковкам выбранного магазина. */
export function PriceEditor({ index, base }: { index: CatalogIndex; base: Catalog }) {
  const setPrice = useApp((s) => s.setPrice);
  const resetPrice = useApp((s) => s.resetPrice);
  const [storeId, setStoreId] = React.useState(index.catalog.stores[0]?.id ?? "");
  const [q, setQ] = React.useState("");
  const query = q.trim().toLowerCase();
  const store = index.catalog.stores.find((s) => s.id === storeId);
  const priceMap = new Map(index.catalog.prices.filter((p) => p.storeId === storeId).map((p) => [p.packageId, p]));
  const baseMap = new Map(base.prices.filter((p) => p.storeId === storeId).map((p) => [p.packageId, p]));

  const products = [...index.products.values()]
    .filter((p) => !query || p.name.toLowerCase().includes(query))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select aria-label="Магазин" value={storeId} onChange={(e) => setStoreId(e.target.value)} className="sm:w-56">
          {index.catalog.stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти продукт" className="pl-9" aria-label="Поиск продукта" />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Введите цену с ценника — она заменит демонстрационную. Пустое поле — товара нет в магазине. Для весовых товаров — цена за кг (л).
      </p>
      <ul className="max-h-[60vh] divide-y overflow-y-auto rounded-xl border">
        {products.map((p) =>
          index.packages(p.id).map((pkg) => {
            const pr = priceMap.get(pkg.id);
            const isManual = pr?.source === "manual";
            const hasBase = baseMap.has(pkg.id);
            return (
              <li key={pkg.id} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{p.name}</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {pkg.loose ? `на развес, за ${priceUnitLabel(p.unit)}` : pkg.label}
                    {pr && <PriceSourceBadge source={pr.source} />}
                    {hasBase && isManual && <span>· демо {formatMoney(baseMap.get(pkg.id)!.price)}</span>}
                  </div>
                </div>
                <PriceInput
                  label={`Цена: ${p.name}, ${pkg.label}`}
                  value={pr && pr.price > 0 ? pr.price : null}
                  onSave={(v) => {
                    if (v === null) {
                      if (store?.custom) resetPrice(storeId, pkg.id);
                      else setPrice({ storeId, packageId: pkg.id, price: 0, source: "manual", updatedAt: new Date().toISOString().slice(0, 10) });
                    } else setPrice({ storeId, packageId: pkg.id, price: v, source: "manual", updatedAt: new Date().toISOString().slice(0, 10) });
                    toast.success("Цена сохранена, расчёты обновлены");
                  }}
                />
                {isManual && hasBase ? (
                  <Button size="icon-sm" variant="ghost" aria-label="Вернуть демо-цену" title="Вернуть демо-цену" onClick={() => resetPrice(storeId, pkg.id)}>
                    <RotateCcw />
                  </Button>
                ) : (
                  <span className="size-8" />
                )}
              </li>
            );
          }),
        )}
      </ul>
    </div>
  );
}
