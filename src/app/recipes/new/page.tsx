"use client";

import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card-section";
import { Chip, FieldError, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import type { CookMethod, MealType, Recipe } from "@/domain/types";
import { unitShort } from "@/domain/units";
import { MEAL_LABELS, METHOD_LABELS, PREF_CATEGORY_LABELS } from "@/lib/labels";
import { condenseSteps } from "@/lib/steps-clean";
import { normalizeSteps } from "@/lib/recipe-jsonld";
import { recipeSchema } from "@/lib/schemas";
import { randomId } from "@/lib/utils";
import { useApp } from "@/store/app-store";

const EMOJIS = ["🍽️", "🍲", "🥗", "🍝", "🍛", "🥘", "🍗", "🐟", "🥞", "🍳", "🥪", "🍰", "🥦", "🍜"];

function RecipeForm({ index }: { index: CatalogIndex }) {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("id");
  const existing = editId ? useApp.getState().customRecipes.find((r) => r.id === editId) : undefined;
  const saveRecipe = useApp((s) => s.saveRecipe);

  const [name, setName] = React.useState(existing?.name ?? "");
  const [emoji, setEmoji] = React.useState(existing?.emoji ?? "🍽️");
  const [meals, setMeals] = React.useState<MealType[]>(existing?.mealTypes ?? ["lunch"]);
  const [methods, setMethods] = React.useState<CookMethod[]>(existing?.methods ?? ["pan"]);
  const [time, setTime] = React.useState(String(existing?.timeMin ?? 30));
  const [macros, setMacros] = React.useState({
    kcal: String(existing?.kcal ?? ""),
    protein: String(existing?.protein ?? ""),
    fat: String(existing?.fat ?? ""),
    carbs: String(existing?.carbs ?? ""),
  });
  const [ings, setIngs] = React.useState<{ productId: string; amount: string }[]>(
    existing?.ingredients.map((i) => ({ productId: i.productId, amount: String(i.amount) })) ?? [{ productId: "", amount: "" }],
  );
  const [steps, setSteps] = React.useState(existing?.steps.join("\n") ?? "");
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const products = React.useMemo(() => [...index.products.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")), [index]);
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const num = (s: string) => Number(s.replace(",", ".") || 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const recipe: Recipe = {
      id: existing?.id ?? randomId("custom").toLowerCase().replace(/[^a-z0-9_]/g, ""),
      name: name.trim(),
      emoji,
      mealTypes: meals,
      timeMin: Math.round(num(time)),
      methods,
      kcal: num(macros.kcal),
      protein: num(macros.protein),
      fat: num(macros.fat),
      carbs: num(macros.carbs),
      ingredients: ings.filter((i) => i.productId).map((i) => ({ productId: i.productId, amount: num(i.amount) })),
      steps: steps
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      custom: true,
    };
    const r = recipeSchema.safeParse(recipe);
    if (!r.success) {
      const errs: Record<string, string> = {};
      const msg: Record<string, string> = {
        name: "Введите название",
        mealTypes: "Выберите приём пищи",
        methods: "Выберите способ приготовления",
        timeMin: "Укажите время от 1 до 600 минут",
        ingredients: "Добавьте ингредиенты с количеством больше нуля",
      };
      for (const i of r.error.issues) errs[String(i.path[0])] ??= msg[String(i.path[0])] ?? i.message;
      setErrors(errs);
      toast.error(Object.values(errs)[0]);
      return;
    }
    saveRecipe(recipe);
    toast.success(existing ? "Рецепт обновлён" : "Рецепт сохранён — его можно добавить в меню");
    router.push(`/recipes/${recipe.id}`);
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4" noValidate>
      <Button type="button" variant="ghost" size="sm" onClick={() => router.back()}>
        <ArrowLeft /> Назад
      </Button>
      <PageHeader title={existing ? "Изменить рецепт" : "Собственное блюдо"} description="Количество ингредиентов указывайте на одну порцию — система сама пересчитает на семью." />

      <Card title="Основное">
        <div className="space-y-4">
          <div>
            <Label htmlFor="r-name">Название</Label>
            <Input id="r-name" className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-invalid={!!errors.name} placeholder="Например: бабушкины голубцы" />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <Label>Иконка</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {EMOJIS.map((e) => (
                <button key={e} type="button" onClick={() => setEmoji(e)} aria-pressed={emoji === e} className="grid size-10 place-items-center rounded-xl border text-xl cursor-pointer aria-pressed:border-primary aria-pressed:bg-primary-soft">
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>Приём пищи</Label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
                <Chip key={m} selected={meals.includes(m)} onClick={() => setMeals(toggle(meals, m))}>
                  {MEAL_LABELS[m]}
                </Chip>
              ))}
            </div>
            <FieldError>{errors.mealTypes}</FieldError>
          </div>
          <div>
            <Label>Способ приготовления</Label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(Object.keys(METHOD_LABELS) as CookMethod[]).map((m) => (
                <Chip key={m} selected={methods.includes(m)} onClick={() => setMethods(toggle(methods, m))}>
                  {METHOD_LABELS[m]}
                </Chip>
              ))}
            </div>
            <FieldError>{errors.methods}</FieldError>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <Label htmlFor="r-time">Время, мин</Label>
              <Input id="r-time" className="mt-1.5" inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value.replace(/\D/g, ""))} aria-invalid={!!errors.timeMin} />
            </div>
            {(
              [
                ["kcal", "Ккал"],
                ["protein", "Белки, г"],
                ["fat", "Жиры, г"],
                ["carbs", "Углев., г"],
              ] as const
            ).map(([k, l]) => (
              <div key={k}>
                <Label htmlFor={`r-${k}`}>{l}</Label>
                <Input id={`r-${k}`} className="mt-1.5" inputMode="decimal" value={macros[k]} placeholder="0" onChange={(e) => setMacros({ ...macros, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          <FieldError>{errors.timeMin}</FieldError>
          <p className="text-xs text-muted-foreground">КБЖУ на одну порцию — по желанию.</p>
        </div>
      </Card>

      <Card title="Ингредиенты на 1 порцию">
        <ul className="space-y-2">
          {ings.map((ing, i) => {
            const p = index.products.get(ing.productId);
            return (
              <li key={i} className="flex gap-2">
                <Select
                  aria-label={`Продукт ${i + 1}`}
                  value={ing.productId}
                  onChange={(e) => setIngs(ings.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)))}
                  className="flex-1"
                >
                  <option value="">Выберите продукт</option>
                  {Object.entries(PREF_CATEGORY_LABELS).map(([cat, label]) => (
                    <optgroup key={cat} label={label}>
                      {products
                        .filter((pr) => pr.category === cat)
                        .map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.name}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </Select>
                <div className="relative w-28">
                  <Input aria-label={`Количество ${i + 1}`} inputMode="decimal" value={ing.amount} onChange={(e) => setIngs(ings.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} className="pr-9" placeholder="0" />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{p ? unitShort(p.unit) : ""}</span>
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label="Удалить ингредиент" onClick={() => setIngs(ings.filter((_, j) => j !== i))} disabled={ings.length === 1}>
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
        <FieldError>{errors.ingredients}</FieldError>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setIngs([...ings, { productId: "", amount: "" }])} disabled={ings.length >= 40}>
          <Plus /> Ингредиент
        </Button>
      </Card>

      <Card title="Шаги приготовления">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Каждый шаг — с новой строки.</p>
          <Button
            type="button"
            variant="soft"
            size="sm"
            onClick={() => {
              const lines = steps.split("\n").map((x) => x.trim()).filter(Boolean);
              const cleaned = normalizeSteps(condenseSteps(lines));
              setSteps(cleaned.join("\n"));
              toast.success(`Шаги приведены в порядок: ${cleaned.length}`);
            }}
          >
            Привести шаги в порядок
          </Button>
        </div>
        <Textarea value={steps} onChange={(e) => setSteps(e.target.value)} rows={8} placeholder={"Каждый шаг — с новой строки.\nНапример: Нарежьте лук.\nОбжарьте до золотистого цвета."} aria-label="Шаги приготовления" />
      </Card>

      <Button type="submit" size="lg" className="w-full sm:w-auto">
        Сохранить рецепт
      </Button>
    </form>
  );
}

export default function NewRecipePage() {
  return (
    <React.Suspense>
      <WithCatalog>{(index) => <RecipeForm index={index} />}</WithCatalog>
    </React.Suspense>
  );
}
