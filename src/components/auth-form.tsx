"use client";

import { reachGoal } from "@/lib/analytics";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/primitives";
import { credentialsSchema, registerSchema } from "@/lib/schemas";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [consent, setConsent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const schema = mode === "register" ? registerSchema : credentialsSchema;
    const parsed = schema.safeParse({ email, password, name: name || undefined, consent: mode === "register" ? consent : undefined });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      if (mode === "register") {
        const r = await fetch("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
        if (!r.ok) {
          const body = await r.json().catch(() => null);
          setErrors({ form: body?.error ?? "Не удалось зарегистрироваться" });
          return;
        }
      }
      const res = await signIn("credentials", { email: parsed.data.email, password, redirect: false });
      if (!res || res.error) {
        setErrors({ form: "Неверный email или пароль" });
        return;
      }
      if (mode === "register") reachGoal("register");
      toast.success(mode === "register" ? "Аккаунт создан. Ваши настройки сохранены в профиле." : "Вы вошли в аккаунт");
      router.push("/profile");
      router.refresh();
    } catch {
      setErrors({ form: "Ошибка сети. Попробуйте ещё раз." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {mode === "register" && (
        <div>
          <Label htmlFor="name">Имя (необязательно)</Label>
          <Input id="name" className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
        </div>
      )}
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" className="mt-1.5" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!errors.email} />
        <FieldError>{errors.email}</FieldError>
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor="password">Пароль</Label>
          {mode === "login" && (
            <Link href="/forgot-password" className="text-xs font-medium text-brand">
              Забыли пароль?
            </Link>
          )}
        </div>
        <Input
          id="password"
          type="password"
          className="mt-1.5"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          aria-invalid={!!errors.password}
        />
        <FieldError>{errors.password}</FieldError>
        {mode === "register" && !errors.password && <p className="mt-1 text-xs text-muted-foreground">Минимум 8 символов</p>}
      </div>
      {mode === "register" && (
        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              id="consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              aria-invalid={!!errors.consent}
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--primary)]"
            />
            <span>
              Я принимаю{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-brand underline underline-offset-2">
                политику конфиденциальности
              </Link>{" "}
              и{" "}
              <Link href="/terms" target="_blank" className="font-medium text-brand underline underline-offset-2">
                пользовательское соглашение
              </Link>{" "}
              и даю согласие на обработку моих персональных данных
            </span>
          </label>
          <FieldError>{errors.consent}</FieldError>
        </div>
      )}
      <FieldError>{errors.form}</FieldError>
      <Button type="submit" className="w-full" size="lg" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}
        {mode === "register" ? "Создать аккаунт" : "Войти"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "register" ? (
          <>
            Уже есть аккаунт?{" "}
            <Link href="/login" className="font-medium text-brand">
              Войти
            </Link>
          </>
        ) : (
          <>
            Нет аккаунта?{" "}
            <Link href="/register" className="font-medium text-brand">
              Зарегистрироваться
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
