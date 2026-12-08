"use client";

import { Loader2, Mail } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { sendTestMail, type TestMailResult } from "./actions";

/** Кнопка «Отправить пробное письмо мне»: владелец проверяет, что почта на сайте настроена. */
export function TestMailButton() {
  const [busy, setBusy] = React.useState(false);
  const [res, setRes] = React.useState<TestMailResult | null>(null);
  return (
    <div className="mt-2">
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            setRes(await sendTestMail());
          } catch {
            setRes({ ok: false, error: "Не удалось отправить" });
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Loader2 className="animate-spin" /> : <Mail />} Отправить пробное письмо мне
      </Button>
      {res && (
        <p role="status" className={`mt-1 text-xs ${res.ok ? "text-success" : "text-danger"}`}>
          {res.ok ? `Письмо отправлено на ${res.to}. Загляните в «Входящие» и «Спам».` : res.error}
        </p>
      )}
    </div>
  );
}
