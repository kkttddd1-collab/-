"use client";

import * as React from "react";
import { CatalogIndex } from "@/domain/pricing";
import { withMacros } from "@/lib/recipe-macros";
import type { Catalog } from "@/domain/types";
import { useApp } from "@/store/app-store";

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

  const customStores = useApp((s) => s.customStores);
  const customPrices = useApp((s) => s.customPrices);
  const customRecipes = useApp((s) => s.customRecipes);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch("/api/catalog")
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? `Ошибка ${r.status}`);
        return r.json() as Promise<Catalog>;
      })
      .then((c) => !cancelled && setBase(c))
      .catch((e: Error) => !cancelled && setError(e.message || "Не удалось загрузить каталог"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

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

export const useCatalog = () => React.useContext(Ctx);
