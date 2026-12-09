"use client";

import { Palette } from "lucide-react";
import * as React from "react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label, SwitchRow } from "@/components/ui/primitives";
import { type Appearance, APPEARANCE_RANGES, accentLightness, isDefaultAppearance } from "@/lib/appearance";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

const COLORS: [string, number][] = [
  ["Томатный", 6],
  ["Свекольный", 342],
  ["Сливовый", 305],
  ["Изумрудный", 152],
  ["Бирюзовый", 185],
  ["Синий", 222],
  ["Оранжевый", 22],
];

const BACKGROUNDS: [string, number, number][] = [
  ["Сливочный", 40, 42],
  ["Молочный", 40, 22],
  ["Мятный", 150, 26],
  ["Небесный", 205, 30],
  ["Лавандовый", 270, 26],
  ["Серый", 0, 0],
  ["Песочный", 32, 36],
];

type SliderKey = keyof typeof APPEARANCE_RANGES;
const SLIDERS: Record<SliderKey, { label: string; unit: string }> = {
  bs: { label: "Насыщенность фона", unit: "%" },
  bt: { label: "Яркость фона", unit: "" },
  bw: { label: "Толщина рамок", unit: " px" },
  bacc: { label: "Цвет рамок: серый — акцентный", unit: "%" },
  sd: { label: "Тень карточек", unit: "%" },
  sb: { label: "Свечение главной кнопки", unit: "%" },
  rp: { label: "Кольцо вокруг главной кнопки", unit: " px" },
  rad: { label: "Скругление углов", unit: " px" },
};

function Slider({ k, value, onChange }: { k: SliderKey; value: number; onChange: (v: number) => void }) {
  const [min, max, step] = APPEARANCE_RANGES[k];
  const id = `ap-${k}`;
  return (
    <div className="mb-3">
      <label htmlFor={id} className="mb-1 flex justify-between text-sm font-medium">
        {SLIDERS[k].label}
        <output className="tabular font-normal text-muted-foreground">
          {value}
          {SLIDERS[k].unit}
        </output>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-7 w-full cursor-pointer accent-primary" />
    </div>
  );
}

const HUE_TRACK = "linear-gradient(90deg, hsl(0 66% 40%), hsl(40 66% 40%), hsl(80 66% 34%), hsl(130 66% 30%), hsl(180 66% 30%), hsl(230 66% 40%), hsl(280 66% 40%), hsl(330 66% 40%), hsl(360 66% 40%))";

function HueSlider({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="mb-4">
      <Label htmlFor={id}>{label}</Label>
      <input id={id} type="range" min={0} max={360} value={value} onChange={(e) => onChange(Number(e.target.value))} className="hue-range mt-2 h-8 w-full cursor-pointer rounded-full" style={{ background: HUE_TRACK }} />
    </div>
  );
}

function Dot({ checked, label, bg, onClick }: { checked: boolean; label: string; bg: string; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={checked} onClick={onClick} className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl p-1 text-xs">
      <span
        className={cn("size-11 rounded-full border-[3px] border-card transition-transform duration-200", checked ? "scale-110 font-medium ring-[2.5px] ring-foreground" : "ring-2 ring-input hover:scale-105")}
        style={{ background: bg }}
      />
      <span className={checked ? "font-medium" : "text-muted-foreground"}>{label}</span>
    </button>
  );
}

type Tab = "c" | "b" | "f";
const TABS: [Tab, string][] = [
  ["c", "Цвет"],
  ["b", "Фон"],
  ["f", "Рамки и тени"],
];

function Editor() {
  const a = useApp((s) => s.appearance);
  const set = useApp((s) => s.setAppearance);
  const [tab, setTab] = React.useState<Tab>("c");
  const patch = (p: Partial<Appearance>) => set(p);
  return (
    <div>
      <div role="tablist" aria-label="Что настроить" className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            id={`ap-tab-${k}`}
            aria-selected={tab === k}
            aria-controls={`ap-panel-${k}`}
            onClick={() => setTab(k)}
            className={cn("flex-1 cursor-pointer rounded-lg px-2 py-2 text-sm font-medium transition-colors", tab === k ? "bg-card text-brand ring-1 ring-primary/40" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "c" && (
        <div role="tabpanel" id="ap-panel-c" aria-labelledby="ap-tab-c">
          <div role="radiogroup" aria-label="Готовые цвета" className="mb-3 grid grid-cols-3 gap-y-2">
            {COLORS.map(([name, h]) => (
              <Dot key={h} checked={a.h === h} label={name} bg={`hsl(${h} 66% ${accentLightness(h)}%)`} onClick={() => patch({ h })} />
            ))}
          </div>
          <HueSlider id="ap-hue" label="Свой оттенок" value={a.h} onChange={(h) => patch({ h })} />
        </div>
      )}

      {tab === "b" && (
        <div role="tabpanel" id="ap-panel-b" aria-labelledby="ap-tab-b">
          <SwitchRow id="ap-link" label="Фон в цвет акцента" hint="Выключите, чтобы красить фон отдельно" checked={a.link} onCheckedChange={(link) => patch({ link, bh: link ? a.bh : a.link ? a.h : a.bh })} />
          <div role="radiogroup" aria-label="Готовые фоны" className="mb-3 grid grid-cols-3 gap-y-2">
            {BACKGROUNDS.map(([name, bh, bs]) => (
              <Dot key={name} checked={!a.link && a.bh === bh && a.bs === bs} label={name} bg={`hsl(${bh} ${bs}% 93%)`} onClick={() => patch({ link: false, bh, bs })} />
            ))}
          </div>
          <HueSlider id="ap-bh" label="Оттенок фона" value={a.link ? a.h : a.bh} onChange={(bh) => patch({ link: false, bh })} />
          <Slider k="bs" value={a.bs} onChange={(bs) => patch({ bs })} />
          <Slider k="bt" value={a.bt} onChange={(bt) => patch({ bt })} />
        </div>
      )}

      {tab === "f" && (
        <div role="tabpanel" id="ap-panel-f" aria-labelledby="ap-tab-f">
          <div className="mb-3 grid grid-cols-2 gap-2" aria-hidden>
            <div className="grid h-11 place-items-center rounded-2xl border border-border bg-card text-xs text-muted-foreground shadow-sm">рамка и тень</div>
            <div className="grid h-11 place-items-center rounded-2xl border border-border bg-card text-xs text-muted-foreground">карточка</div>
          </div>
          {(["bw", "bacc", "sd", "sb", "rp", "rad"] as SliderKey[]).map((k) => (
            <Slider key={k} k={k} value={a[k]} onChange={(v) => patch({ [k]: v })} />
          ))}
        </div>
      )}

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">Оформление запоминается на этом устройстве и в профиле.</p>
        <Button type="button" variant="outline" size="sm" disabled={isDefaultAppearance(a)} onClick={() => set(null)}>
          Сбросить всё
        </Button>
      </div>
    </div>
  );
}

/** Кнопка «Оформление» в шапке: открывает окно выбора цвета, фона, рамок и теней. */
export function AppearanceButton({ className }: { className?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Оформление: цвет и фон сайта"
          title="Оформление"
          className={cn("press inline-flex min-h-11 min-w-10 cursor-pointer items-center justify-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-muted", className)}
        >
          <Palette className="size-5" />
        </button>
      </DialogTrigger>
      <DialogContent preview title="Оформление" description="Цвет, фон, рамки и тени. Изменения видны сразу.">
        <Editor />
      </DialogContent>
    </Dialog>
  );
}

