/** Адрес клиента: Caddy сам подставляет настоящий (заголовок от клиента не принимается). Без адреса — "unknown". */
export function clientIp(headers: Headers): string {
  return headers.get("x-real-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
