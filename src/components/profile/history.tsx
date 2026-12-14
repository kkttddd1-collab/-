"use client";

import { History, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSafeSession } from "@/lib/use-safe-session";
import * as React from "react";
import { toast } from "sonner";
import { useSyncStatus } from "@/components/providers/sync-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import type { MenuPlan } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import { formatDate } from "@/lib/utils";
import { EMPTY_SHOPPING, useApp, type ShoppingState } from "@/store/app-store";

interface Row {
  id: string;
  title: string;
  createdAt: string;
  days: number;
  purchaseCost: number;
}

function isPlan(v: unknown): v is MenuPlan {
  const p = v as MenuPlan;
  return (
    !!p &&
    Array.isArray(p.days) &&
    typeof p.settings === "object" &&
    typeof p.id === "string"
  );
}

/** История меню: открыть, повторить закупку, удалить. */
export function MenuHistory() {
  const router = useRouter();
  const { status } = useSafeSession();
  const localHistory = useApp((s) => s.localHistory);
  const removeHistory = useApp((s) => s.removeHistory);
  const loadFromHistory = useApp((s) => s.loadFromHistory);
  const currentPlanId = useApp((s) => s.plan?.id);
  const [server, setServer] = React.useState<Row[] | null>(null);
  const [error, setError] = React.useState(false);

  const load = React.useCallback(() => {
    setError(false);
    fetch("/api/me/plans")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((b: { plans: Row[] }) => setServer(b.plans))
      .catch(() => setError(true));
  }, []);

  const sync = useSyncStatus((s) => s.status);
  const version = useSyncStatus((s) => s.historyVersion);
  React.useEffect(() => {
    // Загружаем после синхронизации профиля (история гостя уже перенесена) и после каждого сохранения меню.
    if (status === "authenticated" && (sync === "synced" || sync === "error"))
      load();
  }, [status, sync, version, load]);

  const authed = status === "authenticated";
  const rows: Row[] = authed
    ? (server ?? [])
    : localHistory.map((h) => ({
        id: h.id,
        title: h.title,
        createdAt: h.createdAt,
        days: h.plan.days.length,
        purchaseCost: h.purchaseCost,
      }));

  const open = async (id: string, repeat: boolean) => {
    let plan: unknown;
    let shopping: unknown;
    if (authed) {
      const r = await fetch(`/api/me/plans/${encodeURIComponent(id)}`);
      if (!r.ok) return toast.error("Не удалось загрузить меню");
      const b = await r.json();
      plan = b.plan;
      shopping = b.shopping;
    } else {
      const h = localHistory.find((x) => x.id === id);
      plan = h?.plan;
      shopping = h?.shopping;
    }
    if (!isPlan(plan)) return toast.error("Данные меню повреждены");
    const sh = { ...EMPTY_SHOPPING, ...((shopping as ShoppingState) ?? {}) };
    // Повтор закупки — новое меню на основе старого, с новой датой.
    const p = repeat
      ? {
          ...plan,
          id: `plan_${Date.now().toString(36)}`,
          createdAt: new Date().toISOString(),
        }
      : plan;
    loadFromHistory({ plan: p, shopping: sh });
    toast.success(
      repeat ? "Закупка повторена — список покупок готов" : "Меню открыто",
    );
    router.push(repeat ? "/shopping" : "/menu");
  };

  const remove = async (id: string) => {
    const planId = authed ? id.slice(id.indexOf("__") + 2) : id;
    const isCurrent = planId === currentPlanId;
    if (
      isCurrent &&
      !confirm("Это текущее меню. Удалить его вместе со списком покупок?")
    )
      return;
    if (authed) {
      const r = await fetch(`/api/me/plans/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!r.ok) return toast.error("Не удалось удалить");
      setServer((s) => s?.filter((x) => x.id !== id) ?? null);
    } else removeHistory(id);
    // Текущее меню автоматически сохраняется в историю — поэтому его удаляем и из работы, иначе оно вернётся.
    if (isCurrent) useApp.getState().clearPlan();
    toast(isCurrent ? "Меню удалено" : "Удалено из истории");
  };

  if (authed && server === null && !error) return <Skeleton className="h-24" />;
  if (error)
    return (
      <p className="text-sm text-danger">
        Не удалось загрузить историю.{" "}
        <button className="underline cursor-pointer" onClick={load}>
          Повторить
        </button>
      </p>
    );
  if (!rows.length)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <History className="size-4" /> История появится после того, как вы
        составите первое меню.
      </p>
    );

  const clearAll = async () => {
    if (
      !confirm(
        `Удалить всю историю меню (${rows.length})? Текущее меню и список покупок тоже очистятся.`,
      )
    )
      return;
    if (authed) {
      const results = await Promise.all(
        rows.map((r) =>
          fetch(`/api/me/plans/${encodeURIComponent(r.id)}`, {
            method: "DELETE",
          })
            .then((x) => x.ok)
            .catch(() => false),
        ),
      );
      if (results.some((ok) => !ok))
        toast.error("Часть меню удалить не удалось");
      setServer((s) => s?.filter((_, i) => !results[i]) ?? null);
    } else rows.forEach((r) => removeHistory(r.id));
    useApp.getState().clearPlan();
    toast("История очищена");
  };

  return (
    <div className="space-y-3">
      <ul className="divide-y rounded-xl border">
        {rows.map((r) => {
          const planId = authed ? r.id.slice(r.id.indexOf("__") + 2) : r.id;
          return (
            <li
              key={r.id}
              className="flex flex-wrap items-center gap-3 px-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">
                  {r.title}{" "}
                  {planId === currentPlanId && (
                    <span className="text-xs text-brand">· текущее</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {formatDate(r.createdAt)} · {formatMoney(r.purchaseCost)}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => open(r.id, false)}
                >
                  Открыть
                </Button>
                <Button
                  size="sm"
                  variant="soft"
                  onClick={() => open(r.id, true)}
                >
                  <RotateCcw /> Повторить закупку
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Удалить из истории"
                  onClick={() => remove(r.id)}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <Button
        variant="ghost"
        size="sm"
        onClick={clearAll}
        className="text-danger hover:bg-danger-soft"
      >
        <Trash2 /> Очистить всю историю
      </Button>
    </div>
  );
}
