import { computeNeeds } from "./aggregate";
import { basketTotals, buildBasket } from "./basket";
import { checkRecipe, matchesText } from "./filters";
import { dishCost, type CatalogIndex } from "./pricing";
import { isHealthy } from "./healthy";
import { CARB_SHARE, STANDARD_DAY_KCAL, mealShares } from "./nutrition-goal";
import { effectiveBudget, familyServings } from "./scaling";
import type { MealType, MenuPlan, PantryItem, PlanDay, PlanEntry, PlannerSettings, Product, Recipe } from "./types";
import { formatMoney } from "./units";

export const MEAL_ORDER: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

export interface GenContext {
  favorites?: string[];
  pantry?: PantryItem[];
  seed?: number;
}

export interface Candidate {
  recipe: Recipe;
  overrides: Record<string, string>;
  /** Ориентировочная стоимость 1 порции. */
  costPerServing: number;
  /** Блюдо правильного питания. */
  healthy: boolean;
  /** Белковая категория главного продукта (молочное, птица, мясо, рыба, яйца) — для разнообразия внутри дня. */
  mainCat?: string;
}

/** Детерминированный генератор случайных чисел (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let idCounter = 0;
export function newId(prefix = "e"): string {
  idCounter = (idCounter + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** Все допустимые блюда для приёма пищи с учётом ограничений (аллергии отсекаются здесь). */
export function candidatesFor(mealType: MealType, s: PlannerSettings, index: CatalogIndex): Candidate[] {
  const out: Candidate[] = [];
  for (const recipe of index.recipes.values()) {
    if (!recipe.mealTypes.includes(mealType)) continue;
    const check = checkRecipe(recipe, s, index.products);
    if (!check.allowed) continue;
    out.push({
      recipe,
      overrides: check.overrides,
      costPerServing: dishCost(index, recipe, 1, s.storeIds, check.overrides),
      healthy: isHealthy(recipe, index.products),
      mainCat: mainCategoryOf(recipe, check.overrides, index.products),
    });
  }
  return out;
}

interface Weights {
  cost: number;
  time: number;
  like: number;
  reuse: number;
  variety: number;
  protein: number;
  pantry: number;
  healthy: number;
}

function weights(s: PlannerSettings): Weights {
  const w: Weights =
    s.mode === "economy"
      ? { cost: 3, time: 0.3, like: 1, reuse: 6, variety: 1, protein: 0.3, pantry: 1.5, healthy: 0.4 }
      : s.mode === "quick"
        ? { cost: 0.7, time: 3, like: 1, reuse: 1, variety: 1, protein: 0.4, pantry: 1, healthy: 0.4 }
        : { cost: 1, time: 0.4, like: 1.3, reuse: 4, variety: 2, protein: 0.8, pantry: 1, healthy: 1.4 };
  if (s.minimizeTime) w.time += 2;
  return w;
}

const MAIN_REPEAT_PENALTY = 0.8;
/** Штраф за второе блюдо дня с той же белковой категорией (курица в обед и на ужин, творог утром и на перекус). */
const DAY_CAT_PENALTY = 1.0;

/** Категории, повтор которых в один день делает рацион однообразным; овощи, крупы, фрукты и прочее не считаем. */
const PROTEIN_GROUP: Record<string, string> = { dairy: "dairy", cheese: "dairy", poultry: "poultry", meat: "meat", fish: "fish", seafood: "fish", eggs: "eggs" };

export function mainCategoryOf(recipe: Recipe, overrides: Record<string, string>, products: Map<string, Product>): string | undefined {
  const main = mainProductOf(recipe, overrides);
  const cat = main ? products.get(main)?.category : undefined;
  return cat ? PROTEIN_GROUP[cat] : undefined;
}

