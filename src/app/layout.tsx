import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { Providers } from "@/components/providers";
import { themeScript } from "@/components/providers/theme";
// Шрифты лежат в самом сайте (пакеты @fontsource), а не грузятся с серверов Google: сборка и сайт не зависят от внешней сети.
import "@fontsource/onest/400.css";
import "@fontsource/onest/500.css";
import "@fontsource/playfair-display/600.css";
import "./globals.css";

/** Адрес сайта для ссылок в превью (APP_URL задаётся в .env на сервере). */
const SITE_URL = process.env.APP_URL?.trim() || "https://xn--80aaacw2alegedzi8q.xn--p1ai";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Самобранка: меню на неделю и список покупок", template: "%s · Самобранка" },
  description: "Меню на неделю под ваш бюджет и точный список покупок с расчётом стоимости.",
  applicationName: "Самобранка",
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "Самобранка",
    title: "Самобранка: меню на неделю и список покупок",
    description: "Меню на неделю под ваш бюджет и точный список покупок с расчётом стоимости.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Самобранка" }],
  },
  twitter: { card: "summary_large_image", title: "Самобранка: меню на неделю и список покупок", images: ["/og.png"] },
  appleWebApp: { capable: true, title: "Самобранка", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f5ef" },
    { media: "(prefers-color-scheme: dark)", color: "#191712" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className="antialiased">
        {/* Тема до гидратации — без «вспышки» светлой темы. Скрипт в body, а не в head:
            в head React 19 иногда сбивался при сверке разметки и перерисовывал всю страницу. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
        {/* Счётчик посещений Vercel работает только на Vercel; на собственном сервере его нет. */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
