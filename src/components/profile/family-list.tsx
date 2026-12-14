"use client";

import { Copy, LogOut, Users } from "lucide-react";
import Link from "next/link";
import { useSafeSession } from "@/lib/use-safe-session";
import * as React from "react";
import { toast } from "sonner";
import { applyShared } from "@/components/providers/household-sync";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/primitives";
import { plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

async function call(method: string, body?: unknown) {
  const r = await fetch("/api/household", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok)
    throw new Error((j as { error?: string }).error ?? "Не получилось");
  return j;
}

/** Общий семейный список: создать семью и пригласить по коду либо войти по коду. */
export function FamilyListCard() {
  const { status } = useSafeSession();
  const household = useApp((s) => s.household);
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  if (status !== "authenticated")
    return (
      <p className="text-sm text-muted-foreground">
        Чтобы вести один список на всех и видеть отметки «куплено» на разных
        телефонах,{" "}
        <Link href="/login" className="font-medium text-brand underline">
          войдите в аккаунт
        </Link>
        .
      </p>
    );

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (household)
    return (
      <div className="space-y-3">
        <p className="text-sm">
          Вы в общем списке. Участников: <b>{household.members}</b>{" "}
          {plural(household.members, "человек", "человека", "человек")}. Меню,
          список покупок и «Холодильник» общие и синхронизируются сами.
        </p>
        {household.people && household.people.length > 0 && (
          <ul
            className="divide-y rounded-xl border"
            aria-label="Участники семьи"
          >
            {household.people.map((p, i) => (
              <li
                key={i}
                className="flex items-center gap-3 px-3 py-2.5 text-sm"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-medium text-brand">
                  {p.name[0]?.toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {p.you && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    это вы
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center gap-2 rounded-xl bg-primary-soft p-3">
          <div className="flex-1">
            <div className="text-xs text-muted-foreground">Код приглашения</div>
            <div className="font-mono text-xl font-medium tracking-widest">
              {household.code}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await navigator.clipboard
                ?.writeText(household.code)
                .catch(() => {});
              toast.success("Код скопирован — отправьте его близким");
            }}
          >
            <Copy /> Копировать
          </Button>
        </div>
        <Button
          variant="outline"
          className="w-full border-danger/40 text-danger hover:bg-danger-soft"
          disabled={busy}
          onClick={() =>
            run(async () => {
              if (
                !confirm(
                  "Выйти из общего списка семьи? Меню и список останутся на этом телефоне, но перестанут синхронизироваться.",
                )
              )
                return;
              await call("DELETE");
              useApp.getState().setHousehold(null);
              toast(
                "Вы вышли из общего списка. Меню и список остались на этом телефоне.",
              );
            })
          }
        >
          <LogOut /> Выйти из семьи
        </Button>
      </div>
    );

  return (
    <div className="space-y-4">
      <div>
        <Button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const s = useApp.getState();
              const j = await call("POST", {
                action: "create",
                state: {
                  plan: s.plan,
                  shopping: s.shopping,
                  pantry: s.pantry,
                  pantryDeleted: s.pantryDeleted,
                },
              });
              applyShared(j.state, j.household);
              toast.success("Семья создана. Отправьте код близким.");
            })
          }
        >
          <Users /> Создать общий список
        </Button>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Меню, список покупок и «Холодильник» станут общими.
        </p>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const s = useApp.getState();
            if (
              s.plan &&
              !confirm(
                "Ваше текущее меню на этом телефоне будет заменено общим, а продукты из холодильника объединятся с семейными. Продолжить?",
              )
            )
              return;
            const j = await call("POST", { action: "join", code });
            // Состояние не применяем сразу: первая синхронизация сама объединит ваше «Холодильник» с семейным.
            useApp.getState().setHousehold({ ...j.household, version: 0 });
            toast.success("Вы присоединились к семье");
            setCode("");
          });
        }}
      >
        <Input
          aria-label="Код приглашения"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
          placeholder="Код приглашения"
          className="font-mono tracking-widest"
          autoCapitalize="characters"
        />
        <Button
          type="submit"
          variant="outline"
          disabled={busy || code.length !== 8}
        >
          Войти
        </Button>
      </form>
    </div>
  );
}
