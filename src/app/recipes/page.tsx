"use client";

import { Clock, Feather, Heart, Leaf, Link2, Plus, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { RecipeImage, WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { MetaArt } from "@/components/meta-art";
import { Button, ButtonArt } from "@/components/ui/button";
import { Badge, Chip, EmptyState, Input } from "@/components/ui/primitives";
import { checkRecipe } from "@/domain/filters";
import { isHealthy } from "@/domain/healthy";
import { dishCost, type CatalogIndex } from "@/domain/pricing";
import type { MealType } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import { MEAL_LABELS } from "@/lib/labels";
import { cn, plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";
import { matchesQuery } from "@/lib/search-text";
import { recipeTimeLabel, totalTimeMin } from "@/lib/recipe-time";

function RecipesView({ index }: { index: CatalogIndex }) {
  const settings = useApp((s) => s.settings);
  const favorites = useApp((s) => s.favorites);
  const toggleFavorite = useApp((s) => s.toggleFavorite);
  const [q, setQ] = React.useState("");
  const [meal, setMeal] = React.useState<MealType | null>(null);
  const [onlyFav, setOnlyFav] = React.useState(false);
  const [onlySafe, setOnlySafe] = React.useState(true);
  const [quick, setQuick] = React.useState(false);
  const [mine, setMine] = React.useState(false);
  const [pp, setPp] = React.useState(false);
  const [gentle, setGentle] = React.useState(false);

  const list = React.useMemo(() => {
    return [...index.recipes.values()]
      .filter((r) => matchesQuery([r.name, ...r.ingredients.map((i) => index.products.get(i.productId)?.name ?? "")], q))
      .filter((r) => !meal || r.mealTypes.includes(meal))
      .filter((r) => !onlyFav || favorites.includes(r.id))
      .filter((r) => !quick || totalTimeMin(r) <= 30)
      .filter((r) => !mine || r.custom)
      .filter((r) => !pp || isHealthy(r, index.products))
      .filter((r) => !gentle || r.gentle)
      .map((r) => ({ r, check: checkRecipe(r, { ...settings, maxTime: null }, index.products) }))
      .filter((x) => !onlySafe || x.check.allowed)
      .sort((a, b) => Number(!!b.r.custom) - Number(!!a.r.custom) || a.r.name.localeCompare(b.r.name, "ru"));
  }, [q, meal, onlyFav, quick, mine, pp, gentle, onlySafe, index, favorites, settings]);

  return (
    <>
      <PageHeader
        title="Рецепты"
        description={`${index.recipes.size} ${plural(index.recipes.size, "блюдо", "блюда", "блюд")} с пошаговыми инструкциями`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/cook">
                <ButtonArt name="cook" /> Что приготовить сегодня?
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/recipes/import">
                <Link2 /> Импорт по ссылке
              </Link>
            </Button>
            <Button asChild>
              <Link href="/recipes/new">
                <Plus /> Свой рецепт
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Блюдо или продукт, например «курица»" className="pl-9" aria-label="Поиск рецептов" />
        </div>
        <div className="-mx-4 flex items-start gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
          <Chip selected={meal === null} onClick={() => setMeal(null)}>
            Все
          </Chip>
          {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
            <Chip key={m} selected={meal === m} onClick={() => setMeal(meal === m ? null : m)}>
              {MEAL_LABELS[m]}
            </Chip>
          ))}
          <span className="mx-1 h-8 w-px shrink-0 bg-border" />
          <Chip selected={pp} onClick={() => setPp((v) => !v)}>
            <Leaf /> Правильное питание
          </Chip>
          <Chip selected={gentle} onClick={() => setGentle((v) => !v)} title="Мягкие для кишечника блюда: без жарки, жирного и острого, с клетчаткой">
            <Feather /> Деликатное
          </Chip>
          <Chip selected={onlySafe} onClick={() => setOnlySafe((v) => !v)}>
            <ShieldCheck /> Под мои ограничения
          </Chip>
          <Chip selected={quick} onClick={() => setQuick((v) => !v)}>
            <Clock /> До 30 минут
          </Chip>
          <Chip selected={onlyFav} onClick={() => setOnlyFav((v) => !v)}>
            <Heart /> Избранное
          </Chip>
          <Chip selected={mine} onClick={() => setMine((v) => !v)}>
            Мои рецепты
          </Chip>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<Search />} title="Ничего не найдено" text="Попробуйте изменить фильтры или поисковый запрос." />
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {list.map(({ r, check }) => {
            const fav = favorites.includes(r.id);
            const cost = dishCost(index, r, 1, settings.storeIds, check.overrides);
            return (
              <article key={r.id} className="card-menu group relative overflow-hidden rounded-2xl bg-card">
                <span aria-hidden className="awning" />
                <Link href={`/recipes/${r.id}`} className="block">
                  <div className="dish-stage">
                    <RecipeImage recipe={r} className="aspect-[4/3] w-full" />
                  </div>
                  <div className="p-3">
                    <h2 className="font-display line-clamp-2 text-[15px] leading-5 group-hover:text-brand">{r.name}</h2>
                    <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MetaArt name="clock" /> {recipeTimeLabel(r)}
                      </span>
                      <span className="flex items-center gap-1">
                        <MetaArt name="flame" /> {r.kcal}
                      </span>
                      <span className="flex items-center gap-1 tabular">
                        <MetaArt name="coin" /> ≈ {formatMoney(cost)}/порц.
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {isHealthy(r, index.products) && (
                        <Badge tone="primary" className="frame">
                          ПП
                        </Badge>
                      )}
                      {r.gentle && (
                        <Badge tone="success" className="frame">
                          деликатное
                        </Badge>
                      )}
                      {r.custom && (
                        <Badge tone="accent" className="frame">
                          мой рецепт
                        </Badge>
                      )}
                    </div>
                    {!check.allowed && (
                      <Badge tone="danger" className="mt-1.5">
                        не подходит под ограничения
                      </Badge>
                    )}
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleFavorite(r.id)}
                  aria-pressed={fav}
                  aria-label={fav ? `Убрать «${r.name}» из избранного` : `Добавить «${r.name}» в избранное`}
                  className="frame absolute right-2 top-4 z-10 grid size-9 place-items-center rounded-lg bg-card cursor-pointer"
                >
                  <Heart className={cn("size-4", fav ? "fill-danger text-danger" : "text-muted-foreground")} />
                </button>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function RecipesPage() {
  return <WithCatalog>{(index) => <RecipesView index={index} />}</WithCatalog>;
}
