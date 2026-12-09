"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { INITIAL_SETTINGS } from "@/domain/defaults";
import { linkFree } from "@/domain/pantry-link";
import type {
  MenuPlan,
  PantryItem,
  PlannerSettings,
  Product,
  Recipe,
  ShopCategory,
  Store,
  StorePrice,
} from "@/domain/types";
import { type Appearance, DEFAULT_APPEARANCE, isLegacyDefaultAppearance, parseAppearance } from "@/lib/appearance";
import { SYNC_BASE_KEY } from "@/lib/live-state";
import type { UserData } from "@/lib/schemas";
import {
  addManualToBuyList,
  addRecipeToBuyList,
  moveBoughtToPantry,
  type BuyItem,
  type RecipeNeedRow,
} from "@/domain/pantry-check";

export interface ItemOverride {
  /** Новое количество к покупке (в единицах продукта). */
  qty?: number;
  storeId?: string;
  removed?: boolean;
  /** Сколько реально заплатил за эту покупку (₽), если отличается от расчёта по ценам магазина. */
  price?: number;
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
  /** Когда отметка менялась (мс) — нужно, чтобы слить отметки с разных телефонов. */
  checkedAt?: Record<string, number>;
  /** Остатки купленного, уже отправленные в холодильник (productId → количество). Не считаются запасом для этого меню. */
  leftoverAdded?: Record<string, number>;
  /** Какие из них уже добавлены в общий список «Холодильник». */
  leftoverApplied?: Record<string, number>;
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

export interface HouseholdInfo {
  code: string;
  version: number;
  members: number;
  /** Кто в семье (имя или скрытая почта). */
  people?: { name: string; you: boolean }[];
}

export const EMPTY_SHOPPING: ShoppingState = {
  overrides: {},
  checked: {},
  manual: [],
};

interface AppState {
  hydrated: boolean;
  /** Короткое обучение при первом заходе пройдено или пропущено. */
  tourDone: boolean;
  setTourDone: (v: boolean) => void;
  settings: PlannerSettings;
  /** Общий семейный список: код приглашения и версия, с которой синхронизирован этот телефон. */
  household: HouseholdInfo | null;
  /** Удалённые из холодильника продукты (для слияния общего списка семьи). */
  pantryDeleted: Record<string, number>;
  setHousehold: (h: HouseholdInfo | null) => void;
  plan: MenuPlan | null;
  shopping: ShoppingState;
  pantry: PantryItem[];
  buyList: BuyItem[];
  /** Логотипы магазинов, загруженные пользователем (data URL). */
  storeLogos: Record<string, string>;
  favorites: string[];
  family: FamilyMember[];
  customStores: Store[];
  customPrices: StorePrice[];
  customRecipes: Recipe[];
  /** История меню для гостей (у авторизованных — на сервере). */
  localHistory: HistoryEntry[];
  /** Оформление сайта: цвет, фон, рамки и тени. */
  appearance: Appearance;
  /** Изменения пользовательских данных, ещё не отправленные на сервер. */
  dirtyAt: number;

  setAppearance: (patch: Partial<Appearance> | null) => void;
  setSettings: (patch: Partial<PlannerSettings>) => void;
  resetSettings: () => void;
  setPlan: (plan: MenuPlan | null, opts?: { keepShopping?: boolean }) => void;
  updatePlan: (fn: (p: MenuPlan) => MenuPlan) => void;
  setShopping: (fn: (s: ShoppingState) => ShoppingState) => void;
  loadFromHistory: (h: { plan: MenuPlan; shopping: ShoppingState }) => void;

