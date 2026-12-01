import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("isBlockedIp", async () => {
  const { isBlockedIp } = await import("@/server/safe-fetch");
  it("блокирует внутренние и служебные адреса", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:a9fe:a9fe", "64:ff9b::a00:1", "[::1]", "не-адрес"]) {
      expect(isBlockedIp(ip), ip).toBe(true);
    }
  });
  it("пропускает обычные публичные адреса", () => {
    for (const ip of ["8.8.8.8", "93.184.216.34", "172.32.0.1", "2606:4700:4700::1111"]) expect(isBlockedIp(ip), ip).toBe(false);
  });
});

describe("safeFetchHtml", async () => {
  const { safeFetchHtml } = await import("@/server/safe-fetch");
  it("не ходит на локальные адреса и по неправильным схемам/портам", async () => {
    await expect(safeFetchHtml("http://127.0.0.1/")).rejects.toThrow(/адрес/);
    await expect(safeFetchHtml("http://localhost/")).rejects.toThrow();
    await expect(safeFetchHtml("http://[::1]/")).rejects.toThrow(/адрес/);
    await expect(safeFetchHtml("http://169.254.169.254/latest/meta-data/")).rejects.toThrow(/адрес/);
    await expect(safeFetchHtml("ftp://example.com/")).rejects.toThrow(/http/);
    await expect(safeFetchHtml("http://example.com:8080/")).rejects.toThrow(/порт/);
    await expect(safeFetchHtml("http://user:pass@example.com/")).rejects.toThrow(/адрес/);
  });
});

describe("safeFetchHtml: чтение ответов (локальный сервер)", async () => {
  const { safeFetchHtml } = await import("@/server/safe-fetch");
  const http = await import("node:http");
  const zlib = await import("node:zlib");
  const server = http.createServer((req, res) => {
    if (req.url === "/gzip") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-encoding": "gzip" });
      return res.end(zlib.gzipSync("<html>Привет, рецепт</html>"));
    }
    if (req.url === "/redirect") {
      res.writeHead(302, { location: "/plain" });
      return res.end();
    }
    if (req.url === "/plain") {
      res.writeHead(200, { "content-type": "text/html" });
      return res.end("<html>обычная страница</html>");
    }
    if (req.url === "/big") {
      res.writeHead(200, { "content-type": "text/html" });
      return res.end("a".repeat(3000));
    }
    if (req.url === "/json") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end("{}");
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const opts = { allowPrivate: true };
  it("читает сжатые ответы, редиректы и режет большие страницы", async () => {
    expect((await safeFetchHtml(`${base}/gzip`, 100_000, 3, opts)).html).toContain("Привет, рецепт");
    const red = await safeFetchHtml(`${base}/redirect`, 100_000, 3, opts);
    expect(red.html).toContain("обычная страница");
    expect(red.url).toContain("/plain");
    expect((await safeFetchHtml(`${base}/big`, 1000, 3, opts)).html.length).toBeLessThanOrEqual(3000);
    await expect(safeFetchHtml(`${base}/json`, 1000, 3, opts)).rejects.toThrow(/не страница/);
    await expect(safeFetchHtml(`${base}/nope`, 1000, 3, opts)).rejects.toThrow(/ошибкой 404/);
    await expect(safeFetchHtml(`${base}/redirect`, 1000, 0, opts)).rejects.toThrow(/перенаправлений/);
  });
  it("без разрешения для тестов локальный сервер недоступен", async () => {
    await expect(safeFetchHtml(`${base}/plain`)).rejects.toThrow();
  });
  it("после завершения закрываем сервер", () => {
    server.close();
  });
});
