import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/password-forms";

export const metadata: Metadata = { title: "Восстановление пароля", robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-sm py-6">
      <h1 className="text-2xl font-medium tracking-tight">Забыли пароль?</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">Укажите email аккаунта — мы пришлём ссылку, по которой можно задать новый пароль. Ваши меню и настройки сохранятся.</p>
      <div className="rounded-2xl border bg-card p-5">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
