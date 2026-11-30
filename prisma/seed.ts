import { PrismaClient } from "@prisma/client";
import { PACKAGES, PRODUCTS } from "../src/data/products";
import { RECIPES } from "../src/data/recipes";
import { STORES } from "../src/data/stores";
import photos from "../src/data/photos.json";
import { DemoPriceProvider } from "../src/services/price-providers";

const prisma = new PrismaClient();

async function main() {
  // При деплое наполняем каталог только если он ещё пуст (SEED_ONLY_IF_EMPTY=1).
  if (process.env.SEED_ONLY_IF_EMPTY && (await prisma.product.count()) > 0) {
    console.log("Seed: каталог уже заполнен, пропускаем.");
    return;
  }
  console.log("Seed: продукты…");
  for (const p of PRODUCTS) {
    const data = {
      name: p.name,
      category: p.category,
      unit: p.unit,
      tags: p.tags,
      allergens: p.allergens,
      shelfLifeDays: p.shelfLifeDays ?? null,
      substitutes: p.substitutes ?? [],
    };
    await prisma.product.upsert({ where: { id: p.id }, create: { id: p.id, ...data }, update: data });
  }
  for (const pk of PACKAGES) {
    const data = { productId: pk.productId, size: pk.size, label: pk.label, loose: !!pk.loose };
    await prisma.productPackage.upsert({ where: { id: pk.id }, create: { id: pk.id, ...data }, update: data });
  }

  console.log("Seed: магазины и демо-цены…");
  const demo = new DemoPriceProvider();
  for (const s of STORES) {
    await prisma.store.upsert({
      where: { id: s.id },
      create: { id: s.id, name: s.name, color: s.color, note: s.note },
      update: { name: s.name, color: s.color, note: s.note },
    });
    await prisma.storePrice.deleteMany({ where: { storeId: s.id, userId: null, source: "demo" } });
    await prisma.storePrice.createMany({
      data: demo.pricesFor(s.id).map((pr) => ({ storeId: s.id, packageId: pr.packageId, price: pr.price, source: "demo" as const })),
    });
  }

  console.log("Seed: рецепты…");
  for (const r of RECIPES) {
    // Фото блюд подобраны заранее (src/data/photos.json, Wikimedia Commons) и всегда берутся оттуда.
    const photo = (photos as Record<string, { url: string; author: string; license: string; page: string }>)[r.id];
    const photoData = photo
      ? { imageUrl: photo.url, photoAuthor: `${photo.author} · ${photo.license}`, photoUrl: photo.page }
      : { imageUrl: r.imageUrl ?? null };
    const data = {
      ...photoData,
      name: r.name,
      emoji: r.emoji,
      mealTypes: r.mealTypes,
      timeMin: r.timeMin,
      methods: r.methods,
      equipment: r.equipment ?? [],
      kcal: r.kcal,
      protein: r.protein,
      fat: r.fat,
      carbs: r.carbs,
      steps: r.steps,
    };
    await prisma.recipe.upsert({ where: { id: r.id }, create: { id: r.id, ...data }, update: data });
    await prisma.recipeIngredient.deleteMany({ where: { recipeId: r.id } });
    await prisma.recipeIngredient.createMany({
      data: r.ingredients.map((i, position) => ({ recipeId: r.id, productId: i.productId, amount: i.amount, position })),
    });
  }
  console.log(`Готово: ${PRODUCTS.length} продуктов, ${PACKAGES.length} упаковок, ${STORES.length} магазина, ${RECIPES.length} рецептов.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
