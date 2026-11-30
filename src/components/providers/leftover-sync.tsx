"use client";

import * as React from "react";
import { toast } from "sonner";
import { formatQty } from "@/domain/units";
import { useApp } from "@/store/app-store";
import { useCatalog } from "./catalog-provider";

const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Остатки от фасовки: когда в списке покупок отмечают продукт «куплено», остаток записывается в общий список
 * (`shopping.leftoverAdded`). Этот компонент на КАЖДОМ телефоне (в том числе у остальных участников семьи)
 * добавляет остаток в «Что дома», а при снятии отметки — убирает. Каждое изменение применяется один раз.
 */
export function LeftoverSync() {
  const { index } = useCatalog();
  const hydrated = useApp((s) => s.hydrated);
  const planId = useApp((s) => s.plan?.id);
  const added = useApp((s) => s.shopping.leftoverAdded);

  React.useEffect(() => {
    if (!hydrated || !index) return;
    const st = useApp.getState();
    if (!planId) return;
    const target = added ?? {};
    // Новое меню — новый учёт: прежние остатки остаются дома, как есть.
    const applied = st.leftoverApplied?.planId === planId ? st.leftoverApplied : { planId, items: {} as Record<string, number> };
    const items = { ...applied.items };
    let changed = st.leftoverApplied?.planId !== planId;

    for (const [pid, qty] of Object.entries(target)) {
      if (items[pid] !== undefined) continue;
      const prod = index.products.get(pid);
      if (!prod || !(qty > 0)) continue;
      const cur = useApp.getState().pantry.find((p) => p.productId === pid);
      const expires = prod.shelfLifeDays ? isoDate(new Date(Date.now() + prod.shelfLifeDays * 864e5)) : undefined;
      st.upsertPantry({ productId: pid, amount: Math.round(((cur?.amount ?? 0) + qty) * 100) / 100, expiresAt: cur?.expiresAt ?? expires });
      items[pid] = qty;
      changed = true;
      toast(`Остаток ${formatQty(qty, prod.unit)} — «${prod.name}» убран в «Что дома»`);
    }
    for (const [pid, qty] of Object.entries(items)) {
      if (target[pid] !== undefined) continue;
      const cur = useApp.getState().pantry.find((p) => p.productId === pid);
      if (cur) st.upsertPantry({ ...cur, amount: Math.max(0, Math.round((cur.amount - qty) * 100) / 100) });
      delete items[pid];
      changed = true;
    }
    if (changed) st.setLeftoverApplied({ planId, items });
  }, [hydrated, index, planId, added]);

  return null;
}
