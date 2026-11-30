import { describe, expect, it } from "vitest";
import { mergeShared, type SharedState } from "@/domain/household-merge";
import type { MenuPlan } from "@/domain/types";

const plan = (id: string, t: string) => ({ id, createdAt: t, days: [], settings: {}, warnings: [] }) as unknown as MenuPlan;
const st = (p: MenuPlan | null, checked: Record<string, number> = {}, manual: string[] = []): SharedState => ({
  plan: p,
  shopping: {
    overrides: {},
    checked: Object.fromEntries(Object.keys(checked).map((k) => [k, true])),
    checkedAt: checked,
    manual: manual.map((id) => ({ id })),
  },
});
const P = plan("a", "2026-01-01T00:00:00Z");

describe("mergeShared", () => {
  it("две стороны отметили разные товары — остаются оба", () => {
    const r = mergeShared(st(P, { milk: 10 }), st(P, { bread: 20 }), false);
    expect(Object.keys(r.shopping.checked).sort()).toEqual(["bread", "milk"]);
  });
  it("снятие отметки новее побеждает", () => {
    const server = st(P, { milk: 10 });
    const incoming: SharedState = { plan: P, shopping: { overrides: {}, checked: {}, checkedAt: { milk: 30 }, manual: [] } };
    expect(mergeShared(server, incoming, false).shopping.checked.milk).toBeUndefined();
  });
  it("старая отметка не перетирает новую", () => {
    const server = st(P, { milk: 50 });
    const incoming: SharedState = { plan: P, shopping: { overrides: {}, checked: {}, checkedAt: { milk: 30 }, manual: [] } };
    expect(mergeShared(server, incoming, false).shopping.checked.milk).toBe(true);
  });
  it("ручные позиции объединяются при параллельных правках", () => {
    expect(mergeShared(st(P, {}, ["x"]), st(P, {}, ["y"]), false).shopping.manual.map((m) => m.id)).toEqual(["x", "y"]);
  });
  it("актуальная версия: правки клиента применяются целиком (удаление позиции)", () => {
    expect(mergeShared(st(P, {}, ["x"]), st(P, {}, []), true).shopping.manual).toEqual([]);
  });
  it("остатки в «Что дома» сохраняются только у отмеченных товаров", () => {
    const a = st(P, { milk: 10 });
    a.shopping.leftoverAdded = { milk: 300 };
    const r = mergeShared(a, st(P, { bread: 20 }), false);
    expect(r.shopping.leftoverAdded).toEqual({ milk: 300 });
  });
  it("новое меню заменяет старое, а при гонке побеждает новее", () => {
    const N = plan("b", "2026-02-01T00:00:00Z");
    expect(mergeShared(st(P), st(N), true).plan?.id).toBe("b");
    expect(mergeShared(st(N), st(P), false).plan?.id).toBe("b");
  });
});
