import "server-only";
import type { Catalog, CookMethod, Equipment, MealType, PrefCategory, Unit, Allergen, ProductTag } from "@/domain/types";
import { DEFAULT_CITY_ID } from "@/data/cities";
import { prisma } from "./db";

/** Системный каталог (продукты, фасовки, магазины, цены, рецепты) из БД. Магазины и цены — для выбранного города. */
export async function getSystemCatalog(cityId: string = DEFAULT_CITY_ID): Promise<Catalog> {
  const [products, packages, allStores, prices, recipes] = await Promise.all([
    prisma.product.findMany({ orderBy: { name: "asc" } }),
    prisma.productPackage.findMany(),
    prisma.store.findMany({ where: { userId: null }, orderBy: { name: "asc" } }),
    prisma.storePrice.findMany({ where: { userId: null, cityId } }),
    prisma.recipe.findMany({ where: { userId: null }, include: { ingredients: { orderBy: { position: "asc" } } }, orderBy: { name: "asc" } }),
  ]);
  // В городе есть только те магазины, по которым там загружены цены.
  const cityStoreIds = new Set(prices.map((p) => p.storeId));
  const stores = allStores.filter((s) => cityStoreIds.has(s.id));
  return {
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category as PrefCategory,
      unit: p.unit as Unit,
      tags: p.tags as ProductTag[],
      allergens: p.allergens as Allergen[],
      shelfLifeDays: p.shelfLifeDays ?? undefined,
      substitutes: p.substitutes,
    })),
    packages: packages.map((p) => ({ id: p.id, productId: p.productId, size: p.size, label: p.label, loose: p.loose || undefined })),
    stores: stores.map((s) => ({ id: s.id, name: s.name, color: s.color, note: s.note ?? undefined })),
    prices: prices.map((p) => ({
      storeId: p.storeId,
      packageId: p.packageId,
      price: p.price,
      source: p.source,
      updatedAt: p.updatedAt.toISOString().slice(0, 10),
    })),
    recipes: recipes.map((r) => ({
      id: r.id,
      name: r.name,
      emoji: r.emoji,
      imageUrl: r.imageUrl ?? undefined,
      mealTypes: r.mealTypes as MealType[],
      timeMin: r.timeMin,
      waitMin: r.waitMin ?? undefined,
      methods: r.methods as CookMethod[],
      equipment: r.equipment as Equipment[],
      kcal: r.kcal,
      protein: r.protein,
      fat: r.fat,
      carbs: r.carbs,
      steps: r.steps,
      gentle: r.gentle || undefined,
      ingredients: r.ingredients.map((i) => ({ productId: i.productId, amount: i.amount })),
    })),
  };
}
