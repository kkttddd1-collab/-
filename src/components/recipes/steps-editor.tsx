"use client";

import { ArrowDown, ArrowUp, Plus, Scissors, Trash2, Wand2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/primitives";
import { normalizeSteps } from "@/lib/recipe-jsonld";
import { condenseSteps, structureSteps } from "@/lib/steps-clean";

/** Редактор пошагового рецепта: каждый шаг — отдельная карточка с номером; можно менять порядок, делить и удалять. */
export function StepsEditor({ steps, onChange }: { steps: string[]; onChange: (steps: string[]) => void }) {
  const set = (i: number, text: string) => onChange(steps.map((s, k) => (k === i ? text : s)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const split = (i: number) => {
    const parts = structureSteps([steps[i]], { maxSentences: 1, maxChars: 400 });
    if (parts.length < 2) return toast("В этом шаге одно предложение — делить нечего");
    onChange([...steps.slice(0, i), ...parts, ...steps.slice(i + 1)]);
  };
  const tidy = () => {
    const cleaned = normalizeSteps(structureSteps(condenseSteps(steps.map((s) => s.trim()).filter(Boolean))));
    onChange(cleaned.length ? cleaned : steps);
    toast.success(`Шаги приведены в порядок: ${cleaned.length}`);
  };

  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {steps.map((text, i) => (
          <li key={i} className="rounded-xl border bg-card p-2">
            <div className="flex gap-2">
            <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary" aria-hidden>
              {i + 1}
            </span>
            <Textarea
              value={text}
              onChange={(e) => set(i, e.target.value)}
              rows={Math.min(6, Math.max(2, Math.ceil(text.length / 38)))}
              aria-label={`Шаг ${i + 1}`}
              className="min-h-0 flex-1 resize-none border-0 bg-transparent px-1 py-1 text-sm shadow-none focus-visible:ring-0"
            />
            </div>
            <div className="mt-1 flex justify-end gap-0.5 border-t pt-1">
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Поднять шаг ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp />
              </Button>
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Опустить шаг ${i + 1}`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown />
              </Button>
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Разделить шаг ${i + 1} на предложения`} title="Разделить на предложения" onClick={() => split(i)}>
                <Scissors />
              </Button>
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Удалить шаг ${i + 1}`} onClick={() => onChange(steps.filter((_, k) => k !== i))}>
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      {steps.length === 0 && <p className="text-sm text-muted-foreground">Шагов пока нет. Добавьте первый шаг.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([...steps, ""])} disabled={steps.length >= 30}>
          <Plus /> Добавить шаг
        </Button>
        <Button type="button" variant="soft" size="sm" onClick={tidy} disabled={!steps.some((s) => s.trim())}>
          <Wand2 /> Привести в порядок
        </Button>
      </div>
    </div>
  );
}
