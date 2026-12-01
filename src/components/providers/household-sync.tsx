"use client";

import { useSession } from "next-auth/react";
import * as React from "react";
import { toast } from "sonner";
import { mergePantry, type SharedState } from "@/domain/household-merge";
import { EMPTY_SHOPPING, useApp, type HouseholdInfo } from "@/store/app-store";

const snapshot = (): SharedState => {
  const s = useApp.getState();
  return {
    plan: s.plan,
    shopping: s.shopping as SharedState["shopping"],
    pantry: s.pantry,
    pantryDeleted: s.pantryDeleted,
  };
};

/** Принимает состояние семьи и запоминает, что оно уже совпадает с сервером. */
export function applyShared(state: SharedState, info: HouseholdInfo): string {
  const patch: Partial<ReturnType<typeof useApp.getState>> = {
    plan: state.plan,
    shopping: { ...EMPTY_SHOPPING, ...(state.shopping as object) } as never,
    household: info,
  };
  // «Холодильник» общее; у семей, созданных раньше, его на сервере ещё нет — тогда оставляем своё.
  if (state.pantry !== undefined) {
    patch.pantry = state.pantry;
    patch.pantryDeleted = state.pantryDeleted ?? {};
  }
  useApp.setState(patch);
  return JSON.stringify(snapshot());
}

/**
 * Общий список семьи: раз в несколько секунд отправляет свои изменения и забирает чужие.
 * Конфликты (две отметки одновременно) сервер сливает сам.
 */
export function HouseholdSync() {
  const { status } = useSession();
  const hydrated = useApp((s) => s.hydrated);
  const joined = useApp((s) => !!s.household);
  const last = React.useRef<string | null>(null);
  const busy = React.useRef(false);
  const failures = React.useRef(0);

  // Вы могли вступить в семью с другого телефона или очистить данные браузера — подтягиваем членство с сервера.
  React.useEffect(() => {
    if (!hydrated || joined || status !== "authenticated") return;
    let cancelled = false;
    fetch("/api/household?since=0", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          b: { household: HouseholdInfo | null; state?: SharedState } | null,
        ) => {
          if (cancelled || !b?.household) return;
          useApp.getState().setHousehold({ ...b.household, version: 0 });
        },
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hydrated, joined, status]);

  React.useEffect(() => {
    if (!hydrated || !joined || status !== "authenticated") {
      last.current = null;
      return;
    }
    const tick = async () => {
      const hh = useApp.getState().household;
      if (
        !hh ||
        busy.current ||
        document.visibilityState !== "visible" ||
        failures.current >= 5
      )
        return;
      busy.current = true;
      try {
        const cur = JSON.stringify(snapshot());
        if (last.current !== null && cur !== last.current) {
          const r = await fetch("/api/household", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              baseVersion: hh.version,
              state: snapshot(),
            }),
          });
          if (!r.ok) throw new Error(String(r.status));
          const b = (await r.json()) as {
            version: number;
            state?: SharedState;
          };
          // Пока шёл запрос, пользователь мог ещё что-то изменить — тогда не затираем его правки.
          if (b.state && JSON.stringify(snapshot()) === cur)
            last.current = applyShared(b.state, { ...hh, version: b.version });
          else {
            useApp.setState({ household: { ...hh, version: b.version } });
            if (JSON.stringify(snapshot()) === cur) last.current = cur;
          }
        } else {
          const r = await fetch(
            `/api/household?since=${last.current === null ? 0 : hh.version}`,
            { cache: "no-store" },
          );
          if (!r.ok) throw new Error(String(r.status));
          const b = (await r.json()) as {
            household: HouseholdInfo | null;
            state?: SharedState;
          };
          if (!b.household) {
            useApp.getState().setHousehold(null);
            toast("Вы больше не в семейном списке");
          } else if (b.state && last.current === null) {
            // Первая синхронизация (вступили в семью или открыли с нового телефона): объединяем своё и семейное, ничего не теряя.
            const local = snapshot();
            const srv = b.state;
            const base: SharedState =
              srv.plan || !local.plan
                ? srv
                : { ...srv, plan: local.plan, shopping: local.shopping };
            const merged: SharedState = { ...base, ...mergePantry(srv, local) };
            applyShared(merged, b.household);
            // Если в объединённом есть то, чего не было на сервере, — отправим следующим шагом.
            last.current =
              JSON.stringify({
                plan: srv.plan,
                shopping: srv.shopping,
                pantry: srv.pantry,
                pantryDeleted: srv.pantryDeleted,
              }) === JSON.stringify(merged)
                ? JSON.stringify(snapshot())
                : "pending-local";
          } else if (b.state) {
            last.current = applyShared(b.state, b.household);
          } else {
            if (last.current === null) last.current = cur;
            if (
              JSON.stringify(b.household.people) !==
                JSON.stringify(hh.people) ||
              b.household.members !== hh.members
            )
              useApp
                .getState()
                .setHousehold({
                  ...hh,
                  members: b.household.members,
                  people: b.household.people,
                });
          }
        }
        failures.current = 0;
      } catch {
        if (++failures.current === 5)
          toast.error(
            "Не удаётся синхронизировать общий список. Проверьте интернет и обновите страницу.",
          );
      } finally {
        busy.current = false;
      }
    };
    failures.current = 0;
    void tick();
    const id = setInterval(tick, 3000);
    const onVis = () =>
      document.visibilityState === "visible" &&
      ((failures.current = 0), void tick());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [hydrated, joined, status]);

  return null;
}
