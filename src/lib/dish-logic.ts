import type { MealType, RecipeIngredient } from "@/domain/types";

/**
 * Логика автоматических иллюстраций блюд (без отрисовки): плоская векторная графика «вид сверху».
 * Вид посуды определяется названием блюда, цвета и «начинка» — составом (какие продукты и сколько).
 * Рисунок детерминирован: одно и то же блюдо всегда выглядит одинаково.
 */

export interface DishLike {
  id: string;
  name: string;
  ingredients?: RecipeIngredient[];
  mealTypes?: MealType[];
}

export type DishKind = "soup" | "bowl" | "salad" | "eggs" | "pasta" | "stack" | "sandwich" | "bake" | "stew" | "drink" | "fruit" | "plate";

const KIND_RULES: [RegExp, DishKind][] = [
  [/смузи(?!-боул)|кефир с|коктейль|напиток/i, "drink"],
  [/смузи-боул/i, "bowl"],
  [/пельмени, запечён|рататуй/i, "bake"],
  [/суп|борщ|щи(?![а-яё])|уха(?![а-яё])|рассольник|похлёбк|похлебк|харчо|рамен|минестроне|окрошк|пельмен|солянк|гаспачо/i, "soup"],
  [/^(?:[а-яё]+ )?салат|боул|винегрет|оливье|под шубой/i, "salad"],
  [/паста|макарон|спагетти|лапш|ризотто/i, "pasta"],
  [/омлет|яичниц|шакшук|яйцо|яйца|скрэмбл/i, "eggs"],
  [/лазань/i, "bake"],
  [/^(?:гуакамоле|хумус|цацики|баба-гануш)/i, "bowl"],
  [/бутерброд|тост|гренк|шаурм|сэндвич|бурито|буррито|тако|кесадилья|кесадильи|фахитас|сувлаки|брускетта|хачапури/i, "sandwich"],
  [/лаваш/i, "sandwich"],
  [/блин|сырник|оладь|котлет|тефтел|маффин|печенье|фрикадел|драник|зраз/i, "stack"],
  [/запеканк|лазань|баклажаны, (?:запечённые|фарширован)/i, "bake"],
  [/рагу|тушён|тушен|плов|чили|лобио|голубц|фарширован|перц[ыа] |карри|паэлья|чахохбили|аджапсандали|чанахи|сациви|пхали|жаркое|гуляш/i, "stew"],
  [/каш|овсянк|киноа|пудинг|йогурт|творог|чиа|боул|мюсли|гранол|ряженк/i, "bowl"],
  [/яблок|груш|фрукт|киви|банан|миндаль|курага/i, "fruit"],
];

export function dishKind(d: DishLike): DishKind {
  for (const [re, kind] of KIND_RULES) if (re.test(d.name)) return kind;
  if (d.mealTypes?.length === 1 && d.mealTypes[0] === "snack") return "fruit";
  return "plate";
}

