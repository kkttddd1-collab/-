"use client";

import { Plus, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Segmented, Stepper } from "@/components/ui/primitives";
import { randomId } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Состав семьи с индивидуальными порциями; применяется к настройкам планировщика. */
export function FamilyEditor() {
  const family = useApp((s) => s.family);
  const setFamily = useApp((s) => s.setFamily);
  const setSettings = useApp((s) => s.setSettings);
  const [name, setName] = React.useState("");

  const update = (id: string, patch: Partial<(typeof family)[number]>) => setFamily(family.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const apply = () => {
    const adults = family.filter((m) => !m.isChild);
    const kids = family.filter((m) => m.isChild);
    const avg = (l: typeof family, d: number) => (l.length ? Math.round((l.reduce((s, m) => s + m.portion, 0) / l.length) * 10) / 10 : d);
    setSettings({ adults: adults.length, children: kids.length, adultPortion: avg(adults, 1), childPortion: avg(kids, 0.6) });
    toast.success("Состав семьи применён к планировщику");
  };

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {family.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
            <Input aria-label="Имя" value={m.name} onChange={(e) => update(m.id, { name: e.target.value.slice(0, 80) })} className="h-9 min-w-28 flex-1" />
            <Segmented
              ariaLabel="Возраст"
              className="w-44"
              value={m.isChild ? "child" : "adult"}
              onChange={(v) => update(m.id, { isChild: v === "child", portion: v === "child" ? 0.6 : 1 })}
              options={[
                { value: "adult", label: "Взрослый" },
                { value: "child", label: "Ребёнок" },
              ]}
            />
            <Stepper label={`Порция: ${m.name}`} value={m.portion} min={0.2} max={2} step={0.1} format={(v) => `×${v.toLocaleString("ru-RU")}`} onChange={(v) => update(m.id, { portion: v })} />
            <Button size="icon-sm" variant="ghost" aria-label={`Удалить ${m.name}`} onClick={() => setFamily(family.filter((x) => x.id !== m.id))}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          if (n.length < 1) return;
          setFamily([...family, { id: randomId("m"), name: n.slice(0, 80), isChild: false, portion: 1 }]);
          setName("");
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя члена семьи" aria-label="Имя члена семьи" maxLength={80} />
        <Button type="submit" variant="outline" disabled={!name.trim()}>
          <Plus /> Добавить
        </Button>
      </form>
      {family.length > 0 && (
        <Button onClick={apply} variant="soft">
          Применить к планировщику
        </Button>
      )}
    </div>
  );
}
