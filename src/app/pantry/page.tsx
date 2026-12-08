"use client";

import { ChevronDown, Plus, Refrigerator, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";
import { WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { PantryEditor } from "@/components/pantry-editor";
import { PantryItemDialog } from "@/components/pantry/pantry-item-dialog";
import { Button, ButtonArt } from "@/components/ui/button";
import { Checkbox, EmptyState, Input } from "@/components/ui/primitives";
import { groupOf, isFree, linkCandidates, type LinkCandidate } from "@/domain/pantry-link";
import type { CatalogIndex } from "@/domain/pricing";
import type { PantryItem } from "@/domain/types";
import { formatQty } from "@/domain/units";
import { PANTRY_GROUPS, PANTRY_GROUP_LABELS } from "@/lib/labels";
import { pantryInfo } from "@/lib/pantry-label";
import { cn, plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

function daysLeft(date?: string) {
  if (!date) return null;
  return Math.ceil((new Date(date).getTime() - new Date().setHours(0, 0, 0, 0)) / 864e5);
}

const IGNORE_KEY = "pantry-link-ignored";
const readIgnored = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(IGNORE_KEY) ?? "[]");
  } catch {
    return [];
  }
};

/** Предложение привязать свои продукты к каталогу: так рецепты увидят, что они есть дома. */
function LinkBanner({ index, pantry }: { index: CatalogIndex; pantry: PantryItem[] }) {
  const linkPantry = useApp((s) => s.linkPantry);
  const [ignored, setIgnored] = React.useState<string[]>([]);
  React.useEffect(() => setIgnored(readIgnored()), []);
  const all = React.useMemo(() => [...index.products.values()], [index]);
  const candidates = React.useMemo(() => linkCandidates(pantry, all).filter((c) => !ignored.includes(c.freeId)), [pantry, all, ignored]);
  const [picked, setPicked] = React.useState<Record<string, boolean>>({});
  // По умолчанию отмечены только точные совпадения с одинаковыми единицами
  const isOn = (c: LinkCandidate) => picked[c.freeId] ?? (c.kind === "exact" && !c.unitMismatch);
  if (!candidates.length) return null;
  const chosen = candidates.filter((c) => isOn(c) && !c.unitMismatch);
  return (
    <section className="mb-4 rounded-2xl border bg-card p-4" aria-label="Привязка к каталогу">
      <h2 className="font-display text-lg">
        {candidates.length} {plural(candidates.length, "ваш продукт", "ваших продукта", "ваших продуктов")} есть в каталоге
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Привяжите их, и рецепты начнут учитывать эти запасы: например, борщ перестанет просить докупить свёклу.</p>
      <ul className="mt-3 divide-y">
        {candidates.map((c) => (
          <li key={c.freeId} className="flex items-center gap-3 py-2.5">
            <Checkbox checked={isOn(c) && !c.unitMismatch} onChange={(v) => setPicked((p) => ({ ...p, [c.freeId]: v }))} label={`Привязать: ${c.name}`} className={c.unitMismatch ? "pointer-events-none opacity-40" : undefined} />
            <div className="min-w-0 flex-1 text-sm">
              <span>{c.name}</span> <span className="text-muted-foreground">→ {c.product.name}</span>
              <div className={cn("text-xs", c.unitMismatch ? "text-warning" : "text-muted-foreground")}>{c.unitMismatch ? "Единицы разные: привяжите вручную в карточке продукта" : c.kind === "exact" ? "Точное совпадение" : "Возможно, это он"}</div>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          disabled={!chosen.length}
          onClick={() => {
            const n = linkPantry(chosen.map((c) => ({ freeId: c.freeId, product: c.product })));
            toast.success(n ? `Привязано продуктов: ${n}` : "Ничего не привязали");
          }}
        >
          Привязать выбранные ({chosen.length})
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            const next = [...new Set([...ignored, ...candidates.map((c) => c.freeId)])];
            setIgnored(next);
            try {
              localStorage.setItem(IGNORE_KEY, JSON.stringify(next));
            } catch {
              /* ничего */
            }
          }}
        >
          Не предлагать
        </Button>
      </div>
    </section>
  );
}

function PantryView({ index }: { index: CatalogIndex }) {
  const pantry = useApp((s) => s.pantry);
  const removePantry = useApp((s) => s.removePantry);
  const [adding, setAdding] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<PantryItem | null>(null);
  const [open, setOpen] = React.useState<Record<string, boolean> | null>(null);
  const all = React.useMemo(() => [...index.products.values()], [index]);
  const items = pantry.filter((p) => p.amount > 0 && pantryInfo(p, index));
  const nameOf = (p: PantryItem) => pantryInfo(p, index)!.name;
  const query = q.trim().toLowerCase().replace(/ё/g, "е");
  const shown = query ? items.filter((p) => nameOf(p).toLowerCase().replace(/ё/g, "е").includes(query)) : items;
  const soon = items.filter((p) => {
    const d = daysLeft(p.expiresAt);
    return d !== null && d <= 2;
  });

  const groups = PANTRY_GROUPS.map((g) => ({
    id: g,
    label: PANTRY_GROUP_LABELS[g],
    rows: shown.filter((p) => groupOf(p, index.products, all) === g).sort((a, b) => nameOf(a).localeCompare(nameOf(b), "ru")),
  })).filter((g) => g.rows.length);
  // Когда продуктов много, группы по умолчанию свёрнуты; при поиске всегда раскрыты
  const manyItems = items.length > 20;
  const isOpen = (id: string) => !!query || (open ? !!open[id] : !manyItems);
  const setAll = (v: boolean) => setOpen(Object.fromEntries(groups.map((g) => [g.id, v])));

  return (
    <>
      <PageHeader
        title="Холодильник"
        description={items.length ? `${items.length} ${plural(items.length, "продукт", "продукта", "продуктов")} в запасах: их не придётся покупать.` : "Здесь будут продукты, которые уже есть у вас дома."}
        actions={
          <>
            {(items.length > 0 || adding) && (
              <Button variant="outline" onClick={() => setAdding((v) => !v)}>
                <Plus /> Добавить продукт
              </Button>
            )}
            <Button asChild>
              <Link href="/cook">
                <ButtonArt name="cook" /> Что приготовить
              </Link>
            </Button>
          </>
        }
      />

      {adding && (
        <div className="fade-in mb-4 rounded-2xl border bg-card p-4">
          <PantryEditor index={index} compact={false} />
        </div>
      )}

      <LinkBanner index={index} pantry={pantry} />

      {soon.length > 0 && (
        <div className="mb-4 rounded-2xl bg-warning-soft p-3 text-sm text-warning">
          <b>Скоро испортится:</b> {soon.map((p) => nameOf(p).toLowerCase()).join(", ")}.{" "}
          <Link href="/cook?mode=leftovers" className="font-semibold underline">
            Приготовить из них
          </Link>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={<Refrigerator />}
          title="В холодильнике пока ничего не отмечено"
          text="Добавьте продукты, которые у вас уже есть: они учтутся в списке покупок, а «Что приготовить» подскажет блюда из них."
          action={
            <Button onClick={() => setAdding(true)}>
              <Plus /> Добавить продукт
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти продукт" className="pl-9" aria-label="Поиск среди продуктов дома" />
            </div>
            {!query && groups.length > 1 && (
              <Button variant="ghost" size="sm" onClick={() => setAll(!groups.every((g) => isOpen(g.id)))}>
                {groups.every((g) => isOpen(g.id)) ? "Свернуть всё" : "Развернуть всё"}
              </Button>
            )}
          </div>
          {groups.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Ничего не найдено</p>}
          <div className="space-y-3">
            {groups.map((g) => (
              <section key={g.id} className="overflow-hidden rounded-2xl border bg-card" aria-label={g.label}>
                <button type="button" className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left" aria-expanded={isOpen(g.id)} onClick={() => setOpen((o) => ({ ...(o ?? Object.fromEntries(groups.map((x) => [x.id, !manyItems]))), [g.id]: !isOpen(g.id) }))}>
                  <h2 className="font-display flex-1 text-lg">{g.label}</h2>
                  <span className="tabular text-sm text-muted-foreground">{g.rows.length}</span>
                  <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", isOpen(g.id) && "rotate-180")} />
                </button>
                {isOpen(g.id) && (
                  <ul className="divide-y border-t">
                    {g.rows.map((p) => {
                      const prod = pantryInfo(p, index)!;
                      const d = daysLeft(p.expiresAt);
                      return (
                        <li key={p.productId} className="flex items-center">
                          <button type="button" onClick={() => setEditing(p)} className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-muted/50" aria-label={`Изменить: ${prod.name}`}>
                            <span className="min-w-0">
                              {prod.name}
                              {isFree(p) && <span className="text-xs text-muted-foreground"> · свой</span>}
                              {d !== null && <span className={cn("block text-xs", d <= 2 ? "text-danger" : "text-muted-foreground")}>{d < 0 ? "срок истёк" : d === 0 ? "годен до сегодня" : `осталось ${d} ${plural(d, "день", "дня", "дней")}`}</span>}
                            </span>
                            <span className="shrink-0 tabular">{formatQty(p.amount, prod.unit)}</span>
                          </button>
                          <Button size="icon-sm" variant="ghost" className="mr-2" aria-label={`Убрать ${prod.name}`} onClick={() => removePantry(p.productId)}>
                            <Trash2 />
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </>
      )}
      <PantryItemDialog item={editing ? (pantry.find((p) => p.productId === editing.productId) ?? null) : null} index={index} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
    </>
  );
}

export default function PantryPage() {
  return <WithCatalog>{(index) => <PantryView index={index} />}</WithCatalog>;
}
