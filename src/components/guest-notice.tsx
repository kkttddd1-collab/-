"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useSafeSession } from "@/lib/use-safe-session";
import * as React from "react";

const KEY = "guest-notice-dismissed";

/** Напоминание гостю: данные хранятся только в этом браузере и пропадут, если очистить его данные или сменить телефон. */
export function GuestNotice() {
  const { status } = useSafeSession();
  const [hidden, setHidden] = React.useState(true);
  React.useEffect(() => {
    try {
      setHidden(localStorage.getItem(KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);
  if (status !== "unauthenticated" || hidden) return null;
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-warning-soft p-3 text-sm text-warning" role="note">
      <p className="flex-1">
        Вы не вошли в аккаунт, поэтому меню и списки хранятся только в этом браузере и пропадут, если очистить его данные или сменить телефон.{" "}
        <Link href="/register" className="font-semibold underline">
          Создайте профиль
        </Link>{" "}
        или{" "}
        <Link href="/login" className="font-semibold underline">
          войдите
        </Link>
        , чтобы сохранить их на сервере и открывать на других устройствах.
      </p>
      <button
        type="button"
        aria-label="Скрыть напоминание"
        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-black/5"
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem(KEY, "1");
          } catch {}
        }}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
