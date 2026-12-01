"use client";

import * as React from "react";
import { toast } from "sonner";
import { formatQty } from "@/domain/units";
import { useApp } from "@/store/app-store";
import { useCatalog } from "./catalog-provider";

const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Остатки от фасовки: когда в списке покупок отмечают продукт «куплено», остаток записывается в `shopping.leftoverAdded`.
 * Здесь он добавляется в холодильник, а факт добавления фиксируется в `shopping.leftoverApplied` — этот список общий
 * для семьи, поэтому остаток добавляется один раз, а не на каждом телефоне. При снятии отметки остаток убирается.
 */
export function LeftoverSync() {
  const { index } = useCatalog();
  const hydrated = useApp((s) => s.hydrated);
  const hasPlan = useApp((s) => !!s.plan);
  const added = useApp((s) => s.shopping.leftoverAdded);
  const applied = useApp((s) => s.shopping.leftoverApplied);

  React.useEffect(() => {
    if (!hydrated || !index || !hasPlan) return;
    const st = useApp.getState();
    const target = added ?? {};
    const done = { ...(applied ?? {}) };
    let changed = false;

    for (const [pid, qty] of Object.entries(target)) {
      if (done[pid] !== undefined) continue;
      const prod = index.products.get(pid);
      if (!prod || !(qty > 0)) continue;
      const cur = useApp.getState().pantry.find((p) => p.productId === pid);
      const expires = prod.shelfLifeDays ? isoDate(new Date(Date.now() + prod.shelfLifeDays * 864e5)) : undefined;
      st.upsertPantry({ productId: pid, amount: Math.round(((cur?.amount ?? 0) + qty) * 100) / 100, expiresAt: cur?.expiresAt ?? expires });
      done[pid] = qty;
      changed = true;
      toast(`Остаток ${formatQty(qty, prod.unit)} — «${prod.name}» убран в холодильник`);
    }
    for (const [pid, qty] of Object.entries(done)) {
      if (target[pid] !== undefined) continue;
      const cur = useApp.getState().pantry.find((p) => p.productId === pid);
      if (cur) st.upsertPantry({ ...cur, amount: Math.max(0, Math.round((cur.amount - qty) * 100) / 100) });
      delete done[pid];
      changed = true;
    }
    if (changed) st.setShopping((s) => ({ ...s, leftoverApplied: done }));
  }, [hydrated, index, hasPlan, added, applied]);

  return null;
}
