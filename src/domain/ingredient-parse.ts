import { normalizeText } from "./filters";
import type { Product, Unit } from "./types";

export interface ParsedIngredient {
  raw: string;
  name: string;
  /** Количество в г / мл / шт. (ложки и стаканы переведены, 1 мл ≈ 1 г). */
  qty: number | null;
  unit: "g" | "ml" | "pcs" | null;
  /** «по вкусу», соль, перец, вода — не учитываем в расчётах. */
  skip: boolean;
}

const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 0.33, "⅔": 0.67 };

/** [регулярка единицы, множитель, базовая единица] */
const UNITS: [RegExp, number, "g" | "ml" | "pcs"][] = [
  [/^(?:кг|килограмм[а-яa-z0-9]*)$/, 1000, "g"],
  [/^(?:г|гр|грамм[а-яa-z0-9]*|g)$/, 1, "g"],
  [/^(?:л|литр[а-яa-z0-9]*)$/, 1000, "ml"],
  [/^(?:мл|миллилитр[а-яa-z0-9]*|ml)$/, 1, "ml"],
  [/^(?:стл|ст\.?\s?л\.?|столов[а-яa-z0-9]*\s+ложк[а-яa-z0-9]*|ст\.ложк[а-яa-z0-9]*)$/, 15, "g"],
  [/^(?:чл|ч\.?\s?л\.?|чайн[а-яa-z0-9]*\s+ложк[а-яa-z0-9]*)$/, 5, "g"],
  [/^(?:стакан[а-яa-z0-9]*|ст)$/, 200, "ml"],
  [/^(?:зубчик[а-яa-z0-9]*|зубок|зубка|зубчика)$/, 5, "g"],
  [/^(?:пучок|пучка|пучк[а-яa-z0-9]*)$/, 30, "g"],
  [/^(?:шт\.?|штук[а-яa-z0-9]*|штука|штуки|луковиц[а-яa-z0-9]*|головк[а-яa-z0-9]*)$/, 1, "pcs"],
];

const SKIP = /по вкусу|для (?:подачи|жарки|смазывания|украшения)|щепотк|^(?:соль|вода|специи)(?:\b|$)|^перец(?!\s+(?:болгар|сладк))|соль, перец|черный перец|молотый перец/;

/** Вес одной штуки, г — для перевода «2 моркови» в граммы. */
export const PIECE_WEIGHT: Record<string, number> = {
  onion: 100, carrot: 80, potato: 100, tomato: 120, cucumber: 100, bell_pepper: 150, apple: 150, banana: 120,
  orange: 180, lemon: 100, zucchini: 250, beet: 200, garlic: 40, eggs: 1, mushrooms: 20, cabbage: 1500, greens: 30,
};

function num(s: string): number {
  if (FRACTIONS[s] !== undefined) return FRACTIONS[s];
  const frac = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const range = s.match(/^([\d.,]+)\s*[-–—]\s*([\d.,]+)$/);
  if (range) return (num(range[1]) + num(range[2])) / 2;
  return Number(s.replace(",", "."));
}

const NUMBER = String.raw`(\d+\s*[-–—]\s*\d+(?:[.,]\d+)?|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])`;

