import "server-only";

/**
 * Защита от подделки запросов с чужих сайтов: браузер всегда присылает Origin при записи из чужой страницы.
 * Запросы без Origin (скрипты, тесты) пропускаем — у них нет чужих cookie пользователя.
 */
export function crossSite(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