  setPantry: (items: PantryItem[]) => void;
  upsertPantry: (item: PantryItem) => void;
  removePantry: (productId: string) => void;
  /** Привязать свои продукты к продуктам каталога; возвращает, сколько привязано. */
  linkPantry: (links: { freeId: string; product: Product }[]) => number;
  setStoreLogo: (storeId: string, dataUrl: string | null) => void;
  addRecipeToBuy: (
    recipeId: string,
    name: string,
    rows: RecipeNeedRow[],
  ) => void;
  addManualToBuy: (productId: string, qty: number) => void;
  setBuyChecked: (productId: string, checked: boolean) => void;
  setBuyQty: (productId: string, qty: number) => void;
  removeBuy: (productId: string) => void;
  clearBuyList: () => void;
  moveBoughtToHome: () => number;
  toggleFavorite: (recipeId: string) => void;
  setFamily: (f: FamilyMember[]) => void;
  addStore: (s: Store, prices: StorePrice[]) => void;
  removeStore: (id: string) => void;
  setPrice: (p: StorePrice) => void;
  setPrices: (ps: StorePrice[]) => void;
  resetPrice: (storeId: string, packageId: string) => void;
  saveRecipe: (r: Recipe) => void;
  removeRecipe: (id: string) => void;
  pushHistory: (h: HistoryEntry) => void;
  removeHistory: (id: string) => void;
  /** Убрать текущее меню и список покупок. */
  clearPlan: () => void;

  /** Чей аккаунт хранится на этом устройстве (null — гость). Нужен, чтобы данные одного человека не попали в аккаунт другого. */
  syncOwner: string | null;
  setSyncOwner: (id: string | null) => void;
  /** Стереть с устройства личные данные (после выхода из аккаунта). Метка «tourDone» остаётся: обучение повторно не нужно. */
  clearPersonal: () => void;

