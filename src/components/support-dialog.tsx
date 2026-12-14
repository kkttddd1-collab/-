"use client";

import { LifeBuoy } from "lucide-react";
import { usePathname } from "next/navigation";
import { useSafeSession } from "@/lib/use-safe-session";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/** Кнопка «Поддержка» в шапке: открывает окно, где можно написать владельцу сайта. */
export function SupportButton({ className }: { className?: string }) {
  const [open, setOpen] = React.useState(false);
  const path = usePathname();
  const { data } = useSafeSession();
  const [message, setMessage] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  const send = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, email: data?.user?.email ? undefined : email, page: path, website }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string; details?: { message: string }[] };
        toast.error(j.details?.[0]?.message ?? j.error ?? "Не удалось отправить. Попробуйте ещё раз.");
        return;
      }
      setSent(true);
      setMessage("");
    } catch {
      toast.error("Нет связи. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label="Написать в поддержку"
        onClick={() => {
          setSent(false);
          setOpen(true);
        }}
        className={cn("press inline-flex size-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground", className)}
      >
        <LifeBuoy className="size-5" strokeWidth={1.5} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Поддержка" description="Опишите вопрос или проблему: сообщение придёт владельцу сайта.">
          <div className="space-y-3 overflow-y-auto">
            {sent ? (
              <div className="space-y-3 py-4 text-center">
                <p className="font-display text-xl">Сообщение отправлено</p>
                <p className="text-sm text-muted-foreground">Спасибо! Мы прочитаем его и ответим{data?.user?.email || email ? " на указанную почту" : ", если вы оставили почту"}.</p>
                <Button onClick={() => setOpen(false)}>Закрыть</Button>
              </div>
            ) : (
              <>
                <div>
                  <Label htmlFor="support-msg">Ваше сообщение</Label>
                  <Textarea id="support-msg" className="mt-1.5 min-h-32" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Что не получилось или чего не хватает?" />
                </div>
                {!data?.user?.email && (
                  <div>
                    <Label htmlFor="support-email">Почта для ответа (по желанию)</Label>
                    <Input id="support-email" type="email" inputMode="email" autoComplete="email" className="mt-1.5" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@mail.ru" />
                  </div>
                )}
                {data?.user?.email && <p className="text-xs text-muted-foreground">Ответим на почту вашего профиля: {data.user.email}</p>}
                {/* ловушка для ботов: человек не видит и не заполняет */}
                <input tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
                <Button className="w-full" onClick={send} disabled={busy || message.trim().length < 5}>
                  {busy ? "Отправляем…" : "Отправить"}
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
