"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_SETTINGS } from "@/domain/defaults";
import type { MenuPlan, PantryItem, PlannerSettings, Recipe, ShopCategory, Store, StorePrice } from "@/domain/types";
import type { UserData } from "@/lib/schemas";

export interface ItemOverride {
  /** Новое количество к покупке (в единицах продукта). */
  qty?: number;
  storeId?: string;
  removed?: boolean;
}

export interface ManualItem {
  id: string;
  name: string;
  quantity: string;
  price: number;
  storeId: string | null;
  category: ShopCategory;
}

export interface ShoppingState {
  overrides: Record<string, ItemOverride>;
  /** Отмеченные как купленные: productId или id ручной позиции. */
  checked: Record<string, boolean>;
  manual: ManualItem[];
}

export interface FamilyMember {
  id: string;
  name: string;
  isChild: boolean;
  portion: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  createdAt: string;
  plan: MenuPlan;
  shopping: ShoppingState;
  usedCost: number;
  purchaseCost: number;
}

export const EMPTY_SHOPPING: ShoppingState = { overrides: {}, checked: {}, manual: [] };

interface AppState {
  hydrated: boolean;
  settings: PlannerSettings;
  plan: MenuPlan | null;
  shopping: ShoppingState;
  pantry: PantryItem[];
  favorites: string[];
  family: FamilyMember[];
  customStores: Store[];
  customPrices: StorePrice[];
  customRecipes: Recipe[];
  /** История меню для гостей (у авторизованных — на сервере). */
  localHistory: HistoryEntry[];
  /** Изменения пользовательских данных, ещё не отправленные на сервер. */
  dirtyAt: number;

  setSettings: (patch: Partial<PlannerSettings>) => void;
  resetSettings: () => void;
  setPlan: (plan: MenuPlan | null, opts?: { keepShopping?: boolean }) => void;
  updatePlan: (fn: (p: MenuPlan) => MenuPlan) => void;
  setShopping: (fn: (s: ShoppingState) => ShoppingState) => void;
  loadFromHistory: (h: { plan: MenuPlan; shopping: ShoppingState }) => void;

  setPantry: (items: PantryItem[]) => void;
  upsertPantry: (item: PantryItem) => void;
  removePantry: (productId: string) => void;
  toggleFavorite: (recipeId: string) => void;
  setFamily: (f: FamilyMember[]) => void;
  addStore: (s: Store, prices: StorePrice[]) => void;
  removeStore: (id: string) => void;
  setPrice: (p: StorePrice) => void;
  resetPrice: (storeId: string, packageId: string) => void;
  saveRecipe: (r: Recipe) => void;
  removeRecipe: (id: string) => void;
  pushHistory: (h: HistoryEntry) => void;
  removeHistory: (id: string) => void;

  /** Данные для синхронизации с сервером. */
  userData: () => UserData;
  applyUserData: (d: UserData) => void;
}

const touch = () => ({ dirtyAt: Date.now() });

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      settings: DEFAULT_SETTINGS,
      plan: null,
      shopping: EMPTY_SHOPPING,
      pantry: [],
      favorites: [],
      family: [],
      customStores: [],
      customPrices: [],
      customRecipes: [],
      localHistory: [],
      dirtyAt: 0,

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch }, ...touch() })),
      resetSettings: () => set({ settings: DEFAULT_SETTINGS, ...touch() }),
      setPlan: (plan, opts) => set((s) => ({ plan, shopping: opts?.keepShopping ? s.shopping : EMPTY_SHOPPING })),
      updatePlan: (fn) => set((s) => (s.plan ? { plan: fn(s.plan) } : {})),
      setShopping: (fn) => set((s) => ({ shopping: fn(s.shopping) })),
      loadFromHistory: (h) => set({ plan: h.plan, shopping: { ...EMPTY_SHOPPING, ...h.shopping, checked: {} } }),

      setPantry: (items) => set({ pantry: items, ...touch() }),
      upsertPantry: (item) =>
        set((s) => {
          const rest = s.pantry.filter((p) => p.productId !== item.productId);
          return { pantry: item.amount > 0 ? [...rest, item] : rest, ...touch() };
        }),
      removePantry: (productId) => set((s) => ({ pantry: s.pantry.filter((p) => p.productId !== productId), ...touch() })),
      toggleFavorite: (id) =>
        set((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id], ...touch() })),
      setFamily: (family) => set({ family, ...touch() }),
      addStore: (store, prices) =>
        set((s) => ({
          customStores: [...s.customStores, store],
          customPrices: [...s.customPrices, ...prices],
          settings: { ...s.settings, storeIds: [...s.settings.storeIds, store.id] },
          ...touch(),
        })),
      removeStore: (id) =>
        set((s) => ({
          customStores: s.customStores.filter((x) => x.id !== id),
          customPrices: s.customPrices.filter((p) => p.storeId !== id),
          settings: {
            ...s.settings,
            storeIds: s.settings.storeIds.filter((x) => x !== id),
            priorityStoreId: s.settings.priorityStoreId === id ? undefined : s.settings.priorityStoreId,
          },
          ...touch(),
        })),
      setPrice: (p) =>
        set((s) => ({
          customPrices: [...s.customPrices.filter((x) => !(x.storeId === p.storeId && x.packageId === p.packageId)), p],
          ...touch(),
        })),
      resetPrice: (storeId, packageId) =>
        set((s) => ({ customPrices: s.customPrices.filter((x) => !(x.storeId === storeId && x.packageId === packageId)), ...touch() })),
      saveRecipe: (r) => set((s) => ({ customRecipes: [...s.customRecipes.filter((x) => x.id !== r.id), r], ...touch() })),
      removeRecipe: (id) =>
        set((s) => ({
          customRecipes: s.customRecipes.filter((x) => x.id !== id),
          favorites: s.favorites.filter((f) => f !== id),
          ...touch(),
        })),
      pushHistory: (h) => set((s) => ({ localHistory: [h, ...s.localHistory.filter((x) => x.id !== h.id)].slice(0, 20) })),
      removeHistory: (id) => set((s) => ({ localHistory: s.localHistory.filter((x) => x.id !== id) })),

      userData: () => {
        const s = get();
        return {
          settings: s.settings,
          family: s.family,
          pantry: s.pantry,
          favorites: s.favorites,
          customStores: s.customStores.map((x) => ({ ...x, custom: true as const })),
          customPrices: s.customPrices.map((p) => ({ ...p, source: "manual" as const })),
          customRecipes: s.customRecipes.map((r) => ({ ...r, custom: true as const })),
        } as UserData;
      },
      applyUserData: (d) =>
        set({
          settings: { ...DEFAULT_SETTINGS, ...d.settings } as PlannerSettings,
          family: d.family,
          pantry: d.pantry,
          favorites: d.favorites,
          customStores: d.customStores,
          customPrices: d.customPrices,
          customRecipes: d.customRecipes as Recipe[],
          dirtyAt: 0,
        }),
    }),
    {
      name: "smart-cart",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ hydrated: _h, dirtyAt: _d, ...rest }) => rest,
      // Гидратация из localStorage синхронная и может завершиться до присвоения useApp — откладываем.
      onRehydrateStorage: () => () => setTimeout(() => useApp.setState({ hydrated: true }), 0),
    },
  ),
);
