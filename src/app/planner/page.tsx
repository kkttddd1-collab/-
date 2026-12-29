"use client";

import { reachGoal } from "@/lib/analytics";
import { Heart, Loader2, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { NutritionSection } from "@/components/planner/nutrition-section";
import { PreferencesEditor } from "@/components/planner/preferences-editor";
import {
  BudgetSection,
  CookingSection,
  MealsSection,
  ModeSection,
  PeopleSection,
  RestrictionsSection,
  StoresSection,
  type Errors,
} from "@/components/planner/sections";
import { Button, ButtonArt } from "@/components/ui/button";
import { Card } from "@/components/ui/card-section";
import { generatePlan } from "@/domain/generator";
import type { CatalogIndex } from "@/domain/pricing";
import { effectiveBudget } from "@/domain/scaling";
import type { PlannerSettings } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import { settingsSchema } from "@/lib/schemas";
import { plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

function validate(s: PlannerSettings, index: CatalogIndex): Errors {
  const valid = { ...s, storeIds: s.storeIds.filter((id) => index.catalog.stores.some((st) => st.id === id)) };
  const r = settingsSchema.safeParse(valid);
  if (r.success) return {};
  const errors: Errors = {};
  for (const issue of r.error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
}

function PlannerForm({ index }: { index: CatalogIndex }) {
  const router = useRouter();
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const resetSettings = useApp((s) => s.resetSettings);
  const setPlan = useApp((s) => s.setPlan);
  const [errors, setErrors] = React.useState<Errors>({});
  const [busy, setBusy] = React.useState(false);

  const set = React.useCallback(
    (patch: Partial<PlannerSettings>) => {
      setSettings(patch);
      setErrors((e) => {
        if (!Object.keys(e).length) return e;
        const next = { ...e };
        for (const k of Object.keys(patch)) delete next[k];
        return next;
      });
    },
    [setSettings],
  );

  const submit = () => {
    const errs = validate(settings, index);
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = Object.keys(errs)[0];
      toast.error(errs[first]);
      const sectionOf: Record<string, string> = { budget: "budget", adults: "people", storeIds: "stores", meals: "meals", methods: "cooking" };
      document.getElementById(sectionOf[first] ?? "budget")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setBusy(true);
    // Даём интерфейсу отрисовать индикатор загрузки.
    setTimeout(() => {
      try {
        const st = useApp.getState();
        const s = { ...settings, storeIds: settings.storeIds.filter((id) => index.catalog.stores.some((x) => x.id === id)) };
        const plan = generatePlan(s, index, { favorites: st.favorites, pantry: st.pantry, seed: Date.now() });
        if (!plan.days.some((d) => d.entries.length)) {
          toast.error("Не нашлось ни одного подходящего блюда. Ослабьте ограничения или выберите больше способов готовки.");
          setBusy(false);
          return;
        }
        setPlan(plan);
        reachGoal("menu_created");
        toast.success("Меню готово");
        router.push("/menu");
      } catch (e) {
        console.error(e);
        toast.error("Не удалось составить меню. Попробуйте ещё раз.");
        setBusy(false);
      }
    }, 30);
  };

  const people = settings.adults + settings.children;
  const storeNames = index.catalog.stores.filter((s) => settings.storeIds.includes(s.id)).map((s) => s.name);
  const excluded = [...Object.entries(settings.preferences).filter(([, v]) => v === "exclude").map(([id]) => index.products.get(id)?.name ?? id), ...settings.customExcludes];
  const likes = Object.values(settings.preferences).filter((v) => v === "like").length;
  const excl = Object.values(settings.preferences).filter((v) => v === "exclude").length;

  return (
    <>
      <PageHeader
        title="Составить меню"
        description="Укажите условия — система подберёт блюда и соберёт корзину под ваш бюджет."
        actions={
          <Button variant="ghost" size="sm" onClick={() => (resetSettings(), setErrors({}), toast("Настройки сброшены"))}>
            <RotateCcw /> Сбросить
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="space-y-4">
          <BudgetSection s={settings} set={set} errors={errors} />
          <PeopleSection s={settings} set={set} errors={errors} />
          <StoresSection s={settings} set={set} errors={errors} index={index} />
          <ModeSection s={settings} set={set} errors={errors} />
          <MealsSection s={settings} set={set} errors={errors} />
          <NutritionSection s={settings} set={set} />
          <Card icon={<Heart />} title="Предпочтения по продуктам" id="prefs">
            <PreferencesEditor settings={settings} onChange={set} index={index} />
          </Card>
          <RestrictionsSection s={settings} set={set} errors={errors} />
          <CookingSection s={settings} set={set} errors={errors} />
        </div>

        {/* Итог и кнопка: на компьютере — липкая колонка, на смартфоне — панель над навигацией */}
        <aside className="hidden lg:block lg:sticky lg:top-8">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="font-medium">Ваши условия</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <Row k="Бюджет" v={formatMoney(effectiveBudget(settings))} />
              <Row k="Период" v={`${settings.days} ${plural(settings.days, "день", "дня", "дней")}`} />
              <Row k="Едоков" v={`${people} ${plural(people, "человек", "человека", "человек")}`} />
              <Row k="Магазинов" v={String(settings.storeIds.filter((id) => index.catalog.stores.some((s) => s.id === id)).length)} />
              <Row k="Любимых / исключённых" v={`${likes + settings.customLikes.length} / ${excl + settings.customExcludes.length}`} />
              <Row k="Аллергенов" v={String(settings.allergens.length + settings.customAllergies.length)} />
            </dl>
            <Button size="lg" className="mt-5 w-full" onClick={submit} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <ButtonArt name="planner" />} Составить меню
            </Button>
          </div>
        </aside>
      </div>
      <div className="sticky bottom-[calc(var(--bottom-nav-h)-4px)] z-30 -mx-4 mt-6 border-y bg-card/95 px-4 py-3 backdrop-blur sm:-mx-6 lg:hidden">
        <details className="mx-auto mb-2 max-w-lg text-sm">
          <summary className="cursor-pointer truncate py-1 font-medium text-brand">
            Условия · магазинов {storeNames.length} · исключено {excluded.length} ▾
          </summary>
          <div className="max-h-[32dvh] overflow-y-auto">
            {[
              ["budget", "Бюджет", formatMoney(effectiveBudget(settings))],
              ["stores", "Магазины", storeNames.join(", ") || "Не выбраны"],
              ["prefs", "Исключения", excluded.join(", ") || "Нет"],
              ["restrictions", "Аллергены", String(settings.allergens.length + settings.customAllergies.length)],
            ].map(([id, label, value]) => (
              <button key={id} type="button" className="flex w-full items-start justify-between gap-3 border-t py-3 text-left"
                onClick={(event) => {
                  event.currentTarget.closest("details")?.removeAttribute("open");
                  document.getElementById(id)?.scrollIntoView({ block: "center" });
                }}>
                <span className="min-w-0 break-words">{label}: {value}</span>
                <span className="text-brand">Изменить</span>
              </button>
            ))}
          </div>
        </details>
        <div className="mx-auto flex max-w-lg flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 text-xs text-muted-foreground">
            <div className="text-base font-medium text-foreground tabular">{formatMoney(effectiveBudget(settings))}</div>
            {settings.days} {plural(settings.days, "день", "дня", "дней")} · {people} {plural(people, "человек", "человека", "человек")}
            {settings.methods.length === 0 && (
              <button type="button" className="mt-0.5 block text-left text-warning underline-offset-2 hover:underline" onClick={() => document.getElementById("cooking")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                Отметьте, чем готовите
              </button>
            )}
          </div>
          <Button size="lg" onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <ButtonArt name="planner" />} Составить меню
          </Button>
        </div>
      </div>
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="font-medium tabular">{v}</dd>
    </div>
  );
}

export default function PlannerPage() {
  return <WithCatalog>{(index) => <PlannerForm index={index} />}</WithCatalog>;
}
