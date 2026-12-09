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

export const metadata: Metadata = {
  title: { default: "Самобранка: меню на неделю и список покупок", template: "%s · Самобранка" },
  description: "Меню на неделю под ваш бюджет и точный список покупок с расчётом стоимости.",
  applicationName: "Самобранка",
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
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
        {/* Счётчик посещений Vercel работает только на Vercel; на собственном сервере его нет. */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
