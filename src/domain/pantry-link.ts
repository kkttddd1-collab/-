// «Холодильник»: привязка своих продуктов к каталогу и группы. Чистая логика без React.
import { normalizeText } from "./filters";
import { matchProduct } from "./ingredient-parse";
import type { PantryGroup, PantryItem, Product } from "./types";

/** Название без количеств и уточнений: «Молоко 2,5%» → «молоко». */
function core(name: string): string {
  return normalizeText(name.replace(/\(.*?\)/g, " ").replace(/[\d.,%]+/g, " "))
    .split(" ")
    .filter((w, i, a) => w.length > 1 || a.length === 1)
    .join(" ")
    .trim();
}

const full = (name: string) => normalizeText(name.replace(/\(.*?\)/g, " "));

export type LinkKind = "exact" | "likely";
export interface LinkSuggestion {
  product: Product;
  kind: LinkKind;
}

/** Слова «сырой/сырые…» говорят о состоянии, а не о продукте: без них «яйца сырые» не путаются с сыром. */
const RAW_WORD = /(?<![а-я])сыр(?:ой|ая|ое|ые|ых|ого|ую|ым|ыми|ому|ом)(?![а-я])/gi;
/** Признак готового блюда или продукта в названии («варёные», «отварная», «жареное», «запечённый»). */
const COOKED = /варен|отварн|жарен|запечен|тушен(?:ая|ое|ые|ый|ой|ую)|готов/;

/** Название без слов-состояний «сырой…»: «Яйца сырые» → «Яйца». */
const withoutRaw = (name: string) => name.replace(RAW_WORD, " ").replace(/\s+/g, " ").trim();
const isCooked = (name: string) => COOKED.test(normalizeText(name));
/** Готовое («Курица отварная») не привязываем к сырому продукту каталога, если в его названии нет такого же слова («Ветчина варёная» привязать можно). */
const cookedMismatch = (name: string, product: Product) => isCooked(name) && !isCooked(product.name);

/** Устоявшиеся названия, которых нет в каталоге дословно: «сыр для макарон», «сыр к вину», «гхи». Проверяются раньше общего поиска по словам. */
const ALIASES: [RegExp, string][] = [
  [/(?<![а-я])гхи(?![а-я])|(?<![а-я])ги(?![а-я])|топленое масло|масло топленое/, "ghee"],
  [/пармезан|грана падано|сыр (?:для|к) (?:макарон|пасты|спагетти)|тверд[а-я]* сыр|сыр тверд/, "parmesan"],
  [/камамбер/, "camembert"],
  [/дор блю|горгонзол|рокфор|голуб[а-я]* плесен|сыр с плесен/, "blue_cheese"],
  [/(?<![а-я])бри(?![а-я])|сыр (?:для|к) вин[а-я]*|винный сыр/, "brie"],
];

/** Точное совпадение названия с одним продуктом каталога («Свёкла», «Сметана 15%»). */
export function exactMatch(name: string, products: Product[]): Product | null {
  const clean = withoutRaw(name);
  const t = full(clean);
  const c = core(clean);
  if (!c) return null;
  const byFull = products.filter((p) => full(p.name) === t);
  const byCore = products.filter((p) => core(p.name) === c);
  const hit = byFull.length === 1 ? byFull[0] : byCore.length === 1 ? byCore[0] : null;
  return hit && !cookedMismatch(name, hit) ? hit : null;
}

/** Подсказка: точное совпадение или «похоже на» (нужно подтверждение). */
export function suggestLink(name: string, products: Product[]): LinkSuggestion | null {
  if (name.trim().length < 2) return null;
  const exact = exactMatch(name, products);
  if (exact) return { product: exact, kind: "exact" };
  const clean = withoutRaw(name);
  const n = normalizeText(clean);
  if (/сырник/.test(n)) return null; // готовое блюдо, а не сыр
  for (const [re, id] of ALIASES) {
    const p = products.find((x) => x.id === id);
    if (p && re.test(n)) return { product: p, kind: "likely" };
  }
  const m = matchProduct(clean, products);
  const p = m.productId ? products.find((x) => x.id === m.productId) : undefined;
  return p && m.confidence >= 0.5 && !cookedMismatch(name, p) ? { product: p, kind: "likely" } : null;
}

export const isFree = (p: PantryItem) => p.productId.startsWith("free_");

export interface LinkCandidate {
  freeId: string;
  name: string;
  product: Product;
  kind: LinkKind;
  /** Единицы не совпадают (например, граммы и штуки) — автоматически не привязать. */
  unitMismatch: boolean;
}

/** Свои продукты, которые, судя по названию, есть в каталоге. */
export function linkCandidates(pantry: PantryItem[], products: Product[]): LinkCandidate[] {
  const out: LinkCandidate[] = [];
  for (const it of pantry) {
    if (!isFree(it) || !it.name || !it.unit || it.amount <= 0) continue;
    const s = suggestLink(it.name, products);
    if (s) out.push({ freeId: it.productId, name: it.name, product: s.product, kind: s.kind, unitMismatch: s.product.unit !== it.unit });
  }
  return out;
}

/** Переносит свой продукт в продукт каталога: количества складываются, срок берётся более ранний. Вернёт null, если единицы разные. */
export function linkFree(pantry: PantryItem[], freeId: string, product: Product): PantryItem[] | null {
  const free = pantry.find((p) => p.productId === freeId);
  if (!free || !free.unit || free.unit !== product.unit) return null;
  const existing = pantry.find((p) => p.productId === product.id);
  const rest = pantry.filter((p) => p.productId !== freeId && p.productId !== product.id);
  const dates = [existing?.expiresAt, free.expiresAt].filter((d): d is string => !!d).sort();
  const amount = Math.round(((existing?.amount ?? 0) + free.amount) * 100) / 100;
  return [...rest, { productId: product.id, amount, expiresAt: dates[0] }];
}

const FROZEN = /заморож|пельмен|вареник|мороженое|полуфабрикат|наггетс/;
const READY = /голуб|котлет|тефтел|готов|суп\b|борщ|пюре|салат|жарен|варен|отварн|тушен(?:ая|ое|ые|ый|ой|ую)|запечен|запеканк|блин|сырник|пирог|ролл|плов|каша|рагу|пицц|лазань|гуляш|шашлык|оладь/;
const SWEET = /батончик|конфет|шоколад|печень|вафл|чипс|снек|сухарик|мармелад|пастил/;

/** Предположение о группе по названию (можно поменять вручную). */
export function guessGroup(name: string, products: Product[]): PantryGroup {
  const n = normalizeText(name);
  if (FROZEN.test(n)) return "frozen";
  if (SWEET.test(n)) return "other";
  const s = suggestLink(name, products);
  if (s?.kind === "exact") return s.product.category;
  if (READY.test(n)) return "ready";
  return s ? s.product.category : "other";
}

/** Группа записи «Холодильник»: у продукта каталога из каталога, у своего — выбранная или предполагаемая. */
export function groupOf(item: PantryItem, products: Map<string, Product>, all: Product[]): PantryGroup {
  if (!isFree(item)) return products.get(item.productId)?.category ?? "other";
  return item.category ?? guessGroup(item.name ?? "", all);
}
