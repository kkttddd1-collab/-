import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Literata, Onest } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { Providers } from "@/components/providers";
import { themeScript } from "@/components/providers/theme";
import "./globals.css";

const onest = Onest({ subsets: ["latin", "cyrillic"], weight: ["400", "500"], variable: "--font-onest", display: "swap" });
const literata = Literata({ subsets: ["latin", "cyrillic"], weight: ["400", "500"], variable: "--font-literata", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Умная продуктовая корзина", template: "%s · Умная корзина" },
  description: "Меню на неделю под ваш бюджет и точный список покупок с расчётом стоимости.",
  applicationName: "Умная корзина",
  appleWebApp: { capable: true, title: "Умная корзина", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f2" },
    { media: "(prefers-color-scheme: dark)", color: "#151513" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning className={`${onest.variable} ${literata.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
