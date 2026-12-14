"use client";

import { useSession } from "next-auth/react";
import { useHydrated } from "@/lib/use-hydrated";

/**
 * useSession, который во время гидратации отвечает «загружается», как сервер.
 * Часть страницы иногда оживает позже остального; если вход к этому моменту уже подгрузился,
 * обычный useSession нарисовал бы другую разметку, и React перерисовал бы страницу с ошибкой.
 */
export function useSafeSession(): ReturnType<typeof useSession> {
  const s = useSession();
  const ready = useHydrated();
  return ready ? s : ({ ...s, data: null, status: "loading" } as ReturnType<typeof useSession>);
}
