"use client";

import { Bell, GraduationCap, Coins, Heart, History, KeyRound, LogIn, LogOut, Refrigerator, ShieldAlert, ShieldCheck, Smartphone, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useSafeSession } from "@/lib/use-safe-session";
import * as React from "react";
import { toast } from "sonner";
import { RecipeImage, WithCatalog } from "@/components/common";
import { CityCard } from "@/components/city-picker";
import { PageHeader } from "@/components/layout/app-shell";
import { ChangePasswordForm, DeleteAccountForm } from "@/components/password-forms";
import { PantryEditor } from "@/components/pantry-editor";
import { signOutAndClear } from "@/components/providers/sync-provider";
import { PreferencesEditor } from "@/components/planner/preferences-editor";
import { FamilyEditor } from "@/components/profile/family";
import { MenuHistory } from "@/components/profile/history";
import { Button, ButtonArt } from "@/components/ui/button";
import { useTour } from "@/components/onboarding/tour";
import { FamilyListCard } from "@/components/profile/family-list";
import { NotificationsCard } from "@/components/profile/notifications-card";
import { Card } from "@/components/ui/card-section";
import { Badge, Input, Label, Segmented } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import { ALLERGEN_LABELS, DIET_LABELS, MODE_LABELS } from "@/lib/labels";
import { useApp } from "@/store/app-store";

function AccountCard() {
  const { data, status } = useSafeSession();
  if (status === "loading") return null;
  if (status !== "authenticated")
    return (
      <div className="flex flex-col gap-3 rounded-2xl border bg-primary-soft p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="font-medium">Вы пользуетесь сервисом без аккаунта</div>
          <p className="text-sm text-muted-foreground">Меню, настройки и запасы сейчас сохраняются только на этом устройстве, на сервер они не уходят. Создайте аккаунт или войдите — тогда всё сохранится в профиле и откроется на любом телефоне и компьютере.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/register">Создать аккаунт</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/login">
              <LogIn /> Войти
            </Link>
          </Button>
        </div>
      </div>
    );
  return (
    <>
    <div className="flex items-center gap-3 rounded-2xl border bg-card p-4">
      <span className="grid size-11 place-items-center rounded-full bg-primary-soft text-brand">
        <UserRound className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{data.user?.name || data.user?.email}</div>
        <div className="truncate text-sm text-muted-foreground">{data.user?.email} · данные сохраняются автоматически</div>
      </div>
      <Button
        variant="outline"
        onClick={async () => {
          await signOutAndClear();
          toast("Вы вышли из аккаунта");
        }}
      >
        <LogOut /> Выйти
      </Button>
    </div>
    {data.user?.isAdmin && (
      <Button asChild className="w-full sm:w-auto">
        <Link href="/admin">
          <ShieldCheck /> Админ: статистика и сообщения
        </Link>
      </Button>
    )}
    </>
  );
}

/** Смена пароля — только для вошедших в аккаунт. */
function SecurityCard() {
  const { data, status } = useSafeSession();
  if (status !== "authenticated" || !data.user?.email) return null;
  return (
    <Card icon={<KeyRound />} title="Пароль">
      <ChangePasswordForm email={data.user.email} />
    </Card>
  );
}

/** Удаление аккаунта и всех данных — только для вошедших в аккаунт. */
function DeleteAccountCard() {
  const { status } = useSafeSession();
  if (status !== "authenticated") return null;
  return (
    <Card icon={<ShieldAlert />} title="Удалить аккаунт">
      <DeleteAccountForm
        onDeleted={async () => {
          await signOutAndClear();
          toast.success("Аккаунт и данные удалены");
        }}
      />
    </Card>
  );
}

function DefaultsCard() {
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const [budget, setBudget] = React.useState(String(settings.budget));
  React.useEffect(() => setBudget(String(settings.budget)), [settings.budget]);
  return (
    <Card icon={<Coins />} title="Бюджет и режим по умолчанию">
      <div className="mb-4">
        <Label>Город</Label>
        <CityCard className="mt-1.5" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="def-budget">Бюджет, ₽</Label>
          <Input
            id="def-budget"
            className="mt-1.5"
            inputMode="numeric"
            value={budget}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 7);
              setBudget(v);
              if (Number(v) >= 100) setSettings({ budget: Number(v) });
            }}
          />
        </div>
        <div>
          <Label>Период</Label>
          <Segmented
            className="mt-1.5"
            ariaLabel="Период"
            value={settings.days}
            onChange={(v) => setSettings({ days: v })}
            options={[
              { value: 1, label: "1" },
              { value: 3, label: "3" },
              { value: 7, label: "7" },
              { value: 14, label: "14 дн." },
            ]}
          />
        </div>
      </div>
      <div className="mt-4">
        <Label>Режим</Label>
        <Segmented className="mt-1.5" ariaLabel="Режим" value={settings.mode} onChange={(v) => setSettings({ mode: v })} options={(Object.keys(MODE_LABELS) as (keyof typeof MODE_LABELS)[]).map((m) => ({ value: m, label: MODE_LABELS[m].title }))} />
      </div>
    </Card>
  );
}

