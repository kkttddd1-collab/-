"use client";

import { Ban, ChevronDown, Heart, Search } from "lucide-react";
import * as React from "react";
import { Input } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import type { FoodPreference, PlannerSettings, PrefCategory, Product } from "@/domain/types";
import { PREF_CATEGORY_EMOJI, PREF_CATEGORY_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { TagInput } from "./tag-input";

const ORDER: PrefCategory[] = ["meat", "poultry", "fish", "seafood", "vegetables", "fruits", "grains", "pasta", "dairy", "eggs", "bread", "cheese", "nuts", "other"];

function PrefToggle({ value, onChange, name }: { value: FoodPreference; onChange: (v: FoodPreference) => void; name: string }) {
  const opts: { v: FoodPreference; label: string; icon?: React.ReactNode; cls: string }[] = [
    { v: "like", label: "Люблю", icon: <Heart className="size-3.5" />, cls: "bg-primary text-primary-foreground" },
    { v: "neutral", label: "Нейтрально", cls: "bg-card text-foreground shadow-sm" },
    { v: "exclude", label: "Исключить", icon: <Ban className="size-3.5" />, cls: "bg-danger text-white" },
  ];
  return (
    <div role="radiogroup" aria-label={name} className="flex shrink-0 rounded-lg bg-muted p-0.5">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          title={o.label}
          onClick={() => onChange(o.v)}
          className={cn(
            "flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
            value === o.v ? o.cls : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.icon}
          <span className={cn(o.icon && "sr-only sm:not-sr-only")}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Любимые / нейтральные / исключённые продукты по категориям + ручной ввод. */
export function PreferencesEditor({
  settings,
  onChange,
  index,
}: {
  settings: PlannerSettings;
  onChange: (patch: Partial<PlannerSettings>) => void;
  index: CatalogIndex;
}) {
  const [open, setOpen] = React.useState<PrefCategory | null>(null);
  const [q, setQ] = React.useState("");
  const byCat = React.useMemo(() => {
    const m = new Map<PrefCategory, Product[]>();
    for (const p of index.products.values()) {
      const list = m.get(p.category) ?? [];
      list.push(p);
      m.set(p.category, list);
    }
    for (const list of m.values()) list.sort((a, b) => a.name.localeCompare(b.name, "ru"));
    return m;
  }, [index]);

  const setPref = (id: string, v: FoodPreference) => {
    const next = { ...settings.preferences };
    if (v === "neutral") delete next[id];
    else next[id] = v;
    onChange({ preferences: next });
  };
  const setCategory = (cat: PrefCategory, v: FoodPreference) => {
    const next = { ...settings.preferences };
    for (const p of byCat.get(cat) ?? []) {
      if (v === "neutral") delete next[p.id];
      else next[p.id] = v;
    }
    onChange({ preferences: next });
  };

  const query = q.trim().toLowerCase();
  const filtered = query ? [...index.products.values()].filter((p) => p.name.toLowerCase().includes(query)) : null;

  const row = (p: Product) => (
    <li key={p.id} className="flex items-center justify-between gap-3 py-2">
      <span className="min-w-0 text-sm">{p.name}</span>
      <PrefToggle name={p.name} value={settings.preferences[p.id] ?? "neutral"} onChange={(v) => setPref(p.id, v)} />
    </li>
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти продукт" className="pl-9" aria-label="Поиск продукта" />
      </div>

      {filtered ? (
        filtered.length ? (
          <ul className="divide-y">{filtered.map(row)}</ul>
        ) : (
          <p className="text-sm text-muted-foreground">Ничего не найдено — добавьте продукт вручную ниже.</p>
        )
      ) : (
        <div className="divide-y rounded-xl border">
          {ORDER.filter((c) => byCat.has(c)).map((cat) => {
            const list = byCat.get(cat)!;
            const likes = list.filter((p) => settings.preferences[p.id] === "like").length;
            const excl = list.filter((p) => settings.preferences[p.id] === "exclude").length;
            const isOpen = open === cat;
            return (
              <div key={cat}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 px-3 py-3 text-left cursor-pointer hover:bg-muted/50"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : cat)}
                >
                  <span className="text-xl" aria-hidden>
                    {PREF_CATEGORY_EMOJI[cat]}
                  </span>
                  <span className="flex-1 text-sm font-medium">{PREF_CATEGORY_LABELS[cat]}</span>
                  {likes > 0 && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary">♥ {likes}</span>}
                  {excl > 0 && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs text-danger">✕ {excl}</span>}
                  <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                </button>
                {isOpen && (
                  <div className="px-3 pb-3">
                    <div className="mb-1 flex flex-wrap gap-2 text-xs">
                      <span className="text-muted-foreground">Вся категория:</span>
                      <button type="button" className="text-primary hover:underline cursor-pointer" onClick={() => setCategory(cat, "like")}>
                        люблю
                      </button>
                      <button type="button" className="hover:underline cursor-pointer" onClick={() => setCategory(cat, "neutral")}>
                        нейтрально
                      </button>
                      <button type="button" className="text-danger hover:underline cursor-pointer" onClick={() => setCategory(cat, "exclude")}>
                        исключить
                      </button>
                    </div>
                    <ul className="divide-y">{list.map(row)}</ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="custom-likes" className="text-sm font-medium">
            Любимые продукты (вручную)
          </label>
          <p className="mb-2 text-xs text-muted-foreground">Например: «гречка», «тыква». Блюда с ними будут появляться чаще.</p>
          <TagInput id="custom-likes" values={settings.customLikes} onChange={(v) => onChange({ customLikes: v })} placeholder="Название продукта" tone="primary" />
        </div>
        <div>
          <label htmlFor="custom-excludes" className="text-sm font-medium">
            Не использовать (вручную)
          </label>
          <p className="mb-2 text-xs text-muted-foreground">Например: «лук», «печень». Такие продукты не попадут в меню.</p>
          <TagInput id="custom-excludes" values={settings.customExcludes} onChange={(v) => onChange({ customExcludes: v })} placeholder="Название продукта" tone="danger" />
        </div>
      </div>
    </div>
  );
}
