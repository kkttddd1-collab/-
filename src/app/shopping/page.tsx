"use client";

import { Archive, CheckCheck, FileSpreadsheet, ListChecks, Printer, Share2, Lightbulb, Pencil, Plus, RotateCcw, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";
import { StoreDot, WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { shoppingShareText } from "@/domain/share-text";
import { buildExportData } from "@/lib/export-data";
import { shareText } from "@/lib/share";
import { downloadExcel } from "@/lib/export-excel";
import { BudgetSummary } from "@/components/menu/budget-summary";
import { ItemDialog } from "@/components/shopping/item-dialog";
import { ManualItemDialog } from "@/components/shopping/manual-item-dialog";
import { Button, ButtonArt } from "@/components/ui/button";
import { Badge, Checkbox, EmptyState } from "@/components/ui/primitives";
import type { BasketItem } from "@/domain/basket";
import type { CatalogIndex } from "@/domain/pricing";
import { applyProductSubstitution, cheaperAnalogs, revertProductSubstitution } from "@/domain/substitutions";
import type { MenuPlan, ShopCategory } from "@/domain/types";
import { formatMoney, formatQty } from "@/domain/units";
import { computeBasketView } from "@/lib/basket-view";
import { SHOP_CATEGORY_LABELS, SHOP_CATEGORY_ORDER, shopCategoryOf } from "@/lib/labels";
import { cn, plural } from "@/lib/utils";
import { useApp, type ManualItem } from "@/store/app-store";

function packText(item: BasketItem, unit: "g" | "ml" | "pcs") {
  if (!item.picks.length) return "—";
  return item.picks.map((p) => (p.loose ? `${formatQty(p.size * p.count, unit)} на развес` : `${p.count} × ${p.label}`)).join(" + ");
}

function ShoppingView({ index, plan }: { index: CatalogIndex; plan: MenuPlan }) {
  const shopping = useApp((s) => s.shopping);
  const pantry = useApp((s) => s.pantry);
  const setShopping = useApp((s) => s.setShopping);
  const updatePlan = useApp((s) => s.updatePlan);
  const [editing, setEditing] = React.useState<BasketItem | null>(null);
  const [adding, setAdding] = React.useState(false);

  const view = React.useMemo(() => computeBasketView(index, plan, pantry, shopping), [index, plan, pantry, shopping]);
  const stores = index.catalog.stores;
  const storeById = new Map(stores.map((s) => [s.id, s]));
  const planStores = stores.filter((s) => plan.settings.storeIds.includes(s.id));
  const analogs = React.useMemo(() => cheaperAnalogs(view.items, plan.settings, index).slice(0, 3), [view.items, plan.settings, index]);

  const toBuy = view.items.filter((i) => i.toBuy > 0);
  const fromHome = view.items.filter((i) => i.toBuy <= 0 && i.fromPantry > 0);
  const removed = Object.entries(shopping.overrides).filter(([, o]) => o.removed).map(([pid]) => pid);
  const isChecked = (id: string) => !!shopping.checked[id];

  const toggle = (id: string) => {
    const nowChecked = !shopping.checked[id];
    const item = view.items.find((i) => i.productId === id);
    let added = shopping.leftoverAdded ?? {};
    // Остаток от фасовки записывается в общий список — дальше он сам попадает в холодильник у всех участников семьи.
    if (nowChecked && item && item.leftover > 0 && !added[id]) added = { ...added, [id]: item.leftover };
    else if (!nowChecked && added[id]) {
      const { [id]: _drop, ...rest } = added;
      added = rest;
    }
    setShopping((s) => ({ ...s, checked: { ...s.checked, [id]: nowChecked }, checkedAt: { ...s.checkedAt, [id]: Date.now() }, leftoverAdded: added }));
  };
  /** Отмечает все позиции отдела купленными одним действием (остатки от фасовки записываются, как при обычной отметке). */
  const markAll = (rows: { productId: string }[]) =>
    setShopping((s) => {
      const checked = { ...s.checked };
      const checkedAt = { ...s.checkedAt };
      const added = { ...(s.leftoverAdded ?? {}) };
      for (const { productId: id } of rows) {
        if (checked[id]) continue;
        checked[id] = true;
        checkedAt[id] = Date.now();
        const item = view.items.find((i) => i.productId === id);
        if (item && item.leftover > 0 && !added[id]) added[id] = item.leftover;
      }
      return { ...s, checked, checkedAt, leftoverAdded: added };
    });
  const removeItem = (pid: string) => {
    setShopping((s) => ({ ...s, overrides: { ...s.overrides, [pid]: { ...s.overrides[pid], removed: true } } }));
    toast(`«${index.products.get(pid)?.name}» удалён из списка`, {
      action: { label: "Вернуть", onClick: () => restore(pid) },
    });
  };
  const restore = (pid: string) => setShopping((s) => ({ ...s, overrides: { ...s.overrides, [pid]: { ...s.overrides[pid], removed: false } } }));
  const removeManual = (id: string) => setShopping((s) => ({ ...s, manual: s.manual.filter((m) => m.id !== id) }));

  type Row = { kind: "item"; item: BasketItem } | { kind: "manual"; item: ManualItem };
  const [selected, selectStore] = React.useState("*");
  const amounts = new Map<string, number>([["*", 0]]);
  const account = (id: string, store: string | null | undefined, price: number) => {
    const cost = isChecked(id) ? 0 : price;
    const key = store || "";
    amounts.set(key, (amounts.get(key) ?? 0) + cost);
    amounts.set("*", amounts.get("*")! + cost);
  };
  for (const i of toBuy) account(i.productId, i.storeId, i.purchaseCost);
  for (const m of view.manual) account(m.id, m.storeId, m.price || 0);
  const active = amounts.has(selected) ? selected : "*";
  const matches = (i: { storeId?: string | null }) => active === "*" || (i.storeId || "") === active;
  const groups = new Map<ShopCategory, Row[]>();
  const bought: Row[] = [];
  for (const item of toBuy.filter(matches)) {
    const row: Row = { kind: "item", item };
    if (isChecked(item.productId)) bought.push(row);
    else {
      const cat = shopCategoryOf(index.products.get(item.productId)?.category ?? "other");
      groups.set(cat, [...(groups.get(cat) ?? []), row]);
    }
  }
  for (const m of view.manual.filter(matches)) {
    const row: Row = { kind: "manual", item: m };
    if (isChecked(m.id)) bought.push(row);
    else groups.set(m.category, [...(groups.get(m.category) ?? []), row]);
  }
  const totalCount = toBuy.filter(matches).length + view.manual.filter(matches).length;

  const renderRow = (row: Row) => {
    if (row.kind === "manual") {
      const m = row.item;
      const st = m.storeId ? storeById.get(m.storeId) : null;
      return (
        <li key={m.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
          <Checkbox checked={isChecked(m.id)} onChange={() => toggle(m.id)} label={`Куплено: ${m.name}`} />
          <div className="min-w-0 flex-1">
            <div className={cn("text-sm font-medium", isChecked(m.id) && "text-muted-foreground line-through")}>{m.name}</div>
            <div className="text-xs text-muted-foreground">
              {m.quantity} · добавлено вручную {st && <>· {st.name}</>}
            </div>
          </div>
          <span className="text-sm font-medium tabular">{m.price ? formatMoney(m.price) : "—"}</span>
          <Button size="icon-sm" variant="ghost" aria-label={`Удалить ${m.name}`} onClick={() => removeManual(m.id)}>
            <Trash2 />
          </Button>
        </li>
      );
    }
    const i = row.item;
    const p = index.products.get(i.productId);
    if (!p) return null;
    const st = i.storeId ? storeById.get(i.storeId) : null;
    const checked = isChecked(i.productId);
    const edited = shopping.overrides[i.productId]?.qty !== undefined;
    const ownPrice = shopping.overrides[i.productId]?.price !== undefined;
    return (
      <li key={i.productId} className="flex items-start gap-3 px-3 py-3 sm:px-4">
        <Checkbox className="mt-0.5" checked={checked} onChange={() => toggle(i.productId)} label={`Куплено: ${p.name}`} />
        <button type="button" className="min-w-0 flex-1 text-left cursor-pointer" onClick={() => setEditing(i)}>
          <div className={cn("text-sm font-medium", checked && "text-muted-foreground line-through")}>{p.name}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Нужно {formatQty(i.toBuy, p.unit)}
            {edited && " (изменено)"}
            {i.fromPantry > 0 && ` · дома ${formatQty(i.fromPantry, p.unit)}`} · купить: {packText(i, p.unit)}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {st ? (
              <Badge tone="outline">
                <StoreDot color={st.color} className="size-2" /> {st.name}
              </Badge>
            ) : (
              <Badge tone="danger">нет в выбранных магазинах</Badge>
            )}
            {i.leftover > 0 && <Badge tone="default">остаток {formatQty(i.leftover, p.unit)}</Badge>}
            <span className="text-[11px] text-muted-foreground">
              в {i.usedIn.length} {plural(i.usedIn.length, "блюде", "блюдах", "блюдах")}
            </span>
          </div>
        </button>
        <div className="text-right">
          <div className="text-sm font-medium tabular">{formatMoney(i.purchaseCost)}</div>
          {ownPrice && <div className="text-[11px] text-muted-foreground">ваша цена</div>}
          {!ownPrice && i.usedCost < i.purchaseCost - 1 && <div className="text-[11px] text-muted-foreground tabular">в блюда {formatMoney(i.usedCost)}</div>}
          <div className="mt-1 flex justify-end">
            <Button size="icon-sm" variant="ghost" aria-label={`Изменить ${p.name}`} onClick={() => setEditing(i)}>
              <Pencil />
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label={`Удалить ${p.name}`} onClick={() => removeItem(i.productId)}>
              <Trash2 />
            </Button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <>
      <PageHeader
        title="Список покупок"
        description={`${totalCount} ${plural(totalCount, "позиция", "позиции", "позиций")} · куплено ${bought.length}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setAdding(true)}>
              <Plus /> Добавить вручную
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                shareText(
                  "Список покупок",
                  shoppingShareText(
                    SHOP_CATEGORY_ORDER.filter((c) => groups.has(c)).map((c) => ({
                      title: SHOP_CATEGORY_LABELS[c],
                      rows: groups.get(c)!.map((r) =>
                        r.kind === "manual"
                          ? { name: r.item.name, qty: r.item.quantity }
                          : { name: index.products.get(r.item.productId)?.name ?? "продукт", qty: formatQty(r.item.toBuy, index.products.get(r.item.productId)?.unit ?? "pcs") },
                      ),
                    })),
                    amounts.get(active)!,
                  ),
                )
              }
            >
              <Share2 /> Поделиться
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                downloadExcel(buildExportData(index, plan, pantry, shopping), "Цены ориентировочные (демонстрационные или введённые вручную)").catch(() => toast.error("Не удалось создать Excel"))
              }
            >
              <FileSpreadsheet /> Excel
            </Button>
            <Button variant="outline" asChild>
              <Link href="/print">
                <Printer /> Печать / PDF
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/stores">Сравнить магазины</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="space-y-4">
          <BudgetSummary plan={plan} view={view} />

          {amounts.size > 1 && (
            <section aria-label="Фильтр по магазинам" className="rounded-2xl border bg-card p-4">
              <h2 className="mb-2 text-sm font-medium">Осталось купить</h2>
              <div className="flex flex-wrap gap-2">
                {Array.from(amounts, ([id, amount]) => (
                  <button key={id} type="button" aria-pressed={active === id}
                    onClick={() => selectStore(id)}
                    className={cn("min-h-11 rounded-xl border px-3 py-2 text-sm", active === id ? "border-primary bg-primary-soft text-brand" : "hover:bg-muted")}>
                    {id === "*" ? "Все" : id ? storeById.get(id)?.name ?? id : "Без магазина"} · {formatMoney(amount)}
                  </button>
                ))}
              </div>
              {active !== "*" && <p className="mt-2 text-xs text-muted-foreground">Фильтр действует на список и «Поделиться». Бюджет, Excel и печать учитывают всю корзину.</p>}
            </section>
          )}

          {SHOP_CATEGORY_ORDER.filter((c) => groups.has(c)).map((cat) => {
            const rows = groups.get(cat)!;
            const sum = rows.reduce((s, r) => s + (r.kind === "item" ? r.item.purchaseCost : r.item.price || 0), 0);
            return (
              <section key={cat} className="overflow-hidden rounded-2xl border bg-card">
                <h2 className="flex items-center justify-between bg-muted/60 px-4 py-2.5 text-sm font-medium">
                  {SHOP_CATEGORY_LABELS[cat]}
                  <span className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => markAll(rows.map((r) => ({ productId: r.kind === "item" ? r.item.productId : r.item.id })))}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-medium text-brand hover:bg-primary-soft"
                    >
                      <CheckCheck className="size-3.5" /> Отметить всё
                    </button>
                    <span className="font-medium text-muted-foreground tabular">{formatMoney(sum)}</span>
                  </span>
                </h2>
                <ul className="divide-y">{rows.map(renderRow)}</ul>
              </section>
            );
          })}

          {groups.size === 0 && bought.length > 0 && (
            <EmptyState icon={<ListChecks />} title={active === "*" ? "Всё куплено" : "Все позиции в этом фильтре куплены"} text="Остатки от фасовки учтутся в следующем меню." />
          )}

          {bought.length > 0 && (
            <section className="overflow-hidden rounded-2xl border bg-card opacity-90">
              <h2 className="flex items-center justify-between px-4 py-2.5 text-sm font-medium text-success">
                Куплено · {bought.length}
                <span className="tabular">{formatMoney(bought.reduce((sum, r) => sum + (r.kind === "item" ? r.item.purchaseCost : r.item.price || 0), 0))}</span>
              </h2>
              <ul className="divide-y">{bought.map(renderRow)}</ul>
            </section>
          )}

          {fromHome.length > 0 && (
            <section className="rounded-2xl border bg-card p-4">
              <h2 className="text-sm font-medium">Уже есть дома — покупать не нужно</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {fromHome.map((i) => {
                  const p = index.products.get(i.productId)!;
                  return (
                    <li key={i.productId}>
                      <Badge tone="primary">
                        {p.name}: {formatQty(i.need, p.unit)}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {removed.length > 0 && (
            <section className="rounded-2xl border border-dashed p-4">
              <h2 className="text-sm font-medium text-muted-foreground">Удалено из списка</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {removed.map((pid) => (
                  <li key={pid}>
                    <Button size="sm" variant="outline" onClick={() => restore(pid)}>
                      <Undo2 /> {index.products.get(pid)?.name}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-14 lg:max-h-[calc(100dvh-4.5rem)] lg:overflow-y-auto lg:pb-2">
          <div className="rounded-2xl border bg-card p-4">
            <h2 className="text-sm font-medium">По магазинам</h2>
            <ul className="mt-2 space-y-2">
              {Object.entries(view.totals.byStore).map(([sid, sum]) => {
                const st = storeById.get(sid);
                return (
                  <li key={sid} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <StoreDot color={st?.color ?? "#999"} /> {st?.name ?? sid}
                    </span>
                    <span className="font-medium tabular">{formatMoney(sum)}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 border-t pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Осталось купить</span>
                <b className="tabular">{formatMoney(view.totals.remainingCost)}</b>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Итого</span>
                <b className="tabular">{formatMoney(view.totals.grandTotal)}</b>
              </div>
            </div>
          </div>

          {analogs.length > 0 && (
            <div className="rounded-2xl border bg-card p-4">
              <h2 className="flex items-center gap-2 text-sm font-medium">
                <Lightbulb className="size-4 text-accent" /> Можно сэкономить
              </h2>
              <ul className="mt-2 space-y-2">
                {analogs.map((a) => (
                  <li key={a.productId} className="rounded-xl bg-muted p-3 text-sm">
                    <p>
                      «{index.products.get(a.alternativeId)?.name}» вместо «{index.products.get(a.productId)?.name}»
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-medium text-success">−{formatMoney(a.savings)}</span>
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => {
                          updatePlan((p) => applyProductSubstitution(p, a.productId, a.alternativeId));
                          toast.success("Продукт заменён, стоимость пересчитана");
                        }}
                      >
                        Заменить
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {plan.productOverrides && Object.keys(plan.productOverrides).length > 0 && (
            <div className="rounded-2xl border bg-card p-4">
              <h2 className="text-sm font-medium">Замены продуктов</h2>
              <ul className="mt-2 space-y-1.5 text-sm">
                {Object.entries(plan.productOverrides).map(([from, to]) => (
                  <li key={from} className="flex items-center justify-between gap-2">
                    <span className="min-w-0">
                      {index.products.get(from)?.name} → <b>{index.products.get(to)?.name}</b>
                    </span>
                    <Button size="icon-sm" variant="ghost" aria-label="Отменить замену" onClick={() => updatePlan((p) => revertProductSubstitution(p, from))}>
                      <RotateCcw />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border bg-card p-4">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <Archive className="size-4" /> Остатки после готовки
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Сколько останется из-за фасовки — на {formatMoney(view.totals.leftoverValue)}. Когда отметите продукт купленным, его остаток сразу уйдёт в холодильник.
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              {view.items
                .filter((i) => i.leftover > 0)
                .sort((a, b) => b.purchaseCost - b.usedCost - (a.purchaseCost - a.usedCost))
                .slice(0, 8)
                .map((i) => {
                  const p = index.products.get(i.productId)!;
                  return (
                    <li key={i.productId} className="flex justify-between gap-2">
                      <span className="truncate">
                        {p.name}
                        {shopping.leftoverAdded?.[i.productId] ? <span className="text-brand"> · дома</span> : null}
                      </span>
                      <span className="shrink-0 text-muted-foreground tabular">
                        {formatQty(i.leftover, p.unit)}
                        {p.shelfLifeDays ? ` · ${p.shelfLifeDays} дн.` : ""}
                      </span>
                    </li>
                  );
                })}
            </ul>
            <div className="mt-3 flex flex-col gap-2">
              <Button size="sm" variant="soft" asChild>
                <Link href="/cook?mode=leftovers">
                  <ButtonArt name="cook" /> Что приготовить из остатков
                </Link>
              </Button>
            </div>
          </div>
        </aside>
      </div>

      <ItemDialog item={editing ? view.items.find((i) => i.productId === editing.productId) ?? null : null} plan={plan} index={index} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
      <ManualItemDialog open={adding} onOpenChange={setAdding} stores={planStores} />
    </>
  );
}

export default function ShoppingPage() {
  const plan = useApp((s) => s.plan);
  return (
    <WithCatalog>
      {(index) =>
        plan ? (
          <ShoppingView index={index} plan={plan} />
        ) : (
          <>
            <PageHeader title="Список покупок" />
            <EmptyState
              icon={<ListChecks />}
              title="Список пока пуст"
              text="Список покупок формируется автоматически из меню: одинаковые продукты объединяются, количество округляется до упаковок."
              action={
                <Button asChild>
                  <Link href="/planner">
                    <ButtonArt name="planner" /> Составить меню
                  </Link>
                </Button>
              }
            />
          </>
        )
      }
    </WithCatalog>
  );
}
