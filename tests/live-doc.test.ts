import { describe, expect, it } from "vitest";
import { applyPatch, diffDoc, docEquals, emptyDoc, isEmptyPatch, mergeFirst, rebase, stable, type LiveDoc } from "@/domain/live-doc";
import type { MenuPlan, PantryItem } from "@/domain/types";

const entry = (id: string, servings = 2) => ({ id, recipeId: `r_${id}`, mealType: "dinner" as const, servings });
const plan = (id: string, days: Record<number, string[]> = { 0: ["a"], 1: ["b"] }, createdAt = "2026-12-01T10:00:00Z"): MenuPlan =>
  ({
    id,
    createdAt,
    days: Object.entries(days).map(([i, ids]) => ({ index: Number(i), entries: ids.map((e) => entry(e)) })),
    settings: { budget: 5000 },
    warnings: [],
  }) as unknown as MenuPlan;
const item = (productId: string, amount = 1): PantryItem => ({ productId, amount });
const doc = (patch: Partial<LiveDoc> = {}): LiveDoc => ({ ...emptyDoc(), ...patch });
const T = 1_000_000;

/** Два устройства стартуют с одного снимка; каждое меняет своё; сервер накладывает правки по очереди. */
function twoDevices(base: LiveDoc, a: LiveDoc, b: LiveDoc) {
  let server = applyPatch(base, diffDoc(base, a, T)).doc;
  server = applyPatch(server, diffDoc(base, b, T + 1)).doc;
  return server;
}