export function parseIngredientLine(line: string): ParsedIngredient {
  const raw = line.trim();
  let t = raw.toLowerCase().replace(/ё/g, "е").replace(/ /g, " ").replace(/\s+/g, " ");
  const skip = SKIP.test(t);
  // Все написания ложек приводим к «стл» / «чл»: «ст.л.», «ст. л.», «столовая ложка», «чайн.л.», «ч. л.»
  t = t
    .replace(/(?:столов[а-я]*\.?|стол\.?|ст\.?)\s*(?:ложк[а-я]*|л\.?)(?![а-я])/g, "стл")
    .replace(/(?:чайн[а-я]*\.?|ч\.?)\s*(?:ложк[а-я]*|л\.?)(?![а-я])/g, "чл");
  // 1½ → 1.5
  t = t.replace(/(\d)\s*([½¼¾⅓⅔])/g, (_, a, f) => String(Number(a) + FRACTIONS[f]));

  const re = new RegExp(`${NUMBER}\\s*(ст\\.?\\s?л\\.?|ч\\.?\\s?л\\.?|[а-яa-z]+(?:\\.)?(?:\\s+ложк[а-яa-z0-9]*)?)?`, "g");
  let qty: number | null = null;
  let unit: ParsedIngredient["unit"] = null;
  let name = t;
  for (const m of t.matchAll(re)) {
    const value = num(m[1]);
    if (!Number.isFinite(value)) continue;
    const word = (m[2] ?? "").trim();
    const found = UNITS.find(([r]) => r.test(word));
    if (found) {
      qty = value * found[1];
      unit = found[2];
      name = (t.slice(0, m.index) + " " + t.slice((m.index ?? 0) + m[0].length)).trim();
      break;
    }
    if (qty === null) {
      // число без единицы: «2 яйца», «3 помидора»
      qty = value;
      unit = "pcs";
      name = (t.slice(0, m.index) + " " + (word ? word + " " : "") + t.slice((m.index ?? 0) + m[0].length)).trim();
    }
  }
  name = name.replace(/\([^)]*\)/g, " ").replace(/[,;:—–-]+\s*$/g, "").replace(/^[\s,;:—–-]+/g, "").replace(/\s+/g, " ").trim();
  return { raw, name, qty, unit, skip: skip || (qty === null && !name) };
}

/** Правила сопоставления названия ингредиента с продуктами каталога. Порядок важен. */
const RULES: [RegExp, string][] = [
  [/томатн[а-яa-z0-9]* паст|паста томатн|томат[а-яa-z0-9]* паст/, "tomato_paste"], [/соев[а-яa-z0-9]* соус|соус соев/, "soy_sauce"],
  [/куриц[а-яa-z0-9]* (?:грудк|филе)|филе куриц|грудк[а-яa-z0-9]* куриц|куриное филе|грудка/, "chicken_fillet"],
  [/бедр[а-яa-z0-9]*/, "chicken_thigh"], [/голен[а-яa-z0-9]*/, "chicken_drumstick"], [/индейк[а-яa-z0-9]* (?:филе)|филе индейк/, "turkey_fillet"],
  [/фарш[а-яa-z0-9]* (?:куриц|из куриц)|куриный фарш/, "minced_chicken"], [/фарш[а-яa-z0-9]* (?:индейк|из индейк)|фарш индейк/, "minced_turkey"],
  [/фарш/, "minced_meat"], [/печен[а-яa-z0-9]* куриц|куриная печень/, "chicken_liver"], [/свинин|лопатк|корейк|шея свин/, "pork"], [/говядин/, "beef"],
  [/сосиск/, "sausages"], [/ветчин/, "ham"], [/куриц|курин/, "chicken_thigh"], [/индейк/, "turkey_fillet"],
  [/минтай/, "pollock"], [/хек/, "hake"], [/сем[гж]|лосос|форел/, "salmon"], [/тунец/, "canned_tuna"], [/сельд/, "herring"],
  [/креветк/, "shrimp"], [/кальмар/, "squid"],
  [/картофел|картошк/, "potato"], [/морков/, "carrot"], [/лук репчат|репчатый лук|лук(?! зелен)/, "onion"], [/чеснок/, "garlic"],
  [/помидор|томат(?!н)/, "tomato"], [/огурц|огурец/, "cucumber"], [/перец болгар|болгарск[а-яa-z0-9]* перец|сладк[а-яa-z0-9]* перец/, "bell_pepper"],
  [/капуст[а-яa-z0-9]*(?! цветн)/, "cabbage"], [/кабачк/, "zucchini"], [/свекл|свёкл/, "beet"], [/брокколи/, "broccoli"], [/шампиньон|грибы/, "mushrooms"],
  [/зелень|укроп|петрушк|кинза|зеленый лук|лук зелен/, "greens"], [/салат/, "lettuce"], [/горошек/, "green_peas"],
  [/яблок/, "apple"], [/банан/, "banana"], [/апельсин/, "orange"], [/лимон/, "lemon"], [/ягод|малин|клубник|черник/, "frozen_berries"],
  [/гречк|гречнев/, "buckwheat"], [/рис(?:\b|а|у|ом)/, "rice"], [/овсян|геркулес|хлопья/, "oats"], [/пшено/, "millet"], [/булгур/, "bulgur"], [/чечевиц/, "lentils"],
  [/спагетти|макарон|паста|лапш/, "pasta"], [/перья|пенне|рожки/, "pasta_penne"],
  [/молок/, "milk"], [/кефир/, "kefir"], [/сметан/, "sour_cream"], [/творог/, "cottage_cheese"], [/йогурт/, "yogurt"],
  [/сливочн[а-яa-z0-9]* масл|масло сливочн/, "butter"], [/сливк/, "cream"], [/моцарелл/, "mozzarella"], [/брынз|фета/, "feta"], [/сыр/, "cheese"],
  [/яйц/, "eggs"], [/лаваш/, "lavash"], [/ржан[а-яa-z0-9]* хлеб|хлеб ржан/, "rye_bread"], [/хлеб|(?<![а-я])батон(?![а-я])|гренк/, "bread"],
  [/грецк|орех/, "walnuts"], [/арахис/, "peanuts"],
  [/оливков[а-яa-z0-9]* масл|масло оливков/, "olive_oil"], [/растительн[а-яa-z0-9]* масл|подсолнечн|масло/, "sunflower_oil"], [/сахар/, "sugar"], [/мед\b|мёд/, "honey"],
  [/мук/, "flour"], [/фасол/, "beans"], [/тофу/, "tofu"],
];

