import "server-only";
import type { Prisma } from "@prisma/client";
import { INITIAL_SETTINGS } from "@/domain/defaults";
import type { CookMethod, Equipment, MealType, PlannerSettings } from "@/domain/types";
import { z } from "zod";
import { parseAppearance } from "@/lib/appearance";
import { buyItemSchema, logoSchema, storedSettingsSchema, type UserData } from "@/lib/schemas";
import { PANTRY_GROUPS } from "@/lib/labels";
import { prisma } from "./db";

/** Пользовательские магазины и рецепты хранятся с id «<userId>__<clientId>», чтобы id не пересекались между пользователями. */
function buyItemsFromJson(v: unknown): UserData["buyList"] {
  const parsed = z.array(buyItemSchema).max(300).safeParse(v);
  return parsed.success ? parsed.data : [];
}

const freePantrySchema = z.array(
  z.object({ productId: z.string().max(80), amount: z.number().min(0).max(1e6), expiresAt: z.string().max(40).optional(), name: z.string().min(1).max(80), unit: z.enum(["g", "ml", "pcs"]), category: z.enum(PANTRY_GROUPS).optional() }),
);
function freePantryFromJson(v: unknown): UserData["pantry"] {
  const parsed = freePantrySchema.max(300).safeParse(v);
  return parsed.success ? parsed.data : [];
}

function logosFromJson(v: unknown, map: (id: string) => string): UserData["storeLogos"] {
  const parsed = z.record(z.string(), logoSchema).safeParse(v);
  return parsed.success ? Object.fromEntries(Object.entries(parsed.data).map(([k, val]) => [map(k), val])) : {};
}

const ns = (userId: string, id: string) => `${userId}__${id}`;
/** id без префикса пользователя (id, созданные до префикса, остаются как есть). */
const unns = (id: string) => (id.includes("__") ? id.slice(id.indexOf("__") + 2) : id);

/** Клиент базы данных: обычный или внутри транзакции. */
export type Db = Prisma.TransactionClient;

/** Разделы личных данных — чтобы при правке записывать только изменённые. */
export type Slice = "settings" | "family" | "pantry" | "buyList" | "storeLogos" | "stores" | "prices" | "recipes" | "favorites";

/** Справочники каталога меняются только при выкладке — держим их в памяти, а не читаем при каждой записи. */
let refCache: { at: number; productIds: Set<string>; packageIds: Set<string>; systemStoreIds: Set<string>; systemRecipeIds: Set<string> } | null = null;
async function catalogRefs(db: Db) {
  if (refCache && Date.now() - refCache.at < 5 * 60_000) return refCache;
  const [productIds, packageIds, systemStoreIds, systemRecipeIds] = await Promise.all([
    db.product.findMany({ select: { id: true } }).then((r) => new Set(r.map((x) => x.id))),
    db.productPackage.findMany({ select: { id: true } }).then((r) => new Set(r.map((x) => x.id))),
    db.store.findMany({ where: { userId: null }, select: { id: true } }).then((r) => new Set(r.map((x) => x.id))),
    db.recipe.findMany({ where: { userId: null }, select: { id: true } }).then((r) => new Set(r.map((x) => x.id))),
  ]);
  return (refCache = { at: Date.now(), productIds, packageIds, systemStoreIds, systemRecipeIds });
}

/** Блокировка на время записи данных пользователя: два устройства не перезапишут друг друга. Работает и если профиля ещё нет. */
export async function lockUser(db: Db, userId: string): Promise<void> {
  await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
}