describe("разница и применение", () => {
  it("одинаковые документы дают пустую правку, порядок ключей не важен", () => {
    const a = doc({ settings: { x: 1, y: { p: 1, q: 2 } } });
    const b = doc({ settings: { y: { q: 2, p: 1 }, x: 1 } });
    expect(isEmptyPatch(diffDoc(a, b))).toBe(true);
    expect(stable({ b: 1, a: 2 })).toBe(stable({ a: 2, b: 1 }));
    expect(docEquals(a, b)).toBe(true);
  });
  it("применение правки к базе даёт текущее состояние (все разделы)", () => {
    const base = doc({ plan: plan("p1"), pantry: [item("milk"), item("egg")], buyList: [], favorites: ["r1"], settings: { budget: 5000, mode: "eco" }, storeLogos: { s1: "data:a" } });
    const cur = doc({
      plan: { ...plan("p1"), days: [{ index: 0, entries: [entry("a", 4)] }, { index: 1, entries: [entry("b")] }] } as MenuPlan,
      shopping: { overrides: { milk: { qty: 2 } }, checked: { milk: true }, checkedAt: { milk: 5 }, manual: [{ id: "m1" }] },
      pantry: [item("milk", 3), item("bread")],
      buyList: [{ productId: "salt", qty: 1, checked: false, sources: [] }],
      favorites: ["r2"],
      family: [{ id: "f1", name: "Аня", isChild: false, portion: 1 }],
      settings: { budget: 7000, extra: true },
      storeLogos: {},
    });
    const { doc: out } = applyPatch(base, diffDoc(base, cur, T));
    expect(out.plan).toEqual(cur.plan);
    expect(out.shopping).toEqual(cur.shopping);
    expect(out.pantry!.map((p) => p.productId).sort()).toEqual(["bread", "milk"]);
    expect(out.pantry!.find((p) => p.productId === "milk")!.amount).toBe(3);
    expect(out.buyList).toEqual(cur.buyList);
    expect(out.favorites).toEqual(["r2"]);
    expect(out.family).toEqual(cur.family);
    expect(out.settings).toEqual({ budget: 7000, extra: true });
    expect(out.storeLogos).toEqual({});
  });
  it("повторное применение той же правки ничего не меняет", () => {
    const base = doc({ plan: plan("p1"), pantry: [item("milk")] });
    const cur = doc({ plan: plan("p1", { 0: ["a", "c"], 1: ["b"] }), pantry: [item("milk", 5), item("egg")], shopping: { overrides: {}, checked: { milk: true }, manual: [] } });
    const patch = diffDoc(base, cur, T);
    const once = applyPatch(base, patch).doc;
    const twice = applyPatch(once, patch).doc;
    expect(docEquals(once, twice)).toBe(true);
  });
  it("поле, которого нет в документе, не синхронизируется (участник семьи)", () => {
    const base: LiveDoc = { settings: { a: 1 }, favorites: [] };
    const cur: LiveDoc = { settings: { a: 2 }, favorites: ["x"] };
    const patch = diffDoc(base, cur, T);
    expect(patch.plan).toBeUndefined();
    expect(patch.pantry).toBeUndefined();
    expect(Object.keys(patch).sort()).toEqual(["favorites", "settings"]);
  });
  it("поле, которое стало undefined (убрали магазин-приоритет), удаляется и на сервере", () => {
    const base = doc({ settings: { budget: 5000, priorityStoreId: "s1" } });
    const cur = doc({ settings: { budget: 5000, priorityStoreId: undefined } });
    const patch = JSON.parse(JSON.stringify(diffDoc(base, cur, T))); // как после пересылки по сети
    expect(patch.settings).toEqual({ del: ["priorityStoreId"] });
    expect(applyPatch(base, patch).doc.settings).toEqual({ budget: 5000 });
    // и наоборот: ключ с undefined в обоих снимках — не правка
    expect(isEmptyPatch(diffDoc(doc({ settings: { a: undefined } }), doc({ settings: {} }), T))).toBe(true);
  });
  it("служебные ключи (__proto__) игнорируются", () => {
    const evil = JSON.parse('{"settings":{"set":{"__proto__":{"polluted":true},"ok":1}}}');
    const { doc: out } = applyPatch(doc(), evil);
    expect(out.settings).toEqual({ ok: 1 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("два устройства одновременно", () => {
  it("«куплено» на разных товарах — обе отметки сохраняются", () => {
    const base = doc({ plan: plan("p1") });
    const a = { ...base, shopping: { overrides: {}, checked: { milk: true }, checkedAt: { milk: 1 }, manual: [] } };
    const b = { ...base, shopping: { overrides: {}, checked: { bread: true }, checkedAt: { bread: 2 }, manual: [] } };
    const s = twoDevices(base, a, b);
    expect(s.shopping!.checked).toEqual({ milk: true, bread: true });
  });
  it("один и тот же товар: побеждает более поздняя правка; снятие отметки удаляет её", () => {
    const base = doc({ plan: plan("p1"), shopping: { overrides: {}, checked: { milk: true }, manual: [] } });
    const a = { ...base, shopping: { overrides: {}, checked: {}, manual: [] } }; // снял
    const b = { ...base, shopping: { overrides: {}, checked: { milk: true, egg: true }, manual: [] } }; // добавил другое, молоко не трогал
    const s = twoDevices(base, a, b);
    expect(s.shopping!.checked).toEqual({ egg: true }); // снятие молока не затёрто чужой правкой
  });
  it("правки разных дней меню не теряются; одного дня — побеждает последняя", () => {
    const base = doc({ plan: plan("p1", { 0: ["a"], 1: ["b"] }) });
    const a = doc({ plan: plan("p1", { 0: ["a", "x"], 1: ["b"] }) });
    const b = doc({ plan: plan("p1", { 0: ["a"], 1: ["b", "y"] }) });
    const s = twoDevices(base, a, b);
    expect(s.plan!.days.map((d) => d.entries.map((e) => e.id))).toEqual([["a", "x"], ["b", "y"]]);
    const c = doc({ plan: plan("p1", { 0: ["c1"], 1: ["b"] }) });
    const s2 = twoDevices(base, a, c);
    expect(s2.plan!.days[0].entries.map((e) => e.id)).toEqual(["c1"]);
  });
  it("холодильник: добавление и удаление разными устройствами, удалённое не «воскресает»", () => {
    const base = doc({ pantry: [item("milk"), item("egg")] });
    const a = doc({ pantry: [item("milk"), item("egg"), item("bread")] });
    const b = doc({ pantry: [item("milk")] }); // удалил яйца
    const s = twoDevices(base, a, b);
    expect(s.pantry!.map((p) => p.productId).sort()).toEqual(["bread", "milk"]);
    // третье устройство, которое ничего не меняло, удалённое не возвращает; повтор правки «+хлеб» тоже
    expect(isEmptyPatch(diffDoc(base, base, T))).toBe(true);
    const again = applyPatch(s, diffDoc(base, a, T + 5)).doc;
    expect(again.pantry!.map((p) => p.productId).sort()).toEqual(["bread", "milk"]);
  });
  it("ручные позиции списка покупок: добавление с двух устройств и удаление", () => {
    const base = doc({ plan: plan("p1"), shopping: { overrides: {}, checked: {}, manual: [{ id: "m1" }] } });
    const a = { ...base, shopping: { overrides: {}, checked: {}, manual: [{ id: "m1" }, { id: "m2" }] } };
    const b = { ...base, shopping: { overrides: {}, checked: {}, manual: [{ id: "m3" }] } }; // удалил m1, добавил m3
    const s = twoDevices(base, a, b);
    expect(s.shopping!.manual.map((m) => m.id).sort()).toEqual(["m2", "m3"]);
  });
  it("настройки: разные поля с двух устройств сохраняются", () => {
    const base = doc({ settings: { budget: 5000, days: 7 } });
    const s = twoDevices(base, doc({ settings: { budget: 6000, days: 7 } }), doc({ settings: { budget: 5000, days: 3 } }));
    expect(s.settings).toEqual({ budget: 6000, days: 3 });
  });
  it("избранное, свои рецепты, магазины и цены: слияние по ключу", () => {
    const base = doc({ favorites: ["r1"], customStores: [{ id: "s1", name: "A" } as never] });
    const a = doc({ favorites: ["r1", "r2"], customStores: [{ id: "s1", name: "A" } as never, { id: "s2", name: "B" } as never] });
    const b = doc({ favorites: [], customStores: [{ id: "s1", name: "A+" } as never] });
    const s = twoDevices(base, a, b);
    expect(s.favorites).toEqual(["r2"]);
    expect(s.customStores!.map((x) => `${x.id}:${x.name}`)).toEqual(["s1:A+", "s2:B"]);
  });
});

describe("замена меню", () => {
  const base = doc({ plan: plan("p1"), planAt: 100, shopping: { overrides: {}, checked: { milk: true }, manual: [] } });
  it("новое меню приходит вместе с пустым списком покупок", () => {
    const cur = doc({ plan: plan("p2"), shopping: { overrides: {}, checked: {}, manual: [] } });
    const { doc: out, notes } = applyPatch(base, diffDoc(base, cur, 500));
    expect(out.plan!.id).toBe("p2");
    expect(out.shopping!.checked).toEqual({});
    expect(out.planAt).toBe(500);
    expect(notes).toEqual([]);
  });
  it("правки к старому меню отбрасываются, если его уже заменили, и пользователь узнаёт об этом", () => {
    const server = applyPatch(base, diffDoc(base, doc({ plan: plan("p2") }), 500)).doc;
    const edit = diffDoc(base, doc({ plan: plan("p1", { 0: ["a", "z"], 1: ["b"] }), shopping: { overrides: {}, checked: { milk: true, egg: true }, manual: [] } }), 600);
    const { doc: out, notes } = applyPatch(server, edit);
    expect(out.plan!.id).toBe("p2");
    expect(out.shopping!.checked).toEqual({});
    expect(notes).toEqual(["plan_replaced"]);
  });
  it("устаревшая замена (пришла позже более новой) не затирает новое меню", () => {
    const server = applyPatch(base, diffDoc(base, doc({ plan: plan("p2") }), 900)).doc;
    const { doc: out, notes } = applyPatch(server, diffDoc(base, doc({ plan: plan("p3") }), 400));
    expect(out.plan!.id).toBe("p2");
    expect(notes).toEqual(["plan_stale"]);
  });
  it("часы устройства отстают: замена меню, которое устройство видело, всё равно принимается", () => {
    const server = doc({ plan: plan("p2"), planAt: 5_000_000 }); // другое устройство с «опережающими» часами создало p2
    const mine = diffDoc(doc({ plan: plan("p2") }), doc({ plan: plan("p3") }), 1_000); // моё устройство видело p2
    const out = applyPatch(server, mine);
    expect(out.doc.plan!.id).toBe("p3");
    expect(out.notes).toEqual([]);
  });
  it("повтор той же замены (потерянный ответ) не затирает правки, сделанные после неё", () => {
    const cur = doc({ plan: plan("p2"), shopping: { overrides: {}, checked: {}, manual: [] } });
    const patch = diffDoc(base, cur, 500);
    let server = applyPatch(base, patch).doc;
    server = applyPatch(server, { plan: { kind: "edit", planId: "p2", shopping: { checked: { set: { milk: true } } } } }).doc;
    const again = applyPatch(server, patch).doc;
    expect(again.shopping!.checked).toEqual({ milk: true });
  });
  it("очистка меню: убирает только то меню, которое устройство видело", () => {
    const clear = diffDoc(base, doc({ plan: null }), 500);
    expect(applyPatch(base, clear).doc.plan).toBeNull();
    const newer = applyPatch(base, diffDoc(base, doc({ plan: plan("p2") }), 400)).doc;
    const r = applyPatch(newer, clear);
    expect(r.doc.plan!.id).toBe("p2");
    expect(r.notes).toEqual(["plan_clear_skipped"]);
  });
  it("первое меню на устройстве, где его не было", () => {
    const empty = doc({ plan: null });
    const { doc: out } = applyPatch(empty, diffDoc(empty, doc({ plan: plan("p1") }), 10));
    expect(out.plan!.id).toBe("p1");
  });
});

describe("rebase: правка во время запроса не теряется", () => {
  it("свои несохранённые правки накладываются на свежее состояние сервера", () => {
    const base = doc({ plan: plan("p1"), shopping: { overrides: {}, checked: {}, manual: [] }, pantry: [item("milk")] });
    const server = doc({ plan: plan("p1"), shopping: { overrides: {}, checked: { egg: true }, manual: [] }, pantry: [item("milk"), item("bread")] }); // чужое
    const local = doc({ plan: plan("p1"), shopping: { overrides: {}, checked: { milk: true }, manual: [] }, pantry: [item("milk", 9)] }); // своё, ещё не отправлено
    const next = rebase(server, base, local, T);
    expect(next.shopping!.checked).toEqual({ egg: true, milk: true });
    expect(next.pantry!.map((p) => `${p.productId}:${p.amount}`).sort()).toEqual(["bread:1", "milk:9"]);
    // после этого разница с сервером — ровно свои правки
    const rest = diffDoc(server, next, T);
    expect(Object.keys(rest).sort()).toEqual(["pantry", "plan"]);
  });
  it("если правок нет, результат равен серверному", () => {
    const base = doc({ pantry: [item("a")] });
    const server = doc({ pantry: [item("a"), item("b")] });
    expect(docEquals(rebase(server, base, base), server)).toBe(true);
  });
});

describe("первая синхронизация без снимка", () => {
  const server = doc({ plan: plan("srv"), pantry: [item("milk", 1)], settings: { budget: 5000 }, favorites: ["r1"] });
  it("гость вошёл в существующий аккаунт: данные аккаунта главнее, своё меню остаётся только если в аккаунте его нет", () => {
    const local = doc({ plan: plan("loc"), pantry: [item("guestfood")], settings: { budget: 1 }, favorites: ["x"] });
    const m = mergeFirst(server, local, false);
    expect(m.plan!.id).toBe("srv");
    expect(m.pantry!.map((p) => p.productId)).toEqual(["milk"]);
    expect(m.settings).toEqual({ budget: 5000 });
    const noPlan = mergeFirst({ ...server, plan: null }, local, false);
    expect(noPlan.plan!.id).toBe("loc");
  });
  it("те же данные аккаунта без снимка: объединяем, ничего не теряя; меню — которое новее", () => {
    const local = doc({ plan: plan("loc", { 0: ["a"] }, "2026-12-05T10:00:00Z"), pantry: [item("bread")], settings: { budget: 1, mode: "fast" }, favorites: ["x"] });
    const m = mergeFirst({ ...server, plan: plan("srv", { 0: ["a"] }, "2026-12-01T10:00:00Z") }, local, true);
    expect(m.plan!.id).toBe("loc");
    expect(m.pantry!.map((p) => p.productId).sort()).toEqual(["bread", "milk"]);
    expect(m.settings).toEqual({ mode: "fast", budget: 5000 });
    expect(m.favorites).toEqual(["r1", "x"]);
  });
  it("то же меню: отметки, сделанные только на этом устройстве, сохраняются", () => {
    const s = doc({ plan: plan("p1"), shopping: { overrides: {}, checked: { egg: true }, manual: [] } });
    const l = doc({ plan: plan("p1"), shopping: { overrides: {}, checked: { milk: true }, manual: [{ id: "m1" }] } });
    const m = mergeFirst(s, l, true);
    expect(m.shopping!.checked).toEqual({ milk: true, egg: true });
    expect(m.shopping!.manual.map((x) => x.id)).toEqual(["m1"]);
  });
});
