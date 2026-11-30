"use client";

import { AlertTriangle, ArrowLeft, CheckCircle2, Link2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { RecipeImage, WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card-section";
import { Chip, Input, Select } from "@/components/ui/primitives";
import { StepsEditor } from "@/components/recipes/steps-editor";
import { matchProduct, parseIngredientLine, toProductUnit } from "@/domain/ingredient-parse";
import type { CatalogIndex } from "@/domain/pricing";
import type { CookMethod, MealType, Recipe } from "@/domain/types";
import { unitShort } from "@/domain/units";
import { normalizeSteps, type ImportedRecipe } from "@/lib/recipe-jsonld";
import { MEAL_LABELS, METHOD_LABELS } from "@/lib/labels";
import { computeMacros, hasMacros } from "@/lib/recipe-macros";
import { recipeSchema } from "@/lib/schemas";
import { randomId } from "@/lib/utils";
import { useApp } from "@/store/app-store";

interface Row {
  raw: string;
  productId: string;
  /** Общее количество на весь рецепт, в единицах продукта. */
  total: string;
  confidence: number;
}

function ImportForm({ index }: { index: CatalogIndex }) {
  const router = useRouter();
  const saveRecipe = useApp((s) => s.saveRecipe);
  const [url, setUrl] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const [draft, setDraft] = React.useState<ImportedRecipe | null>(null);
  const [rows, setRows] = React.useState<Row[]>([]);
  const [meals, setMeals] = React.useState<MealType[]>(["lunch", "dinner"]);
  const [methods, setMethods] = React.useState<CookMethod[]>(["pan"]);
  const [servings, setServings] = React.useState("2");
  const [stepList, setStepList] = React.useState<string[]>([]);
  const products = React.useMemo(() => [...index.products.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")), [index]);

  const load = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    setDraft(null);
    setBusy(true);
    try {
      const r = await fetch("/api/recipes/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const body = await r.json().catch(() => null);
      if (!r.ok) throw new Error(body?.error ?? "Не удалось импортировать");
      const d = body as ImportedRecipe;
      setDraft(d);
      setServings(String(d.servings));
      setStepList(d.steps);
      setRows(
        d.ingredients.map((line) => {
          const p = parseIngredientLine(line);
          if (p.skip) return { raw: line, productId: "", total: "", confidence: 1 };
          const m = matchProduct(p.name, products);
          const product = m.productId ? index.products.get(m.productId) : undefined;
          const qty = product ? toProductUnit(p, product) : null;
          return { raw: line, productId: m.productId ?? "", total: qty !== null ? String(Math.round(qty * 10) / 10) : "", confidence: m.confidence };
        }),
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!draft) return;
    const n = Math.max(1, Number(servings.replace(",", ".")) || 1);
    const ingredients = rows
      .filter((r) => r.productId && Number(r.total.replace(",", ".")) > 0)
      .map((r) => ({ productId: r.productId, amount: Math.round((Number(r.total.replace(",", ".")) / n) * 100) / 100 }));
    const merged = Object.values(
      ingredients.reduce<Record<string, { productId: string; amount: number }>>((acc, i) => {
        acc[i.productId] = { productId: i.productId, amount: (acc[i.productId]?.amount ?? 0) + i.amount };
        return acc;
      }, {}),
    );
    // Белки, жиры, углеводы и калорийность: если сайт их не указал полностью — считаем по составу (на 1 порцию).
    const site = { kcal: Math.min(5000, draft.kcal || 0), protein: Math.min(500, draft.protein || 0), fat: Math.min(500, draft.fat || 0), carbs: Math.min(500, draft.carbs || 0) };
    const macros = hasMacros(site) ? site : (computeMacros(merged) ?? site);
    const recipe: Recipe = {
      id: randomId("custom").toLowerCase().replace(/[^a-z0-9_]/g, ""),
      name: draft.name.slice(0, 80),
      emoji: "🍽️",
      mealTypes: meals,
      timeMin: Math.round(draft.timeMin),
      methods,
      ...macros,
      ingredients: merged,
      steps: normalizeSteps(stepList.map((x) => x.trim()).filter(Boolean)),
      custom: true,
    };
    const r = recipeSchema.safeParse(recipe);
    if (!r.success) {
      if (!merged.length) return toast.error("Сопоставьте хотя бы один ингредиент с продуктом из каталога");
      if (!meals.length) return toast.error("Выберите хотя бы один приём пищи");
      if (!methods.length) return toast.error("Выберите хотя бы один способ приготовления");
      const i = r.error.issues[0];
      console.error("recipe validation", r.error.issues);
      return toast.error(`Не удалось сохранить: проблема в поле «${String(i.path[0])}»`);
    }
    saveRecipe(recipe);
    toast.success("Рецепт сохранён — его можно добавить в меню");
    router.push(`/recipes/${recipe.id}`);
  };

  /** КБЖУ на 1 порцию для предпросмотра: данные сайта, если они полные, иначе расчёт по сопоставленным ингредиентам. */
  const previewMacros = () => {
    if (!draft) return null;
    const n = Math.max(1, Number(servings.replace(",", ".")) || 1);
    const per = rows
      .filter((r) => r.productId && Number(r.total.replace(",", ".")) > 0)
      .map((r) => ({ productId: r.productId, amount: Number(r.total.replace(",", ".")) / n }));
    const site = { kcal: draft.kcal || 0, protein: draft.protein || 0, fat: draft.fat || 0, carbs: draft.carbs || 0 };
    if (hasMacros(site)) return { ...site, computed: false };
    const m = computeMacros(per);
    return m ? { ...m, computed: true } : null;
  };
  const toggle = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const unmatched = rows.filter((r) => !r.productId).length;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Button type="button" variant="ghost" size="sm" onClick={() => router.back()}>
        <ArrowLeft /> Назад
      </Button>
      <PageHeader title="Импорт рецепта по ссылке" description="Вставьте ссылку на страницу блюда (povar.ru, eda.ru, 1000.menu и другие). Мы возьмём название, ингредиенты и шаги, а иллюстрацию блюда нарисуем сами." />
      <form onSubmit={load} className="flex gap-2">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" aria-label="Ссылка на рецепт" />
        <Button type="submit" disabled={busy || url.trim().length < 8}>
          {busy ? <Loader2 className="animate-spin" /> : <Link2 />} Загрузить
        </Button>
      </form>
      {error && (
        <p role="alert" className="flex gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}

      {draft && (
        <>
          <Card title="Рецепт">
            <div className="flex gap-3">
              <RecipeImage recipe={{ id: "draft", name: draft.name, ingredients: rows.filter((r) => r.productId && Number(r.total) > 0).map((r) => ({ productId: r.productId, amount: Number(r.total) })), mealTypes: meals }} size="sm" className="size-24 shrink-0 overflow-hidden rounded-xl" />
              <div className="min-w-0">
                <div className="font-semibold">{draft.name}</div>
                <div className="text-sm text-muted-foreground">
                  {draft.timeMin} мин ·{" "}
                  {stepList.filter((x) => x.trim()).length} шагов
                </div>
                {(() => {
                  const m = previewMacros();
                  return m ? (
                    <div className="mt-1 text-sm">
                      <b className="tabular">{m.kcal} ккал</b> · Б {m.protein} · Ж {m.fat} · У {m.carbs} г
                      <span className="block text-xs text-muted-foreground">на порцию{m.computed ? ", посчитано по составу" : ""}</span>
                    </div>
                  ) : null;
                })()}
                <div className="mt-2 flex items-center gap-2 text-sm">
                  Порций в рецепте
                  <Input value={servings} onChange={(e) => setServings(e.target.value.replace(/[^\d.,]/g, ""))} className="h-8 w-16" aria-label="Порций в рецепте" inputMode="decimal" />
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
                <Chip key={m} selected={meals.includes(m)} onClick={() => setMeals(toggle(meals, m))}>
                  {MEAL_LABELS[m]}
                </Chip>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(METHOD_LABELS) as CookMethod[]).map((m) => (
                <Chip key={m} selected={methods.includes(m)} onClick={() => setMethods(toggle(methods, m))}>
                  {METHOD_LABELS[m]}
                </Chip>
              ))}
            </div>
          </Card>

          <Card title="Ингредиенты">
            <p className="mb-3 text-sm text-muted-foreground">
              Проверьте сопоставление с продуктами каталога — по ним считается корзина и цена. Соль, перец и воду пропускаем.
              {unmatched > 0 && ` Не сопоставлено: ${unmatched} (они не попадут в расчёт).`}
            </p>
            <ul className="space-y-3">
              {rows.map((row, i) => {
                const product = row.productId ? index.products.get(row.productId) : undefined;
                return (
                  <li key={i} className="rounded-xl border p-2.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      {row.productId ? <CheckCircle2 className="size-3.5 text-primary" /> : <AlertTriangle className="size-3.5 text-warning" />} {row.raw}
                    </div>
                    <div className="flex gap-2">
                      <Select aria-label={`Продукт для «${row.raw}»`} value={row.productId} onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, productId: e.target.value } : r)))} className="flex-1">
                        <option value="">— пропустить —</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </Select>
                      <div className="relative w-28">
                        <Input
                          aria-label={`Количество для «${row.raw}»`}
                          inputMode="decimal"
                          value={row.total}
                          placeholder="0"
                          onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, total: e.target.value } : r)))}
                          className="pr-9"
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{product ? unitShort(product.unit) : ""}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card title="Шаги приготовления">
            <p className="mb-3 text-sm text-muted-foreground">Рецепт разбит на шаги в том порядке, как на сайте. Каждый шаг можно поправить, поднять, опустить, разделить или удалить.</p>
            <StepsEditor steps={stepList} onChange={setStepList} />
          </Card>
          <Button size="lg" className="w-full sm:w-auto" onClick={save}>
            Сохранить рецепт
          </Button>
          <p className="text-xs text-muted-foreground">
            Источник: {new URL(draft.sourceUrl).hostname}. Рецепт сохраняется для личного использования; авторские права на текст принадлежат исходному сайту.
          </p>
        </>
      )}
    </div>
  );
}

export default function ImportPage() {
  return <WithCatalog>{(index) => <ImportForm index={index} />}</WithCatalog>;
}
