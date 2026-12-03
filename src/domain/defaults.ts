import type { PlannerSettings } from "./types";

export const DEFAULT_SETTINGS: PlannerSettings = {
  budget: 6000,
  currency: "RUB",
  budgetScope: "family",
  days: 7,
  adults: 2,
  children: 0,
  adultPortion: 1,
  childPortion: 0.6,
  storeIds: ["pyaterochka", "magnit", "chizhik"],
  priorityStoreId: undefined,
  shoppingStrategy: "single",
  preferences: {},
  customLikes: [],
  customExcludes: [],
  diet: { noSugar: false, lowFat: false, lowCarb: false, vegetarian: false, lactoseFree: false, glutenFree: false },
  allergens: [],
  customAllergies: [],
  methods: ["oven", "pan", "boil", "stew", "grill", "multicooker", "airfryer", "raw"],
  equipment: ["blender", "microwave"],
  maxTime: null,
  minimizeTime: false,
  meals: { breakfast: true, lunch: true, dinner: true, snack: false },
  mode: "balanced",
  usePantry: true,
};

/**
 * Начальные настройки для человека, который впервые открыл сайт: способы готовки и техника не выбраны —
 * пользователь сам отмечает, что у него есть. (DEFAULT_SETTINGS — «полный набор», нужен логике и тестам.)
 */
export const INITIAL_SETTINGS: PlannerSettings = { ...DEFAULT_SETTINGS, methods: [], equipment: [], meals: { breakfast: true, lunch: true, dinner: true, snack: true } };
