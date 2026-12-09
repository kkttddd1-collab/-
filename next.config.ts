import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/** Политика безопасности содержимого: страницы грузят скрипты и данные только со своего сайта. */
const csp = [
  "default-src 'self'",
  // Next.js вставляет небольшие встроенные скрипты (гидратация, тема) — поэтому 'unsafe-inline'; в разработке нужен ещё eval
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://mc.yandex.ru https://yastatic.net${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // фото рецептов могут быть по ссылкам https, логотипы магазинов — data:
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://mc.yandex.ru https://mc.yandex.com${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Самодостаточный сервер для Docker (свой хостинг); на Vercel не мешает.
  output: "standalone",
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