/** Цвета продуктов: [основной, оттенок]. */
export const COLORS: Record<string, [string, string]> = {
  pork: ["#c9806a", "#9c5a44"], beef: ["#9c4a35", "#74331f"], minced_meat: ["#a65d42", "#7d4330"], sausages: ["#d9826a", "#b45f48"], ham: ["#f0a9a0", "#d4857c"],
  chicken_fillet: ["#f0d3a4", "#d9b57c"], chicken_thigh: ["#dba25f", "#b97d3a"], chicken_drumstick: ["#d4934f", "#a8672f"], turkey_fillet: ["#f2dcb4", "#d9bd8a"],
  minced_chicken: ["#e8c48f", "#c9a066"], minced_turkey: ["#e2bd8a", "#c29a63"], chicken_liver: ["#8a4a3a", "#63322a"],
  pollock: ["#f5efe4", "#ddd2bd"], hake: ["#f2ebdc", "#d8cbb2"], cod: ["#f6f0e6", "#ddd1ba"], salmon: ["#ff9a7a", "#ec7452"], pink_salmon: ["#ff9f80", "#e9795a"],
  canned_tuna: ["#e9b8a6", "#c8917e"], herring: ["#c9d3dd", "#9fb0bf"], shrimp: ["#ff9a76", "#f0714a"], squid: ["#f4ead9", "#d8c8ac"],
  potato: ["#ecd08a", "#d3b062"], carrot: ["#f59a2b", "#d97b0f"], onion: ["#f1d8a3", "#d9b873"], garlic: ["#f6f1e4", "#ddd3bc"], tomato: ["#ea4a3c", "#c32f25"],
  cucumber: ["#8bc34a", "#5f9a2a"], bell_pepper: ["#fbc02d", "#e29a00"], cabbage: ["#c3e0a5", "#9cc274"], zucchini: ["#a5d36a", "#7aae44"], beet: ["#a32a5c", "#7c1a43"],
  broccoli: ["#3a8f3e", "#276b2b"], mushrooms: ["#c4a07c", "#9d7a57"], greens: ["#4caf50", "#2f8a34"], lettuce: ["#8fd16a", "#63ac3f"], green_peas: ["#7bc043", "#559b24"],
  frozen_veg_mix: ["#e6a23c", "#7cb342"], spinach: ["#2f8f43", "#1f6a2f"], cauliflower: ["#f4efe0", "#ddd5bd"], eggplant: ["#6f3f94", "#4d2a6e"], pumpkin: ["#f28a2e", "#d46d12"],
  sweet_potato: ["#e67e45", "#c75f27"], avocado: ["#a4c15a", "#6d8b2d"], green_beans: ["#6bb04a", "#4a8a2e"], corn: ["#fdd835", "#e0b800"], radish: ["#e9506b", "#c23350"],
  celery_stalk: ["#a8d98a", "#7fb862"], tomato_canned: ["#d63d30", "#a82a20"], olives: ["#5b6b3a", "#3f4c24"],
  apple: ["#e35d5d", "#bf3b3b"], banana: ["#ffe27a", "#e8c24a"], orange: ["#ffa726", "#e5870a"], lemon: ["#fff06a", "#e8d52c"], frozen_berries: ["#9a3b78", "#6f2656"],
  kiwi: ["#9ccc4a", "#6e9a22"], pear: ["#d9e36a", "#b5c242"], dried_apricots: ["#f0a030", "#c97a10"], raisins: ["#6a3a4a", "#4a2433"],
  buckwheat: ["#98714a", "#755230"], rice: ["#f7f2e4", "#e0d8c0"], brown_rice: ["#c9a97c", "#a58552"], oats: ["#e0c9a0", "#c3a875"], millet: ["#f4cf5e", "#d9ad2a"],
  bulgur: ["#d2ad70", "#b08a4c"], lentils: ["#d9742a", "#b25415"], quinoa: ["#ecd9a8", "#cdb577"], barley: ["#dbc59a", "#bda26f"], chickpeas: ["#e9c78a", "#cba35e"],
  pasta: ["#f3d672", "#dab53d"], pasta_penne: ["#f3d672", "#dab53d"], pasta_gf: ["#f3d672", "#dab53d"], whole_wheat_pasta: ["#d9b36a", "#b98f42"],
  milk: ["#fbf9f3", "#e6e0d0"], lactose_free_milk: ["#fbf9f3", "#e6e0d0"], oat_milk: ["#f3ead4", "#d9cba5"], kefir: ["#fbf9f3", "#e2dccb"], sour_cream: ["#fffaf0", "#eadfc6"],
  cottage_cheese: ["#fffaf0", "#eadfc2"], low_fat_cottage: ["#fffaf0", "#eadfc2"], yogurt: ["#fffaf2", "#ebe2cc"], greek_yogurt: ["#fffcf5", "#eee5d0"], butter: ["#ffe58a", "#e8c24e"],
  cream: ["#fff7e6", "#ecdfc0"], cheese: ["#fbc84a", "#e0a41e"], mozzarella: ["#fffaf0", "#ece2c8"], feta: ["#fffdf6", "#ede6d2"],
  eggs: ["#ffd54a", "#f5b400"], bread: ["#dba869", "#b9854a"], rye_bread: ["#8a5a35", "#65401f"], lavash: ["#ecc791", "#d3a565"], bread_gf: ["#e0b27a", "#bf8f55"], whole_grain_bread: ["#b98550", "#946534"],
  walnuts: ["#a9824a", "#7f5d2e"], peanuts: ["#c9955a", "#a1713a"], almonds: ["#c8a070", "#a07a4a"], chia: ["#4a4a4a", "#2d2d2d"], flax_seeds: ["#9a6a35", "#74481c"],
  sunflower_seeds: ["#cfc7a5", "#aea87f"], pumpkin_seeds: ["#6f9a3e", "#4e7a22"], peanut_butter: ["#b9803f", "#8f5f26"],
  sunflower_oil: ["#f5d65a", "#d9b53a"], olive_oil: ["#c3c24a", "#9c9b2a"], honey: ["#e8a63a", "#c4821a"], tomato_paste: ["#c63a2a", "#9a2519"], soy_sauce: ["#4b2d1f", "#2e190f"],
  rice_noodles: ["#f4ecd6", "#ddd0a8"], coconut_milk: ["#fbf6ea", "#e6dcc2"], tortilla: ["#e9cfa0", "#c9a870"], sesame: ["#e8dcc0", "#c9b88f"],
  curry_paste: ["#7fae4a", "#58862a"], curry_spice: ["#e0a630", "#b8801a"], couscous: ["#efd8a0", "#d3b873"], chili_pepper: ["#d9352a", "#a82219"], nori: ["#2f4a3a", "#1c2f24"],
  semolina: ["#f4e9c8", "#dccb99"], split_peas: ["#d9c46a", "#b39b3a"], sauerkraut: ["#ecebc4", "#cdcb8f"], pickles: ["#7a9a3a", "#55741f"],
  cocoa: ["#6b4030", "#44261b"], cream_cheese: ["#fffaf0", "#eadfc6"], pelmeni: ["#f2dcc0", "#d6b88e"], buckwheat_flour: ["#c9b79a", "#a39073"],
  brie: ["#fbf3d9", "#e6d9ae"], camembert: ["#fbf3d9", "#e6d9ae"], blue_cheese: ["#e9eadf", "#b9bfa8"], parmesan: ["#f6dd8c", "#dcbf5a"], ghee: ["#f4c94a", "#d9a720"],
  beans: ["#a84032", "#7d2a1f"], tofu: ["#f6efdc", "#dfd3b5"], flour: ["#f8f4ea", "#e2dac5"], whole_wheat_flour: ["#d9c29a", "#b89e72"], sugar: ["#fffdf8", "#ece6d6"],
};

