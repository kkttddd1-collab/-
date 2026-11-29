import { pricedQuantity } from "./units";
import type { PackageOption, Unit } from "./types";

export interface Offer {
  pkg: PackageOption;
  /** Цена упаковки, либо цена за кг/л/шт. для весового товара. */
  price: number;
}

export interface PackPick {
  packageId: string;
  label: string;
  size: number;
  count: number;
  loose: boolean;
  /** Стоимость этой строки. */
  cost: number;
}

export interface PackPlan {
  picks: PackPick[];
  /** Сколько фактически покупаем. */
  purchasedQty: number;
  /** Фактическая сумма покупки. */
  cost: number;
  /** Остаток после приготовления. */
  leftover: number;
}

const EPS = 1e-6;

function better(a: PackPlan, b: PackPlan | null): boolean {
  if (!b) return true;
  if (a.cost < b.cost - 0.005) return true;
  if (Math.abs(a.cost - b.cost) <= 0.005) {
    if (a.leftover < b.leftover - EPS) return true;
    const ca = a.picks.reduce((s, p) => s + p.count, 0);
    const cb = b.picks.reduce((s, p) => s + p.count, 0);
    if (Math.abs(a.leftover - b.leftover) <= EPS && ca < cb) return true;
  }
  return false;
}

/** Стоимость весового товара: покупаем кратно шагу. */
function loosePlan(need: number, offer: Offer, unit: Unit): PackPlan {
  const step = offer.pkg.size;
  const count = Math.ceil(need / step - EPS);
  const qty = count * step;
  const cost = round2((qty / pricedQuantity(unit)) * offer.price);
  return {
    picks: [{ packageId: offer.pkg.id, label: offer.pkg.label, size: step, count, loose: true, cost }],
    purchasedQty: qty,
    cost,
    leftover: Math.max(0, qty - need),
  };
}

/**
 * Подбирает самую дешёвую комбинацию упаковок, покрывающую потребность.
 * При равной цене — с минимальным остатком и меньшим числом упаковок.
 */
export function choosePackages(need: number, offers: Offer[], unit: Unit): PackPlan | null {
  if (need <= EPS) return { picks: [], purchasedQty: 0, cost: 0, leftover: 0 };
  if (offers.length === 0) return null;

  let best: PackPlan | null = null;

  for (const o of offers.filter((o) => o.pkg.loose)) {
    const p = loosePlan(need, o, unit);
    if (better(p, best)) best = p;
  }

  const packed = offers
    .filter((o) => !o.pkg.loose && o.pkg.size > 0)
    .sort((a, b) => b.pkg.size - a.pkg.size)
    .slice(0, 5);

  const counts = new Array(packed.length).fill(0);
  const search = (i: number, remaining: number) => {
    if (i === packed.length - 1) {
      counts[i] = Math.max(0, Math.ceil(remaining / packed[i].pkg.size - EPS));
      const picks: PackPick[] = [];
      let qty = 0;
      let cost = 0;
      packed.forEach((o, k) => {
        if (counts[k] > 0) {
          const c = round2(counts[k] * o.price);
          picks.push({ packageId: o.pkg.id, label: o.pkg.label, size: o.pkg.size, count: counts[k], loose: false, cost: c });
          qty += counts[k] * o.pkg.size;
          cost += c;
        }
      });
      const plan: PackPlan = { picks, purchasedQty: qty, cost: round2(cost), leftover: Math.max(0, qty - need) };
      if (qty + EPS >= need && better(plan, best)) best = plan;
      return;
    }
    const max = Math.ceil(remaining / packed[i].pkg.size - EPS);
    for (let c = 0; c <= max; c++) {
      counts[i] = c;
      search(i + 1, Math.max(0, remaining - c * packed[i].pkg.size));
    }
    counts[i] = 0;
  };
  if (packed.length > 0) search(0, need);

  return best;
}

/** Цена за 1 единицу продукта (г/мл/шт.) у предложения. */
export function unitPriceOf(offer: Offer, unit: Unit): number {
  return offer.pkg.loose ? offer.price / pricedQuantity(unit) : offer.price / offer.pkg.size;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
