"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/primitives";
import { guessGroup, isFree, suggestLink } from "@/domain/pantry-link";
import type { CatalogIndex } from "@/domain/pricing";
import type { PantryGroup, PantryItem, Unit } from "@/domain/types";
import { unitShort } from "@/domain/units";
import { PANTRY_GROUPS, PANTRY_GROUP_LABELS, PREF_CATEGORY_LABELS } from "@/lib/labels";
import { freeId, pantryInfo } from "@/lib/pantry-label";
import { useApp } from "@/store/app-store";

/** Правка продукта «Холодильник»: количество, срок, для своего ещё название, группа и привязка к каталогу. */
export function PantryItemDialog({ item, index, open, onOpenChange }: { item: PantryItem | null; index: CatalogIndex; open: boolean; onOpenChange: (o: boolean) => void }) {
  const upsertPantry = useApp((s) => s.upsertPantry);
  const removePantry = useApp((s) => s.removePantry);
  const linkPantry = useApp((s) => s.linkPantry);
  const [name, setName] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [expires, setExpires] = React.useState("");
  const [group, setGroup] = React.useState<PantryGroup>("other");
  const [unitSel, setUnitSel] = React.useState<Unit>("g");
  const [linkId, setLinkId] = React.useState("");
  const allProducts = React.useMemo(() => [...index.products.values()], [index]);
  const info = item ? pantryInfo(item, index) : null;
  const free = !!item && isFree(item);

  React.useEffect(() => {
    if (!item || !open) return;
    setName(item.name ?? "");
    setAmount(String(item.amount));
    setExpires(item.expiresAt ?? "");
    setGroup(item.category ?? guessGroup(item.name ?? "", allProducts));
    setUnitSel(item.unit ?? "g");
    setLinkId(item.name ? (suggestLink(item.name, allProducts)?.product.id ?? "") : "");
  }, [item, open, allProducts]);

  if (!item || !info) return null;
  const unit: Unit = free ? unitSel : info.unit;
  const sameUnit = allProducts.filter((p) => p.unit === unit).sort((a, b) => a.name.localeCompare(b.name, "ru"));
  const linkProduct = linkId ? index.products.get(linkId) : undefined;

  const save = () => {
    const v = Number(amount.replace(",", "."));
    if (!Number.isFinite(v) || v <= 0 || v > 1e6) return toast.error("Введите количество больше нуля");
    if (free) {
      const n = name.trim().replace(/\s+/g, " ").slice(0, 80);
      if (!n) return toast.error("Напишите название");
      const id = freeId(n, unit);
      if (id !== item.productId) removePantry(item.productId);
      upsertPantry({ productId: id, name: n, unit, category: group, amount: v, expiresAt: expires || undefined });
    } else upsertPantry({ productId: item.productId, amount: v, expiresAt: expires || undefined });
    toast.success("Сохранено");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={info.name} description={free ? "Свой продукт" : "Продукт из каталога"}>
        <div className="space-y-4 overflow-y-auto px-5 pb-5">
          {free && (
            <div>
              <Label htmlFor="pi-name">Название</Label>
              <Input id="pi-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="mt-1.5 h-12 text-base" />
            </div>
          )}
          <div>
            <Label htmlFor="pi-amount">Сколько, {unitShort(unit)}</Label>
            <Input id="pi-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1.5 h-12 text-base" />
          </div>
          {free && (
            <div>
              <Label htmlFor="pi-unit">В чём считаем</Label>
              <Select id="pi-unit" value={unitSel} onChange={(e) => (setUnitSel(e.target.value as Unit), setLinkId(""))} className="mt-1.5 h-12 text-base">
                <option value="g">граммы</option>
                <option value="ml">миллилитры</option>
                <option value="pcs">штуки</option>
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="pi-exp">Годен до</Label>
            <div className="mt-1.5 flex gap-2">
              <Input id="pi-exp" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className="h-12 flex-1 text-base" />
              {expires && (
                <Button type="button" variant="outline" className="h-12" onClick={() => setExpires("")}>
                  Без срока
                </Button>
              )}
            </div>
          </div>
          {free && (
            <>
              <div>
                <Label htmlFor="pi-group">Группа</Label>
                <Select id="pi-group" value={group} onChange={(e) => setGroup(e.target.value as PantryGroup)} className="mt-1.5 h-12 text-base">
                  {PANTRY_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {PANTRY_GROUP_LABELS[g]}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="rounded-xl border bg-muted/40 p-3">
                <Label htmlFor="pi-link">Это продукт из каталога?</Label>
                <p className="mt-1 text-xs text-muted-foreground">Выберите его, и рецепты начнут учитывать этот запас. Количества сложатся. В списке только продукты с теми же единицами, что выбраны выше.</p>
                <Select id="pi-link" value={linkId} onChange={(e) => setLinkId(e.target.value)} className="mt-2 h-12 text-base">
                  <option value="">Выберите продукт…</option>
                  {Object.entries(PREF_CATEGORY_LABELS).map(([cat, label]) => {
                    const list = sameUnit.filter((p) => p.category === cat);
                    return list.length ? (
                      <optgroup key={cat} label={label}>
                        {list.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </optgroup>
                    ) : null;
                  })}
                </Select>
                <Button
                  type="button"
                  variant="soft"
                  className="mt-2 w-full"
                  disabled={!linkProduct}
                  onClick={() => {
                    if (!linkProduct) return;
                    // Сначала сохраняем введённое количество, потом переносим
                    const v = Number(amount.replace(",", "."));
                    if (Number.isFinite(v) && v > 0) {
                      const nid = freeId(name.trim() || (item.name ?? ""), unit);
                      if (nid !== item.productId) removePantry(item.productId);
                      upsertPantry({ ...item, productId: nid, unit, amount: v, expiresAt: expires || undefined });
                      linkPantry([{ freeId: nid, product: linkProduct }]);
                    }
                    toast.success(`Привязано к «${linkProduct.name}»`);
                    onOpenChange(false);
                  }}
                >
                  Привязать к каталогу
                </Button>
              </div>
            </>
          )}
          <div className="flex gap-2">
            <Button type="button" size="lg" className="flex-1" onClick={save}>
              Сохранить
            </Button>
            <Button
              type="button"
              size="lg"
              variant="danger"
              onClick={() => {
                removePantry(item.productId);
                toast("Удалено из холодильника");
                onOpenChange(false);
              }}
            >
              Удалить
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
