"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldError, Input, Label, Select } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import type { StorePrice } from "@/domain/types";
import { fileToLogoDataUrl } from "@/lib/image-resize";
import { randomId } from "@/lib/utils";
import { useApp } from "@/store/app-store";

const COLORS = ["#2563eb", "#7c3aed", "#0891b2", "#db2777", "#ea580c", "#16a34a", "#475569"];

/** Добавление собственного магазина. Цены можно скопировать из другого магазина как основу и затем поправить. */
export function AddStoreDialog({ open, onOpenChange, index }: { open: boolean; onOpenChange: (o: boolean) => void; index: CatalogIndex }) {
  const addStore = useApp((s) => s.addStore);
  const setStoreLogo = useApp((s) => s.setStoreLogo);
  const [logo, setLogo] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState(COLORS[0]);
  const [copyFrom, setCopyFrom] = React.useState("pyaterochka");
  const [factor, setFactor] = React.useState("100");
  const [error, setError] = React.useState<string>();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) return setError("Введите название магазина");
    if (index.catalog.stores.some((s) => s.name.toLowerCase() === n.toLowerCase())) return setError("Магазин с таким названием уже есть");
    const f = Number(factor) / 100;
    if (copyFrom && (!Number.isFinite(f) || f < 0.3 || f > 3)) return setError("Коэффициент — от 30 до 300%");
    const id = randomId("custom").toLowerCase().replace(/[^a-z0-9_]/g, "");
    const today = new Date().toISOString().slice(0, 10);
    const prices: StorePrice[] = copyFrom
      ? index.catalog.prices
          .filter((p) => p.storeId === copyFrom)
          .map((p) => ({ storeId: id, packageId: p.packageId, price: Math.round(p.price * f * 10) / 10, source: "manual" as const, updatedAt: today }))
      : [];
    addStore({ id, name: n.slice(0, 80), color, custom: true, note: copyFrom ? "Цены скопированы и доступны для правки" : "Цены вводятся вручную" }, prices);
    if (logo) setStoreLogo(id, logo);
    toast.success(`Магазин «${n}» добавлен${prices.length ? `, ${prices.length} цен можно отредактировать` : ""}`);
    setName("");
    setLogo(null);
    setError(undefined);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Добавить магазин" description="Например, рынок у дома или другая сеть. Цены — ваши, вводятся вручную.">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="s-name">Название</Label>
            <Input id="s-name" className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="Например: Лента" maxLength={80} aria-invalid={!!error} autoFocus />
          </div>
          <div>
            <Label htmlFor="s-logo">Логотип (по желанию)</Label>
            <div className="mt-1.5 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logo ? <img src={logo} alt="" className="size-11 rounded-xl bg-white object-contain ring-1 ring-black/10" /> : <span className="grid size-11 place-items-center rounded-xl text-lg font-medium text-white" style={{ background: color }}>{name.trim()[0]?.toUpperCase() ?? "?"}</span>}
              <input
                id="s-logo"
                type="file"
                accept="image/*"
                className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    setLogo(await fileToLogoDataUrl(f));
                  } catch (err) {
                    toast.error((err as Error).message);
                  }
                }}
              />
            </div>
          </div>
          <div>
            <Label>Цвет</Label>
            <div className="mt-1.5 flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Цвет ${c}`}
                  aria-pressed={c === color}
                  onClick={() => setColor(c)}
                  className="size-8 rounded-full ring-offset-2 ring-offset-card cursor-pointer aria-pressed:ring-2 aria-pressed:ring-foreground"
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <div>
              <Label htmlFor="s-copy">Начальные цены</Label>
              <Select id="s-copy" className="mt-1.5" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
                {index.catalog.stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    Скопировать из «{s.name}»
                  </option>
                ))}
                <option value="">Без цен — введу сам</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="s-factor">Уровень, %</Label>
              <Input id="s-factor" className="mt-1.5" inputMode="numeric" value={factor} onChange={(e) => setFactor(e.target.value.replace(/\D/g, ""))} disabled={!copyFrom} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Например, 110% — магазин в среднем на 10% дороже выбранного. Каждую цену потом можно поправить.</p>
          <FieldError>{error}</FieldError>
          <Button type="submit" className="w-full">
            Добавить магазин
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
