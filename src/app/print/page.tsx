"use client";

import { Printer } from "lucide-react";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { RecipeImage, WithCatalog } from "@/components/common";
import { dayTitle } from "@/components/menu/dish-card";
import { Button } from "@/components/ui/button";
import type { CatalogIndex } from "@/domain/pricing";
import { formatMoney } from "@/domain/units";
import { buildExportData } from "@/lib/export-data";
import { recipeTimeLabel } from "@/lib/recipe-time";
import { useApp } from "@/store/app-store";

function PrintView({ index }: { index: CatalogIndex }) {
  const plan = useApp((s) => s.plan);
  const pantry = useApp((s) => s.pantry);
  const shopping = useApp((s) => s.shopping);
  const auto = useSearchParams().get("auto") === "1";
  const data = React.useMemo(
    () => (plan ? buildExportData(index, plan, pantry, shopping) : null),
    [index, plan, pantry, shopping],
  );
  React.useEffect(() => {
    if (auto && data) {
      const t = setTimeout(() => window.print(), 600);
      return () => clearTimeout(t);
    }
  }, [auto, data]);
  if (!plan || !data)
    return (
      <div className="py-10 text-center">
        <h1 className="font-display text-2xl">Печать списка покупок</h1>
        <p className="mt-2 text-muted-foreground">Сначала составьте меню.</p>
      </div>
    );

  const cats = Array.from(new Set(data.rows.map((r) => r.category)));
  return (
    <div
      className="mx-auto max-w-4xl rounded-xl bg-white p-3 text-black sm:p-4 print:rounded-none print:p-0 print:text-[11px] [&_li]:border-gray-300 [&_td]:border-gray-300 [&_th]:border-gray-300"
      style={{ colorScheme: "light" }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <p className="text-sm text-gray-600">
          Нажмите «Печать» и выберите «Сохранить как PDF» (на телефоне —
          «Поделиться» → «Печать»).
        </p>
        <Button onClick={() => window.print()}>
          <Printer /> Печать / PDF
        </Button>
      </div>
      <h1 className="text-2xl font-medium">Меню и список покупок</h1>
      <p className="mb-4 text-sm text-gray-600">
        {plan.days.length} дн. · к оплате {formatMoney(data.totals.grandTotal)}{" "}
        · {new Date().toLocaleDateString("ru-RU")}. Цены ориентировочные.
      </p>

      <h2 className="font-display mb-2 text-lg">Список покупок</h2>
      <div className="mb-6 overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[34rem] border-collapse text-sm print:min-w-0">
          <thead>
            <tr className="bg-gray-100 text-left">
              <th className="w-8 border p-1.5"></th>
              <th className="border p-1.5">Продукт</th>
              <th className="border p-1.5">Нужно</th>
              <th className="border p-1.5">Что купить</th>
              <th className="border p-1.5">Магазин</th>
              <th className="border p-1.5 text-right">Цена</th>
            </tr>
          </thead>
          <tbody>
            {cats.map((c) => (
              <React.Fragment key={c}>
                <tr className="bg-gray-50 font-medium">
                  <td colSpan={6} className="border p-1.5">
                    {c}
                  </td>
                </tr>
                {data.rows
                  .filter((r) => r.category === c)
                  .map((r, i) => (
                    <tr key={c + i} style={{ breakInside: "avoid" }}>
                      <td className="border p-1.5 text-center">
                        {r.bought ? "✓" : "☐"}
                      </td>
                      <td className="border p-1.5">{r.name}</td>
                      <td className="border p-1.5">{r.qty}</td>
                      <td className="border p-1.5">{r.pack}</td>
                      <td className="border p-1.5">{r.store}</td>
                      <td className="border p-1.5 text-right">
                        {formatMoney(r.price)}
                      </td>
                    </tr>
                  ))}
              </React.Fragment>
            ))}
            <tr className="font-medium">
              <td colSpan={5} className="border p-1.5 text-right">
                Итого
              </td>
              <td className="border p-1.5 text-right">
                {formatMoney(data.totals.grandTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 className="font-display mb-2 text-lg" style={{ breakBefore: "page" }}>
        Меню
      </h2>
      <div className="space-y-4">
        {plan.days.map((d) => (
          <section key={d.index} style={{ breakInside: "avoid" }}>
            <h3 className="mb-1.5 font-medium capitalize">
              День {d.index + 1} — {dayTitle(d.index).long}
            </h3>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 print:grid-cols-3">
              {data.menu
                .filter((m) => m.day === d.index)
                .map((m, i) => {
                  const r = index.recipes.get(m.recipeId)!;
                  return (
                    <li key={i} className="overflow-hidden rounded-lg border">
                      <RecipeImage
                        recipe={r}
                        size="sm"
                        className="h-20 w-full"
                      />
                      <div className="p-2">
                        <div className="text-[10px] uppercase text-gray-500">
                          {m.meal}
                        </div>
                        <div className="text-sm font-medium leading-tight">
                          {m.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-gray-600">
                          {recipeTimeLabel({
                            timeMin: m.timeMin,
                            waitMin: r.waitMin,
                          })}{" "}
                          · {m.kcal} ккал · {m.servings} порц.
                        </div>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function PrintPage() {
  return (
    <React.Suspense>
      <WithCatalog>{(index) => <PrintView index={index} />}</WithCatalog>
    </React.Suspense>
  );
}
