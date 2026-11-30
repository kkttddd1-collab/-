// Что происходит на шаге рецепта: действие, температура и продукты — для наглядной картинки в режиме готовки.

export type StepAction = "chop" | "fry" | "boil" | "stew" | "bake" | "mix" | "whisk" | "blend" | "season" | "cool" | "serve" | "prep";

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

const RULES: [StepAction, RegExp][] = [
  ["chop", /нареж|нарез|пореж|порез|измельч|нашинкуй|шинкуй|натри|натер|очисти|почисти|почист|очист|разрежь|разрез|нарубь|нарубит|покроши|накроши|нарвите|порву|размельч/],
  ["fry", /обжар|пассеруй|пассер|жарь|жарьт|поджар|подрумян|зажар|сковород|слегка обжар/],
  ["boil", /свари|варит|вари\b|варите|отвари|довед\S* до кипен|закипа|кипят|кипяч|залей\S* (?:кипят|холодн|гор)|залейте воды|воду|опустит\S* в/],
  ["stew", /туши|тушит|потуши|томи|тушен/],
  ["bake", /запек|духовк|выпек|выпеч|аэрогриль|гриль/],
  ["whisk", /взбей|взбив|венчик|взбит/],
  ["mix", /смеша|смеш|перемеш|размеш|вмеш|замес|соедин|добав|выложи|уложи|разлож|посыпь|посып|разотр|разомн|перетр|влей|вылей|всып|переложит\S* в миск|в миске/],
  ["season", /посол|посоли|соль|поперч|приправ|специ|присып/],
  ["cool", /остуд|охлад|настаив|отстоя|подожд|накрой|холодильник|заморо|дайте постоя|оставьте/],
  ["serve", /подава|подай|подач|на тарелк|украс|сервир/],
];

/** Все действия шага в порядке упоминания (до трёх): «нарежьте, посолите, запеките» → chop, season, bake. */
export function detectActions(text: string): StepAction[] {
  const t = norm(text);
  if (/блендер|пюрир/.test(t)) return ["blend"];
  const found: { a: StepAction; i: number }[] = [];
  for (const [a, re] of RULES) {
    const m = re.exec(t);
    if (m) found.push({ a, i: m.index });
  }
  found.sort((x, y) => x.i - y.i);
  const out = found.slice(0, 3).map((f) => f.a);
  return out.length ? out : ["prep"];
}

export const detectAction = (text: string): StepAction => detectActions(text)[0];

export function detectTemperature(text: string): number | null {
  const m = norm(text).match(/(\d{2,3})\s*(?:°|º|град)/);
  const v = m ? Number(m[1]) : null;
  return v && v >= 40 && v <= 300 ? v : null;
}

const STOP = new Set(["домашний", "свежий", "свежая", "свежее", "замороженный", "консервированный", "молотый", "обычный", "крупный", "средний", "мелкий", "для", "или", "без", "растительное", "оливковое", "сливочное"]);

function stems(name: string): string[] {
  return norm(name)
    .split(/[^а-яa-z]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w))
    .map((w) => w.slice(0, 5));
}

/** Продукты рецепта, упомянутые в тексте шага (по началу слов: «картошку» ↔ «Картофель»). */
export function ingredientsInStep<T extends { productId: string; name: string }>(text: string, ingredients: T[]): T[] {
  const words = norm(text).split(/[^а-яa-z]+/).filter(Boolean);
  if (/все (?:остальн|продукт|ингредиент)|остальные (?:продукт|ингредиент)/.test(norm(text))) return ingredients;
  return ingredients.filter((ing) => stems(ing.name).some((st) => words.some((w) => w.startsWith(st) || (st.length >= 5 && w.length >= 5 && st === w.slice(0, 5)))));
}

export const ACTION_LABELS: Record<StepAction, string> = {
  chop: "Нарезаем",
  fry: "Жарим",
  boil: "Варим",
  stew: "Тушим",
  bake: "Запекаем",
  mix: "Смешиваем",
  whisk: "Взбиваем",
  blend: "Измельчаем блендером",
  season: "Приправляем",
  cool: "Даём настояться",
  serve: "Подаём",
  prep: "Готовим",
};
