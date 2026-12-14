// Service worker для работы без интернета (регистрирует src/components/offline-support.tsx).
// Страницы: сначала сеть, без связи — сохранённая копия. Файлы сборки /_next/static: из кэша (имена с хэшем не меняются).
// Каталог /api/catalog: сначала сеть, без связи — последний полученный. Остальные /api и /admin не кэшируются.
// HTML страниц у всех пользователей одинаковый (личные данные хранятся в браузере и приходят через /api/sync),
// поэтому в кэше нет чужих данных. Push-уведомления обслуживает отдельный /push-sw.js.
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const STATIC = `static-${VERSION}`;
const DATA = `data-${VERSION}`;
const KEEP = [PAGES, STATIC, DATA];
const MAX_STATIC = 300;
const MAX_PAGES = 60;
/** Сохраняются заранее, чтобы список покупок и меню открывались без связи, даже если их ещё не открывали. */
const PRECACHE = ["/", "/shopping", "/menu", "/pantry", "/recipes", "/to-buy", "/planner", "/cook"];
const PAGE_RE = /^\/(?:menu|shopping|to-buy|pantry|recipes(?:\/[^/]+)?|planner|cook|print|stores|profile|help|privacy|terms)?$/;
const NET_TIMEOUT_MS = 6000;

self.addEventListener("install", (event) => {
  event.waitUntil(precache().finally(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    if (PAGE_RE.test(url.pathname)) event.respondWith(pageNetworkFirst(req, url));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (url.pathname === "/api/catalog") {
    event.respondWith(dataNetworkFirst(req));
    return;
  }
  if (/^\/(?:icon|apple-icon)\.png$|^\/brand\//.test(url.pathname) || url.pathname === "/manifest.webmanifest") {
    event.respondWith(cacheFirst(req));
  }
});

/** Страницы — по адресу без параметров: /recipes?q=борщ и /recipes это одна страница. */
function pageKey(url) {
  return new Request(url.origin + url.pathname);
}

async function pageNetworkFirst(req, url) {
  const cache = await caches.open(PAGES);
  try {
    const res = await withTimeout(fetch(req), NET_TIMEOUT_MS);
    if (res.ok && !res.redirected && res.type === "basic") {
      cache.put(pageKey(url), res.clone()).then(() => trim(PAGES, MAX_PAGES));
    }
    return res;
  } catch {
    // Без связи — сохранённая копия этой страницы. Чужую страницу под этим адресом не подставляем:
    // приложение показало бы не то, что человек открыл.
    return (await cache.match(pageKey(url))) || offlineResponse();
  }
}

async function dataNetworkFirst(req) {
  const cache = await caches.open(DATA);
  try {
    const res = await withTimeout(fetch(req), NET_TIMEOUT_MS);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw new Error("offline");
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone()).then(() => trim(STATIC, MAX_STATIC));
  return res;
}

/** Сохраняет основные страницы и все файлы сборки, на которые они ссылаются. */
async function precache() {
  try {
    const pages = await caches.open(PAGES);
    const files = new Set();
    for (const path of PRECACHE) {
      try {
        const res = await fetch(path, { credentials: "same-origin", cache: "no-store" });
        if (!res.ok || res.redirected) continue;
        const html = await res.clone().text();
        await pages.put(new Request(self.location.origin + path), res);
        for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) files.add(m[0]);
      } catch {
        // нет связи или страница недоступна — сохраним при следующем открытии
      }
    }
    const stat = await caches.open(STATIC);
    await Promise.all(
      [...files].map(async (f) => {
        if (await stat.match(f)) return;
        try {
          const res = await fetch(f);
          if (res.ok) await stat.put(f, res);
        } catch {
          // пропускаем
        }
      }),
    );
  } catch {
    // кэш недоступен (приватный режим) — сайт работает как раньше, только с сетью
  }
}

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}

function offlineResponse() {
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark"><title>Нет связи — Самобранка</title>
<style>
body{margin:0;font:16px/1.5 system-ui,-apple-system,sans-serif;background:#fbf6ef;color:#2b2118}
main{max-width:26rem;margin:0 auto;padding:48px max(20px,env(safe-area-inset-left)) 32px}
h1{font-size:1.25rem;margin:0 0 8px}p{margin:0 0 20px;color:#6b5a4b}
a{display:block;margin:0 0 10px;padding:12px 16px;border:2px solid #c4361a;border-radius:12px;color:#b02f15;text-decoration:none;font-weight:600;text-align:center}
@media (prefers-color-scheme:dark){body{background:#1c1612;color:#f3e9de}p{color:#bfae9c}a{color:#ff8a6b;border-color:#ff8a6b}}
</style></head><body><main>
<h1>Нет связи с интернетом</h1>
<p>Эта страница ещё не сохранена на устройстве. Страница, открытая хотя бы раз при связи, потом работает и без интернета.</p>
<a href="/shopping">Список покупок</a><a href="/menu">Моё меню</a><a href="/">Главная</a>
</main></body></html>`;
  return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
