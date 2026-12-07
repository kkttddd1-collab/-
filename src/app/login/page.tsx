import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm py-6">
      <h1 className="text-2xl font-medium tracking-tight">Вход</h1>
      <p className="mt-1 text-sm text-muted-foreground">Чтобы настройки, запасы и история меню были доступны на всех устройствах.</p>
      <p className="mb-6 mt-1 text-xs text-muted-foreground">Если на этом устройстве уже есть настройки без аккаунта, после входа их заменят данные из вашего профиля.</p>
      <div className="rounded-2xl border bg-card p-5">
        <AuthForm mode="login" />
      </div>
    </div>
  );
}
