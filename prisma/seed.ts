import { PrismaClient } from "@prisma/client";
import { PACKAGES, PRODUCTS } from "../src/data/products";
import { RECIPES } from "../src/data/recipes";
import { STORES } from "../src/data/stores";
import { PHOTO_QUERIES } from "../src/data/photo-queries";
import { DemoPriceProvider } from "../src/services/price-providers";
import { PexelsError, searchPhoto } from "../src/services/photos/pexels";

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
    // imageUrl/photo* не перезаписываем при обновлении: фото подбираются отдельным шагом ниже.
    const data = {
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
    await prisma.recipe.upsert({ where: { id: r.id }, create: { id: r.id, ...data, imageUrl: r.imageUrl ?? null }, update: data });
    await prisma.recipeIngredient.deleteMany({ where: { recipeId: r.id } });
    await prisma.recipeIngredient.createMany({
      data: r.ingredients.map((i, position) => ({ recipeId: r.id, productId: i.productId, amount: i.amount, position })),
    });
  }
  await fetchRecipePhotos();
  console.log(`Готово: ${PRODUCTS.length} продуктов, ${PACKAGES.length} упаковок, ${STORES.length} магазина, ${RECIPES.length} рецептов.`);
}

/**
 * Подбирает фотографию блюда через Pexels для рецептов, у которых её ещё нет.
 * Нужен бесплатный ключ PEXELS_API_KEY; без него шаг пропускается (сборка не падает).
 */
async function fetchRecipePhotos() {
  const key = process.env.PEXELS_API_KEY;
  if (!key) {
    console.log("Фото: PEXELS_API_KEY не задан — пропускаем.");
    return;
  }
  const todo = await prisma.recipe.findMany({ where: { userId: null, imageUrl: null }, select: { id: true } });
  console.log(`Фото: ищем для ${todo.length} рецептов…`);
  let ok = 0;
  let missed = 0;
  for (const { id } of todo) {
    const query = PHOTO_QUERIES[id];
    if (!query) continue;
    try {
      const photo = await searchPhoto(query, key);
      if (photo) {
        await prisma.recipe.update({ where: { id }, data: { imageUrl: photo.url, photoAuthor: photo.author, photoUrl: photo.pageUrl } });
        ok++;
      } else missed++;
    } catch (e) {
      // 401/403 — неверный ключ, 429 — исчерпан лимит: дальше нет смысла, остальное подберётся при следующем деплое.
      if (e instanceof PexelsError && [401, 403, 429].includes(e.status)) {
        console.warn(`Фото: остановились (${e.message}). Найдено ${ok}.`);
        return;
      }
      missed++;
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  console.log(`Фото: добавлено ${ok}, не найдено ${missed}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
