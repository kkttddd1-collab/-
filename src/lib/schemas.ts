import { z } from "zod";
import { appearanceSchema } from "@/lib/appearance";
import { PANTRY_GROUPS } from "@/lib/labels";

export const ALLERGENS = ["milk", "gluten", "eggs", "nuts", "peanuts", "fish", "shellfish", "soy", "sesame", "celery", "mustard"] as const;
export const METHODS = ["oven", "pan", "boil", "stew", "grill", "multicooker", "airfryer", "raw"] as const;
export const EQUIPMENT = ["blender", "microwave", "mixer", "toaster"] as const;
export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;

const shortText = z.string().trim().min(1).max(80);

const settingsShape = z
  .object({
    budget: z.number({ error: "Укажите бюджет" }).min(100, "Минимальный бюджет — 100 ₽").max(1_000_000, "Слишком большой бюджет"),
    currency: z.literal("RUB"),
    budgetScope: z.enum(["family", "person"]),
    days: z.union([z.literal(1), z.literal(3), z.literal(7), z.literal(14)]),
    adults: z.number().int().min(0).max(12),
    children: z.number().int().min(0).max(12),
    adultPortion: z.number().min(0.5).max(2),
    childPortion: z.number().min(0.2).max(1.5),
    cityId: z.string().max(30).optional(),
    storeIds: z.array(z.string().max(120)).min(1, "Выберите хотя бы один магазин").max(30),
    priorityStoreId: z.string().max(120).optional(),
    shoppingStrategy: z.enum(["single", "split"]),
    preferences: z.record(z.string().max(80), z.enum(["like", "neutral", "exclude"])),
    customLikes: z.array(shortText).max(50),
    customExcludes: z.array(shortText).max(50),
    diet: z.object({
      noSugar: z.boolean(),
      lowFat: z.boolean(),
      lowCarb: z.boolean(),
      vegetarian: z.boolean(),
      lactoseFree: z.boolean(),
      glutenFree: z.boolean(),
    }),
    allergens: z.array(z.enum(ALLERGENS)),
    customAllergies: z.array(shortText).max(50),
    methods: z.array(z.enum(METHODS)).min(1, "Выберите хотя бы один способ приготовления"),
    equipment: z.array(z.enum(EQUIPMENT)),
    maxTime: z.union([z.literal(15), z.literal(30), z.literal(45), z.literal(60), z.null()]),
    minimizeTime: z.boolean(),
    meals: z.object({ breakfast: z.boolean(), lunch: z.boolean(), dinner: z.boolean(), snack: z.boolean() }),
    mode: z.enum(["economy", "balanced", "quick"]),
    usePantry: z.boolean(),
    nutrition: z
      .object({
        sex: z.enum(["f", "m"]),
        age: z.number().int().min(10).max(100),
        heightCm: z.number().min(100).max(230),
        weightKg: z.number().min(30).max(250),
        activity: z.enum(["low", "light", "moderate", "high"]),
        goal: z.enum(["lose", "maintain", "gain"]),
        style: z.enum(["balanced", "highProtein", "lowCarb"]),
        kcal: z.number().min(800).max(6000),
        proteinG: z.number().min(20).max(400),
      })
      .nullish(),
  })
  ;

const checkPeopleMeals = <T extends z.infer<typeof settingsShape>>(s: z.ZodType<T>) =>
  s
    .refine((v) => v.adults + v.children >= 1, { message: "Укажите хотя бы одного человека", path: ["adults"] })
    .refine((v) => Object.values(v.meals).some(Boolean), { message: "Выберите хотя бы один приём пищи", path: ["meals"] });

/** Сохранённые настройки: способы готовки могут быть не выбраны (по умолчанию ничего не отмечено). */
export const storedSettingsSchema = checkPeopleMeals(settingsShape.extend({ methods: z.array(z.enum(METHODS)) }));

/** Настройки для составления меню: нужен хотя бы один способ приготовления. */
export const settingsSchema = checkPeopleMeals(settingsShape);

