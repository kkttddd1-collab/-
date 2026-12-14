"use client";

import * as React from "react";
import { CatalogIndex } from "@/domain/pricing";
import { withMacros } from "@/lib/recipe-macros";
import type { Catalog } from "@/domain/types";
import { reconcileStores } from "@/domain/city-stores";
import { useCityId } from "@/lib/use-city";
import { useApp } from "@/store/app-store";
import { useHydrated } from "@/lib/use-hydrated";

interface CatalogCtx {
  index: CatalogIndex | null;
  base: Catalog | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

const Ctx = React.createContext<CatalogCtx>({ index: null, base: null, loading: true, error: null, reload: () => {} });

/** Загружает системный каталог и объединяет его с пользовательскими магазинами, ценами и рецептами. */
export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [base, setBase] = React.useState<Catalog | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [attempt, setAttempt] = React.useState(0);
  /** Для какого города загружен каталог в `base`. */
  const [baseCity, setBaseCity] = React.useState<string | null>(null);
  const cityId = useCityId();

  const customStores = useApp((s) => s.customStores);
  const customPrices = useApp((s) => s.customPrices);
  const customRecipes = useApp((s) => s.customRecipes);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/catalog?city=${encodeURIComponent(cityId)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? `Ошибка ${r.status}`);
        return r.json() as Promise<Catalog>;
      })
      .then((c) => {
        if (cancelled) return;
        setBase(c);
        setBaseCity(cityId);
      })
      .catch((e: Error) => !cancelled && setError(e.message || "Не удалось загрузить каталог"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [attempt, cityId]);

  // После смены города убираем из выбранных магазины, которых там нет; если ничего не осталось — берём основные сети города.
  const hydrated = useApp((s) => s.hydrated);
  const storeIds = useApp((s) => s.settings.storeIds);
  const priorityStoreId = useApp((s) => s.settings.priorityStoreId);
  const setSettings = useApp((s) => s.setSettings);
  const planStoreIds = useApp((s) => s.plan?.settings.storeIds);
  const planPriorityId = useApp((s) => s.plan?.settings.priorityStoreId);
  const updatePlan = useApp((s) => s.updatePlan);
  React.useEffect(() => {
    if (!hydrated || !base || baseCity !== cityId) return;
    const available = [...base.stores.map((s) => s.id), ...customStores.map((s) => s.id)];
    const fix = reconcileStores(storeIds, priorityStoreId, available);
    if (fix) setSettings(fix);
    // то же для настроек уже составленного меню (в нём свой список магазинов)
    const planFix = planStoreIds ? reconcileStores(planStoreIds, planPriorityId, available) : null;
    if (planFix) updatePlan((p) => ({ ...p, settings: { ...p.settings, ...planFix } }));
  }, [hydrated, base, baseCity, cityId, storeIds, priorityStoreId, planStoreIds, planPriorityId, customStores, setSettings, updatePlan]);

  const index = React.useMemo(() => {
    if (!base) return null;
    const manualKeys = new Set(customPrices.map((p) => `${p.storeId}|${p.packageId}`));
    return new CatalogIndex({
      ...base,
      stores: [...base.stores, ...customStores.map((s) => ({ ...s, custom: true }))],
      // Ручные цены заменяют демонстрационные для той же упаковки в том же магазине.
      prices: [...base.prices.filter((p) => !manualKeys.has(`${p.storeId}|${p.packageId}`)), ...customPrices],
      recipes: [...base.recipes, ...customRecipes.map((r) => withMacros({ ...r, custom: true }))],
    });
  }, [base, customStores, customPrices, customRecipes]);

  const value = React.useMemo(
    () => ({ index, base, loading, error, reload: () => setAttempt((a) => a + 1) }),
    [index, base, loading, error],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * Каталог для компонентов. Во время гидратации отвечает «загружается», как сервер:
 * если каталог успел прийти раньше, чем ожила эта часть страницы, разметка иначе разошлась бы с серверной.
 */
export function useCatalog(): CatalogCtx {
  const ctx = React.useContext(Ctx);
  const ready = useHydrated();
  return ready ? ctx : { ...ctx, index: null, base: null, loading: true, error: null };
}
