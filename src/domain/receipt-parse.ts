// Разбор текста кассового чека (после распознавания с фото): товары, обычная цена до скидки, магазин, дата.
// Чистая логика без React — проверяется тестами. Из чека берутся только название, цена, фасовка, магазин и дата.
import type { Row } from "./price-import";

export interface ReceiptItem {
  name: string;
  /** Обычная цена (до скидки) за единицу: за кг для весового товара, за штуку/упаковку иначе. */
  price: number;
  /** Цена со скидкой, если она отличается (для справки). */
  paid?: number;
  /** Размер для расчёта цены упаковки: «1 кг», если товар весовой, а в названии веса нет. */
  size: string;
  /** Числа на строке не сошлись между собой — цену стоит проверить глазами. */
  uncertain?: boolean;
}

export interface ParsedReceipt {
  items: ReceiptItem[];
  storeId?: "pyaterochka" | "magnit" | "chizhik";
  /** Дата чека, ГГГГ-ММ-ДД. */
  date?: string;
}

const MONEY = /(?<![\d.,])\d{1,5}[.,]\d{2}(?![\d])/g;
const QTY = /(\d+(?:[.,]\d+)?)\s*(кг|шт|л|г)(?![а-яёa-z])/i;
const num = (s: string) => Number(s.replace(",", "."));
const close = (a: number, b: number, eps = 0.021) => Math.abs(a - b) <= eps;
const hasLetters = (s: string) => /[А-ЯЁA-Z]{3,}/i.test(s);

/** Правдоподобное окончание «полочной» цены: 99, 90, 49, 89, 79 и т. п. */
function shelfLike(x: number): boolean {
  const cents = Math.round((x % 1) * 100);
  return [99, 90, 49, 89, 79, 59, 69, 9, 0].includes(cents);
}

function pickPrices(money: number[], qty: number): { regular: number; paid: number; uncertain: boolean } | null {
  if (money.length < 2) return null;
  const total = money[money.length - 1];
  if (money.length === 2) {
    // цена, итого — без скидки
    return { regular: money[0], paid: money[0], uncertain: !(qty > 0 && close(money[0] * qty, total, 0.05 + qty * 0.01)) && !close(money[0], total) };
  }
  // Ищем тройку «до скидки − скидка = цена»: так находим верные числа, даже если одно из соседних распознано с ошибкой.
  for (let i = 0; i < money.length; i++)
    for (let j = i + 1; j < money.length; j++)
      for (let k = j + 1; k < money.length; k++)
        if (close(money[i] - money[j], money[k]) && money[j] > 0) return { regular: money[i], paid: money[k], uncertain: false };
  // последние три перед итогом: [до скидки, скидка, цена]
  const body = money.slice(0, -1);
  const paid = body[body.length - 1];
  if (body.length === 2) return { regular: body[0], paid, uncertain: false };
  const disc = body[body.length - 2];
  const full = body[body.length - 3];
  const derived = Math.round((disc + paid) * 100) / 100;
  if (close(full, derived)) return { regular: full, paid, uncertain: false };
  // не сошлось: распознавание ошиблось в одном из чисел, выбираем правдоподобнее
  const regular = shelfLike(derived) && !shelfLike(full) ? derived : shelfLike(full) && !shelfLike(derived) ? full : derived;
  return { regular, paid, uncertain: true };
}

function hasDiscountTriple(money: number[]): boolean {
  for (let i = 0; i < money.length; i++)
    for (let j = i + 1; j < money.length; j++)
      for (let k = j + 1; k < money.length; k++) if (money[j] > 0 && close(money[i] - money[j], money[k])) return true;
  return false;
}

function isNoise(name: string): boolean {
  return /пакет|майка|скидк|итог|налич|карт[аы]|баллы/i.test(name);
}

function cleanName(raw: string): string {
  return raw
    .replace(/[^0-9A-Za-zА-Яа-яЁё.,%\-\s]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 || /\d/.test(w))
    .join(" ")
    .trim();
}

export function parseReceipt(text: string): ParsedReceipt {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items: ReceiptItem[] = [];
  let lastName = "";
  for (const line of lines) {
    const money = [...line.matchAll(MONEY)].map((m) => num(m[0]));
    const q = line.match(QTY);
    const unitOk = !!q && /^(кг|шт)$/i.test(q[2]);
    // строка с ценами: либо видна скидка «до скидки − скидка = цена», либо есть количество и две суммы
    const looksLikeItemTail = (money.length >= 3 && hasDiscountTriple(money)) || (money.length >= 2 && unitOk);
    if (looksLikeItemTail && lastName && !isNoise(lastName)) {
      const qty = unitOk ? num(q![1]) : 1;
      const picked = pickPrices(money, qty);
      if (picked) {
        const name = cleanName(lastName);
        const weighted = unitOk && /кг/i.test(q![2]);
        const nameHasSize = /\d\s*(кг|г|гр|л|мл)(?![а-яё])/i.test(name);
        items.push({
          name,
          price: picked.regular,
          paid: picked.paid !== picked.regular ? picked.paid : undefined,
          size: weighted && !nameHasSize ? "1 кг" : "",
          uncertain: picked.uncertain || undefined,
        });
      }
      lastName = "";
    } else if (hasLetters(line) && money.length === 0) {
      // строка названия: после неё идёт строка с ценами; шапку и итоги отбрасываем позже по содержимому
      lastName = line;
    } else if (hasLetters(line) && !/НДС|НАС|НОС/i.test(line)) {
      lastName = line;
    }
  }
  const upper = text.toUpperCase();
  const storeId = /ПЯТ[ЕЁ]РОЧ|ПЕРЕКРЁСТ|ПЕРЕКРЕСТ/.test(upper) ? "pyaterochka" : /МАГНИТ|ТАНДЕР/.test(upper) ? "magnit" : /ЧИЖИК/.test(upper) ? "chizhik" : undefined;
  const d = text.match(/(\d{2})[.](\d{2})[.](\d{2}|\d{4})(?!\d)/);
  let date: string | undefined;
  if (d) {
    const yy = d[3].length === 2 ? `20${d[3]}` : d[3];
    const mm = Number(d[2]);
    const dd = Number(d[1]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) date = `${yy}-${d[2]}-${d[1]}`;
  }
  return { items, storeId, date };
}

/** Строки для разбора цен: название, цена, размер. */
export function receiptRows(r: ParsedReceipt): Row[] {
  return [["Название", "Цена", "Вес/объём"], ...r.items.map((i) => [i.name, String(i.price), i.size])];
}

const norm = (t: string) => t.toLowerCase().replace(/ё/g, "е").replace(/[^а-яa-z]/g, "");

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** Запасной поиск продукта по названию с опечатками распознавания («КАРТОдЕЛЬ» → «Картофель»). */
export function fuzzyProduct<T extends { id: string; name: string }>(rawName: string, products: T[]): T | null {
  const words = rawName.split(/[\s.,]+/).map(norm).filter((w) => w.length >= 5);
  let best: { p: T; d: number } | null = null;
  for (const p of products) {
    for (const pw of p.name.split(/[\s.,()]+/).map(norm).filter((w) => w.length >= 5)) {
      for (const w of words) {
        const max = pw.length >= 8 ? 2 : 1;
        const d = distance(w, pw, max);
        if (d <= max && (!best || d < best.d)) best = { p, d };
      }
    }
  }
  return best?.p ?? null;
}
