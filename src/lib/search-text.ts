/** Строка для поиска: строчные буквы, «ё» как «е», без знаков препинания и лишних пробелов. */
export function searchKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Слова запроса (уже приведённые к searchKey). Пустой запрос — пустой список. */
export function queryWords(query: string): string[] {
  return searchKey(query).split(" ").filter(Boolean);
}

/**
 * Подходит ли текст под запрос: каждое слово запроса встречается в тексте (порядок не важен, «ё» = «е»).
 * Так «свекла» находит «Свёкла», а «курица картофель» — блюда, где есть оба продукта.
 */
export function matchesQuery(texts: string | string[], query: string): boolean {
  const words = queryWords(query);
  if (!words.length) return true;
  const hay = searchKey(Array.isArray(texts) ? texts.join(" ") : texts);
  return words.every((w) => hay.includes(w));
}
