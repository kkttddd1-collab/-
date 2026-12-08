"use client";

import { ArchiveRestore, ListChecks, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";
import { StoreDot, WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { Button, ButtonArt } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge, Checkbox, EmptyState, Input, Label, Select } from "@/components/ui/primitives";
import { visibleBuyItems, type BuyItem } from "@/domain/pantry-check";
import { cheapestStore } from "@/domain/basket";
import type { CatalogIndex } from "@/domain/pricing";
import { formatMoney, formatQty, unitShort } from "@/domain/units";
import { PREF_CATEGORY_LABELS, SHOP_CATEGORY_LABELS, SHOP_CATEGORY_ORDER, shopCategoryOf } from "@/lib/labels";
import { cn, plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

function AddDialog({ index, open, onOpenChange }: { index: CatalogIndex; open: boolean; onOpenChange: (o: boolean) => void }) {
  const addManualToBuy = useApp((s) => s.addManualToBuy);
  const [pid, setPid] = React.useState("");
  const [qty, setQty] = React.useState("");
  const products = React.useMemo(() => [...index.products.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")), [index]);
  const unit = pid ? index.products.get(pid)?.unit : undefined;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Добавить продукт в «Докупить»">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(qty.replace(",", "."));
            if (!pid) return toast.error("Выберите продукт");
            if (!Number.isFinite(v) || v <= 0) return toast.error("Введите количество больше нуля");
            addManualToBuy(pid, v);
            toast.success("Добавлено в список");
            setPid("");
            setQty("");
            onOpenChange(false);
          }}
        >
          <div>
            <Label htmlFor="b-prod">Продукт</Label>
            <Select id="b-prod" className="mt-1.5" value={pid} onChange={(e) => setPid(e.target.value)}>
              <option value="">Выберите продукт</option>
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
            <Label htmlFor="b-qty">Сколько{unit ? `, ${unitShort(unit)}` : ""}</Label>
            <Input id="b-qty" className="mt-1.5" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
          </div>
          <Button type="submit" className="w-full">
            Добавить
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ToBuyView({ index }: { index: CatalogIndex }) {
  const buyList = useApp((s) => s.buyList);
  const settings = useApp((s) => s.settings);
  const setBuyChecked = useApp((s) => s.setBuyChecked);
  const setBuyQty = useApp((s) => s.setBuyQty);
  const removeBuy = useApp((s) => s.removeBuy);
  const clearBuyList = useApp((s) => s.clearBuyList);
  const moveBoughtToHome = useApp((s) => s.moveBoughtToHome);
  const [adding, setAdding] = React.useState(false);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [qtyText, setQtyText] = React.useState("");

  const storeIds = settings.storeIds.filter((id) => index.catalog.stores.some((s) => s.id === id));
  const storeById = new Map(index.catalog.stores.map((s) => [s.id, s]));
  const items = visibleBuyItems(buyList);

  const priced = React.useMemo(
    () =>
      items.map((it) => {
        const need = { productId: it.productId, amount: it.qty, fromPantry: 0, toBuy: it.qty, usedIn: [] };
        const storeId = cheapestStore(index, need, storeIds);
        const quote = storeId ? index.quote(it.productId, it.qty, storeId) : null;
        return { it, storeId, quote };
      }),
    [items, index, storeIds],
  );

  const groups = new Map<string, typeof priced>();
  const done: typeof priced = [];
  for (const row of priced) {
    if (row.it.checked) {
      done.push(row);
      continue;
    }
    const cat = shopCategoryOf(index.products.get(row.it.productId)?.category ?? "other");
    groups.set(cat, [...(groups.get(cat) ?? []), row]);
  }
  const total = priced.reduce((s, r) => s + (r.quote?.cost ?? 0), 0);
  const left = priced.filter((r) => !r.it.checked).reduce((s, r) => s + (r.quote?.cost ?? 0), 0);

  const renderRow = ({ it, storeId, quote }: (typeof priced)[number]) => {
    const p = index.products.get(it.productId);
    if (!p) return null;
    const st = storeId ? storeById.get(storeId) : null;
    const recipes = it.sources.filter((s) => s.recipeId !== "manual" && s.missing > 0);
    return (
      <li key={it.productId} className="flex items-start gap-3 px-3 py-3 sm:px-4">
        <Checkbox className="mt-0.5" checked={it.checked} onChange={(v) => setBuyChecked(it.productId, v)} label={`Куплено: ${p.name}`} />
        <div className="min-w-0 flex-1">
          <div className={cn("text-sm font-medium", it.checked && "text-muted-foreground line-through")}>{p.name}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Нужно {formatQty(it.qty, p.unit)}
            {quote && quote.picks.length > 0 && <> · купить: {quote.picks.map((k) => (k.loose ? `${formatQty(k.size * k.count, p.unit)} на развес` : `${k.count} × ${k.label}`)).join(" + ")}</>}
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {recipes.map((s) => (
              <Badge key={s.recipeId} tone="primary" className="max-w-full truncate">
                {s.name}
              </Badge>
            ))}
            {it.sources.some((s) => s.recipeId === "manual") && <Badge>вручную</Badge>}
            {st && (
              <Badge tone="outline">
                <StoreDot color={st.color} className="size-2" /> {st.name}
              </Badge>
            )}
            {!quote && <Badge tone="warning">нет цены в выбранных магазинах</Badge>}
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm font-medium tabular">{quote ? formatMoney(quote.cost) : "—"}</div>
          <div className="mt-1 flex justify-end gap-0.5">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(it.productId);
                setQtyText(String(Math.round(it.qty * 100) / 100));
              }}
            >
              {unitShort(p.unit)}
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label={`Удалить ${p.name}`} onClick={() => removeBuy(it.productId)}>
              <Trash2 />
            </Button>
          </div>
        </div>
      </li>
    );
  };

  const editItem: BuyItem | undefined = editing ? buyList.find((i) => i.productId === editing) : undefined;
  const editProduct = editItem ? index.products.get(editItem.productId) : undefined;

  return (
    <>
      <PageHeader
        title="Докупить"
        description={items.length ? `${items.length} ${plural(items.length, "продукт", "продукта", "продуктов")} · осталось купить на ${formatMoney(left)}` : "Продукты, которых не хватает для выбранных рецептов"}
        actions={
          <>
            <Button variant="outline" onClick={() => setAdding(true)}>
              <Plus /> Добавить продукт
            </Button>
            <Button variant="outline" asChild>
              <Link href="/profile">
                <ButtonArt name="fridge" /> Холодильник
              </Link>
            </Button>
          </>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<ListChecks />}
          title="Список пуст"
          text="Откройте любой рецепт: мы сравним его с тем, что есть дома, и одной кнопкой добавим сюда всё недостающее. Это отдельный список — он не связан с меню на неделю."
          action={
            <Button asChild>
              <Link href="/recipes">К рецептам</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start">
          <div className="space-y-4">
            {SHOP_CATEGORY_ORDER.filter((c) => groups.has(c)).map((cat) => (
              <section key={cat} className="overflow-hidden rounded-2xl border bg-card">
                <h2 className="bg-muted/60 px-4 py-2.5 text-sm font-medium">{SHOP_CATEGORY_LABELS[cat]}</h2>
                <ul className="divide-y">{groups.get(cat)!.map(renderRow)}</ul>
              </section>
            ))}
            {done.length > 0 && (
              <section className="overflow-hidden rounded-2xl border bg-card opacity-90">
                <h2 className="px-4 py-2.5 text-sm font-medium text-success">Куплено · {done.length}</h2>
                <ul className="divide-y">{done.map(renderRow)}</ul>
              </section>
            )}
          </div>
          <aside className="space-y-3 lg:sticky lg:top-14 lg:max-h-[calc(100dvh-4.5rem)] lg:overflow-y-auto lg:pb-2">
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Всего</span>
                <b className="tabular">{formatMoney(total)}</b>
              </div>
              <div className="mt-1 flex justify-between text-sm">
                <span className="text-muted-foreground">Осталось купить</span>
                <b className="tabular">{formatMoney(left)}</b>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Цены — по самому дешёвому из выбранных магазинов, с учётом фасовки.</p>
            </div>
            <Button
              className="w-full"
              disabled={done.length === 0}
              onClick={() => {
                const n = moveBoughtToHome();
                toast.success(`${n} ${plural(n, "продукт", "продукта", "продуктов")} перенесено в холодильник`);
              }}
            >
              <ArchiveRestore /> Купленное — в холодильник
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                if (confirm("Очистить весь список «Докупить»?")) clearBuyList();
              }}
            >
              <Trash2 /> Очистить список
            </Button>
          </aside>
        </div>
      )}

      <AddDialog index={index} open={adding} onOpenChange={setAdding} />
      <Dialog open={!!editItem} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title={editProduct?.name ?? "Количество"}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const v = Number(qtyText.replace(",", "."));
              if (!Number.isFinite(v) || v < 0 || v > 1e6) return toast.error("Введите корректное количество");
              if (editing) setBuyQty(editing, v);
              setEditing(null);
            }}
          >
            <Label htmlFor="e-qty">Сколько купить{editProduct ? `, ${unitShort(editProduct.unit)}` : ""}</Label>
            <Input id="e-qty" inputMode="decimal" value={qtyText} onChange={(e) => setQtyText(e.target.value)} autoFocus />
            <Button type="submit" className="w-full">
              Сохранить
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function ToBuyPage() {
  return <WithCatalog>{(index) => <ToBuyView index={index} />}</WithCatalog>;
}
