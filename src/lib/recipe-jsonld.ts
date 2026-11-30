import * as cheerio from "cheerio";
import { cleanText, condenseSteps, structureSteps } from "./steps-clean";

/** Разбор рецепта из разметки schema.org/Recipe: JSON-LD или microdata (itemprop) — так размечают рецепты большинство кулинарных сайтов. */

export interface ImportedRecipe {
  name: string;
  imageUrl?: string;
  timeMin: number;
  servings: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  ingredients: string[];
  steps: string[];
  /** Шаги пришли готовым списком (по одному на пункт сайта): порядок и состав сохраняем, только чистим текст. */
  stepsStructured?: boolean;
  sourceUrl: string;
}

type Json = unknown;
const asArray = <T,>(v: T | T[] | undefined | null): T[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const str = (v: Json): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

function decode(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** ISO 8601: PT1H30M → 90. */
export function parseDuration(v: Json): number {
  const m = str(v).match(/^P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
}

const firstNumber = (v: Json): number => {
  const m = str(Array.isArray(v) ? v[0] : v).replace(",", ".").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : 0;
};

function steps(v: Json): string[] {
  const out: string[] = [];
  const walk = (x: Json) => {
    if (typeof x === "string") {
      // Иногда все шаги — одной строкой с переводами строк.
      for (const line of decode(x.replace(/<br\s*\/?>|<\/p>|\n/gi, "\n")).split(/\n+/)) if (line.trim()) out.push(line.trim());
    } else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") {
      const o = x as Record<string, Json>;
      if (o.itemListElement) walk(o.itemListElement);
      else if (o.text) walk(o.text);
      else if (o.name) walk(o.name);
    }
  };
  walk(v);
  return out.slice(0, 40);
}

function image(v: Json): string | undefined {
  const first = asArray(v)[0];
  if (typeof first === "string") return first;
  if (first && typeof first === "object") return str((first as Record<string, Json>).url) || undefined;
  return undefined;
}

function isRecipe(o: Json): o is Record<string, Json> {
  if (!o || typeof o !== "object") return false;
  return asArray((o as Record<string, Json>)["@type"]).map(str).some((t) => t.toLowerCase() === "recipe");
}

/** Длительность в тексте: «1 ч 30 мин», «45 минут», «1:30». */
export function parseHumanDuration(v: string): number {
  const t = v.toLowerCase();
  const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:ч|час)/);
  const m = t.match(/(\d+)\s*(?:мин|м\b)/);
  const sum = (h ? Math.round(Number(h[1].replace(",", ".")) * 60) : 0) + (m ? Number(m[1]) : 0);
  if (sum) return sum;
  const colon = t.match(/^(\d+):(\d{2})$/);
  return colon ? Number(colon[1]) * 60 + Number(colon[2]) : 0;
}

function fromMicrodata(html: string, sourceUrl: string): ImportedRecipe | null {
  const $ = cheerio.load(html);
  const scoped = $('[itemtype*="schema.org/Recipe" i]').first();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const root: cheerio.Cheerio<any> = scoped.length ? scoped : $.root();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const val = (el: cheerio.Cheerio<any>): string => decode(el.attr("content") ?? el.attr("datetime") ?? el.text());
  const first = (sel: string) => root.find(sel).first();

  const ingredients = root
    .find('[itemprop="recipeIngredient"], [itemprop="ingredients"]')
    .map((_, e) => val($(e)))
    .get()
    .filter(Boolean);
  if (!ingredients.length) return null;

  const name = val(first('[itemprop="name"]')) || decode($("h1").first().text()) || $('meta[property="og:title"]').attr("content") || "Рецепт";
  const imgEl = first('[itemprop="image"]');
  const imageUrl = imgEl.attr("src") ?? imgEl.attr("content") ?? imgEl.attr("href") ?? imgEl.find("img").attr("src") ?? $('meta[property="og:image"]').attr("content");

  const container = root.find('[itemprop="recipeInstructions"]').first();
  let structured = false;
  let stepsOut: string[] = [];
  const all = container.find("li");
  // Если у пунктов есть блок «instruction», шагами считаем только их (остальное — реклама, видео и т.п.).
  const withInstruction = all.filter((_, li) => $(li).find(".instruction").length > 0);
  const items = withInstruction.length ? withInstruction : all;
  if (items.length) {
    // Пошаговый список: у каждого пункта берём только основной текст, до блока советов/замен («infoblock»).
    items.each((_, li) => {
      $(li).find("script,style,noscript,iframe,ins,.noprint,[class*='adfox'],[class*='-ad-']").remove();
      const box = $(li).find(".instruction, [itemprop='text']").first();
      let text = "";
      if (box.length) {
        const paragraphs = box.children("p");
        if (paragraphs.length) {
          for (const p of paragraphs.toArray()) {
            if ($(p).hasClass("infoblock")) break;
            text += " " + $(p).text();
          }
        } else text = box.clone().find(".infoblock").remove().end().text();
      } else {
        const copy = $(li).clone();
        copy.find("h1,h2,h3,h4,img,svg,button,.mode-selector,.noprint,a.step-img").remove();
        text = copy.text();
      }
      const cleaned = cleanText(decode(text));
      // Отсекаем рекламный код и служебные пункты, если они всё же попали в текст.
      if (!cleaned || /function\s*\(|adsbygoogle|adfox|Смотреть видео/i.test(cleaned) || cleaned.length > 2500) return;
      stepsOut.push(cleaned);
    });
    structured = stepsOut.length > 0;
  }
  if (!structured) {
    stepsOut = [];
    container.each((_, e) => {
      const inner = $(e).find('[itemprop="text"]');
      if (inner.length) inner.each((__, t) => void stepsOut.push(decode($(t).text())));
      else
        for (const line of decode($(e).html()?.replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "\n") ?? "").split(/\n+/)) if (line.trim()) stepsOut.push(line.trim());
    });
  }

  const timeRaw = val(first('[itemprop="totalTime"]')) || val(first('[itemprop="cookTime"]'));
  const time = parseDuration(timeRaw) || parseHumanDuration(timeRaw);
  return {
    name: name.slice(0, 120),
    imageUrl: imageUrl ? new URL(imageUrl, sourceUrl).toString() : undefined,
    timeMin: Math.min(600, Math.max(1, time || 30)),
    servings: Math.min(50, Math.max(1, firstNumber(val(first('[itemprop="recipeYield"]'))) || 1)),
    kcal: firstNumber(val(first('[itemprop="calories"]'))),
    protein: firstNumber(val(first('[itemprop="proteinContent"]'))),
    fat: firstNumber(val(first('[itemprop="fatContent"]'))),
    carbs: firstNumber(val(first('[itemprop="carbohydrateContent"]'))),
    ingredients: ingredients.slice(0, 40),
    steps: stepsOut.filter(Boolean).slice(0, 40),
    stepsStructured: structured,
    sourceUrl,
  };
}

