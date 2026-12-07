"use client";

import { Check, Copy, KeyRound, Loader2, Mail } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { createResetLink, type ResetLinkResult } from "./actions";

/** Кнопка владельца: создать одноразовую ссылку для смены пароля и отправить её человеку. */
export function ResetLinkButton({ email, label = "Сбросить пароль" }: { email: string; label?: string }) {
  const [busy, setBusy] = React.useState(false);
  const [res, setRes] = React.useState<ResetLinkResult | null>(null);
  const [copied, setCopied] = React.useState(false);

  const make = async () => {
    setBusy(true);
    try {
      setRes(await createResetLink(email));
    } catch {
      setRes({ ok: false, error: "Не удалось создать ссылку" });
    } finally {
      setBusy(false);
    }
  };

  if (res?.ok)
    return (
      <div className="mt-2 space-y-2 rounded-xl bg-muted p-3 text-sm">
        <p className="text-xs text-muted-foreground">Ссылка действует 24 часа и работает один раз. Отправьте её только владельцу адреса {email}.</p>
        <input readOnly value={res.url} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-lg border bg-background px-2 py-1.5 text-xs" aria-label="Ссылка для смены пароля" />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(res.url);
                setCopied(true);
              } catch {}
            }}
          >
            {copied ? <Check /> : <Copy />} {copied ? "Скопировано" : "Копировать"}
          </Button>
          <Button size="sm" asChild>
            <a href={res.mailto}>
              <Mail /> Написать письмо
            </a>
          </Button>
        </div>
      </div>
    );

  return (
    <div className="mt-2">
      <Button size="sm" variant="outline" onClick={make} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} {label}
      </Button>
      {res && !res.ok && <p className="mt-1 text-xs text-danger">{res.error}</p>}
    </div>
  );
}