function RestrictionsSummary() {
  const s = useApp((st) => st.settings);
  const diets = (Object.keys(DIET_LABELS) as (keyof typeof DIET_LABELS)[]).filter((k) => s.diet[k]);
  return (
    <Card icon={<ShieldAlert />} title="Ограничения и аллергии" action={<Link href="/planner#restrictions" className="text-sm font-medium text-brand">Изменить</Link>}>
      <div className="flex flex-wrap gap-1.5">
        {diets.map((d) => (
          <Badge key={d} tone="primary">
            {DIET_LABELS[d]}
          </Badge>
        ))}
        {s.allergens.map((a) => (
          <Badge key={a} tone="danger">
            {ALLERGEN_LABELS[a]}
          </Badge>
        ))}
        {s.customAllergies.map((a) => (
          <Badge key={a} tone="danger">
            {a}
          </Badge>
        ))}
        {!diets.length && !s.allergens.length && !s.customAllergies.length && <p className="text-sm text-muted-foreground">Ограничений нет.</p>}
      </div>
    </Card>
  );
}

function Favorites({ index }: { index: CatalogIndex }) {
  const favorites = useApp((s) => s.favorites);
  const list = favorites.map((id) => index.recipes.get(id)).filter((r) => !!r);
  if (!list.length) return <p className="text-sm text-muted-foreground">Отмечайте блюда сердечком — они будут чаще попадать в меню.</p>;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {list.map((r) => (
        <li key={r.id}>
          <Link href={`/recipes/${r.id}`} className="flex items-center gap-2 rounded-xl border p-2 hover:bg-muted">
            <RecipeImage recipe={r} size="sm" className="size-10 shrink-0 rounded-lg" />
            <span className="line-clamp-2 text-xs font-medium">{r.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ProfileView({ index }: { index: CatalogIndex }) {
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  return (
    <>
      <PageHeader title="Профиль" description="Настройки по умолчанию, семья, запасы, история меню и избранное." />
      <div className="space-y-4">
        <AccountCard />
        <Card icon={<Coins />} title="Сравнение тарифов" id="plans">
          <table className="w-full table-fixed text-center text-sm">
            <thead><tr>
              <th className="w-2/5 py-3 text-left" scope="col">Возможности</th>
              <th scope="col" className="break-words">Бесплатно</th>
              <th scope="col" className="rounded-t-xl bg-primary-soft text-brand">Плюс<br /><span className="text-xs font-normal">В проекте</span></th>
            </tr></thead>
            <tbody>
              {["Меню под бюджет", "Магазины и исключения", "Список покупок и фильтры", "Общий список семьи с аккаунтом"].map((feature) => (
                <tr key={feature} className="border-t">
                  <th scope="row" className="py-3 pr-2 text-left font-normal">{feature}</th>
                  <td>Да</td><td className="bg-primary-soft">Да</td>
                </tr>
              ))}
              <tr className="border-t"><th scope="row" className="text-left">Журнал расходов семьи</th><td>Нет</td><td>Да</td></tr>
              <tr className="border-t"><th scope="row" className="py-3 text-left font-normal">Цена</th><td>0 ₽</td><td className="rounded-b-xl bg-primary-soft">Уточняется</td></tr>
            </tbody>
          </table>
          <p className="mt-3 text-sm text-muted-foreground">Семейный Плюс добавляет общий журнал расходов. Оформление и оплата недоступны.</p>
        </Card>
        <SecurityCard />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href="/help">
              <ButtonArt name="recipes" /> Как пользоваться
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href="/help#install">
              <Smartphone /> Поставить на экран «Домой»
            </Link>
          </Button>
          <Button variant="outline" onClick={() => useTour.getState().start()} className="w-full sm:w-auto">
            <GraduationCap /> Показать обучение снова
          </Button>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <DefaultsCard />
          <Card icon={<Users />} title="Состав семьи">
            <FamilyEditor />
          </Card>
        </div>
        <Card icon={<Users />} title="Общий список семьи">
          <FamilyListCard />
        </Card>
        <Card icon={<Bell />} title="Уведомления">
          <NotificationsCard />
        </Card>
        <Card icon={<History />} title="История меню">
          <MenuHistory />
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card icon={<Refrigerator />} title="Холодильник">
            <PantryEditor index={index} />
          </Card>
          <div className="space-y-4">
            <RestrictionsSummary />
            <Card icon={<Heart />} title="Любимые рецепты">
              <Favorites index={index} />
            </Card>
          </div>
        </div>
        <Card icon={<Heart />} title="Любимые и исключённые продукты">
          <PreferencesEditor settings={settings} onChange={setSettings} index={index} />
        </Card>
        <DeleteAccountCard />
      </div>
    </>
  );
}

export default function ProfilePage() {
  return <WithCatalog>{(index) => <ProfileView index={index} />}</WithCatalog>;
}
