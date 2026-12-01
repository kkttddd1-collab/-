import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Регистрация" };

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-sm py-6">
      <h1 className="text-2xl font-medium tracking-tight">Регистрация</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">Всё, что вы уже настроили на этом устройстве, перенесётся в новый аккаунт.</p>
      <div className="rounded-2xl border bg-card p-5">
        <AuthForm mode="register" />
      </div>
    </div>
  );
}
