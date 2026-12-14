import { PrismaClient } from "@prisma/client";
import { PACKAGES, PRODUCTS } from "../src/data/products";
import { RECIPES } from "../src/data/recipes";
import { CITIES } from "../src/data/cities";
import { STORES } from "../src/data/stores";
import { systemPricesFor } from "../src/services/price-providers";
import { storesOfCity } from "../src/data/stores";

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

  console.log("Seed: магазины…");
  for (const s of STORES) {
    await prisma.store.upsert({
      where: { id: s.id },
      create: { id: s.id, name: s.name, color: s.color, note: s.note },
      update: { name: s.name, color: s.color, note: s.note },
    });
  }

  // Системные цены по городам. Удаление и запись — одной транзакцией, чтобы в каталоге не появлялось «пустых» цен.
  console.log("Seed: цены по городам…");
  const rows = CITIES.flatMap((city) =>
    storesOfCity(city.id).flatMap((s) =>
      systemPricesFor(s.id, city.id).map((pr) => ({
        storeId: s.id,
        packageId: pr.packageId,
        price: pr.price,
        source: pr.source,
        cityId: city.id,
        // настоящая дата цены (а не день деплоя): у реальных — дата на сайте-источнике, у демо — дата демо-набора
        updatedAt: new Date(pr.updatedAt),
      })),
    ),
  );
  const CHUNK = 4000;
  await prisma.$transaction([
    prisma.storePrice.deleteMany({ where: { userId: null } }),
    ...Array.from({ length: Math.ceil(rows.length / CHUNK) }, (_, i) => prisma.storePrice.createMany({ data: rows.slice(i * CHUNK, (i + 1) * CHUNK) })),
  ]);
  console.log(`Seed: ${rows.length} цен в ${CITIES.length} городах.`);

  console.log("Seed: рецепты…");
  for (const r of RECIPES) {
    // Системные рецепты без фотографий: иллюстрации рисуются автоматически по составу блюда (src/lib/dish-art.tsx).
    // Поля фото очищаем, чтобы убрать ранее добавленные снимки.
    const photoData = { imageUrl: r.imageUrl ?? null, photoAuthor: null, photoUrl: null };
    const data = {
      ...photoData,
      name: r.name,
      emoji: r.emoji,
      mealTypes: r.mealTypes,
      timeMin: r.timeMin,
      waitMin: r.waitMin ?? null,
      methods: r.methods,
      equipment: r.equipment ?? [],
      kcal: r.kcal,
      protein: r.protein,
      fat: r.fat,
      carbs: r.carbs,
      steps: r.steps,
      gentle: !!r.gentle,
    };
    await prisma.recipe.upsert({ where: { id: r.id }, create: { id: r.id, ...data }, update: data });
    await prisma.recipeIngredient.deleteMany({ where: { recipeId: r.id } });
    await prisma.recipeIngredient.createMany({
      data: r.ingredients.map((i, position) => ({ recipeId: r.id, productId: i.productId, amount: i.amount, position })),
    });
  }
  console.log(`Готово: ${PRODUCTS.length} продуктов, ${PACKAGES.length} упаковок, ${STORES.length} магазинов, ${RECIPES.length} рецептов.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
