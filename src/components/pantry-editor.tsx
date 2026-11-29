"use client";

import { Plus, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import { formatQty, unitShort } from "@/domain/units";
import { PREF_CATEGORY_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Список продуктов, которые есть дома (учитываются при расчёте корзины и подсказках). */
export function PantryEditor({ index, compact }: { index: CatalogIndex; compact?: boolean }) {
  const pantry = useApp((s) => s.pantry);
  const upsertPantry = useApp((s) => s.upsertPantry);
  const removePantry = useApp((s) => s.removePantry);
  const [pid, setPid] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [expires, setExpires] = React.useState("");
  const products = React.useMemo(() => [...index.products.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")), [index]);
  const unit = pid ? index.products.get(pid)?.unit : undefined;
  const today = new Date().toISOString().slice(0, 10);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(amount.replace(",", "."));
    if (!pid) return toast.error("Выберите продукт");
    if (!Number.isFinite(v) || v <= 0 || v > 1e6) return toast.error("Введите количество больше нуля");
    upsertPantry({ productId: pid, amount: v, expiresAt: expires || undefined });
    toast.success(`«${index.products.get(pid)?.name}» добавлен в запасы`);
    setPid("");
    setAmount("");
    setExpires("");
  };

  const sorted = [...pantry].sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"));

  return (
    <div className="space-y-3">
      <form onSubmit={add} className={cn("grid gap-2", compact ? "grid-cols-[1fr_90px_auto]" : "grid-cols-[1fr_1fr_auto]")}>
        <Select aria-label="Продукт" value={pid} onChange={(e) => setPid(e.target.value)} className={cn(!compact && "col-span-3")}>
          <option value="">Какой продукт есть дома?</option>
          {Object.entries(PREF_CATEGORY_LABELS).map(([cat, label]) => (
            <optgroup key={cat} label={label}>
              {products
                .filter((p) => p.category === cat)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
        <div className="relative">
          <Input aria-label="Количество" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Сколько" className="pr-9" />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{unit ? unitShort(unit) : ""}</span>
        </div>
        {!compact && <Input aria-label="Годен до" type="date" min={today} value={expires} onChange={(e) => setExpires(e.target.value)} />}
        <Button type="submit" aria-label="Добавить в запасы">
          <Plus /> {!compact && "Добавить"}
        </Button>
      </form>
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">Пока пусто. Добавьте продукты, которые уже есть дома — их не придётся покупать.</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {sorted.map((p) => {
            const prod = index.products.get(p.productId);
            if (!prod) return null;
            const soon = p.expiresAt && (new Date(p.expiresAt).getTime() - Date.now()) / 864e5 < 3;
            return (
              <li key={p.productId} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  {prod.name}
                  {p.expiresAt && (
                    <span className={cn("block text-xs", soon ? "text-danger" : "text-muted-foreground")}>
                      годен до {new Date(p.expiresAt).toLocaleDateString("ru-RU")}
                      {soon && " — используйте в первую очередь"}
                    </span>
                  )}
                </span>
                <span className="font-medium tabular">{formatQty(p.amount, prod.unit)}</span>
                <Button size="icon-sm" variant="ghost" aria-label={`Удалить ${prod.name}`} onClick={() => removePantry(p.productId)}>
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
