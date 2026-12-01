"use client";

import { Plus, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/primitives";
import { exactMatch, guessGroup, suggestLink } from "@/domain/pantry-link";
import type { PantryGroup, Product, Unit } from "@/domain/types";
import { freeId, pantryInfo } from "@/lib/pantry-label";
import type { CatalogIndex } from "@/domain/pricing";
import { formatQty, unitShort } from "@/domain/units";
import { PANTRY_GROUPS, PANTRY_GROUP_LABELS, PREF_CATEGORY_LABELS } from "@/lib/labels";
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
        "press cursor-pointer rounded-[10px] border px-3.5 py-2 text-sm",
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
  /** Название, введённое вручную (если продукт не выбран из каталога). */
  const [text, setText] = React.useState("");
  const [freeUnit, setFreeUnit] = React.useState<Unit>("g");
  const [amount, setAmount] = React.useState("");
  /** Группа своего продукта: пока не выбрана вручную, подбирается по названию. */
  const [group, setGroup] = React.useState<PantryGroup | null>(null);
  /** «Похоже на продукт из каталога» — ждём ответа, а ответ «нет» запоминаем. */
  const [confirmLink, setConfirmLink] = React.useState<Product | null>(null);
  const [declined, setDeclined] = React.useState(false);
  // Срок годности: none — без срока, число — через N дней, custom — выбранная дата.
  const [exp, setExp] = React.useState<"none" | number | "custom">("none");
  const [custom, setCustom] = React.useState("");
  const products = React.useMemo(() => [...index.products.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")), [index]);
  const allProducts = React.useMemo(() => [...index.products.values()], [index]);
  // Название точно совпало с продуктом каталога — он будет сохранён как продукт каталога
  const exact = React.useMemo(() => (!pid && text.trim().length >= 2 ? exactMatch(text, allProducts) : null), [pid, text, allProducts]);
  const product = pid ? index.products.get(pid) : exact ?? undefined;
  const effectiveGroup: PantryGroup = group ?? guessGroup(text, allProducts);
  const unit: Unit | undefined = product ? product.unit : text.trim() ? freeUnit : undefined;
  const query = text.trim().toLowerCase().replace(/ё/g, "е");
  // Подсказки из каталога: начало любого слова названия.
  const suggestions = React.useMemo(
    () => (!product && query.length >= 2 ? products.filter((p) => p.name.toLowerCase().replace(/ё/g, "е").split(/[\s,()]+/).some((w) => w.startsWith(query)) || p.name.toLowerCase().includes(query)).slice(0, 6) : []),
    [products, query, product],
  );
  const today = iso(new Date());
  const usual = product?.shelfLifeDays;

  const expiresAt = exp === "none" ? undefined : exp === "custom" ? custom || undefined : inDays(exp);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(amount.replace(",", "."));
    if (!pid && !text.trim()) return toast.error("Выберите продукт или напишите его название");
    if (!Number.isFinite(v) || v <= 0 || v > 1e6) return toast.error("Введите количество больше нуля");
    if (exp === "custom" && !custom) return toast.error("Выберите дату или другой срок");
    const name = product?.name ?? text.trim().replace(/\s+/g, " ").slice(0, 80);
    if (!product && !declined) {
      // Не точное, но похожее название: спрашиваем, не продукт ли это из каталога (тогда его увидят рецепты)
      const s = suggestLink(name, allProducts);
      if (s) return setConfirmLink(s.product);
    }
    if (product) {
      const have = pantry.find((p) => p.productId === product.id);
      upsertPantry({ productId: product.id, amount: Math.round(((have?.amount ?? 0) + v) * 100) / 100, expiresAt: have?.expiresAt && !expiresAt ? have.expiresAt : expiresAt });
    } else upsertPantry({ productId: freeId(name, freeUnit), amount: v, expiresAt, name, unit: freeUnit, category: effectiveGroup });
    toast.success(exact ? `«${name}» добавлен из каталога: рецепты его учтут` : `«${name}» добавлен в холодильник`);
    setPid("");
    setText("");
    setGroup(null);
    setConfirmLink(null);
    setDeclined(false);
    setAmount("");
    setExp("none");
    setCustom("");
  };

  const sorted = [...pantry].sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"));

  return (
    <div className="space-y-3">
      <form onSubmit={add} className="space-y-4">
        <div>
          <Label htmlFor="pantry-name">Продукт</Label>
          {pid && product ? (
            <div className="mt-1.5 flex h-12 items-center justify-between gap-2 rounded-xl border border-primary bg-primary-soft px-4">
              <span className="truncate text-base font-medium">{product.name}</span>
              <button type="button" onClick={() => setPid("")} className="press cursor-pointer text-sm font-medium text-brand">
                Изменить
              </button>
            </div>
          ) : (
            <>
              <Input
                id="pantry-name"
                value={text}
                onChange={(e) => (setText(e.target.value), setDeclined(false), setConfirmLink(null))}
                placeholder="Напишите, что это, например «творог»"
                maxLength={80}
                autoComplete="off"
                className="mt-1.5 h-12 text-base"
              />
              {exact && (
                <p className="fade-in mt-2 rounded-xl bg-success-soft px-3 py-2 text-sm text-success">
                  Это продукт из каталога: «{exact.name}». Он будет сохранён как продукт каталога, и рецепты его учтут.
                </p>
              )}
              {confirmLink && (
                <div role="alertdialog" aria-label="Это продукт из каталога?" className="fade-in mt-2 space-y-2 rounded-xl border border-primary bg-primary-soft p-3 text-sm">
                  <p>
                    Похоже на «{confirmLink.name}» из каталога. Выбрать его, чтобы рецепты учитывали этот продукт?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setPid(confirmLink.id);
                        setText("");
                        setConfirmLink(null);
                        toast("Выбрано из каталога. Проверьте количество и нажмите «Добавить».");
                      }}
                    >
                      Да, из каталога
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => (setConfirmLink(null), setDeclined(true))}>
                      Нет, оставить своим
                    </Button>
                  </div>
                </div>
              )}
              {suggestions.length > 0 && !exact && !confirmLink && (
                <div className="fade-in mt-2" role="listbox" aria-label="Подсказки из каталога">
                  <div className="mb-1.5 text-xs text-muted-foreground">Выберите из каталога — тогда учтётся в рецептах:</div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((p) => (
                      <Chip key={p.id} active={false} onClick={() => (setPid(p.id), setText(""))}>
                        {p.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
              {text.trim() && !exact && (
                <div className="mt-3">
                  <div className="mb-1.5 text-xs text-muted-foreground">В чём считаем свой продукт:</div>
                  <div className="flex gap-2">
                    {(["g", "ml", "pcs"] as const).map((u) => (
                      <Chip key={u} active={freeUnit === u} onClick={() => setFreeUnit(u)}>
                        {u === "g" ? "граммы" : u === "ml" ? "миллилитры" : "штуки"}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
              {text.trim() && !exact && (
                <div className="mt-3">
                  <Label htmlFor="pantry-group">Группа</Label>
                  <Select id="pantry-group" value={effectiveGroup} onChange={(e) => setGroup(e.target.value as PantryGroup)} className="mt-1.5 h-12 text-base">
                    {PANTRY_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {PANTRY_GROUP_LABELS[g]}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-muted-foreground">Или выбрать из полного списка</summary>
                <Select aria-label="Продукт из списка" value={pid} onChange={(e) => (setPid(e.target.value), setText(""))} className="mt-2 h-12 text-base">
                  <option value="">Выберите продукт…</option>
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
              </details>
            </>
          )}
        </div>

        <div>
          <Label htmlFor="pantry-amount">Сколько{unit ? `, ${unitShort(unit)}` : ""}</Label>
          <div className="relative mt-1.5">
            <Input id="pantry-amount" aria-label="Количество" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={unit ? "Введите количество" : "Сначала укажите продукт"} className="h-12 pr-12 text-base" />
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
          <Plus /> Добавить в холодильник
        </Button>
      </form>
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">Пока пусто. Добавьте продукты, которые уже есть дома — их не придётся покупать.</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {sorted.map((p) => {
            const prod = pantryInfo(p, index);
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
