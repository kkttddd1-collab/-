/**
 * Очистка и сокращение шагов импортированного рецепта:
 * — убирает ссылки, обрывки HTML, эмодзи и «Шаг N.»;
 * — отбрасывает советы, варианты, «как хранить / подать» и прочие отступления;
 * — оставляет только предложения-действия, максимум два на шаг.
 */

/** Начало «побочного» раздела: всё, что дальше, в рецепт не входит. Без \b — он не работает с кириллицей. */
const TAIL = /^(?:секрет|совет|лайфхак|как (?:хранить|подать|приготовить|сделать|выбрать|заменить)|для (?:снижения|повышения|тех|того)|вариаци|вариант|греческ\w* вариант|скандинавск|средиземноморск|польза|калорийность|пищев\w* ценность|частые вопросы|вопросы и ответы|рекомендаци|примечани|важно|нюанс|хитрост|интересн\w* факт|заметк|приятного аппетита|вам (?:также )?понравится|похожие рецепты)/i;

/** Побочные фразы внутри обычного шага. */
const ASIDE = /^(?:кстати|к слову|обратите внимание|не бойтесь|не переживайте|если (?:вы )?(?:хотите|любите|предпочитаете|нет)|по желанию|при желании|можно (?:также|заменить|использовать)|вместо|получится|будет|станет|так (?:блин|тесто|блюдо)|такой|это )/i;

const IMPERATIVE = /(?:йте|ьте|ите|ете|ёте|тесь|йтесь)$/i;
const INFINITIVE = /^[а-яё]{4,}(?:ать|ять|еть|ить|ыть|уть|оть)$/i;

function cleanText(s: string): string {
  return s
    // обрывки HTML-атрибутов и ссылки, попавшие в текст
    .replace(/<[^>]*>?/g, " ")
    .replace(/"?\s*(?:href|src|class|title|alt|data-[a-z-]+|style|itemprop)\s*=\s*"[^"]*"/gi, " ")
    .replace(/(?:https?:)?\/\/[^\s"'<>]+/gi, " ")
    .replace(/[^\s"']*\.(?:jpe?g|png|webp|gif)[^\s]*/gi, " ")
    .replace(/\b(?:noprint|step-img|foto_gallery)\b[^\s]*/gi, " ")
    .replace(/["»«]?\s*>\s*(?=[А-ЯЁA-Z])/g, " ")
    // эмодзи, стрелки, значки
    .replace(/[\u{1F000}-\u{1FFFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}\u{FE0F}•●▪■→]/gu, " ")
    // «Шаг 7.» / «7.» в начале
    .replace(/(?:^|\s)Шаг\s*\d+\s*[.:)]?\s*/gi, " ")
    .replace(/^\s*\d+\s*[.)]\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

const sentences = (s: string) => s.split(/(?<=[.!?…])\s+(?=[А-ЯЁA-Z«"(])/).map((x) => x.trim()).filter(Boolean);

function isAction(sentence: string): boolean {
  const words = sentence.toLowerCase().replace(/[.,;:!?…()«»"]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
  return words.some((w) => IMPERATIVE.test(w) || INFINITIVE.test(w));
}

function trim(s: string, max = 220): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const at = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf("; "));
  return (at > 80 ? cut.slice(0, at) : cut.replace(/\s+\S*$/, "")).replace(/[,;:\s]+$/, "") + ".";
}

export function condenseSteps(raw: string[], opts: { maxPerStep?: number; maxChars?: number } = {}): string[] {
  const maxPerStep = opts.maxPerStep ?? 2;
  const out: string[] = [];
  /** Ничего не теряем: длинный шаг превращается в несколько коротких по maxPerStep предложений. */
  const flush = (kept: string[]) => {
    for (let i = 0; i < kept.length; i += maxPerStep) out.push(trim(kept.slice(i, i + maxPerStep).join(" "), opts.maxChars));
  };
  outer: for (const step of raw) {
    const kept: string[] = [];
    for (const sentence of sentences(cleanText(step))) {
      if (TAIL.test(sentence)) {
        // дальше пошли советы и варианты — рецепт закончился
        flush(kept);
        break outer;
      }
      if (sentence.includes("?") || ASIDE.test(sentence) || !isAction(sentence)) continue;
      kept.push(sentence);
    }
    flush(kept);
  }
  // Если фильтр съел всё (необычная формулировка) — отдаём очищенный текст, а не пустой рецепт.
  if (!out.length) return raw.map((s) => trim(cleanText(s), opts.maxChars ?? 220)).filter(Boolean);
  return out;
}
