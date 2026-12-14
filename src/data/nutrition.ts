/**
 * Пищевая ценность продуктов на 100 г (или 100 мл) в том виде, в каком они покупаются:
 * [ккал, белки, жиры, углеводы]. Ориентировочные справочные значения.
 * По ним автоматически считается КБЖУ рецептов, добавленных через `recipeFrom`.
 */
export const NUTRITION: Record<string, [number, number, number, number]> = {
  // мясо и птица
  pork: [250, 17, 20, 0], beef: [187, 19, 12, 0], minced_meat: [250, 17, 20, 0], sausages: [260, 11, 23, 2], ham: [150, 13, 10, 1],
  chicken_fillet: [113, 23, 2, 0], chicken_thigh: [185, 17, 12, 0], chicken_drumstick: [160, 18, 10, 0], turkey_fillet: [115, 23, 2, 0],
  minced_chicken: [143, 17, 8, 0], minced_turkey: [150, 19, 8, 0], chicken_liver: [137, 19, 6, 1],
  // рыба и морепродукты
  pollock: [72, 16, 1, 0], hake: [86, 16, 2.2, 0], salmon: [208, 20, 13, 0], canned_tuna: [100, 23, 1, 0], herring: [220, 17, 17, 0],
  shrimp: [95, 20, 1, 0], squid: [75, 16, 1, 2], cod: [82, 18, 0.7, 0], pink_salmon: [142, 21, 6, 0],
  // овощи, зелень
  potato: [77, 2, 0.4, 16], carrot: [35, 1.3, 0.1, 7], onion: [41, 1.4, 0, 9], garlic: [143, 6.5, 0.5, 30], tomato: [20, 1.1, 0.2, 3.7],
  cucumber: [15, 0.8, 0.1, 2.5], bell_pepper: [27, 1.3, 0.1, 5.3], cabbage: [28, 1.8, 0.1, 4.7], zucchini: [24, 0.6, 0.3, 4.6], beet: [43, 1.5, 0.1, 9],
  broccoli: [34, 2.8, 0.4, 7], mushrooms: [27, 4.3, 1, 0.1], greens: [25, 2.5, 0.5, 3], lettuce: [14, 1.4, 0.2, 2], green_peas: [55, 3.5, 0.1, 9],
  frozen_veg_mix: [60, 3, 0.5, 10], spinach: [23, 2.9, 0.4, 2], cauliflower: [25, 1.9, 0.3, 5], eggplant: [24, 1.2, 0.1, 4.5], pumpkin: [28, 1.3, 0.3, 7],
  sweet_potato: [86, 1.6, 0.1, 20], avocado: [160, 2, 15, 9], green_beans: [31, 1.8, 0.2, 7], corn: [119, 2.5, 1, 21], radish: [19, 1.2, 0.1, 3.4],
  celery_stalk: [16, 0.7, 0.2, 3], ginger: [80, 1.8, 0.8, 18], tomato_canned: [24, 1, 0.1, 4], olives: [115, 0.8, 10.7, 6],
  // фрукты и ягоды
  apple: [47, 0.4, 0.4, 10], banana: [96, 1.5, 0.2, 21], orange: [43, 0.9, 0.2, 8], lemon: [34, 0.9, 0.1, 3], frozen_berries: [45, 1, 0.2, 9],
  kiwi: [61, 1.1, 0.5, 15], pear: [57, 0.4, 0.1, 15], dried_apricots: [241, 3.4, 0.5, 63], raisins: [299, 3, 0.5, 79],
  // крупы, макароны, хлеб
  buckwheat: [313, 12.6, 3.3, 62], rice: [330, 7, 1, 73], brown_rice: [337, 7.5, 2.7, 72], oats: [342, 12, 6, 60], millet: [348, 11.5, 3.3, 69],
  bulgur: [342, 12, 1.3, 76], lentils: [295, 24, 1.5, 48], quinoa: [368, 14, 6, 64], barley: [320, 9, 1.2, 66], chickpeas: [120, 7, 2.5, 16],
  pasta: [344, 11, 1.3, 71], pasta_penne: [344, 11, 1.3, 71], pasta_gf: [350, 7, 1.5, 77], whole_wheat_pasta: [340, 13, 2.5, 64],
  bread: [245, 8, 2, 50], rye_bread: [210, 6.5, 1.2, 42], lavash: [236, 7.8, 1, 50], bread_gf: [240, 3, 5, 45], whole_grain_bread: [230, 10, 3.5, 41],
  // молочные, яйца, сыры
  milk: [52, 2.8, 2.5, 4.7], lactose_free_milk: [45, 3, 1.5, 4.7], oat_milk: [45, 1, 1.5, 7], kefir: [53, 2.9, 2.5, 4], sour_cream: [158, 2.6, 15, 3],
  cottage_cheese: [121, 17, 5, 1.8], low_fat_cottage: [88, 18, 0.6, 1.8], yogurt: [66, 5, 2, 3.5], greek_yogurt: [73, 9, 2, 4], butter: [748, 0.5, 82, 0.8],
  cream: [118, 3, 10, 4], cheese: [360, 24, 28, 0], mozzarella: [240, 18, 17, 2], feta: [260, 17, 21, 1.5], eggs: [143, 12.6, 9.5, 0.7],
  parmesan: [392, 33, 28, 0], brie: [334, 21, 28, 0.5], camembert: [300, 20, 24, 0.5], blue_cheese: [354, 21, 29, 0], ghee: [892, 0.3, 99, 0],
  // орехи, семена
  walnuts: [654, 15, 65, 7], peanuts: [600, 26, 50, 10], almonds: [579, 21, 50, 22], chia: [486, 17, 31, 42], flax_seeds: [534, 18, 42, 29],
  sunflower_seeds: [580, 21, 50, 12], pumpkin_seeds: [559, 30, 49, 11], peanut_butter: [588, 25, 50, 20],
  // прочее
  sunflower_oil: [899, 0, 99.9, 0], olive_oil: [899, 0, 99.8, 0], sugar: [399, 0, 0, 99.8], honey: [329, 0.8, 0, 81], flour: [334, 10, 1, 70],
  whole_wheat_flour: [340, 13, 2.5, 64], prunes: [231, 2.3, 0.7, 57], ryazhenka: [54, 2.9, 2.5, 4.2], oat_bran: [246, 17.3, 7, 66], tomato_paste: [80, 4.8, 0.5, 14], soy_sauce: [60, 8, 0, 6], beans: [95, 6.5, 0.5, 15], tofu: [76, 8, 4.8, 1.9],
  rice_noodles: [360, 6, 0.6, 80], coconut_milk: [197, 2, 21, 3], tortilla: [310, 8, 8, 52], sesame: [573, 18, 50, 23], curry_paste: [100, 2, 5, 11], curry_spice: [325, 14, 14, 26], couscous: [360, 12.8, 0.6, 73], chili_pepper: [40, 2, 0.4, 9], nori: [35, 5.8, 0.3, 5],
  semolina: [328, 11, 0.7, 70], split_peas: [298, 21, 2, 50], sauerkraut: [27, 1.8, 0.1, 4.3], pickles: [16, 0.8, 0.1, 2.8],
  cocoa: [290, 24, 15, 10], cream_cheese: [250, 6, 24, 3], pelmeni: [275, 12, 12, 29], buckwheat_flour: [340, 12.6, 3.1, 70],
};

/** Вес одной штуки для продуктов, количество которых указано в штуках. */
const PIECE_GRAMS: Record<string, number> = { eggs: 55 };

export interface Macros {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** КБЖУ набора ингредиентов (количество в г / мл / шт. для яиц). */
export function macrosOf(ingredients: { productId: string; amount: number }[]): Macros {
  let kcal = 0;
  let protein = 0;
  let fat = 0;
  let carbs = 0;
  for (const { productId, amount } of ingredients) {
    const n = NUTRITION[productId];
    if (!n) throw new Error(`Нет данных о питательной ценности: ${productId}`);
    const grams = amount * (PIECE_GRAMS[productId] ?? 1);
    kcal += (grams * n[0]) / 100;
    protein += (grams * n[1]) / 100;
    fat += (grams * n[2]) / 100;
    carbs += (grams * n[3]) / 100;
  }
  return { kcal: Math.round(kcal), protein: Math.round(protein), fat: Math.round(fat), carbs: Math.round(carbs) };
}
