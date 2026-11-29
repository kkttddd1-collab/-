"use client";

import { Clock, Coins, Flame, Leaf, ShieldAlert, Store as StoreIcon, Users, Utensils, Zap } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { StoreMark } from "@/components/store-mark";
import { Card } from "@/components/ui/card-section";
import { Chip, FieldError, Input, Label, Segmented, Select, Stepper, SwitchRow } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import { familyServings } from "@/domain/scaling";
import type { Allergen, CookMethod, Equipment, MealType, PlannerSettings } from "@/domain/types";
import { ALLERGEN_LABELS, DIET_LABELS, EQUIPMENT_LABELS, MEAL_LABELS, METHOD_LABELS, MODE_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { TagInput } from "./tag-input";

export type Errors = Partial<Record<string, string>>;

interface SectionProps {
  s: PlannerSettings;
  set: (patch: Partial<PlannerSettings>) => void;
  errors: Errors;
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function BudgetSection({ s, set, errors }: SectionProps) {
  const [text, setText] = React.useState(String(s.budget));
  React.useEffect(() => setText(String(s.budget)), [s.budget]);
  return (
    <Card icon={<Coins />} title="Бюджет и период" id="budget">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="budget-input">Бюджет на закупку</Label>
          <div className="relative mt-1.5">
            <Input
              id="budget-input"
              inputMode="numeric"
              value={text}
              aria-invalid={!!errors.budget}
              onChange={(e) => {
                const v = e.target.value.replace(/[^\d]/g, "").slice(0, 7);
                setText(v);
                set({ budget: v ? Number(v) : 0 });
              }}
              className="pr-10 text-lg font-semibold"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">₽</span>
          </div>
          <FieldError>{errors.budget}</FieldError>
          <p className="mt-1 text-xs text-muted-foreground">Валюта: российский рубль</p>
        </div>
        <div>
          <Label>Бюджет указан</Label>
          <Segmented
            className="mt-1.5"
            ariaLabel="Бюджет указан"
            value={s.budgetScope}
            onChange={(v) => set({ budgetScope: v })}
            options={[
              { value: "family", label: "на всю семью" },
              { value: "person", label: "на человека" },
            ]}
          />
        </div>
      </div>
      <div className="mt-4">
        <Label>Период планирования</Label>
        <Segmented
          className="mt-1.5"
          ariaLabel="Период"
          value={s.days}
          onChange={(v) => set({ days: v })}
          options={[
            { value: 1, label: "1 день" },
            { value: 3, label: "3 дня" },
            { value: 7, label: "Неделя" },
            { value: 14, label: "2 недели" },
          ]}
        />
      </div>
    </Card>
  );
}

export function PeopleSection({ s, set, errors }: SectionProps) {
  const portion = (v: number) => `×${v.toLocaleString("ru-RU")}`;
  return (
    <Card icon={<Users />} title="Кто будет есть" id="people">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Взрослые</div>
            <div className="text-xs text-muted-foreground">порция {portion(s.adultPortion)}</div>
          </div>
          <Stepper label="Взрослые" value={s.adults} onChange={(v) => set({ adults: v })} min={0} max={12} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Дети</div>
            <div className="text-xs text-muted-foreground">порция {portion(s.childPortion)}</div>
          </div>
          <Stepper label="Дети" value={s.children} onChange={(v) => set({ children: v })} min={0} max={12} />
        </div>
      </div>
      <FieldError>{errors.adults}</FieldError>
      <details className="mt-4 group">
        <summary className="cursor-pointer text-sm font-medium text-primary">Настроить размер порций</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Порция взрослого</span>
            <Stepper label="Порция взрослого" value={s.adultPortion} step={0.1} min={0.5} max={2} format={portion} onChange={(v) => set({ adultPortion: v })} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Порция ребёнка</span>
            <Stepper label="Порция ребёнка" value={s.childPortion} step={0.1} min={0.2} max={1.5} format={portion} onChange={(v) => set({ childPortion: v })} />
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Состав семьи с индивидуальными порциями можно сохранить в профиле.</p>
      </details>
      <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-sm">
        Итого: <b>{familyServings(s).toLocaleString("ru-RU")}</b> стандартных порций на каждый приём пищи
      </p>
    </Card>
  );
}

export function StoresSection({ s, set, errors, index }: SectionProps & { index: CatalogIndex }) {
  const stores = index.catalog.stores;
  const selected = s.storeIds.filter((id) => stores.some((st) => st.id === id));
  return (
    <Card
      icon={<StoreIcon />}
      title="Магазины"
      id="stores"
      action={
        <Link href="/stores" className="text-sm font-medium text-primary hover:underline">
          Каталог и цены
        </Link>
      }
    >
      <div className="flex flex-wrap gap-2">
        {stores.map((st) => (
          <Chip key={st.id} selected={selected.includes(st.id)} onClick={() => set({ storeIds: toggle(selected, st.id) })}>
            <StoreMark store={st} size="xs" />
            {st.name}
          </Chip>
        ))}
      </div>
      <FieldError>{errors.storeIds}</FieldError>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Как покупать</Label>
          <Segmented
            className="mt-1.5"
            ariaLabel="Стратегия покупок"
            value={s.shoppingStrategy}
            onChange={(v) => set({ shoppingStrategy: v })}
            options={[
              { value: "single", label: "В одном магазине" },
              { value: "split", label: "Где дешевле" },
            ]}
          />
        </div>
        <div>
          <Label htmlFor="priority">Приоритетный магазин</Label>
          <Select
            id="priority"
            className="mt-1.5"
            value={s.priorityStoreId ?? ""}
            onChange={(e) => set({ priorityStoreId: e.target.value || undefined })}
            disabled={s.shoppingStrategy === "split"}
          >
            <option value="">Автоматически — самый выгодный</option>
            {stores
              .filter((st) => selected.includes(st.id))
              .map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
          </Select>
        </div>
      </div>
    </Card>
  );
}

export function ModeSection({ s, set }: SectionProps) {
  const icons = { economy: <Coins />, balanced: <Leaf />, quick: <Zap /> };
  return (
    <Card icon={<Flame />} title="Режим подбора" id="mode">
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Режим">
        {(Object.keys(MODE_LABELS) as (keyof typeof MODE_LABELS)[]).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={s.mode === m}
            onClick={() => set({ mode: m })}
            className={cn(
              "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer",
              s.mode === m ? "border-primary bg-primary-soft" : "hover:bg-muted",
            )}
          >
            <span className={cn("mt-0.5 [&_svg]:size-5", s.mode === m ? "text-primary" : "text-muted-foreground")}>{icons[m]}</span>
            <span>
              <span className="block text-sm font-semibold">{MODE_LABELS[m].title}</span>
              <span className="block text-xs text-muted-foreground">{MODE_LABELS[m].text}</span>
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

export function MealsSection({ s, set, errors }: SectionProps) {
  return (
    <Card icon={<Utensils />} title="Приёмы пищи" id="meals">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
          <Chip key={m} selected={s.meals[m]} onClick={() => set({ meals: { ...s.meals, [m]: !s.meals[m] } })}>
            {MEAL_LABELS[m]}
          </Chip>
        ))}
      </div>
      <FieldError>{errors.meals}</FieldError>
      <div className="mt-3 border-t pt-2">
        <SwitchRow
          id="use-pantry"
          label="Учитывать продукты, которые есть дома"
          hint="Запасы указываются в профиле — их не придётся покупать"
          checked={s.usePantry}
          onCheckedChange={(v) => set({ usePantry: v })}
        />
      </div>
    </Card>
  );
}

export function RestrictionsSection({ s, set }: SectionProps) {
  return (
    <Card icon={<ShieldAlert />} title="Ограничения и аллергии" id="restrictions">
      <div className="grid gap-x-6 sm:grid-cols-2">
        {(Object.keys(DIET_LABELS) as (keyof typeof DIET_LABELS)[]).map((k) => (
          <SwitchRow key={k} id={`diet-${k}`} label={DIET_LABELS[k]} checked={s.diet[k]} onCheckedChange={(v) => set({ diet: { ...s.diet, [k]: v } })} />
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-danger/30 bg-danger-soft/50 p-3">
        <div className="text-sm font-semibold text-danger">Аллергии и непереносимость</div>
        <p className="mb-2 text-xs text-muted-foreground">
          Самый высокий приоритет: блюда с этими продуктами не попадут в меню, даже если продукт отмечен как любимый.
        </p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ALLERGEN_LABELS) as Allergen[]).map((a) => (
            <Chip key={a} tone="danger" selected={s.allergens.includes(a)} onClick={() => set({ allergens: toggle(s.allergens, a) })}>
              {ALLERGEN_LABELS[a]}
            </Chip>
          ))}
        </div>
        <div className="mt-3">
          <label htmlFor="custom-allergies" className="text-sm font-medium">
            Другие аллергены
          </label>
          <div className="mt-1.5">
            <TagInput id="custom-allergies" values={s.customAllergies} onChange={(v) => set({ customAllergies: v })} placeholder="Например: киви, мёд" tone="danger" />
          </div>
        </div>
      </div>
    </Card>
  );
}

export function CookingSection({ s, set, errors }: SectionProps) {
  return (
    <Card icon={<Clock />} title="Готовка" id="cooking">
      <Label>Чем вы готовите</Label>
      <p className="text-xs text-muted-foreground">Отметьте доступные способы — меню подберётся только из них.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(Object.keys(METHOD_LABELS) as CookMethod[]).map((m) => (
          <Chip key={m} selected={s.methods.includes(m)} onClick={() => set({ methods: toggle(s.methods, m) })}>
            {METHOD_LABELS[m]}
          </Chip>
        ))}
      </div>
      <FieldError>{errors.methods}</FieldError>
      <Label className="mt-4 block">Кухонная техника</Label>
      <p className="text-xs text-muted-foreground">Блюда, для которых нужна неотмеченная техника, в меню не попадут.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(Object.keys(EQUIPMENT_LABELS) as Equipment[]).map((m) => (
          <Chip key={m} selected={s.equipment.includes(m)} onClick={() => set({ equipment: toggle(s.equipment, m) })}>
            {EQUIPMENT_LABELS[m]}
          </Chip>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Мультиварка и аэрогриль выбираются в способах приготовления.</p>
      <Label className="mt-4 block">Время на одно блюдо</Label>
      <Segmented
        className="mt-1.5"
        ariaLabel="Время приготовления"
        value={s.maxTime}
        onChange={(v) => set({ maxTime: v })}
        options={[
          { value: 15, label: "до 15 мин" },
          { value: 30, label: "до 30" },
          { value: 45, label: "до 45" },
          { value: 60, label: "до 60" },
          { value: null, label: "неважно" },
        ]}
      />
      <div className="mt-2">
        <SwitchRow id="min-time" label="Минимум времени на готовку" hint="Предпочитать самые быстрые блюда" checked={s.minimizeTime} onCheckedChange={(v) => set({ minimizeTime: v })} />
      </div>
    </Card>
  );
}
