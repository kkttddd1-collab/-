"use client";

import { signOut, useSession } from "next-auth/react";
import * as React from "react";
import { toast } from "sonner";
import { computeBasketView } from "@/lib/basket-view";
import { useApp } from "@/store/app-store";
import { useCatalog } from "./catalog-provider";
import { isRemotePlan, startSync } from "./sync-engine";
import { useSyncStatus } from "./sync-status";

export { useSyncStatus };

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

/**
 * Синхронизация с аккаунтом (см. sync-engine.ts): при входе подтягивает профиль (новый аккаунт получает данные,
 * введённые до регистрации), дальше правки уходят на сервер, а правки с других устройств приходят сами.
 */
export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status, update } = useSession();
  const hydrated = useApp((s) => s.hydrated);
  const setStatus = useSyncStatus((s) => s.set);
  const userId = session?.user?.id ?? null;
  // `update` меняется при каждом обновлении сессии; цикл синхронизации из-за этого перезапускать не нужно.
  const refresh = React.useRef(update);
  React.useEffect(() => {
    refresh.current = update;
  });

  React.useEffect(() => {
    if (!hydrated) return;
    if (status === "unauthenticated") {
      // Без связи вход не проверить: данные аккаунта на устройстве — значит, это «нет связи», а не гость.
      setStatus(useApp.getState().syncOwner && !navigator.onLine ? "offline" : "guest");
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
    }
  }, [status, hydrated, setStatus]);

  // Приложение открыли без связи: проверить вход не удалось. Связь вернулась — проверяем снова, иначе отметки,
  // сделанные без интернета (например, в магазине), не уйдут в профиль, пока приложение не свернут и не откроют.
  React.useEffect(() => {
    if (status === "authenticated") return;
    const onOnline = () => void refresh.current();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [status]);

  // Живая синхронизация: правки уходят на сервер сразу, чужие правки приходят в течение нескольких секунд.
  React.useEffect(() => {
    if (!hydrated || status !== "authenticated" || !userId) return;
    return startSync(userId, { onUnauthorized: () => void refresh.current() });
  }, [hydrated, status, userId]);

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
      // Меню пришло с другого устройства — оно уже сохранило его в историю.
      if (status === "authenticated" && isRemotePlan(plan, shopping)) return;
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
