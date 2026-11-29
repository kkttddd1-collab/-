import "server-only";
import { lookup } from "node:dns/promises";
import net from "node:net";

function isPrivate(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v.startsWith("::ffff:10.") || v.startsWith("::ffff:192.168.");
}

/** Загрузка чужой страницы с защитой от SSRF: только http(s), без внутренних адресов, лимит размера и времени. */
export async function safeFetchHtml(input: string, maxBytes = 2_000_000, maxRedirects = 3): Promise<{ html: string; url: string }> {
  let url = new URL(input);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Допустимы только ссылки http и https");
    if (url.port && !["80", "443"].includes(url.port)) throw new Error("Недопустимый порт");
    const addrs = net.isIP(url.hostname) ? [{ address: url.hostname }] : await lookup(url.hostname, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivate(a.address))) throw new Error("Этот адрес недоступен");
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SmartCartRecipeImport/1.0)", Accept: "text/html,application/xhtml+xml", "Accept-Language": "ru,en;q=0.8" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok) throw new Error(`Сайт ответил ошибкой ${res.status}`);
    const type = res.headers.get("content-type") ?? "";
    if (!/html|xml/i.test(type)) throw new Error("По ссылке не страница сайта");
    const reader = res.body?.getReader();
    if (!reader) throw new Error("Пустой ответ");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        break; // JSON-LD обычно в начале страницы — достаточно того, что успели прочитать
      }
      chunks.push(value);
    }
    return { html: new TextDecoder("utf-8").decode(Buffer.concat(chunks)), url: url.toString() };
  }
  throw new Error("Слишком много перенаправлений");
}
