import type { Allergen, CookMethod, Equipment, MealType, PlanMode, PrefCategory, ShopCategory } from "@/domain/types";

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Завтрак",
  lunch: "Обед",
  dinner: "Ужин",
  snack: "Перекус",
};

export const PANTRY_GROUPS = ["meat", "poultry", "fish", "seafood", "vegetables", "fruits", "grains", "pasta", "dairy", "eggs", "bread", "cheese", "nuts", "ready", "frozen", "other"] as const;

export const PREF_CATEGORY_LABELS: Record<PrefCategory, string> = {
  meat: "Мясо",
  poultry: "Птица",
  fish: "Рыба",
  seafood: "Морепродукты",
  vegetables: "Овощи",
  fruits: "Фрукты",
  grains: "Крупы",
  pasta: "Макароны",
  dairy: "Молочные продукты",
  eggs: "Яйца",
  bread: "Хлеб",
  cheese: "Сыры",
  nuts: "Орехи",
  other: "Другое",
};

/** Группы «Холодильник»: те же категории и две новые. */
export const PANTRY_GROUP_LABELS: Record<(typeof PANTRY_GROUPS)[number], string> = { ...PREF_CATEGORY_LABELS, ready: "Готовая еда", frozen: "Заморозка" };


export const SHOP_CATEGORY_LABELS: Record<ShopCategory, string> = {
  meat: "Мясо и птица",
  fish: "Рыба и морепродукты",
  produce: "Овощи и фрукты",
  dairy: "Молочные продукты и яйца",
  grocery: "Бакалея",
  bakery: "Хлеб и выпечка",
  other: "Прочее",
};

export const SHOP_CATEGORY_ORDER: ShopCategory[] = ["meat", "fish", "produce", "dairy", "grocery", "bakery", "other"];

export function shopCategoryOf(cat: PrefCategory): ShopCategory {
  switch (cat) {
    case "meat":
    case "poultry":
      return "meat";
    case "fish":
    case "seafood":
      return "fish";
    case "vegetables":
    case "fruits":
      return "produce";
    case "dairy":
    case "eggs":
    case "cheese":
      return "dairy";
    case "grains":
    case "pasta":
    case "nuts":
      return "grocery";
    case "bread":
      return "bakery";
    default:
      return "other";
  }
}

export const METHOD_LABELS: Record<CookMethod, string> = {
  oven: "Духовка",
  pan: "Сковорода",
  boil: "Варка",
  stew: "Тушение",
  grill: "Гриль",
  multicooker: "Мультиварка",
  airfryer: "Аэрогриль",
  raw: "Без термообработки",
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  blender: "Блендер",
  microwave: "Микроволновка",
  mixer: "Миксер",
  toaster: "Тостер",
};

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  milk: "Молоко (белок)",
  gluten: "Глютен",
  eggs: "Яйца",
  nuts: "Орехи",
  peanuts: "Арахис",
  fish: "Рыба",
  shellfish: "Моллюски и ракообразные",
  soy: "Соя",
  sesame: "Кунжут",
  celery: "Сельдерей",
  mustard: "Горчица",
};

export const MODE_LABELS: Record<PlanMode, { title: string; text: string }> = {
  economy: { title: "Экономный", text: "Минимальная стоимость полноценного меню" },
  balanced: { title: "Сбалансированный", text: "Разнообразие, питательность и разумная цена" },
  quick: { title: "Быстрый", text: "Блюда, которые готовятся быстрее всего" },
};

export const DIET_LABELS = {
  noSugar: "Без сахара",
  lowFat: "Меньше жирного",
  lowCarb: "Меньше углеводов",
  vegetarian: "Вегетарианское",
  lactoseFree: "Без лактозы",
  glutenFree: "Без глютена",
} as const;

export const PRICE_SOURCE_LABEL = {
  demo: "демо-цена",
  manual: "введено вручную",
  api: "из каталога магазина",
  catalog: "реальная цена с сайта",
} as const;
