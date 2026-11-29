"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldError, Input, Label, Select } from "@/components/ui/primitives";
import type { ShopCategory, Store } from "@/domain/types";
import { SHOP_CATEGORY_LABELS, SHOP_CATEGORY_ORDER } from "@/lib/labels";
import { randomId } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Добавление в список любой позиции вручную (бытовая химия, напитки и т.п.). */
export function ManualItemDialog({ open, onOpenChange, stores }: { open: boolean; onOpenChange: (o: boolean) => void; stores: Store[] }) {
  const setShopping = useApp((s) => s.setShopping);
  const [name, setName] = React.useState("");
  const [quantity, setQuantity] = React.useState("1 шт.");
  const [price, setPrice] = React.useState("");
  const [storeId, setStoreId] = React.useState<string>("");
  const [category, setCategory] = React.useState<ShopCategory>("other");
  const [error, setError] = React.useState<string>();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    const p = price ? Number(price.replace(",", ".")) : 0;
    if (n.length < 2) return setError("Введите название");
    if (!Number.isFinite(p) || p < 0 || p > 1_000_000) return setError("Некорректная цена");
    setShopping((s) => ({
      ...s,
      manual: [...s.manual, { id: randomId("manual"), name: n.slice(0, 80), quantity: quantity.trim().slice(0, 40), price: p, storeId: storeId || null, category }],
    }));
    toast.success(`«${n}» добавлено в список`);
    setName("");
    setPrice("");
    setError(undefined);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Добавить продукт вручную">
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor="m-name">Название</Label>
            <Input id="m-name" className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="Например: чай чёрный" maxLength={80} aria-invalid={!!error} autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="m-qty">Количество</Label>
              <Input id="m-qty" className="mt-1.5" value={quantity} onChange={(e) => setQuantity(e.target.value)} maxLength={40} />
            </div>
            <div>
              <Label htmlFor="m-price">Цена, ₽</Label>
              <Input id="m-price" className="mt-1.5" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="m-cat">Раздел</Label>
              <Select id="m-cat" className="mt-1.5" value={category} onChange={(e) => setCategory(e.target.value as ShopCategory)}>
                {SHOP_CATEGORY_ORDER.map((c) => (
                  <option key={c} value={c}>
                    {SHOP_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="m-store">Магазин</Label>
              <Select id="m-store" className="mt-1.5" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
                <option value="">Любой</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <FieldError>{error}</FieldError>
          <Button type="submit" className="w-full">
            Добавить
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
