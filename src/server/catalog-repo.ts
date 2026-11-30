import "server-only";
import type { Catalog, CookMethod, Equipment, MealType, PrefCategory, Unit, Allergen, ProductTag } from "@/domain/types";
import { prisma } from "./db";

/** Системный каталог (продукты, фасовки, магазины, цены, рецепты) из БД. */
export async function getSystemCatalog(): Promise<Catalog> {
  const [products, packages, stores, prices, recipes] = await Promise.all([
    prisma.product.findMany({ orderBy: { name: "asc" } }),
    prisma.productPackage.findMany(),
    prisma.store.findMany({ where: { userId: null }, orderBy: { name: "asc" } }),
    prisma.storePrice.findMany({ where: { userId: null } }),
    prisma.recipe.findMany({ where: { userId: null }, include: { ingredients: { orderBy: { position: "asc" } } }, orderBy: { name: "asc" } }),
  ]);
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
      photoCredit: r.photoAuthor && r.photoUrl ? { author: r.photoAuthor, url: r.photoUrl } : undefined,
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
    })),
  };
}