const unit = z.enum(["g", "ml", "pcs"]);

export const storeSchema = z.object({
  id: z.string().regex(/^custom_[a-z0-9_]{3,60}$/),
  name: shortText,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  custom: z.literal(true).optional(),
  note: z.string().max(200).optional(),
});

export const priceSchema = z.object({
  storeId: z.string().max(120),
  packageId: z.string().max(120),
  price: z.number().min(0).max(1_000_000),
  source: z.literal("manual"),
  updatedAt: z.string().max(40),
});

export const recipeSchema = z.object({
  id: z.string().regex(/^custom_[a-z0-9_]{3,60}$/),
  name: shortText,
  emoji: z.string().max(8),
  imageUrl: z.string().url().max(2000).regex(/^https?:\/\//).optional(),
  mealTypes: z.array(z.enum(MEALS)).min(1),
  timeMin: z.number().int().min(1).max(600),
  methods: z.array(z.enum(METHODS)).min(1),
  equipment: z.array(z.enum(EQUIPMENT)).optional(),
  kcal: z.number().min(0).max(5000),
  protein: z.number().min(0).max(500),
  fat: z.number().min(0).max(500),
  carbs: z.number().min(0).max(500),
  ingredients: z.array(z.object({ productId: z.string().max(80), amount: z.number().positive().max(100000) })).min(1).max(40),
  steps: z.array(z.string().trim().min(1).max(1000)).max(30),
  custom: z.literal(true).optional(),
});

export const buyItemSchema = z.object({
  productId: z.string().max(80),
  qty: z.number().min(0).max(1e6),
  checked: z.boolean(),
  sources: z
    .array(z.object({ recipeId: z.string().max(120), name: z.string().max(120), need: z.number().min(0).max(1e6), missing: z.number().min(0).max(1e6) }))
    .max(60),
});

/** Логотип магазина: маленькое изображение data URL (клиент сжимает до ~128 px). */
export const logoSchema = z.string().max(80_000).regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/);

export const userDataSchema = z.object({
  settings: storedSettingsSchema,
  family: z
    .array(z.object({ id: z.string().max(60), name: shortText, isChild: z.boolean(), portion: z.number().min(0.2).max(2) }))
    .max(20),
  pantry: z
    .array(
      z.object({
        productId: z.string().max(80),
        amount: z.number().min(0).max(1e6),
        expiresAt: z.string().max(40).optional(),
        name: z.string().trim().min(1).max(80).optional(),
        unit: unit.optional(),
        category: z.enum(PANTRY_GROUPS).optional(),
        updatedAt: z.number().optional(),
      }),
    )
    .max(300),
  favorites: z.array(z.string().max(120)).max(500),
  customStores: z.array(storeSchema).max(20),
  customPrices: z.array(priceSchema).max(2000),
  customRecipes: z.array(recipeSchema).max(200),
  buyList: z.array(buyItemSchema).max(300).default([]),
  storeLogos: z.record(z.string().max(120), logoSchema).default({}),
  appearance: appearanceSchema.optional(),
});

export type UserData = z.infer<typeof userDataSchema>;

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Некорректный email").max(200),
  password: z.string().min(8, "Пароль — минимум 8 символов").max(200),
});

const newPassword = z.string().min(8, "Пароль — минимум 8 символов").max(200);

export const forgotPasswordSchema = z.object({ email: credentialsSchema.shape.email });
export const resetPasswordSchema = z.object({ token: z.string().min(20).max(100), password: newPassword });
export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Введите текущий пароль").max(200), newPassword })
  .refine((v) => v.currentPassword !== v.newPassword, { path: ["newPassword"], message: "Новый пароль должен отличаться от текущего" });

export const registerSchema = credentialsSchema.extend({
  name: z.string().trim().max(80).optional(),
  /** Согласие с политикой конфиденциальности и соглашением: без него аккаунт не создаётся. */
  consent: z.literal(true, { error: "Нужно принять политику конфиденциальности и соглашение" }),
});

export const unitSchema = unit;