/** Шаги: длинные абзацы режем по предложениям (до ~900 символов), не больше 30 шагов. */
export function normalizeSteps(steps: string[], maxLen = 900, maxCount = 30): string[] {
  const out: string[] = [];
  for (const raw of steps) {
    let cur = "";
    for (const sentence of raw.trim().split(/(?<=[.!?…])\s+/)) {
      if (cur && (cur + " " + sentence).length > maxLen) {
        out.push(cur);
        cur = "";
      }
      cur = cur ? cur + " " + sentence : sentence;
      while (cur.length > maxLen) {
        out.push(cur.slice(0, maxLen));
        cur = cur.slice(maxLen);
      }
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out.slice(0, maxCount);
}

export function extractRecipe(html: string, sourceUrl: string): ImportedRecipe | null {
  const r = fromJsonLd(html, sourceUrl) ?? fromMicrodata(html, sourceUrl);
  if (!r) return null;
  // Готовый список шагов сайта не пересобираем (строгая последовательность); сплошной текст — разбираем и сокращаем.
  const steps = normalizeSteps(structureSteps(r.stepsStructured ? r.steps.map(cleanText).filter(Boolean) : condenseSteps(r.steps)));
  return { ...r, steps };
}

function fromJsonLd(html: string, sourceUrl: string): ImportedRecipe | null {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const nodes: Json[] = [];
  const flatten = (x: Json) => {
    if (Array.isArray(x)) x.forEach(flatten);
    else if (x && typeof x === "object") {
      nodes.push(x);
      flatten((x as Record<string, Json>)["@graph"]);
    }
  };
  for (const b of blocks) {
    try {
      flatten(JSON.parse(b.trim()));
    } catch {
      /* пропускаем битый блок */
    }
  }
  const r = nodes.find(isRecipe);
  if (!r) return null;
  const nutrition = (r.nutrition ?? {}) as Record<string, Json>;
  const ingredients = asArray(r.recipeIngredient as Json).map((x) => decode(str(x))).filter(Boolean);
  if (!ingredients.length) return null;
  const servings = firstNumber(r.recipeYield as Json) || 1;
  const total = parseDuration(r.totalTime) || parseDuration(r.cookTime) + parseDuration(r.prepTime);
  // КБЖУ в разметке обычно указаны на порцию.
  return {
    name: decode(str(r.name)) || "Рецепт",
    imageUrl: image(r.image as Json),
    timeMin: Math.min(600, Math.max(1, total || 30)),
    servings: Math.min(50, Math.max(1, servings)),
    kcal: firstNumber(nutrition.calories),
    protein: firstNumber(nutrition.proteinContent),
    fat: firstNumber(nutrition.fatContent),
    carbs: firstNumber(nutrition.carbohydrateContent),
    ingredients: ingredients.slice(0, 40),
    steps: steps(r.recipeInstructions as Json),
    stepsStructured: Array.isArray(r.recipeInstructions) && (r.recipeInstructions as Json[]).every((x) => x && typeof x === "object"),
    sourceUrl,
  };
}
