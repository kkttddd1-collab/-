import { describe, expect, it } from "vitest";
import { INITIAL_SETTINGS } from "@/domain/defaults";
import { diffDoc, emptyDoc, isEmptyPatch, stable, type LiveDoc } from "@/domain/live-doc";
import type { MenuPlan } from "@/domain/types";
import { DEFAULT_APPEARANCE, LEGACY_DEFAULT_APPEARANCE } from "@/lib/appearance";
import { docOfState, normalizeServerDoc, planSignature, stateChanges, type LiveSlices } from "@/lib/live-state";

const plan = (id: string): MenuPlan => ({ id, createdAt: "2026-12-01T10:00:00Z", days: [{ index: 0, entries: [] }], settings: INITIAL_SETTINGS, warnings: [] }) as unknown as MenuPlan;

const state = (over: Partial<LiveSlices> = {}): LiveSlices => ({
  household: null,
  settings: INITIAL_SETTINGS,
  appearance: DEFAULT_APPEARANCE,
  plan: null,
  shopping: { overrides: {}, checked: {}, manual: [] },
  pantry: [],
  buyList: [],
  favorites: [],
  family: [],
  customStores: [],
  customPrices: [],
  customRecipes: [],
  storeLogos: {},
  ...over,
});

describe("документ из состояния устройства", () => {
  it("метка времени правки холодильника не попадает в документ (её ведёт только семейный список)", () => {
    const d = docOfState(state({ pantry: [{ productId: "milk", amount: 2, updatedAt: 123 }] }));
    expect(d.pantry).toEqual([{ productId: "milk", amount: 2 }]);
  });
  it("участник семьи: меню, список покупок и холодильник в документ не входят", () => {
    const d = docOfState(state({ household: { code: "X" }, plan: plan("p1"), pantry: [{ productId: "milk", amount: 1 }] }));
    expect("plan" in d || "shopping" in d || "pantry" in d).toBe(false);
    expect(d.settings).toBeDefined();
  });
  it("свои магазины, цены и рецепты помечаются так же, как при сохранении на сервере", () => {
    const d = docOfState(state({ customStores: [{ id: "s", name: "Лавка", color: "#fff" } as never], customPrices: [{ storeId: "s", packageId: "p", price: 5, updatedAt: "2026-12-01" } as never], customRecipes: [{ id: "r" } as never] }));
    expect(d.customStores![0]).toMatchObject({ custom: true });
    expect(d.customPrices![0]).toMatchObject({ source: "manual" });
    expect(d.customRecipes![0]).toMatchObject({ custom: true });
  });
});

describe("документ с сервера в виде, привычном приложению", () => {
  it("добавляются значения по умолчанию, пустое оформление заменяется стандартным", () => {
    const n = normalizeServerDoc({ ...emptyDoc(), settings: { budget: 1234 }, appearance: {} });
    expect(n.settings).toEqual({ ...INITIAL_SETTINGS, budget: 1234 });
    expect(n.appearance).toEqual(DEFAULT_APPEARANCE);
  });
  it("прежнее стандартное оформление с сервера становится новым, выбранное человеком остаётся", () => {
    expect(normalizeServerDoc({ ...emptyDoc(), appearance: { ...LEGACY_DEFAULT_APPEARANCE } }).appearance).toEqual(DEFAULT_APPEARANCE);
    const own = { ...DEFAULT_APPEARANCE, h: 222 };
    expect(normalizeServerDoc({ ...emptyDoc(), appearance: own }).appearance).toEqual(own);
  });
  it("после применения серверного документа устройство с ним совпадает: правки нет, цикла «отправил — получил» не будет", () => {
    const server = normalizeServerDoc({ ...emptyDoc(), plan: plan("p1"), shopping: { overrides: {}, checked: { milk: true }, manual: [] }, favorites: ["r1"], settings: { budget: 900 } });
    const cur = docOfState(state());
    const { set, pantry } = stateChanges(server, cur, { household: null });
    const after = state({ ...(set as Partial<LiveSlices>), ...(pantry ? { pantry } : {}) });
    expect(isEmptyPatch(diffDoc(server, docOfState(after)))).toBe(true);
  });
});

describe("что менять на устройстве", () => {
  it("если всё совпадает — ничего", () => {
    const cur = docOfState(state({ plan: plan("p1") }));
    const r = stateChanges(cur, cur, { household: null });
    expect(Object.keys(r.set)).toEqual([]);
    expect(r.pantry).toBeUndefined();
  });
  it("пришли только отметки «куплено» — меняется только список покупок, меню остаётся тем же объектом", () => {
    const cur = docOfState(state({ plan: plan("p1") }));
    const next: LiveDoc = { ...cur, shopping: { overrides: {}, checked: { egg: true }, manual: [] } };
    const r = stateChanges(next, cur, { household: null });
    expect(Object.keys(r.set)).toEqual(["shopping"]);
    expect(r.planChanged).toBe(false);
  });
  it("пришло другое меню — заменяются меню и список покупок, сообщается о смене", () => {
    const cur = docOfState(state({ plan: plan("p1") }));
    const r = stateChanges({ ...cur, plan: plan("p2"), shopping: { overrides: {}, checked: {}, manual: [] } }, cur, { household: null });
    expect(Object.keys(r.set).sort()).toEqual(["plan", "shopping"]);
    expect(r.planChanged).toBe(true);
  });
  it("в семье чужие меню/покупки/холодильник из личного документа не применяются", () => {
    const cur = docOfState(state({ household: { code: "X" } }));
    const next: LiveDoc = { ...cur, plan: plan("p2"), shopping: { overrides: {}, checked: { a: true }, manual: [] }, pantry: [{ productId: "milk", amount: 3 }], favorites: ["z"] };
    const r = stateChanges(next, cur, { household: { code: "X" } });
    expect(Object.keys(r.set)).toEqual(["favorites"]);
    expect(r.pantry).toBeUndefined();
  });
});

describe("подпись меню", () => {
  it("не зависит от отметок «куплено», зависит от правок списка", () => {
    const a = planSignature(plan("p1"), { overrides: {}, manual: [] });
    expect(planSignature(plan("p1"), { overrides: {}, manual: [] })).toBe(a);
    expect(planSignature(plan("p1"), { overrides: { x: { qty: 1 } }, manual: [] })).not.toBe(a);
    expect(stable(a)).toBeTruthy();
  });
});