export async function loadUserData(userId: string, db: Db = prisma): Promise<UserData> {
  const [profile, family, prefs, pantry, favs, stores, prices, recipes] = await Promise.all([
    db.profile.findUnique({ where: { userId } }),
    db.familyMember.findMany({ where: { userId }, orderBy: { id: "asc" } }),
    db.userFoodPreference.findMany({ where: { userId } }),
    db.pantryItem.findMany({ where: { userId } }),
    db.favoriteRecipe.findMany({ where: { userId } }),
    db.store.findMany({ where: { userId } }),
    db.storePrice.findMany({ where: { userId } }),
    db.recipe.findMany({ where: { userId }, include: { ingredients: { orderBy: { position: "asc" } } } }),
  ]);

  const parsed = storedSettingsSchema.safeParse({ ...INITIAL_SETTINGS, ...((profile?.settings as object) ?? {}) });
  const settings: PlannerSettings = parsed.success ? (parsed.data as PlannerSettings) : INITIAL_SETTINGS;
  // Предпочтения хранятся нормализованно — собираем их обратно в настройки.
  settings.preferences = Object.fromEntries(prefs.map((p) => [p.productId, p.preference]));
  const storeIdMap = (id: string) => (id.includes("__") ? unns(id) : id);
  settings.storeIds = settings.storeIds.map(storeIdMap);

  const rawAppearance = (profile?.settings as { appearance?: unknown } | null)?.appearance;
  return {
    settings,
    appearance: rawAppearance ? parseAppearance(rawAppearance) : undefined,
    family: family.map((f) => ({ id: unns(f.id), name: f.name, isChild: f.isChild, portion: f.portion })),
    pantry: [
      ...pantry.map((p) => ({ productId: p.productId, amount: p.amount, expiresAt: p.expiresAt?.toISOString().slice(0, 10) })),
      ...freePantryFromJson(profile?.customPantry),
    ],
    favorites: favs.map((f) => (f.recipeId.includes("__") ? unns(f.recipeId) : f.recipeId)),
    customStores: stores.map((s) => ({ id: unns(s.id), name: s.name, color: s.color, note: s.note ?? undefined, custom: true as const })),
    customPrices: prices.map((p) => ({
      storeId: storeIdMap(p.storeId),
      packageId: p.packageId,
      price: p.price,
      source: "manual" as const,
      updatedAt: p.updatedAt.toISOString().slice(0, 10),
    })),
    buyList: buyItemsFromJson(profile?.buyList),
    storeLogos: logosFromJson(profile?.storeLogos, storeIdMap),
    customRecipes: recipes.map((r) => ({
      id: unns(r.id),
      name: r.name,
      emoji: r.emoji,
      imageUrl: r.imageUrl ?? undefined,
      mealTypes: r.mealTypes as MealType[],
      timeMin: r.timeMin,
      methods: r.methods as CookMethod[],
      equipment: r.equipment as Equipment[],
      kcal: r.kcal,
      protein: r.protein,
      fat: r.fat,
      carbs: r.carbs,
      steps: r.steps,
      ingredients: r.ingredients.map((i) => ({ productId: i.productId, amount: i.amount })),
      custom: true as const,
    })),
  };
}

/**
 * Сохраняет пользовательские данные. Без `only` — всё целиком (старый путь), иначе только перечисленные разделы.
 * Если передана транзакция `tx`, запись идёт в ней, иначе открывается своя.
 */
