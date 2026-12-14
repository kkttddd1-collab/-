// Доменные типы «Самобранки». Не зависят от React и БД.

export type Unit = "g" | "ml" | "pcs";

/** Категории для выбора предпочтений (детальные). */
export type PrefCategory =
  | "meat"
  | "poultry"
  | "fish"
  | "seafood"
  | "vegetables"
  | "fruits"
  | "grains"
  | "pasta"
  | "dairy"
  | "eggs"
  | "bread"
  | "cheese"
  | "nuts"
  | "other";

/** Разделы списка покупок. */
export type ShopCategory = "meat" | "fish" | "produce" | "dairy" | "grocery" | "bakery" | "other";

/** Группы в холодильник: категории каталога плюс две для готовой еды и заморозки. */
export type PantryGroup = PrefCategory | "ready" | "frozen";

export type Allergen =
  | "milk"
  | "gluten"
  | "eggs"
  | "nuts"
  | "peanuts"
  | "fish"
  | "shellfish"
  | "soy"
  | "sesame"
  | "celery"
  | "mustard";

/** Свойства продукта, на основе которых работают диетические ограничения. */
export type ProductTag =
  | "meat"
  | "poultry"
  | "fish"
  | "seafood"
  | "lactose"
  | "gluten"
  | "sugar"
  | "fatty"
  | "animal";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type CookMethod = "oven" | "pan" | "boil" | "stew" | "grill" | "multicooker" | "airfryer" | "raw";

export type Equipment = "blender" | "microwave" | "mixer" | "toaster";

export type PlanMode = "economy" | "balanced" | "quick";

export type PriceSource = "demo" | "manual" | "api" | "catalog";

export interface Product {
  id: string;
  name: string;
  category: PrefCategory;
  unit: Unit;
  tags: ProductTag[];
  allergens: Allergen[];
  /** Срок хранения после покупки, дней (если известен). */
  shelfLifeDays?: number;
  /** id продуктов, которыми можно заменить этот. */
  substitutes?: string[];
  /** Пользовательский продукт (введён вручную). */
  custom?: boolean;
}

export interface PackageOption {
  id: string;
  productId: string;
  /** Размер упаковки в единицах продукта (г, мл, шт.). Для весового товара — шаг взвешивания. */
  size: number;
  label: string;
  /** Весовой товар: покупается кратно шагу, цена считается за кг/л/шт. */
  loose?: boolean;
}

export interface StorePrice {
  storeId: string;
  packageId: string;
  /** Для упаковки — цена упаковки. Для весового товара — цена за 1000 единиц (кг/л) или за 1 шт. */
  price: number;
  source: PriceSource;
  updatedAt: string;
}

export interface Store {
  id: string;
  name: string;
  color: string;
  custom?: boolean;
  note?: string;
}

export interface RecipeIngredient {
  productId: string;
  /** Количество на 1 порцию в единицах продукта. */
  amount: number;
}

export interface Recipe {
  id: string;
  name: string;
  emoji: string;
  imageUrl?: string;
  mealTypes: MealType[];
  /** Время готовки, минут (без долгого ожидания из waitMin). */
  timeMin: number;
  /** Пассивное ожидание заранее, минут: замачивание, ночь в холодильнике, настаивание. */
  waitMin?: number;
  methods: CookMethod[];
  equipment?: Equipment[];
  /** На 1 порцию. */
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  custom?: boolean;
  /** Деликатное блюдо: мягкое для кишечника (без жарки, жирного и острого, с клетчаткой). */
  gentle?: boolean;
}

export interface Catalog {
  products: Product[];
  packages: PackageOption[];
  stores: Store[];
  prices: StorePrice[];
  recipes: Recipe[];
}

export type FoodPreference = "like" | "neutral" | "exclude";

export interface DietRestrictions {
  noSugar: boolean;
  lowFat: boolean;
  lowCarb: boolean;
  vegetarian: boolean;
  lactoseFree: boolean;
  glutenFree: boolean;
}

export interface NutritionGoal {
  sex: "f" | "m";
  age: number;
  heightCm: number;
  weightKg: number;
  activity: "low" | "light" | "moderate" | "high";
  goal: "lose" | "maintain" | "gain";
  style: "balanced" | "highProtein" | "lowCarb";
  /** Рассчитанная норма на взрослого, ккал в день. */
  kcal: number;
  /** Рассчитанная норма белка, г в день. */
  proteinG: number;
}

export interface PlannerSettings {
  budget: number;
  currency: "RUB";
  budgetScope: "family" | "person";
  days: 1 | 3 | 7 | 14;
  adults: number;
  children: number;
  /** Коэффициент порции взрослого (1 = стандарт). */
  adultPortion: number;
  /** Коэффициент порции ребёнка. */
  childPortion: number;
  /** Город, цены которого показываются (id из data/cities.json). Не задан — человек ещё не выбирал, показываем Воронеж. */
  cityId?: string;
  storeIds: string[];
  priorityStoreId?: string;
  /** single — всё в одном магазине; split — каждый продукт там, где дешевле. */
  shoppingStrategy: "single" | "split";
  preferences: Record<string, FoodPreference>;
  /** Произвольные продукты, введённые вручную. */
  customLikes: string[];
  customExcludes: string[];
  diet: DietRestrictions;
  allergens: Allergen[];
  customAllergies: string[];
  methods: CookMethod[];
  equipment: Equipment[];
  maxTime: 15 | 30 | 45 | 60 | null;
  minimizeTime: boolean;
  meals: Record<MealType, boolean>;
  mode: PlanMode;
  usePantry: boolean;
  /** Цель по питанию (необязательно): норма калорий и белка, стиль питания. */
  nutrition?: NutritionGoal | null;
}

/** Правки блюда в составленном меню: заменяют показатели рецепта только для этой записи. */
export interface EntryCustom {
  name?: string;
  timeMin?: number;
  /** На 1 порцию. */
  kcal?: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  /** Цена блюда целиком (все порции), ₽. Список покупок по-прежнему считается по продуктам. */
  price?: number;
}

export interface PlanEntry {
  id: string;
  recipeId: string;
  mealType: MealType;
  servings: number;
  /** Замены продуктов внутри блюда: исходный → замена. */
  overrides?: Record<string, string>;
  /** Ваши правки названия, времени, КБЖУ и цены блюда в этом меню. */
  custom?: EntryCustom;
}

export interface PlanDay {
  index: number;
  entries: PlanEntry[];
}

export interface MenuPlan {
  id: string;
  createdAt: string;
  days: PlanDay[];
  settings: PlannerSettings;
  /** Глобальные замены продуктов во всём меню. */
  productOverrides?: Record<string, string>;
  warnings: string[];
}

export interface PantryItem {
  productId: string;
  amount: number;
  expiresAt?: string;
  /** Свой продукт (не из каталога): productId начинается с «free_». */
  name?: string;
  unit?: Unit;
  /** Группа своего продукта (у продуктов каталога группа берётся из каталога). */
  category?: PantryGroup;
  /** Когда запись менялась (мс) — для слияния общего списка семьи. */
  updatedAt?: number;
}
