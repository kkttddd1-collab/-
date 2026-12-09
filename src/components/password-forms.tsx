"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/primitives";
import { changePasswordSchema, forgotPasswordSchema, resetPasswordSchema } from "@/lib/schemas";

async function post(url: string, body: unknown): Promise<{ ok: boolean; data: Record<string, unknown> | null }> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, data: await r.json().catch(() => null) };
}

function errorOf(data: Record<string, unknown> | null): string {
  const details = data?.details as { message?: string }[] | undefined;
  return details?.[0]?.message ?? (data?.error as string | undefined) ?? "Не удалось выполнить запрос. Попробуйте ещё раз.";
}

/** «Забыли пароль?»: просим адрес, ответ всегда одинаковый (так нельзя узнать, кто зарегистрирован). */
export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState<{ byMail: boolean } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Некорректный email");
    setError("");
    setBusy(true);
    try {
      const r = await post("/api/password/forgot", parsed.data);
      if (!r.ok) return setError(errorOf(r.data));
      setDone({ byMail: r.data?.byMail === true });
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className="space-y-4" role="status">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
          <p className="text-sm">
            {done.byMail
              ? "Если такой адрес зарегистрирован, мы отправили на него письмо со ссылкой для смены пароля. Она действует 24 часа. Загляните и в папку «Спам»."
              : "Заявка отправлена владельцу сайта. Если такой адрес зарегистрирован, он пришлёт ссылку для смены пароля на эту почту. Обычно это занимает до суток."}
          </p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Вернуться ко входу</Link>
        </Button>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="email">Email, на который зарегистрирован аккаунт</Label>
        <Input id="email" type="email" className="mt-1.5" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!error} />
        <FieldError>{error}</FieldError>
      </div>
      <Button type="submit" className="w-full" size="lg" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}
        Восстановить доступ
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Вспомнили пароль?{" "}
        <Link href="/login" className="font-medium text-brand">
          Войти
        </Link>
      </p>
    </form>
  );
}

/** Новый пароль по ссылке из письма. */
export function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [repeat, setRepeat] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = resetPasswordSchema.safeParse({ token, password });
    if (!parsed.success) return setError(parsed.error.issues.find((i) => i.path[0] === "password")?.message ?? "Ссылка недействительна");
    if (password !== repeat) return setError("Пароли не совпадают");
    setError("");
    setBusy(true);
    try {
      const r = await post("/api/password/reset", parsed.data);
      if (!r.ok) return setError(errorOf(r.data));
      // Сразу входим с новым паролем: человеку не нужно вводить его второй раз.
      const res = await signIn("credentials", { email, password, redirect: false });
      toast.success("Пароль изменён");
      router.push(res && !res.error ? "/profile" : "/login");
      router.refresh();
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-muted-foreground">
        Аккаунт: <span className="font-medium text-foreground">{email}</span>
      </p>
      <div>
        <Label htmlFor="password">Новый пароль</Label>
        <Input id="password" type="password" className="mt-1.5" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        <p className="mt-1 text-xs text-muted-foreground">Минимум 8 символов</p>
      </div>
      <div>
        <Label htmlFor="repeat">Повторите пароль</Label>
        <Input id="repeat" type="password" className="mt-1.5" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" />
      </div>
      <FieldError>{error}</FieldError>
      <Button type="submit" className="w-full" size="lg" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}
        Сохранить пароль
      </Button>
    </form>
  );
}

/** Смена пароля в профиле. После неё на других устройствах нужно войти заново, а здесь вход обновляется сам. */
export function ChangePasswordForm({ email }: { email: string }) {
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [repeat, setRepeat] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse({ currentPassword: current, newPassword: next });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      return setErrors(errs);
    }
    if (next !== repeat) return setErrors({ repeat: "Пароли не совпадают" });
    setErrors({});
    setBusy(true);
    try {
      const r = await post("/api/me/password", parsed.data);
      if (!r.ok) return setErrors({ form: errorOf(r.data) });
      // Прежний вход аннулирован — оформляем новый, чтобы здесь остаться в аккаунте.
      const res = await signIn("credentials", { email, password: next, redirect: false });
      if (!res || res.error) {
        toast.success("Пароль изменён. Войдите заново.");
        await signOut({ redirect: false });
        return;
      }
      setCurrent("");
      setNext("");
      setRepeat("");
      toast.success("Пароль изменён. На других устройствах потребуется войти заново.");
    } catch {
      setErrors({ form: "Ошибка сети. Попробуйте ещё раз." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div>
        <Label htmlFor="cur-pw">Текущий пароль</Label>
        <Input id="cur-pw" type="password" className="mt-1.5" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" aria-invalid={!!errors.currentPassword} />
        <FieldError>{errors.currentPassword}</FieldError>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="new-pw">Новый пароль</Label>
          <Input id="new-pw" type="password" className="mt-1.5" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" aria-invalid={!!errors.newPassword} />
          <FieldError>{errors.newPassword}</FieldError>
        </div>
        <div>
          <Label htmlFor="rep-pw">Повторите новый пароль</Label>
          <Input id="rep-pw" type="password" className="mt-1.5" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" aria-invalid={!!errors.repeat} />
          <FieldError>{errors.repeat}</FieldError>
        </div>
      </div>
      <FieldError>{errors.form}</FieldError>
      <Button type="submit" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}
        Сменить пароль
      </Button>
    </form>
  );
}

/** Удаление аккаунта и всех данных: нужен пароль, действие необратимо. */
export function DeleteAccountForm({ onDeleted }: { onDeleted: () => void | Promise<void> }) {
  const [open, setOpen] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return setError("Введите пароль");
    setError("");
    setBusy(true);
    try {
      const r = await post("/api/me/delete", { password });
      if (!r.ok) return setError(errorOf(r.data));
      await onDeleted();
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  };

  if (!open)
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Аккаунт и все ваши данные (меню, холодильник, рецепты, настройки) будут удалены без возможности восстановления.</p>
        <Button type="button" variant="danger" onClick={() => setOpen(true)}>
          Удалить аккаунт
        </Button>
      </div>
    );
  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <p className="text-sm text-danger">Это действие нельзя отменить. Чтобы подтвердить, введите пароль.</p>
      <div>
        <Label htmlFor="del-pw">Пароль</Label>
        <Input id="del-pw" type="password" className="mt-1.5" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" aria-invalid={!!error} />
        <FieldError>{error}</FieldError>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" variant="danger" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          Удалить навсегда
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setOpen(false);
            setPassword("");
            setError("");
          }}
        >
          Отмена
        </Button>
      </div>
    </form>
  );
}
