"use client";

import { Plus, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import { formatQty, unitShort } from "@/domain/units";
import { PREF_CATEGORY_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const inDays = (n: number) => iso(new Date(Date.now() + n * 864e5));

const AMOUNT_PRESETS: Record<string, number[]> = { g: [100, 250, 500, 1000], ml: [250, 500, 1000, 2000], pcs: [1, 2, 5, 10] };

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "press cursor-pointer rounded-full border px-3.5 py-2 text-sm font-medium",
        active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

/** Список продуктов, которые есть дома (учитываются при расчёте корзины и подсказках). */
export function PantryEditor({ index, compact }: { index: CatalogIndex; compact?: boolean }) {
  const pantry = useApp((s) => s.pantry);
  const upsertPantry = useApp((s) => s.upsertPantry);
  const removePantry = useApp((s) => s.removePantry);
  const [pid, setPid] = React.useState("");
  const [amount, setAmount] = React.useState("");
  // Срок годности: none — без срока, число — через N дней, custom — выбранная дата.
  const [exp, setExp] = React.useState<"none" | number | "custom">("none");
  const [custom, setCustom] = React.useState("");
  const products = React.useMemo(() => [...index.products.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")), [index]);
  const product = pid ? index.products.get(pid) : undefined;
  const unit = product?.unit;
  const today = iso(new Date());
  const usual = product?.shelfLifeDays;

  const expiresAt = exp === "none" ? undefined : exp === "custom" ? custom || undefined : inDays(exp);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(amount.replace(",", "."));
    if (!pid) return toast.error("Выберите продукт");
    if (!Number.isFinite(v) || v <= 0 || v > 1e6) return toast.error("Введите количество больше нуля");
    if (exp === "custom" && !custom) return toast.error("Выберите дату или другой срок");
    upsertPantry({ productId: pid, amount: v, expiresAt });
    toast.success(`«${product?.name}» добавлен в запасы`);
    setPid("");
    setAmount("");
    setExp("none");
    setCustom("");
  };

  const sorted = [...pantry].sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"));

  return (
    <div className="space-y-3">
      <form onSubmit={add} className="space-y-4">
        <div>
          <Label htmlFor="pantry-product">Продукт</Label>
          <Select id="pantry-product" aria-label="Продукт" value={pid} onChange={(e) => setPid(e.target.value)} className="mt-1.5 h-12 text-base">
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
        </div>

        <div>
          <Label htmlFor="pantry-amount">Сколько{unit ? `, ${unitShort(unit)}` : ""}</Label>
          <div className="relative mt-1.5">
            <Input id="pantry-amount" aria-label="Количество" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={unit ? "Введите количество" : "Сначала выберите продукт"} className="h-12 pr-12 text-base" />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{unit ? unitShort(unit) : ""}</span>
          </div>
          {unit && (
            <div className="mt-2 flex flex-wrap gap-2">
              {AMOUNT_PRESETS[unit].map((n) => (
                <Chip key={n} active={Number(amount.replace(",", ".")) === n} onClick={() => setAmount(String(n))}>
                  {formatQty(n, unit)}
                </Chip>
              ))}
            </div>
          )}
        </div>

        {!compact && (
          <div>
            <Label>Годен до</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              <Chip active={exp === "none"} onClick={() => setExp("none")}>
                Без срока
              </Chip>
              {usual ? (
                <Chip active={exp === usual} onClick={() => setExp(usual)}>
                  Обычный ({usual} дн.)
                </Chip>
              ) : null}
              {[3, 7, 14, 30]
                .filter((n) => n !== usual)
                .map((n) => (
                  <Chip key={n} active={exp === n} onClick={() => setExp(n)}>
                    {n === 7 ? "Неделя" : n === 14 ? "2 недели" : n === 30 ? "Месяц" : `${n} дня`}
                  </Chip>
                ))}
              <Chip active={exp === "custom"} onClick={() => setExp("custom")}>
                Своя дата
              </Chip>
            </div>
            {exp === "custom" && <Input aria-label="Дата" type="date" min={today} value={custom} onChange={(e) => setCustom(e.target.value)} className="fade-in mt-2 h-12 w-full text-base" />}
            {expiresAt && exp !== "custom" && <p className="mt-2 text-xs text-muted-foreground">Годен до {new Date(expiresAt).toLocaleDateString("ru-RU")}</p>}
          </div>
        )}

        <Button type="submit" size="lg" className="w-full">
          <Plus /> Добавить в «Что дома»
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