const STAPLES = new Set(["sunflower_oil", "olive_oil", "sugar", "flour", "whole_wheat_flour", "soy_sauce", "butter", "honey", "tomato_paste", "greens", "garlic"]);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rngFrom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Основные продукты блюда по убыванию количества (без масла, сахара и приправ) → пары цветов. */
export function dishColors(d: DishLike): [string, string][] {
  const items = (d.ingredients ?? []).filter((i) => !STAPLES.has(i.productId) || (d.ingredients ?? []).length <= 2);
  const sorted = [...items].sort((a, b) => b.amount - a.amount);
  const out: [string, string][] = [];
  for (const it of sorted) {
    const c = COLORS[it.productId];
    if (c && !out.some((o) => o[0] === c[0])) out.push(c);
    if (out.length >= 4) break;
  }
  if (!out.length) {
    const h = hash(d.id) % 360;
    out.push([`hsl(${h} 60% 62%)`, `hsl(${h} 55% 45%)`], [`hsl(${(h + 60) % 360} 55% 60%)`, `hsl(${(h + 60) % 360} 50% 42%)`]);
  }
  return out;
}

/** Цвет бульона: супы красят по овощной основе (свёкла, томаты, тыква…), а не по мясу. */
const SOUP_BASE_ORDER = ["beet", "tomato_canned", "tomato", "pumpkin", "spinach", "broccoli", "cauliflower", "lentils", "beans", "chickpeas", "carrot", "mushrooms", "potato"];
export function soupBase(d: DishLike): [string, string] {
  const ids = new Set((d.ingredients ?? []).map((i) => i.productId));
  for (const id of SOUP_BASE_ORDER) if (ids.has(id) && COLORS[id]) return COLORS[id];
  return dishColors(d)[0];
}

export { hash, rngFrom };