export interface ScoreState {
  /** Сколько раз блюдо уже встречается в меню. */
  uses: Map<string, number>;
  /** Индекс дня последнего использования блюда. */
  lastDay: Map<string, number>;
  /** Продукты, уже используемые в меню. */
  products: Set<string>;
  dayRecipes: Set<string>;
  dayIndex: number;
  /** Сколько раз в меню уже стоит блюдо с этим главным продуктом (чтобы не было «одних яиц»). */
  mainUses: Map<string, number>;
  /** Белковые категории блюд текущего дня: сколько блюд каждой уже стоит. */
  dayCats: Map<string, number>;
}

/** Вспомогательные продукты: сами по себе не делают блюдо «яичным», «куриным» и т. п. */
const NOT_MAIN = new Set([
  "sunflower_oil", "olive_oil", "sugar", "flour", "whole_wheat_flour", "honey", "tomato_paste", "soy_sauce", "butter", "ghee",
  "greens", "garlic", "ginger", "chili_pepper", "lemon", "milk", "lactose_free_milk", "oat_milk", "coconut_milk", "sour_cream", "cream",
  "curry_paste", "sesame", "nori", "tomato_canned",
]);

/** Ключевые продукты блюда для контроля однообразия: главный и яйца, если их 2 и больше. */
export function keyProductsOf(recipe: Recipe, overrides: Record<string, string> = {}): string[] {
  const out: string[] = [];
  const main = mainProductOf(recipe, overrides);
  if (main) out.push(main);
  const eggs = recipe.ingredients.find((i) => i.productId === "eggs");
  if (eggs && eggs.amount >= 2 && !out.includes("eggs")) out.push("eggs");
  return out;
}

/** Главный продукт блюда: ингредиент с наибольшей массой (яйцо считаем по 55 г), без вспомогательных. */
export function mainProductOf(recipe: Recipe, overrides: Record<string, string> = {}): string | null {
  let best: string | null = null;
  let bestG = 0;
  for (const i of recipe.ingredients) {
    const pid = overrides[i.productId] ?? i.productId;
    if (NOT_MAIN.has(pid)) continue;
    const g = i.productId === "eggs" ? i.amount * 55 : i.amount;
    if (g > bestG) {
      bestG = g;
      best = pid;
    }
  }
  return best;
}

function scoreCandidate(
  c: Candidate,
  pool: Candidate[],
  s: PlannerSettings,
  st: ScoreState,
  ctx: GenContext,
  random: () => number,
  meal?: MealType,
): number {
  const w = weights(s);
  const costs = pool.map((p) => p.costPerServing);
  const times = pool.map((p) => p.recipe.timeMin);
  const [cMin, cMax] = [Math.min(...costs), Math.max(...costs)];
  const tMax = Math.max(...times, 1);
  const costScore = cMax > cMin ? 1 - (c.costPerServing - cMin) / (cMax - cMin) : 1;
  const timeScore = 1 - c.recipe.timeMin / tMax;

  const pids = c.recipe.ingredients.map((i) => c.overrides[i.productId] ?? i.productId);
  let likes = 0;
  let reused = 0;
  let inPantry = 0;
  const pantryIds = new Set((s.usePantry ? ctx.pantry ?? [] : []).map((p) => p.productId));
  for (const pid of pids) {
    if (s.preferences[pid] === "like") likes++;
    if (st.products.has(pid)) reused++;
    if (pantryIds.has(pid)) inPantry++;
  }
  const n = Math.max(1, pids.length);
  const fav = ctx.favorites?.includes(c.recipe.id) ? 1 : 0;

  const uses = st.uses.get(c.recipe.id) ?? 0;
  const last = st.lastDay.get(c.recipe.id);
  let varietyPenalty = uses * 0.8;
  if (last !== undefined && st.dayIndex - last < 2) varietyPenalty += 3;
  if (st.dayRecipes.has(c.recipe.id)) varietyPenalty += 10;
  // Не больше пары блюд в неделю с одним и тем же главным продуктом (яйца, творог, курица…).
  for (const key of keyProductsOf(c.recipe, c.overrides)) varietyPenalty += MAIN_REPEAT_PENALTY * Math.max(0, (st.mainUses.get(key) ?? 0) - 1);
  // Разнообразие внутри дня: не курица и в обед, и на ужин, не творог и утром, и на перекус.
  if (c.mainCat) varietyPenalty += DAY_CAT_PENALTY * (st.dayCats.get(c.mainCat) ?? 0);

  const proteinScore = Math.min(1, c.recipe.protein / 35);

  // Цель по питанию: состав блюда должен подходить стилю (доля углеводов) и давать достаточно белка на приём пищи.
  let goalScore = 0;
  const goal = s.nutrition;
  if (goal && meal) {
    const f = Math.max(0.6, s.adultPortion);
    const share = mealShares(s.meals)[meal] || 0.3;
    const kcalTarget = (STANDARD_DAY_KCAL * share) / 1; // порции каталога рассчитаны на стандартный день
    const kcalFit = 1 - Math.min(1, Math.abs(c.recipe.kcal - kcalTarget) / kcalTarget);
    const carbShare = c.recipe.kcal > 0 ? (c.recipe.carbs * 4) / c.recipe.kcal : 0;
    const carbFit = 1 - Math.min(1, Math.abs(carbShare - CARB_SHARE[goal.style]) / 0.4);
    const proteinTarget = (goal.proteinG * share) / f;
    const proteinFit = Math.min(1, c.recipe.protein / Math.max(1, proteinTarget));
    goalScore = 0.8 * kcalFit + 1.6 * carbFit + 1.8 * proteinFit;
  }

  return (
    w.cost * costScore +
    w.time * timeScore +
    w.like * (likes / n) * 2 +
    w.like * fav +
    w.reuse * (reused / n) +
    w.pantry * (inPantry / n) +
    w.protein * proteinScore +
    w.healthy * (c.healthy ? 1 : 0) +
    goalScore -
    w.variety * varietyPenalty +
    random() * 0.6
  );
}

