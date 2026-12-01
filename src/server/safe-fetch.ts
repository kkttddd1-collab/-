import "server-only";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import type { Readable } from "node:stream";

const blocked = new net.BlockList();
for (const [addr, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  blocked.addSubnet(addr, prefix, "ipv4");
for (const [addr, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const)
  blocked.addSubnet(addr, prefix, "ipv6");

/** Внутренний, служебный или не предназначенный для обычных сайтов адрес. */
export function isBlockedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, "");
  const family = net.isIP(clean);
  if (!family) return true;
  // IPv4 внутри IPv6 (::ffff:a.b.c.d) — настоящие сайты так не открываются; BlockList путает их с обычным IPv4, поэтому проверяем отдельно.
  if (family === 6 && /^(?:0{1,4}:){0,5}:?ffff:/i.test(clean)) return true;
  return blocked.check(clean, family === 4 ? "ipv4" : "ipv6");
}

/** Проверка адреса в момент соединения: исключает подмену DNS между проверкой и запросом. */
const safeLookup = ((hostname: string, options: dns.LookupOptions, cb: (...args: unknown[]) => void) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err);
    const list = addrs as dns.LookupAddress[];
    if (!list.length || list.some((a) => isBlockedIp(a.address))) return cb(new Error("Этот адрес недоступен"));
    return options.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
  });
}) as unknown as net.LookupFunction;

function get(url: URL, timeoutMs: number, allowPrivate: boolean): Promise<http.IncomingMessage> {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.request(
      url,
      {
        method: "GET",
        lookup: allowPrivate ? undefined : safeLookup,
        agent: false,
        timeout: timeoutMs,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; SmartCartRecipeImport/1.0)",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "ru,en;q=0.8",
          "Accept-Encoding": "gzip, deflate, br",
        },
      },
      resolve,
    );
    req.on("timeout", () => req.destroy(new Error("Сайт не ответил вовремя")));
    req.on("error", reject);
    req.end();
  });
}

function decoded(res: http.IncomingMessage): Readable {
  const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
  if (enc === "gzip") return res.pipe(zlib.createGunzip());
  if (enc === "deflate") return res.pipe(zlib.createInflate());
  if (enc === "br") return res.pipe(zlib.createBrotliDecompress());
  return res;
}

/** Загрузка чужой страницы с защитой от SSRF: только http(s), без внутренних адресов (проверка при соединении), лимит размера и времени. */
export async function safeFetchHtml(input: string, maxBytes = 2_000_000, maxRedirects = 3, testOnly?: { allowPrivate: boolean }): Promise<{ html: string; url: string }> {
  const allowPrivate = testOnly?.allowPrivate === true; // только для тестов с локальным сервером; маршрут импорта это не передаёт
  let url = new URL(input);
  const deadline = Date.now() + 15_000;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Допустимы только ссылки http и https");
    if (!allowPrivate && url.port && !["80", "443"].includes(url.port)) throw new Error("Недопустимый порт");
    if (url.username || url.password) throw new Error("Недопустимый адрес");
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (!allowPrivate && net.isIP(host) && isBlockedIp(host)) throw new Error("Этот адрес недоступен");
    const left = deadline - Date.now();
    if (left <= 0) throw new Error("Сайт не ответил вовремя");
    const res = await get(url, Math.min(10_000, left), allowPrivate);
    const status = res.statusCode ?? 0;
    const location = res.headers.location;
    if (status >= 300 && status < 400 && location) {
      res.resume();
      url = new URL(location, url);
      continue;
    }
    if (status < 200 || status >= 300) {
      res.resume();
      throw new Error(`Сайт ответил ошибкой ${status}`);
    }
    if (!/html|xml/i.test(String(res.headers["content-type"] ?? ""))) {
      res.resume();
      throw new Error("По ссылке не страница сайта");
    }
    const stream = decoded(res);
    const chunks: Buffer[] = [];
    let size = 0;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => (res.destroy(), resolve()), Math.max(1000, deadline - Date.now()));
      stream.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) {
          // JSON-LD обычно в начале страницы — достаточно того, что успели прочитать
          chunks.push(chunk.subarray(0, Math.max(0, chunk.length - (size - maxBytes))));
          res.destroy();
          clearTimeout(timer);
          return resolve();
        }
        chunks.push(chunk);
      });
      stream.on("end", () => (clearTimeout(timer), resolve()));
      stream.on("error", (e) => (clearTimeout(timer), size > 0 ? resolve() : reject(e)));
      res.on("error", () => (clearTimeout(timer), resolve()));
    });
    if (!chunks.length) throw new Error("Пустой ответ");
    return { html: new TextDecoder("utf-8").decode(Buffer.concat(chunks)), url: url.toString() };
  }
  throw new Error("Слишком много перенаправлений");
}
