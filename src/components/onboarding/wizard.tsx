"use client";

import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { useCatalog } from "@/components/providers/catalog-provider";
import { Button } from "@/components/ui/button";
import { Chip, Segmented, Stepper } from "@/components/ui/primitives";
import { generatePlan } from "@/domain/generator";
import { effectiveBudget } from "@/domain/scaling";
import type { Allergen, CookMethod, PlannerSettings } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import { ALLERGEN_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Чем человек готовит → какие способы приготовления включить. */
const KITCHEN: { id: string; label: string; methods: CookMethod[] }[] = [
  { id: "stove", label: "Плита", methods: ["pan", "boil", "stew"] },
  { id: "oven", label: "Духовка", methods: ["oven"] },
  { id: "multi", label: "Мультиварка", methods: ["multicooker"] },
  { id: "air", label: "Аэрогриль", methods: ["airfryer"] },
  { id: "grill", label: "Гриль", methods: ["grill"] },
  { id: "cold", label: "Холодные блюда без готовки", methods: ["raw"] },
];

const COMMON_ALLERGENS: Allergen[] = ["milk", "gluten", "eggs", "nuts", "peanuts", "fish", "shellfish", "soy"];
const BUDGETS = [3000, 5000, 8000, 12000];

/**
 * Мастер первого знакомства: 4 коротких шага (люди → бюджет → кухня → ограничения) и готовое меню на неделю.
 * Остальные настройки остаются значениями по умолчанию, их можно уточнить в «Составить меню».
 */
export function OnboardingWizard({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const { index } = useCatalog();
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const setPlan = useApp((s) => s.setPlan);

  const [step, setStep] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [kitchen, setKitchen] = React.useState<string[]>(["stove"]);
  const [allergens, setAllergens] = React.useState<Allergen[]>(settings.allergens);
  const [vegetarian, setVegetarian] = React.useState(settings.diet.vegetarian);
  const [budgetText, setBudgetText] = React.useState(String(settings.budget));

  const budget = Number(budgetText) || 0;
  const people = settings.adults + settings.children;
  const steps = ["Кто ест", "Бюджет", "Кухня", "Ограничения"];
  const toggle = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);

  const canNext = step === 0 ? people >= 1 : step === 1 ? budget >= 100 : step === 2 ? kitchen.length > 0 : true;

  const finish = () => {
    if (!index) return toast.error("Каталог ещё загружается, попробуйте через секунду");
    setBusy(true);
    setTimeout(() => {
      try {
        const methods = Array.from(new Set(KITCHEN.filter((k) => kitchen.includes(k.id)).flatMap((k) => k.methods)));
        const patch: Partial<PlannerSettings> = {
          budget,
          methods,
          allergens,
          diet: { ...settings.diet, vegetarian },
          days: 7,
          mode: "balanced",
          meals: { breakfast: true, lunch: true, dinner: true, snack: false },
        };
        setSettings(patch);
        const next = { ...useApp.getState().settings, ...patch };
        const stores = next.storeIds.filter((id) => index.catalog.stores.some((s) => s.id === id));
        const st = useApp.getState();
        const plan = generatePlan({ ...next, storeIds: stores }, index, { favorites: st.favorites, pantry: st.pantry, seed: Date.now() });
        if (!plan.days.some((d) => d.entries.length)) {
          toast.error("Не нашлось подходящих блюд. Уточните ограничения в разделе «Составить меню».");
          setBusy(false);
          return;
        }
        setPlan(plan);
        onDone();
        toast.success("Меню на неделю готово!");
        router.push("/menu");
      } catch (e) {
        console.error(e);
        toast.error("Не удалось составить меню. Попробуйте ещё раз.");
        setBusy(false);
      }
    }, 30);
  };

  return (
    <section className="rounded-3xl border bg-card p-5 sm:p-7" aria-labelledby="wizard-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="wizard-title" className="text-xl font-bold tracking-tight">
            Составим меню за минуту
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">4 вопроса — и готово меню на неделю со списком покупок.</p>
        </div>
        <button type="button" onClick={onDone} className="shrink-0 text-sm text-muted-foreground hover:text-foreground cursor-pointer">
          Пропустить
        </button>
      </div>

      <ol className="mt-4 flex gap-1.5" aria-label="Шаги">
        {steps.map((s, i) => (
          <li key={s} className="flex-1" aria-current={i === step ? "step" : undefined}>
            <div className={cn("h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-muted")} />
            <span className={cn("mt-1 block truncate text-[11px]", i === step ? "font-semibold text-primary" : "text-muted-foreground")}>{s}</span>
          </li>
        ))}
      </ol>

      <div className="mt-5 min-h-44">
        {step === 0 && (
          <div className="space-y-4">
            <p className="font-medium">Сколько человек будет есть?</p>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">Взрослые</span>
              <Stepper label="Взрослые" value={settings.adults} onChange={(v) => setSettings({ adults: v })} min={0} max={12} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">Дети</span>
              <Stepper label="Дети" value={settings.children} onChange={(v) => setSettings({ children: v })} min={0} max={12} />
            </div>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <p className="font-medium">Сколько готовы потратить на продукты за неделю?</p>
            <div className="flex flex-wrap gap-2">
              {BUDGETS.map((b) => (
                <Chip key={b} selected={budget === b} onClick={() => setBudgetText(String(b))}>
                  {formatMoney(b)}
                </Chip>
              ))}
            </div>
            <div className="relative">
              <input
                aria-label="Бюджет в рублях"
                inputMode="numeric"
                value={budgetText}
                onChange={(e) => setBudgetText(e.target.value.replace(/\D/g, "").slice(0, 7))}
                className="h-12 w-full rounded-xl border border-input bg-card px-3 pr-10 text-lg font-semibold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">₽</span>
            </div>
            <Segmented
              ariaLabel="Бюджет указан"
              value={settings.budgetScope}
              onChange={(v) => setSettings({ budgetScope: v })}
              options={[
                { value: "family", label: "на всю семью" },
                { value: "person", label: "на человека" },
              ]}
            />
            {budget >= 100 && (
              <p className="text-xs text-muted-foreground">
                Итого на неделю: <b>{formatMoney(effectiveBudget({ ...settings, budget }))}</b>
              </p>
            )}
          </div>
        )}
        {step === 2 && (
          <div className="space-y-3">
            <p className="font-medium">Чем вы готовите?</p>
            <p className="text-sm text-muted-foreground">Меню подберётся только из блюд, которые можно сделать так.</p>
            <div className="flex flex-wrap gap-2">
              {KITCHEN.map((k) => (
                <Chip key={k.id} selected={kitchen.includes(k.id)} onClick={() => setKitchen(toggle(kitchen, k.id))}>
                  {k.label}
                </Chip>
              ))}
            </div>
            {kitchen.length === 0 && <p className="text-xs text-danger">Выберите хотя бы один способ.</p>}
          </div>
        )}
        {step === 3 && (
          <div className="space-y-3">
            <p className="font-medium">Есть аллергии или ограничения?</p>
            <p className="text-sm text-muted-foreground">Блюда с этими продуктами в меню не попадут. Если ничего нет, просто нажмите «Составить меню».</p>
            <div className="flex flex-wrap gap-2">
              {COMMON_ALLERGENS.map((a) => (
                <Chip key={a} tone="danger" selected={allergens.includes(a)} onClick={() => setAllergens(toggle(allergens, a))}>
                  {ALLERGEN_LABELS[a]}
                </Chip>
              ))}
              <Chip selected={vegetarian} onClick={() => setVegetarian((v) => !v)}>
                Вегетарианское
              </Chip>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || busy}>
          <ArrowLeft /> Назад
        </Button>
        {step < steps.length - 1 ? (
          <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext}>
            Далее <ArrowRight />
          </Button>
        ) : (
          <Button size="lg" onClick={finish} disabled={busy || !index}>
            {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Составить меню
          </Button>
        )}
      </div>
      {step === steps.length - 1 && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Check className="size-3.5" /> Остальное (любимые продукты, время готовки, магазины) можно уточнить позже в разделе «Составить меню».
        </p>
      )}
    </section>
  );
}
