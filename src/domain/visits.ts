// Чистые функции журнала заходов (без базы): время по Москве, группировка по дням, подписи.

/** Сутки считаем по московскому времени (UTC+3, без перехода на летнее) — как и в статистике. */
const DAY = 24 * 60 * 60 * 1000;
const MSK = 3 * 60 * 60 * 1000;
const mskDay = (t: number) => new Date(t + MSK).toISOString().slice(0, 10);

/** «Последний заход» обновляем не чаще раза в 5 минут. */
export const TOUCH_EVERY_MS = 5 * 60_000;
/** Заход новый, если с прошлой активности прошло больше 30 минут. */
export const VISIT_GAP_MS = 30 * 60_000;
/** Журнал заходов хранится 90 дней. */
export const VISIT_KEEP_DAYS = 90;

/** Пора ли обновить «последний заход» (раньше ничего не было или прошло больше 5 минут). */
export function shouldTouch(prev: Date | null | undefined, now: number): boolean {
  return !prev || now - prev.getTime() > TOUCH_EVERY_MS;
}

/** Это новый заход, а не продолжение прежнего (раньше ничего не было или пауза больше 30 минут). */
export function isNewVisit(prev: Date | null | undefined, now: number): boolean {
  return !prev || now - prev.getTime() > VISIT_GAP_MS;
}

export interface VisitItem {
  at: string;
  email: string;
  name: string | null;
}

export interface VisitDay {
  /** YYYY-MM-DD по Москве. */
  day: string;
  visits: VisitItem[];
  /** Сколько разных людей заходило в этот день. */
  people: number;
}

/**
 * Группирует заходы по московским суткам: дни и заходы внутри дня — от новых к старым.
 * Соседние заходы одного человека ближе чем через 30 минут схлопываются (гонка двух устройств).
 */
export function groupVisitsByDay(visits: VisitItem[]): VisitDay[] {
  const sorted = [...visits].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const lastKept = new Map<string, number>();
  const days = new Map<string, VisitItem[]>();
  for (const v of sorted) {
    const t = Date.parse(v.at);
    const prev = lastKept.get(v.email);
    if (prev !== undefined && prev - t <= VISIT_GAP_MS) continue;
    lastKept.set(v.email, t);
    const d = mskDay(t);
    const list = days.get(d) ?? [];
    list.push(v);
    days.set(d, list);
  }
  return [...days].map(([day, list]) => ({ day, visits: list, people: new Set(list.map((v) => v.email)).size }));
}

const TIME = { timeZone: "Europe/Moscow", hour: "2-digit", minute: "2-digit" } as const;

/** Подпись времени для списка: «сегодня, 14:05» / «вчера, 21:40» / «5 дек, 09:12» (по Москве). */
export function lastSeenLabel(at: string | Date | null | undefined, now: number): string {
  if (!at) return "нет данных";
  const t = typeof at === "string" ? Date.parse(at) : at.getTime();
  const time = new Date(t).toLocaleTimeString("ru-RU", TIME);
  const diff = Math.round((Date.parse(mskDay(now)) - Date.parse(mskDay(t))) / DAY);
  if (diff <= 0) return `сегодня, ${time}`;
  if (diff === 1) return `вчера, ${time}`;
  const date = new Date(t).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "short" }).replace(".", "");
  return `${date}, ${time}`;
}

/** Заголовок дня в журнале: «сегодня», «вчера» или «5 декабря». */
export function dayTitle(day: string, now: number): string {
  const diff = Math.round((Date.parse(mskDay(now)) - Date.parse(day)) / DAY);
  if (diff <= 0) return "Сегодня";
  if (diff === 1) return "Вчера";
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("ru-RU", { timeZone: "UTC", day: "numeric", month: "long", weekday: "short" });
}