export interface MatchResult {
  productId: string | null;
  /** 1 — правило/точное совпадение, 0.5 — по словам, 0 — не найдено. */
  confidence: number;
}

/** Начала слов, которые не указывают на продукт. */
const WEAK_STEMS = new Set(["замор", "готов", "жарен", "варен", "запеч", "свеже", "домаш", "копче", "сушен", "консе", "нарез", "молот", "вялен", "соле", "мороз", "тушен", "отвар", "сырой", "сырое", "сырая"]);

export function matchProduct(name: string, products: Product[]): MatchResult {
  const t = normalizeText(name);
  if (!t) return { productId: null, confidence: 0 };
  // Правила идут от более специфичных к общим («томатная паста» раньше «паста» и «томат»).
  // «без сахара» говорит, чего в продукте нет, а не что это за продукт
  const cleaned = name.toLowerCase().replace(/ё/g, "е").replace(/(?<![а-я])без\s+[а-я0-9]+/g, " ");
  for (const [re, id] of RULES) if (re.test(cleaned) && products.some((p) => p.id === id)) return { productId: id, confidence: 1 };
  // Слова о способе приготовления и хранения («замороженные», «жареное») сами продукт не определяют.
  const positive = t.replace(/(?<![а-я])без\s+[а-я0-9]+/g, " ");
  const words = positive.split(" ").filter((w) => w.length > 2).map((w) => w.slice(0, 5)).filter((w) => !WEAK_STEMS.has(w));
  let best: { id: string; score: number } | null = null;
  for (const p of products) {
    const pw = normalizeText(p.name).split(" ").map((w) => w.slice(0, 5));
    const score = words.filter((w) => pw.includes(w)).length;
    if (score > 0 && (!best || score > best.score)) best = { id: p.id, score };
  }
  return best ? { productId: best.id, confidence: 0.5 } : { productId: null, confidence: 0 };
}

/** Переводит разобранное количество в единицы продукта. Возвращает null, если пересчитать нельзя. */
export function toProductUnit(p: ParsedIngredient, product: Product): number | null {
  if (p.qty === null || p.unit === null) return null;
  const unit: Unit = product.unit;
  if (p.unit === unit) return p.qty;
  if ((p.unit === "g" && unit === "ml") || (p.unit === "ml" && unit === "g")) return p.qty;
  if (p.unit === "pcs" && unit === "g") return p.qty * (PIECE_WEIGHT[product.id] ?? 100);
  if (p.unit === "pcs" && unit === "ml") return p.qty * 100;
  if (p.unit === "g" && unit === "pcs") return PIECE_WEIGHT[product.id] && PIECE_WEIGHT[product.id] > 1 ? p.qty / PIECE_WEIGHT[product.id] : product.id === "eggs" ? p.qty / 55 : null;
  return null;
}