  /** Данные для синхронизации с сервером. */
  userData: () => UserData;
}

const touch = () => ({ dirtyAt: Date.now() });

/** Новый список «Холодильник» с отметками времени правок и «могильниками» удалённых (нужны для общего списка семьи). */
export function commitPantry(
  prev: PantryItem[],
  next: PantryItem[],
  deleted: Record<string, number>,
) {
  const now = Date.now();
  const before = new Map(prev.map((p) => [p.productId, p]));
  const pantry = next.map((it) => {
    const old = before.get(it.productId);
    return old &&
      old.amount === it.amount &&
      old.expiresAt === it.expiresAt &&
      old.updatedAt
      ? { ...it, updatedAt: old.updatedAt }
      : { ...it, updatedAt: now };
  });
  const nextIds = new Set(next.map((p) => p.productId));
  const pantryDeleted = { ...deleted };
  for (const p of prev)
    if (!nextIds.has(p.productId)) pantryDeleted[p.productId] = now;
  for (const it of pantry) delete pantryDeleted[it.productId];
  return { pantry, pantryDeleted };
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      tourDone: false,
      setTourDone: (v) => set({ tourDone: v }),
      settings: INITIAL_SETTINGS,
      plan: null,
      shopping: EMPTY_SHOPPING,
      pantry: [],
      buyList: [],
      storeLogos: {},
      favorites: [],
      family: [],
      customStores: [],
      customPrices: [],
      customRecipes: [],
      localHistory: [],
      appearance: DEFAULT_APPEARANCE,
      dirtyAt: 0,
      household: null,
      pantryDeleted: {},
      setHousehold: (household) => set({ household }),
      syncOwner: null,
      setSyncOwner: (syncOwner) => set({ syncOwner }),
      clearPersonal: () => {
        // Снимок для синхронизации относился к стёртым данным — без него следующий вход начнёт с чистого слияния.
        try {
          localStorage.removeItem(SYNC_BASE_KEY);
        } catch {
          /* хранилище недоступно — снимка и так нет */
        }
        set({
          syncOwner: null,
          household: null,
          settings: INITIAL_SETTINGS,
          plan: null,
          shopping: EMPTY_SHOPPING,
          pantry: [],
          buyList: [],
          storeLogos: {},
          favorites: [],
          family: [],
          customStores: [],
          customPrices: [],
          customRecipes: [],
          appearance: DEFAULT_APPEARANCE,
          localHistory: [],
          dirtyAt: 0,
        });
      },

      setAppearance: (patch) =>
        set((s) => ({ appearance: patch ? parseAppearance({ ...s.appearance, ...patch }) : DEFAULT_APPEARANCE, ...touch() })),
      setSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch }, ...touch() })),
      resetSettings: () => set({ settings: INITIAL_SETTINGS, ...touch() }),
      setPlan: (plan, opts) =>
        set((s) => ({
          plan,
          shopping: opts?.keepShopping ? s.shopping : EMPTY_SHOPPING,
        })),
      updatePlan: (fn) => set((s) => (s.plan ? { plan: fn(s.plan) } : {})),
      setShopping: (fn) => set((s) => ({ shopping: fn(s.shopping) })),
      loadFromHistory: (h) =>
        set({
          plan: h.plan,
          shopping: { ...EMPTY_SHOPPING, ...h.shopping, checked: {} },
        }),

      setPantry: (items) =>
        set((s) => ({
          ...commitPantry(s.pantry, items, s.pantryDeleted),
          ...touch(),
        })),
      upsertPantry: (item) =>
        set((s) => {
          const rest = s.pantry.filter((p) => p.productId !== item.productId);
          return {
            ...commitPantry(
              s.pantry,
              item.amount > 0 ? [...rest, item] : rest,
              s.pantryDeleted,
            ),
            ...touch(),
          };
        }),
      linkPantry: (links) => {
        let linked = 0;
        set((s) => {
          let next = s.pantry;
          for (const l of links) {
            const r = linkFree(next, l.freeId, l.product);
            if (r) {
              next = r;
              linked++;
            }
          }
          return linked ? { ...commitPantry(s.pantry, next, s.pantryDeleted), ...touch() } : {};
        });
        return linked;
      },
      removePantry: (productId) =>
        set((s) => ({
          ...commitPantry(
            s.pantry,
            s.pantry.filter((p) => p.productId !== productId),
            s.pantryDeleted,
          ),
          ...touch(),
        })),
      addRecipeToBuy: (recipeId, name, rows) =>
        set((s) => ({
          buyList: addRecipeToBuyList(s.buyList, recipeId, name, rows),
          ...touch(),
        })),
      addManualToBuy: (productId, qty) =>
        set((s) => ({
          buyList: addManualToBuyList(s.buyList, productId, qty),
          ...touch(),
        })),
      setBuyChecked: (productId, checked) =>
        set((s) => ({
          buyList: s.buyList.map((i) =>
            i.productId === productId ? { ...i, checked } : i,
          ),
          ...touch(),
        })),
      setBuyQty: (productId, qty) =>
        set((s) => ({
          buyList: s.buyList.map((i) =>
            i.productId === productId ? { ...i, qty: Math.max(0, qty) } : i,
          ),
          ...touch(),
        })),
      removeBuy: (productId) =>
        set((s) => ({
          buyList: s.buyList.filter((i) => i.productId !== productId),
          ...touch(),
        })),
      clearBuyList: () => set({ buyList: [], ...touch() }),
      moveBoughtToHome: () => {
        const s = get();
        const r = moveBoughtToPantry(s.buyList, s.pantry);
        set((st) => ({
          buyList: r.list,
          ...commitPantry(st.pantry, r.pantry, st.pantryDeleted),
          ...touch(),
        }));
        return r.moved;
      },
      setStoreLogo: (storeId, dataUrl) =>
        set((s) => {
          const next = { ...s.storeLogos };
          if (dataUrl) next[storeId] = dataUrl;
          else delete next[storeId];
          return { storeLogos: next, ...touch() };
        }),
      toggleFavorite: (id) =>
        set((s) => ({
          favorites: s.favorites.includes(id)
            ? s.favorites.filter((f) => f !== id)
            : [...s.favorites, id],
          ...touch(),
        })),
      setFamily: (family) => set({ family, ...touch() }),
      addStore: (store, prices) =>
        set((s) => ({
          customStores: [...s.customStores, store],
          customPrices: [...s.customPrices, ...prices],
          settings: {
            ...s.settings,
            storeIds: [...s.settings.storeIds, store.id],
          },
          ...touch(),
        })),
      removeStore: (id) =>
        set((s) => ({
          customStores: s.customStores.filter((x) => x.id !== id),
          storeLogos: Object.fromEntries(
            Object.entries(s.storeLogos).filter(([k]) => k !== id),
          ),
          customPrices: s.customPrices.filter((p) => p.storeId !== id),
          settings: {
            ...s.settings,
            storeIds: s.settings.storeIds.filter((x) => x !== id),
            priorityStoreId:
              s.settings.priorityStoreId === id
                ? undefined
                : s.settings.priorityStoreId,
          },
          ...touch(),
        })),
      setPrice: (p) =>
        set((s) => ({
          customPrices: [
            ...s.customPrices.filter(
              (x) => !(x.storeId === p.storeId && x.packageId === p.packageId),
            ),
            p,
          ],
          ...touch(),
        })),
      setPrices: (ps) =>
        set((s) => {
          const keys = new Set(ps.map((p) => `${p.storeId}|${p.packageId}`));
          return {
            customPrices: [
              ...s.customPrices.filter(
                (x) => !keys.has(`${x.storeId}|${x.packageId}`),
              ),
              ...ps,
            ],
            ...touch(),
          };
        }),
      resetPrice: (storeId, packageId) =>
        set((s) => ({
          customPrices: s.customPrices.filter(
            (x) => !(x.storeId === storeId && x.packageId === packageId),
          ),
          ...touch(),
        })),
      saveRecipe: (r) =>
        set((s) => ({
          customRecipes: [...s.customRecipes.filter((x) => x.id !== r.id), r],
          ...touch(),
        })),
      removeRecipe: (id) =>
        set((s) => ({
          customRecipes: s.customRecipes.filter((x) => x.id !== id),
          favorites: s.favorites.filter((f) => f !== id),
          ...touch(),
        })),
      pushHistory: (h) =>
        set((s) => ({
          localHistory: [
            h,
            ...s.localHistory.filter((x) => x.id !== h.id),
          ].slice(0, 20),
        })),
      clearPlan: () => set({ plan: null, shopping: EMPTY_SHOPPING }),
      removeHistory: (id) =>
        set((s) => ({
          localHistory: s.localHistory.filter((x) => x.id !== id),
        })),

      userData: () => {
        const s = get();
        return {
          settings: s.settings,
          family: s.family,
          pantry: s.pantry,
          buyList: s.buyList,
          storeLogos: s.storeLogos,
          appearance: s.appearance,
          favorites: s.favorites,
          customStores: s.customStores.map((x) => ({
            ...x,
            custom: true as const,
          })),
          customPrices: s.customPrices.map((p) => ({
            ...p,
            source: "manual" as const,
          })),
          customRecipes: s.customRecipes.map((r) => ({
            ...r,
            custom: true as const,
          })),
        } as UserData;
      },
    }),
    {
      name: "smart-cart",
      version: 4,
      // До v4 стандартным было свекольное оформление; у кого оно не менялось, переводим на томатное. До v3 остатки, добавленные в холодильник, учитывались отдельно на телефоне; теперь — в общем списке покупок.
      migrate: (persisted, version) => {
        const st = persisted as {
          appearance?: unknown;
          shopping?: {
            leftoverAdded?: Record<string, number>;
            leftoverApplied?: Record<string, number>;
          } | null;
          leftoverApplied?: unknown;
        };
        if (version < 3) {
          if (st.shopping?.leftoverAdded && !st.shopping.leftoverApplied)
            st.shopping.leftoverApplied = { ...st.shopping.leftoverAdded };
          delete st.leftoverApplied;
        }
        if (version < 4 && isLegacyDefaultAppearance(st.appearance)) st.appearance = DEFAULT_APPEARANCE;
        return st as never;
      },
      storage: createJSONStorage(() => localStorage),
      partialize: ({ hydrated: _h, dirtyAt: _d, ...rest }) => rest,
      // Гидратация из localStorage синхронная и может завершиться до присвоения useApp — откладываем.
      onRehydrateStorage: () => () =>
        setTimeout(() => useApp.setState({ hydrated: true }), 0),
    },
  ),
);