export async function saveUserData(userId: string, data: UserData, opts: { only?: ReadonlySet<Slice>; tx?: Db } = {}): Promise<void> {
  const want = (...slices: Slice[]) => !opts.only || slices.some((s) => opts.only!.has(s));
  const run = async (tx: Db) => {
    const needRefs = want("settings", "pantry", "stores", "prices", "recipes", "favorites");
    const { productIds, packageIds, systemStoreIds, systemRecipeIds } = needRefs ? await catalogRefs(tx) : ({} as Awaited<ReturnType<typeof catalogRefs>>);
    const customStoreIds = new Set(data.customStores.map((s) => s.id));
    const customRecipeIds = new Set(data.customRecipes.map((r) => r.id));
    const storeRef = (id: string) => (customStoreIds.has(id) ? ns(userId, id) : systemStoreIds?.has(id) ? id : null);
    const recipeRef = (id: string) => (customRecipeIds.has(id) ? ns(userId, id) : systemRecipeIds?.has(id) ? id : null);

    const { preferences, ...rest } = data.settings;
    // Оформление лежит в том же JSON профиля, отдельно от настроек меню (миграция БД не нужна).
    const settingsJson = { ...rest, preferences: {}, ...(data.appearance ? { appearance: data.appearance } : {}) } as unknown as Prisma.InputJsonValue;
    const buyJson = data.buyList as unknown as Prisma.InputJsonValue;
    // Свои продукты (вне каталога) хранятся в профиле, продукты каталога — в таблице запасов.
    const freeJson = data.pantry.filter((p) => p.productId.startsWith("free_") && p.name && p.unit && p.amount > 0) as unknown as Prisma.InputJsonValue;
    // Для своих магазинов ключ логотипа — тот же «<userId>__id», что и у самого магазина.
    const logosJson = Object.fromEntries(Object.entries(data.storeLogos).map(([k, v]) => [customStoreIds.has(k) ? ns(userId, k) : k, v])) as unknown as Prisma.InputJsonValue;
    const update: Prisma.ProfileUpdateInput = {
      ...(want("settings") ? { settings: settingsJson } : {}),
      ...(want("buyList") ? { buyList: buyJson } : {}),
      ...(want("storeLogos", "stores") ? { storeLogos: logosJson } : {}),
      ...(want("pantry") ? { customPantry: freeJson } : {}),
    };
    await tx.profile.upsert({ where: { userId }, create: { userId, settings: settingsJson, buyList: buyJson, storeLogos: logosJson, customPantry: freeJson }, update });

    if (want("family")) {
      await tx.familyMember.deleteMany({ where: { userId } });
      // id хранится с префиксом пользователя: он стабилен между сохранениями, и устройства различают участников.
      if (data.family.length) await tx.familyMember.createMany({ data: data.family.map((f) => ({ id: ns(userId, f.id), userId, name: f.name, isChild: f.isChild, portion: f.portion })), skipDuplicates: true });
    }

    if (want("settings")) {
      await tx.userFoodPreference.deleteMany({ where: { userId } });
      const prefRows = Object.entries(preferences)
        .filter(([pid, v]) => productIds.has(pid) && v !== "neutral")
        .map(([productId, preference]) => ({ userId, productId, preference }));
      if (prefRows.length) await tx.userFoodPreference.createMany({ data: prefRows });
    }

    if (want("pantry")) {
      await tx.pantryItem.deleteMany({ where: { userId } });
      const pantryRows = data.pantry
        .filter((p) => productIds.has(p.productId) && p.amount > 0)
        .map((p) => ({ userId, productId: p.productId, amount: p.amount, expiresAt: p.expiresAt ? new Date(p.expiresAt) : null }));
      if (pantryRows.length) await tx.pantryItem.createMany({ data: pantryRows, skipDuplicates: true });
    }

    // Свои магазины и цены: цены ссылаются на магазины, поэтому при правке магазинов пересоздаются и они.
    if (want("stores", "prices")) {
      await tx.storePrice.deleteMany({ where: { userId } });
      if (want("stores")) {
        await tx.store.deleteMany({ where: { userId } });
        for (const s of data.customStores) {
          await tx.store.create({ data: { id: ns(userId, s.id), name: s.name, color: s.color, note: s.note, userId } });
        }
      }
      const priceRows = data.customPrices
        .map((p) => ({ storeId: storeRef(p.storeId), packageId: p.packageId, price: p.price, source: "manual" as const, userId }))
        .filter((p): p is typeof p & { storeId: string } => p.storeId !== null && packageIds.has(p.packageId));
      if (priceRows.length) await tx.storePrice.createMany({ data: priceRows, skipDuplicates: true });
    }

    // Свои рецепты: избранное ссылается на рецепты, поэтому при правке рецептов пересоздаётся и оно.
    if (want("recipes", "favorites")) {
      await tx.favoriteRecipe.deleteMany({ where: { userId } });
      if (want("recipes")) {
        await tx.recipe.deleteMany({ where: { userId } });
        for (const r of data.customRecipes) {
          const ings = r.ingredients.filter((i) => productIds.has(i.productId));
          if (!ings.length) continue;
          await tx.recipe.create({
            data: {
              id: ns(userId, r.id),
              userId,
              name: r.name,
              emoji: r.emoji || "🍽️",
              imageUrl: r.imageUrl ?? null,
              mealTypes: r.mealTypes,
              timeMin: r.timeMin,
              methods: r.methods,
              equipment: r.equipment ?? [],
              kcal: r.kcal,
              protein: r.protein,
              fat: r.fat,
              carbs: r.carbs,
              steps: r.steps,
              ingredients: { create: ings.map((i, position) => ({ productId: i.productId, amount: i.amount, position })) },
            },
          });
        }
      }
      const favRows = data.favorites
        .map((id) => recipeRef(id))
        .filter((id): id is string => id !== null)
        .map((recipeId) => ({ userId, recipeId }));
      if (favRows.length) await tx.favoriteRecipe.createMany({ data: favRows, skipDuplicates: true });
    }
  };
  if (opts.tx) return run(opts.tx);
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    await run(tx);
  });
}
