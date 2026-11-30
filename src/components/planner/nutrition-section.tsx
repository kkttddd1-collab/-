"use client";

import { Target } from "lucide-react";
import * as React from "react";
import { Card } from "@/components/ui/card-section";
import { Input, Label, Segmented, SwitchRow } from "@/components/ui/primitives";
import { calcGoal, portionFor, type GoalInput } from "@/domain/nutrition-goal";
import type { NutritionGoal, PlannerSettings } from "@/domain/types";

const DEFAULT_INPUT: GoalInput = { sex: "f", age: 30, heightCm: 165, weightKg: 62, activity: "light", goal: "maintain", style: "balanced" };

function NumberField({ id, label, value, onChange, unit, min, max }: { id: string; label: string; value: number; onChange: (v: number) => void; unit: string; min: number; max: number }) {
  const [text, setText] = React.useState(String(value));
  React.useEffect(() => setText(String(value)), [value]);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1.5">
        <Input
          id={id}
          inputMode="numeric"
          value={text}
          aria-invalid={Number(text) < min || Number(text) > max}
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d]/g, "").slice(0, 3);
            setText(t);
            const n = Number(t);
            if (n >= min && n <= max) onChange(n);
          }}
          className="pr-10"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}

/** «Цель по питанию»: норма калорий и белка, размер порции и стиль питания (влияет на подбор блюд). */
export function NutritionSection({ s, set }: { s: PlannerSettings; set: (patch: Partial<PlannerSettings>) => void }) {
  const goal = s.nutrition ?? null;
  const input: GoalInput = goal ?? DEFAULT_INPUT;

  const apply = (patch: Partial<GoalInput>) => {
    const next = { ...input, ...patch };
    const r = calcGoal(next);
    const full: NutritionGoal = { ...next, kcal: r.kcal, proteinG: r.proteinG };
    // Размер порции взрослого подстраиваем под норму калорий: блюда каталога рассчитаны на ~1500 ккал в день.
    set({ nutrition: full, adultPortion: portionFor(r.kcal) });
  };
  const result = goal ? calcGoal(goal) : null;

  return (
    <Card icon={<Target />} title="Цель по питанию" id="nutrition">
      <SwitchRow
        id="nutrition-on"
        label="Подобрать меню под мою норму"
        hint="Посчитаем калории и белок и подгоним размер порции"
        checked={!!goal}
        onCheckedChange={(on) => (on ? apply({}) : set({ nutrition: null }))}
      />
      {goal && (
        <div className="mt-3 space-y-4">
          <div>
            <Label>Пол</Label>
            <Segmented
              className="mt-1.5"
              ariaLabel="Пол"
              value={goal.sex}
              onChange={(v) => apply({ sex: v })}
              options={[
                { value: "f", label: "Женский" },
                { value: "m", label: "Мужской" },
              ]}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <NumberField id="n-age" label="Возраст" value={goal.age} onChange={(v) => apply({ age: v })} unit="лет" min={10} max={100} />
            <NumberField id="n-height" label="Рост" value={goal.heightCm} onChange={(v) => apply({ heightCm: v })} unit="см" min={100} max={230} />
            <NumberField id="n-weight" label="Вес" value={goal.weightKg} onChange={(v) => apply({ weightKg: v })} unit="кг" min={30} max={250} />
          </div>
          <div>
            <Label>Активность</Label>
            <Segmented
              className="mt-1.5"
              ariaLabel="Активность"
              value={goal.activity}
              onChange={(v) => apply({ activity: v })}
              options={[
                { value: "low", label: "Сидячая" },
                { value: "light", label: "Лёгкая" },
                { value: "moderate", label: "Средняя" },
                { value: "high", label: "Высокая" },
              ]}
            />
          </div>
          <div>
            <Label>Цель</Label>
            <Segmented
              className="mt-1.5"
              ariaLabel="Цель"
              value={goal.goal}
              onChange={(v) => apply({ goal: v })}
              options={[
                { value: "lose", label: "Снизить вес" },
                { value: "maintain", label: "Держать вес" },
                { value: "gain", label: "Набрать" },
              ]}
            />
          </div>
          <div>
            <Label>Стиль питания</Label>
            <Segmented
              className="mt-1.5"
              ariaLabel="Стиль питания"
              value={goal.style}
              onChange={(v) => apply({ style: v })}
              options={[
                { value: "balanced", label: "Сбалансир." },
                { value: "highProtein", label: "Больше белка" },
                { value: "lowCarb", label: "Меньше углеводов" },
              ]}
            />
          </div>
          {result && (
            <div className="rounded-xl bg-primary-soft p-3 text-sm" aria-live="polite">
              <div className="font-semibold text-primary">
                Ваша норма: ≈ {goal.kcal} ккал и ≥ {goal.proteinG} г белка в день
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Размер порции взрослого подогнан до ×{s.adultPortion.toLocaleString("ru-RU")}, блюда подбираются под выбранный стиль. Основной обмен — {result.bmr} ккал.
              </p>
              {result.warnings.map((w) => (
                <p key={w} className="mt-1 text-xs text-warning">
                  {w}
                </p>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">Это ориентировочный расчёт, а не медицинская рекомендация. При заболеваниях и беременности подбирайте питание вместе с врачом.</p>
        </div>
      )}
    </Card>
  );
}
