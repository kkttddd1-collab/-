export interface FoundTimer {
  /** Как это написано в тексте, например «5 минут». */
  label: string;
  seconds: number;
}

const RE = /(\d+(?:[.,]\d+)?)(?:\s*[–—-]\s*(\d+(?:[.,]\d+)?))?\s*(секунд\p{L}*|сек\.?|минут\p{L}*|мин\.?|час\p{L}*|ч\.?)(?![\p{L}])/giu;

/** Ищет в тексте шага время («5 минут», «2–3 минуты», «1 час») и предлагает таймеры. Для диапазона берём верхнюю границу. */
export function findTimers(text: string): FoundTimer[] {
  const out: FoundTimer[] = [];
  for (const m of text.matchAll(RE)) {
    const a = Number(m[1].replace(",", "."));
    const b = m[2] ? Number(m[2].replace(",", ".")) : a;
    const value = Math.max(a, b);
    const unit = m[3].toLowerCase();
    const seconds = Math.round(unit.startsWith("сек") ? value : unit.startsWith("мин") ? value * 60 : value * 3600);
    if (seconds < 5 || seconds > 6 * 3600) continue;
    if (!out.some((t) => t.seconds === seconds)) out.push({ label: m[0].trim(), seconds });
  }
  return out;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}
