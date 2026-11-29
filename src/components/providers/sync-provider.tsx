"use client";

import { useSession } from "next-auth/react";
import * as React from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { computeBasketView } from "@/lib/basket-view";
import type { UserData } from "@/lib/schemas";
import { useApp } from "@/store/app-store";
import { useCatalog } from "./catalog-provider";

type SyncStatus = "guest" | "loading" | "synced" | "saving" | "error";

export const useSyncStatus = create<{ status: SyncStatus; set: (s: SyncStatus) => void; historyVersion: number; bumpHistory: () => void }>((set) => ({
  status: "guest",
  set: (status) => set({ status }),
  /** Увеличивается после сохранения меню в историю — список истории перезагружается. */
  historyVersion: 0,
  bumpHistory: () => set((s) => ({ historyVersion: s.historyVersion + 1 })),
}));

/**
 * Синхронизация с аккаунтом:
 * — при входе загружает данные профиля (новый аккаунт получает данные, введённые до регистрации);
 * — изменения настроек, запасов, избранного и своих магазинов/рецептов сохраняются автоматически.
 */
export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const hydrated = useApp((s) => s.hydrated);
  const dirtyAt = useApp((s) => s.dirtyAt);
  const setStatus = useSyncStatus((s) => s.set);
  const [loadedFor, setLoadedFor] = React.useState<string | null>(null);
  const { data: session } = useSession();
  const userId = session?.user?.id ?? null;

  React.useEffect(() => {
    if (!hydrated) return;
    if (status === "unauthenticated") {
      setStatus("guest");
      setLoadedFor(null);
      return;
    }
    if (status !== "authenticated" || !userId || loadedFor === userId) return;
    setStatus("loading");
    fetch("/api/me")
      .then(async (r) => {
        if (!r.ok) throw new Error("load");
        const body = (await r.json()) as { data: UserData; isNew: boolean };
        if (body.isNew) {
          const put = await fetch("/api/me", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(useApp.getState().userData()),
          });
          if (!put.ok) throw new Error("save");
          // Переносим историю меню, составленных до регистрации.
          for (const h of useApp.getState().localHistory.slice(0, 10)) {
            await fetch("/api/me/plans", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title: h.title, plan: h.plan, shopping: h.shopping, usedCost: h.usedCost, purchaseCost: h.purchaseCost }),
            }).catch(() => {});
          }
          useApp.setState({ localHistory: [] });
        } else {
          useApp.getState().applyUserData(body.data);
        }
        setLoadedFor(userId);
        setStatus("synced");
      })
      .catch(() => {
        setStatus("error");
        toast.error("Не удалось загрузить данные профиля. Изменения сохраняются на этом устройстве.");
      });
  }, [status, userId, hydrated, loadedFor, setStatus]);

  React.useEffect(() => {
    if (!dirtyAt || !userId || loadedFor !== userId) return;
    const t = setTimeout(async () => {
      const startedAt = useApp.getState().dirtyAt;
      setStatus("saving");
      try {
        const r = await fetch("/api/me", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(useApp.getState().userData()),
        });
        if (!r.ok) {
          const err = await r.json().catch(() => null);
          throw new Error(err?.details?.[0]?.message ?? err?.error ?? "save");
        }
        if (useApp.getState().dirtyAt === startedAt) useApp.setState({ dirtyAt: 0 });
        setStatus("synced");
      } catch (e) {
        setStatus("error");
        toast.error(`Не удалось сохранить в профиль: ${(e as Error).message}`);
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [dirtyAt, userId, loadedFor, setStatus]);

  return <>{children}</>;
}

/** Автоматически сохраняет текущее меню в историю (на сервер или на устройство для гостя). */
export function HistorySaver() {
  const { status } = useSession();
  const { index } = useCatalog();
  const plan = useApp((s) => s.plan);
  const shopping = useApp((s) => s.shopping);
  const pantry = useApp((s) => s.pantry);

  React.useEffect(() => {
    if (!plan || !index || status === "loading") return;
    const t = setTimeout(() => {
      const view = computeBasketView(index, plan, pantry, shopping);
      const title = `Меню на ${plan.days.length} ${plan.days.length === 1 ? "день" : plan.days.length < 5 ? "дня" : "дней"}`;
      const entry = {
        id: plan.id,
        title,
        createdAt: plan.createdAt,
        plan,
        shopping: { ...shopping, checked: {} },
        usedCost: view.totals.usedCost,
        purchaseCost: view.totals.grandTotal,
      };
      if (status === "authenticated") {
        fetch("/api/me/plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, plan, shopping: entry.shopping, usedCost: entry.usedCost, purchaseCost: entry.purchaseCost }),
        })
          .then((r) => r.ok && useSyncStatus.getState().bumpHistory())
          .catch(() => {});
      } else {
        useApp.getState().pushHistory(entry);
      }
    }, 1500);
    return () => clearTimeout(t);
    // shopping.checked не влияет на историю
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, shopping.overrides, shopping.manual, index, status, pantry]);

  return null;
}
