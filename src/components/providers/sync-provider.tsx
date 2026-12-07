"use client";

import { signOut, useSession } from "next-auth/react";
import * as React from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { computeBasketView } from "@/lib/basket-view";
import type { MenuPlan } from "@/domain/types";
import type { UserData } from "@/lib/schemas";
import type { ShoppingState } from "@/store/app-store";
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

/** Выход нажали сами (а не сервер аннулировал вход): тогда сообщение «сессия завершена» не нужно. */
let voluntarySignOut = false;

/** Выход из аккаунта с очисткой личных данных на устройстве. */
export async function signOutAndClear() {
  voluntarySignOut = true;
  try {
    await signOut({ redirect: false });
  } finally {
    // Не оставляем личные данные в браузере после выхода.
    useApp.getState().clearPersonal();
  }
}

/** Сервер ответил, что входа нет. Нет связи или ошибка — это не «вышли», данные не трогаем. */
async function sessionEnded(): Promise<boolean> {
  try {
    const r = await fetch("/api/auth/session", { cache: "no-store" });
    if (!r.ok) return false;
    const body = (await r.json()) as { user?: unknown } | null;
    return !body?.user;
  } catch {
    return false;
  }
}

/** Минимальный интервал между обновлениями с сервера при возвращении на вкладку. */
const PULL_EVERY_MS = 30_000;

function looksLikePlan(v: unknown): v is MenuPlan {
  const p = v as MenuPlan;
  return !!p && Array.isArray(p.days) && typeof p.settings === "object" && typeof p.id === "string";
}

/** На новом устройстве текущего меню нет — открываем последнее из истории профиля, чтобы человек видел «своё». */
async function restoreLatestPlan(): Promise<void> {
  if (useApp.getState().plan) return;
  try {
    const list = await fetch("/api/me/plans");
    if (!list.ok) return;
    const first = ((await list.json()) as { plans?: { id: string }[] }).plans?.[0];
    if (!first) return;
    const one = await fetch(`/api/me/plans/${encodeURIComponent(first.id)}`);
    if (!one.ok) return;
    const body = (await one.json()) as { plan?: unknown; shopping?: unknown };
    // За время запросов человек мог составить меню сам — его не трогаем.
    if (useApp.getState().plan || !looksLikePlan(body.plan)) return;
    useApp.getState().loadFromHistory({ plan: body.plan, shopping: { ...(body.shopping as ShoppingState) } });
    toast("Открыли ваше последнее меню из профиля");
  } catch {
    /* история необязательна: без неё сервис работает как раньше */
  }
}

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
      // На устройстве лежат данные аккаунта, а входа уже нет (срок вышел или пароль сменили на другом устройстве):
      // стираем их, чтобы не остались у постороннего. Сначала убеждаемся, что это ответ сервера, а не обрыв связи.
      if (useApp.getState().syncOwner && !voluntarySignOut) {
        void sessionEnded().then((ended) => {
          if (!ended || !useApp.getState().syncOwner) return;
          useApp.getState().clearPersonal();
          toast.info("Сессия завершена. Войдите в аккаунт снова — ваши данные сохранены в профиле.");
        });
      }
      voluntarySignOut = false;
      return;
    }
    if (status !== "authenticated" || !userId || loadedFor === userId) return;
    setStatus("loading");
    fetch("/api/me")
      .then(async (r) => {
        if (!r.ok) throw new Error("load");
        const body = (await r.json()) as { data: UserData; isNew: boolean };
        // На устройстве остались данные другого аккаунта — они не должны попасть в этот.
        const owner = useApp.getState().syncOwner;
        if (owner && owner !== userId) useApp.getState().clearPersonal();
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
          void restoreLatestPlan();
        }
        useApp.getState().setSyncOwner(userId);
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

  // Возвращаемся на вкладку (или открываем приложение на телефоне) — подтягиваем изменения, сделанные на другом устройстве.
  // Несохранённые правки здесь не затираем: пока они не ушли на сервер, источник правды — это устройство.
  React.useEffect(() => {
    if (!userId || loadedFor !== userId) return;
    let last = Date.now();
    const pull = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < PULL_EVERY_MS || useApp.getState().dirtyAt) return;
      last = Date.now();
      try {
        const r = await fetch("/api/me", { cache: "no-store" });
        if (!r.ok) return;
        const body = (await r.json()) as { data: UserData; isNew: boolean };
        if (body.isNew || useApp.getState().dirtyAt) return;
        if (JSON.stringify(body.data) !== JSON.stringify(useApp.getState().userData())) useApp.getState().applyUserData(body.data);
      } catch {
        /* нет сети — попробуем в следующий раз */
      }
    };
    document.addEventListener("visibilitychange", pull);
    window.addEventListener("focus", pull);
    return () => {
      document.removeEventListener("visibilitychange", pull);
      window.removeEventListener("focus", pull);
    };
  }, [userId, loadedFor]);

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
