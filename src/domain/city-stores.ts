/** Основные сети, которые выбираются по умолчанию, если они есть в городе. */
export const DEFAULT_STORE_IDS = ["pyaterochka", "magnit", "chizhik"];

/**
 * После смены города: убирает из выбранных магазины, которых там нет. Если ничего не осталось — берёт основные сети города
 * (или первые три магазина). Возвращает null, когда менять ничего не нужно.
 */
export function reconcileStores(
  selected: string[],
  priority: string | undefined,
  available: string[],
): { storeIds: string[]; priorityStoreId: string | undefined } | null {
  // Пустой каталог (например, база ещё не заполнена): менять нечего, иначе каждое «исправление» запускало бы следующее.
  if (!available.length) return null;
  const have = new Set(available);
  const kept = selected.filter((id) => have.has(id));
  const priorityOk = !priority || have.has(priority);
  if (kept.length === selected.length && kept.length > 0 && priorityOk) return null;
  let next = kept;
  if (!next.length) {
    next = DEFAULT_STORE_IDS.filter((id) => have.has(id));
    if (!next.length) next = available.slice(0, 3);
  }
  return { storeIds: next, priorityStoreId: priorityOk ? priority : undefined };
}