/** Учитывает вручную введённые любимые продукты (по названию). */
export function withCustomLikes(s: PlannerSettings, index: CatalogIndex): PlannerSettings {
  if (!s.customLikes.length) return s;
  const prefs = { ...s.preferences };
  for (const p of index.products.values()) {
    if (prefs[p.id] === undefined && s.customLikes.some((t) => matchesText(p, t))) prefs[p.id] = "like";
  }
  return { ...s, preferences: prefs };
}

export function emptyState(dayIndex = 0): ScoreState {
  return { uses: new Map(), lastDay: new Map(), products: new Set(), dayRecipes: new Set(), dayIndex, mainUses: new Map(), dayCats: new Map() };
}

export function stateFromPlan(plan: MenuPlan, index: CatalogIndex, dayIndex: number, skipEntryId?: string): ScoreState {
  const st = emptyState(dayIndex);
  for (const d of plan.days) {
    for (const e of d.entries) {
      if (e.id === skipEntryId) continue;
      st.uses.set(e.recipeId, (st.uses.get(e.recipeId) ?? 0) + 1);
      const prev = st.lastDay.get(e.recipeId);
      if (prev === undefined || Math.abs(dayIndex - d.index) < Math.abs(dayIndex - prev)) st.lastDay.set(e.recipeId, d.index);
      const r = index.recipes.get(e.recipeId);
      if (d.index === dayIndex) {
        st.dayRecipes.add(e.recipeId);
        const cat = r ? mainCategoryOf(r, e.overrides ?? {}, index.products) : undefined;
        if (cat) st.dayCats.set(cat, (st.dayCats.get(cat) ?? 0) + 1);
      }
      r?.ingredients.forEach((i) => st.products.add(e.overrides?.[i.productId] ?? i.productId));
      if (r) for (const key of keyProductsOf(r, e.overrides ?? {})) st.mainUses.set(key, (st.mainUses.get(key) ?? 0) + 1);
    }
  }
  return st;
}

