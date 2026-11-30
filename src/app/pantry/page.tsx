"use client";

import { ChefHat, Plus, Refrigerator, Trash2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { PantryEditor } from "@/components/pantry-editor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card-section";
import { EmptyState } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import { formatQty } from "@/domain/units";
import { isFreeItem, pantryInfo } from "@/lib/pantry-label";
import { PREF_CATEGORY_LABELS } from "@/lib/labels";
import { cn, plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

function daysLeft(date?: string) {
  if (!date) return null;
  return Math.ceil((new Date(date).getTime() - new Date().setHours(0, 0, 0, 0)) / 864e5);
}

function PantryView({ index }: { index: CatalogIndex }) {
  const pantry = useApp((s) => s.pantry);
  const removePantry = useApp((s) => s.removePantry);
  const [adding, setAdding] = React.useState(false);
  const items = pantry.filter((p) => p.amount > 0 && pantryInfo(p, index));
  const nameOf = (p: (typeof pantry)[number]) => pantryInfo(p, index)!.name;
  const soon = items.filter((p) => {
    const d = daysLeft(p.expiresAt);
    return d !== null && d <= 2;
  });

  const groups = [
    ...Object.entries(PREF_CATEGORY_LABELS).map(([cat, label]) => ({
      label,
      rows: items.filter((p) => !isFreeItem(p) && index.products.get(p.productId)?.category === cat),
    })),
    { label: "Свои продукты", rows: items.filter(isFreeItem) },
  ]
    .map((g) => ({ ...g, rows: [...g.rows].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "ru")) }))
    .filter((g) => g.rows.length);

  return (
    <>
      <PageHeader
        title="Что есть дома"
        description={items.length ? `${items.length} ${plural(items.length, "продукт", "продукта", "продуктов")} в запасах — их не придётся покупать.` : "Здесь будут продукты, которые уже есть у вас дома."}
        actions={
          <>
            <Button variant="outline" onClick={() => setAdding((v) => !v)}>
              <Plus /> Добавить продукт
            </Button>
            <Button asChild>
              <Link href="/cook">
                <ChefHat /> Что приготовить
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
          title="Дома пока ничего не отмечено"
          text="Добавьте продукты, которые у вас уже есть, — они учтутся в списке покупок, а «Что приготовить» подскажет блюда из них."
          action={
            <Button onClick={() => setAdding(true)}>
              <Plus /> Добавить продукт
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => (
            <Card key={g.label} icon={<Refrigerator />} title={g.label}>
              <ul className="divide-y">
                {g.rows.map((p) => {
                  const prod = pantryInfo(p, index)!;
                  const d = daysLeft(p.expiresAt);
                  return (
                    <li key={p.productId} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0">
                        {prod.name}
                        {d !== null && (
                          <span className={cn("block text-xs", d <= 2 ? "text-danger" : "text-muted-foreground")}>
                            {d < 0 ? "срок истёк" : d === 0 ? "годен до сегодня" : `осталось ${d} ${plural(d, "день", "дня", "дней")}`}
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <span className="font-semibold tabular">{formatQty(p.amount, prod.unit)}</span>
                        <Button size="icon-sm" variant="ghost" aria-label={`Убрать ${prod.name}`} onClick={() => removePantry(p.productId)}>
                          <Trash2 />
                        </Button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

export default function PantryPage() {
  return <WithCatalog>{(index) => <PantryView index={index} />}</WithCatalog>;
}