function addToState(st: ScoreState, c: Candidate) {
  st.uses.set(c.recipe.id, (st.uses.get(c.recipe.id) ?? 0) + 1);
  st.lastDay.set(c.recipe.id, st.dayIndex);
  st.dayRecipes.add(c.recipe.id);
  c.recipe.ingredients.forEach((i) => st.products.add(c.overrides[i.productId] ?? i.productId));
  for (const key of keyProductsOf(c.recipe, c.overrides)) st.mainUses.set(key, (st.mainUses.get(key) ?? 0) + 1);
  if (c.mainCat) st.dayCats.set(c.mainCat, (st.dayCats.get(c.mainCat) ?? 0) + 1);
}

/** Ранжирует допустимые блюда для конкретного места в меню (используется при замене). */
export function rankCandidates(
  mealType: MealType,
  s: PlannerSettings,
  index: CatalogIndex,
  st: ScoreState,
  ctx: GenContext,
  excludeIds: string[] = [],
): Candidate[] {
  const settings = withCustomLikes(s, index);
  const pool = candidatesFor(mealType, settings, index);
  const random = rng(ctx.seed ?? 1);
  return pool
    .filter((c) => !excludeIds.includes(c.recipe.id))
    .map((c) => ({ c, score: scoreCandidate(c, pool, settings, st, ctx, random, mealType) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.c);
}

function enabledMeals(s: PlannerSettings): MealType[] {
  return MEAL_ORDER.filter((m) => s.meals[m]);
}

function fillDay(
  dayIndex: number,
  s: PlannerSettings,
  index: CatalogIndex,
  pools: Map<MealType, Candidate[]>,
  st: ScoreState,
  ctx: GenContext,
  random: () => number,
): PlanDay {
  st.dayIndex = dayIndex;
  st.dayRecipes = new Set();
  st.dayCats = new Map();
  const servings = familyServings(s);
  const entries: PlanEntry[] = [];
  for (const meal of enabledMeals(s)) {
    const pool = pools.get(meal) ?? [];
    if (!pool.length) continue;
    let best: Candidate | null = null;
    let bestScore = -Infinity;
    for (const c of pool) {
      const sc = scoreCandidate(c, pool, s, st, ctx, random, meal);
      if (sc > bestScore) {
        bestScore = sc;
        best = c;
      }
    }
    if (!best) continue;
    addToState(st, best);
    entries.push({
      id: newId(),
      recipeId: best.recipe.id,
      mealType: meal,
      servings,
      overrides: Object.keys(best.overrides).length ? best.overrides : undefined,
    });
  }
  return { index: dayIndex, entries };
}

function planTotals(plan: MenuPlan, index: CatalogIndex, pantry?: PantryItem[]) {
  const needs = computeNeeds(plan, index.recipes, pantry);
  return basketTotals(
    buildBasket(index, needs, {
      storeIds: plan.settings.storeIds,
      priorityStoreId: plan.settings.priorityStoreId,
      strategy: plan.settings.shoppingStrategy,
    }),
  );
}

export function planPurchaseCost(plan: MenuPlan, index: CatalogIndex, pantry?: PantryItem[]): number {
  return planTotals(plan, index, pantry).purchaseCost;
}

// Evaluate actual packages, including shared ingredients and pantry deductions.
function improveCoverage(plan: MenuPlan, index: CatalogIndex, ctx: GenContext, pools: Map<MealType, Candidate[]>) {
  const s = plan.settings;
  if (!["breakfast","lunch","dinner"].every(m=>enabledMeals(s).some(x=>x===m))) return plan;
  const target = s.nutrition?.kcal ?? 1800;
  const limit = effectiveBudget(s);
  const energy = (id: string) => (index.recipes.get(id)?.kcal ?? 0) * s.adultPortion;
  const daily = plan.days.map(d => d.entries.reduce((n,e)=>n+energy(e.recipeId),0));
  if (!daily.length || daily.reduce((n,k)=>n+k,0) >= daily.length * target * .85) return plan;
  let totals = planTotals(plan,index,ctx.pantry);
  if (totals.purchaseCost > limit) return plan;
  const days = plan.days.map(d=>({...d,entries:[...d.entries]}));
  const result = {...plan, days};
  let checks = 0;
  for (const i of daily.map((_,i)=>i).sort((a,b)=>daily[a]-daily[b])) {
    const entries = days[i].entries;
    for (const [j,old] of entries.entries()) {
      if (daily[i] >= target * .95 || checks >= 200) break;
      const options = (pools.get(old.mealType) ?? []).filter(c=>
        energy(c.recipe.id)>energy(old.recipeId) &&
        !entries.some(e=>e.recipeId===c.recipe.id) &&
        days.filter(d=>d.entries.some(e=>e.recipeId===c.recipe.id)).length < Math.ceil(days.length/3)
      ).sort((a,b)=>a.costPerServing/a.recipe.kcal-b.costPerServing/b.recipe.kcal);
      let best = old, score = 0, selected = totals;
      for (const c of options.slice(0,8)) {
        const gain = energy(c.recipe.id)-energy(old.recipeId);
        if (daily[i]+gain > target*1.05 || checks>=200) continue;
        checks++;
        entries[j] = {...old,recipeId:c.recipe.id,overrides:Object.keys(c.overrides).length?c.overrides:undefined};
        const t = planTotals(result,index,ctx.pantry);
        if (t.purchaseCost>limit || t.unavailableCount>totals.unavailableCount || t.leftoverValue>totals.leftoverValue) continue;
        const value = Math.min(gain,target-daily[i]) + (totals.leftoverValue-t.leftoverValue)*.3;
        if(value>score){best=entries[j];score=value;selected=t;}
      }
      entries[j]=best;
      daily[i]+=energy(best.recipeId)-energy(old.recipeId);
      totals=selected;
    }
  }
  return result;
}

/**
 * Подгоняет меню под бюджет: заменяет блюда с наибольшей возможной экономией на более дешёвые
 * допустимые варианты, пока фактическая сумма покупки (с упаковками) не уложится в бюджет.
 */
export function fitBudget(plan: MenuPlan, index: CatalogIndex, ctx: GenContext, maxIter = 80): MenuPlan {
  const s = plan.settings;
  const budget = effectiveBudget(s);
  const pools = new Map<MealType, Candidate[]>(enabledMeals(s).map((m) => [m, candidatesFor(m, s, index)]));
  let cur = plan;
  let total = planPurchaseCost(cur, index, ctx.pantry);
  const tried = new Set<string>();

  for (let i = 0; i < maxIter && total > budget; i++) {
    let bestSwap: { dayIdx: number; entryIdx: number; cand: Candidate; delta: number } | null = null;
    cur.days.forEach((d, dayIdx) =>
      d.entries.forEach((e, entryIdx) => {
        const recipe = index.recipes.get(e.recipeId);
        if (!recipe) return;
        const curCost = dishCost(index, recipe, 1, s.storeIds, e.overrides);
        const sameDay = new Set(d.entries.map((x) => x.recipeId));
        for (const c of pools.get(e.mealType) ?? []) {
          if (sameDay.has(c.recipe.id) || tried.has(`${e.id}|${c.recipe.id}`)) continue;
          const delta = (curCost - c.costPerServing) * e.servings;
          if (delta > 0.5 && (!bestSwap || delta > bestSwap.delta)) bestSwap = { dayIdx, entryIdx, cand: c, delta };
        }
      }),
    );
    if (!bestSwap) break;
    const { dayIdx, entryIdx, cand } = bestSwap as { dayIdx: number; entryIdx: number; cand: Candidate };
    const old = cur.days[dayIdx].entries[entryIdx];
    tried.add(`${old.id}|${cand.recipe.id}`);
    const next: MenuPlan = {
      ...cur,
      days: cur.days.map((d, di) =>
        di !== dayIdx
          ? d
          : {
              ...d,
              entries: d.entries.map((e, ei) =>
                ei !== entryIdx
                  ? e
                  : { ...e, recipeId: cand.recipe.id, overrides: Object.keys(cand.overrides).length ? cand.overrides : undefined },
              ),
            },
      ),
    };
    const nextTotal = planPurchaseCost(next, index, ctx.pantry);
    if (nextTotal < total) {
      cur = next;
      total = nextTotal;
    }
  }
  return cur;
}

export function generatePlan(settings: PlannerSettings, index: CatalogIndex, ctx: GenContext = {}): MenuPlan {
  const s = withCustomLikes(settings, index);
  const random = rng(ctx.seed ?? Date.now());
  const warnings: string[] = [];
  const pools = new Map<MealType, Candidate[]>();
  const mealNames: Record<MealType, string> = { breakfast: "завтрака", lunch: "обеда", dinner: "ужина", snack: "перекуса" };

  for (const m of enabledMeals(s)) {
    const pool = candidatesFor(m, s, index);
    pools.set(m, pool);
    if (pool.length === 0) warnings.push(`Нет подходящих блюд для ${mealNames[m]} — ослабьте ограничения.`);
    else if (pool.length < 3 && s.days > 3) warnings.push(`Для ${mealNames[m]} подходит мало блюд (${pool.length}) — они будут повторяться.`);
  }

  const st = emptyState();
  const days: PlanDay[] = [];
  for (let d = 0; d < s.days; d++) days.push(fillDay(d, s, index, pools, st, ctx, random));

  let plan: MenuPlan = { id: newId("plan"), createdAt: new Date().toISOString(), days, settings, warnings };
  plan = improveCoverage(fitBudget(plan, index, ctx), index, ctx, pools);

  const budget = effectiveBudget(s);
  const total = planPurchaseCost(plan, index, ctx.pantry);
  if (total > budget) {
    plan.warnings.push(
      `Минимальная корзина для этих условий — ${formatMoney(total)}, это больше бюджета на ${formatMoney(total - budget)}. ` +
        `Попробуйте экономный режим, другой магазин или меньше приёмов пищи.`,
    );
  }
  return plan;
}

/** Перегенерирует один день, сохраняя остальные. */
export function regenerateDay(plan: MenuPlan, dayIndex: number, index: CatalogIndex, ctx: GenContext = {}): MenuPlan {
  const s = withCustomLikes(plan.settings, index);
  const pools = new Map<MealType, Candidate[]>(enabledMeals(s).map((m) => [m, candidatesFor(m, s, index)]));
  const others: MenuPlan = { ...plan, days: plan.days.map((d) => (d.index === dayIndex ? { ...d, entries: [] } : d)) };
  const st = stateFromPlan(others, index, dayIndex);
  // Сильнее штрафуем блюда, которые стояли в этом дне раньше — чтобы день действительно изменился.
  const before = plan.days.find((d) => d.index === dayIndex)?.entries ?? [];
  before.forEach((e) => st.uses.set(e.recipeId, (st.uses.get(e.recipeId) ?? 0) + 3));
  const day = fillDay(dayIndex, s, index, pools, st, ctx, rng(ctx.seed ?? Date.now()));
  return { ...plan, days: plan.days.map((d) => (d.index === dayIndex ? day : d)) };
}

/** Заменяет блюдо следующим лучшим вариантом. Возвращает null, если замены нет. */
export function replaceEntry(plan: MenuPlan, entryId: string, index: CatalogIndex, ctx: GenContext = {}, recipeId?: string): MenuPlan | null {
  const day = plan.days.find((d) => d.entries.some((e) => e.id === entryId));
  const entry = day?.entries.find((e) => e.id === entryId);
  if (!day || !entry) return null;
  const st = stateFromPlan(plan, index, day.index, entryId);
  const ranked = rankCandidates(entry.mealType, plan.settings, index, st, ctx, [entry.recipeId]);
  const pick = recipeId ? ranked.find((c) => c.recipe.id === recipeId) : ranked[0];
  if (!pick) return null;
  return {
    ...plan,
    days: plan.days.map((d) =>
      d !== day
        ? d
        : {
            ...d,
            entries: d.entries.map((e) =>
              e.id !== entryId
                ? e
                : { ...e, recipeId: pick.recipe.id, overrides: Object.keys(pick.overrides).length ? pick.overrides : undefined },
            ),
          },
    ),
  };
}
